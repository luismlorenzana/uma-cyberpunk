import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { BadRequestException, Body, ConflictException, Controller, Get, GoneException, Header, Injectable, NotFoundException, Put, Query } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { parseCaptainIdentity } from '@cyber/domain'
import { CurrentUid } from '@luismlorenzana/uma-server/auth'
import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { retiredSaveWritesDisabled } from './retired-save-policy'

interface EditionBackup {
  revision: number
  key: string | null
  progress: unknown
}

const empty: EditionBackup = { revision: 0, key: null, progress: null }
const maxBytes = 768 * 1024
const keyPattern = /^cyber\.edition\.(?:canon\.)?v1\.[a-z0-9-]{1,64}\.[a-z0-9-]{1,64}\.authored$/

function saveSlot(slot?: string) {
  if (slot === undefined) return
  if (typeof slot !== 'string' || !keyPattern.test(slot)) throw new BadRequestException('Invalid Campaign Edition save slot.')
  return slot
}

function parseBackup(body: unknown, slot?: string): EditionBackup {
  const request = body as Partial<EditionBackup> | null
  const progress = request?.progress as { book?: { release?: unknown; sha256?: unknown }; version?: unknown; party?: number; captain?: unknown; completed?: unknown; flags?: unknown; runs?: unknown } | null
  if (!request || typeof request.key !== 'string' || !keyPattern.test(request.key) || (slot !== undefined && slot !== request.key) ||
    (request.key.startsWith('cyber.edition.canon.') && (!slot || !progress?.book || !parseCaptainIdentity(progress.captain))) ||
    !Number.isSafeInteger(request.revision) || request.revision! < 0 || request.revision! >= Number.MAX_SAFE_INTEGER ||
    !progress || progress.version !== 1 || !Number.isSafeInteger(progress.party) || progress.party! < 1 || progress.party! > (slot ? 40 : 50) ||
    (progress.book !== undefined && (typeof progress.book?.release !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(progress.book.release) ||
      typeof progress.book.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(progress.book.sha256))) ||
    !Array.isArray(progress.completed) || progress.completed.some(id => typeof id !== 'string') ||
    !Array.isArray(progress.flags) || progress.flags.some(id => typeof id !== 'string') ||
    !progress.runs || typeof progress.runs !== 'object' || Array.isArray(progress.runs) ||
    Buffer.byteLength(JSON.stringify(progress), 'utf8') > maxBytes) {
    throw new BadRequestException('This is not a supported Campaign Edition save.')
  }
  return request as EditionBackup
}

@Injectable()
export class EditionSaveStore {
  private pending = Promise.resolve<unknown>(undefined)

  constructor(private readonly config: ConfigService) {}

  private get collection() {
    if (this.config.get('PERSISTENCE') !== 'firestore') return
    const database = this.config.get<string>('FIRESTORE_DATABASE')
    if (!database) throw new Error('FIRESTORE_DATABASE is required with PERSISTENCE=firestore')
    return getFirestore(getApps()[0] ?? initializeApp(), database).collection('editionSaves')
  }

  private get file() {
    const rankedFile = this.config.get<string>('LOCAL_SAVE_FILE') ?? '.data/save.json'
    return resolve(rankedFile + '.campaign-edition')
  }

  private local<T>(change: (rows: Record<string, EditionBackup>) => Promise<T> | T): Promise<T> {
    const run = this.pending.then(async () => {
      let rows: Record<string, EditionBackup> = Object.create(null)
      try { Object.assign(rows, JSON.parse(await readFile(this.file, 'utf8'))) }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
      return change(rows)
    })
    this.pending = run.catch(() => undefined)
    return run
  }

  async load(uid: string, slot?: string): Promise<EditionBackup> {
    const id = slot ? `${uid}:${slot}` : uid
    const ref = this.collection?.doc(id)
    if (!ref) return this.local(rows => rows[id] ?? empty)
    const data = (await ref.get()).data()
    return data ? { revision: data.revision, key: data.key, progress: JSON.parse(data.progress) } : empty
  }

  async put(uid: string, request: EditionBackup, slot?: string): Promise<EditionBackup> {
    const id = slot ? `${uid}:${slot}` : uid
    function advance(current: EditionBackup): EditionBackup {
      if (current.revision !== request.revision || (current.key && current.key !== request.key)) {
        throw new ConflictException({ message: 'Edition save has changed', current })
      }
      return { ...request, revision: current.revision + 1 }
    }
    const ref = this.collection?.doc(id)
    if (!ref) return this.local(async rows => {
      const next = advance(rows[id] ?? empty)
      rows[id] = next
      const file = this.file
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file + '.tmp', JSON.stringify(rows))
      await rename(file + '.tmp', file)
      return next
    })
    return ref.firestore.runTransaction(async tx => {
      const data = (await tx.get(ref)).data()
      const current = data ? { revision: data.revision, key: data.key, progress: JSON.parse(data.progress) } : empty
      const next = advance(current)
      tx.set(ref, { revision: next.revision, key: next.key, progress: JSON.stringify(next.progress) })
      return next
    })
  }
}

@Controller('campaign/edition/save')
export class EditionSaveController {
  constructor(private readonly saves: EditionSaveStore, private readonly config: ConfigService) {}

  private enabled() {
    if (this.config.get('CYBER_EDITION_SAVE_ENABLED') !== '1') throw new NotFoundException()
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  load(@CurrentUid() uid: string, @Query('slot') slot?: string) {
    this.enabled()
    return this.saves.load(uid, saveSlot(slot))
  }

  @Put()
  @Header('Cache-Control', 'no-store')
  put(@CurrentUid() uid: string, @Body() body: unknown, @Query('slot') requestedSlot?: string) {
    this.enabled()
    const slot = saveSlot(requestedSlot)
    if (retiredSaveWritesDisabled(this.config) && !slot?.startsWith('cyber.edition.canon.')) {
      throw new GoneException('This save is read-only.')
    }
    return this.saves.put(uid, parseBackup(body, slot), slot)
  }
}
