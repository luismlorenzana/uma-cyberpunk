import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import {
  applyCampaignArchiveMedia, applyEditionArchiveMedia, createCyberArchiveMediaResolver, cyberArchiveMediaPath,
  CYBER_ARCHIVE_MEDIA_POINTER, CYBER_BASE_POINTER, CYBER_SOURCE_RETIREMENT, documentsInStoryPage, EDITION_ARCHIVE, parseCampaignBook, parseCampaignRelease,
  parseCyberArchiveMedia, parseCyberArchiveMediaIndex, parseCyberBaseArt, parseCyberBaseSelection, parseCyberSourceRetirement, parseEditionRelease,
  validCyberArchiveArmorSource, type CampaignRelease, type CyberArchiveArmorSource, type CyberArchiveMedia, type CyberMasterArmorIdentity, type EditionArtFile, type EditionCatalog, type EditionRelease,
} from '../../packages/domain/src/index'
import { image } from './sources'
import { concurrent } from './concurrent'
import { CAMPAIGN_PREFIX, GcsArtStorage, type ArtStorage } from './storage'

type Reader = Pick<ArtStorage, 'read' | 'readMasterIdentity'>
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const json = (bytes: Buffer): unknown => JSON.parse(bytes.toString('utf8'))
const key = (path: string) => CAMPAIGN_PREFIX + path

async function checked(storage: Pick<ArtStorage, 'read'>, file: EditionArtFile) {
  const stored = await storage.read(key(file.path))
  if (!stored || stored.bytes.length !== file.bytes || hash(stored.bytes) !== file.sha256) {
    throw new Error('Archive media payload differs: ' + file.path)
  }
  return stored.bytes
}

async function prepared(storage: Reader, scope: CyberArchiveMedia, path: string, sha256: string, release: EditionRelease | CampaignRelease) {
  const base = parseCyberBaseArt(json(await checked(storage, scope.base)))
  const rules = createCyberArchiveMediaResolver(scope, path, sha256, release, base)
  const replacements = new Map([...rules.values()].flatMap(row => row.current ? [[row.current.path, row.current] as const] : []))
  await concurrent([...replacements.values()], async ref => { await checked(storage, ref) })
  return rules
}

async function verifyMasterArmorIdentity(storage: Reader, actorId: string, pin: CyberMasterArmorIdentity) {
  if (actorId !== String(pin.character) || !storage.readMasterIdentity) throw new Error('Master armor identity differs')
  const source = await storage.readMasterIdentity('manifests/v1/' + pin.version + '.json')
  if (!source || hash(source.bytes) !== pin.manifestSha256) throw new Error('Master identity manifest differs')
  const manifest = json(source.bytes) as { schemaMajor: unknown; version: string; sets: Record<string, string>; files: EditionArtFile[] }
  if (manifest.schemaMajor !== 1 || manifest.version !== pin.version) throw new Error('Master identity release differs')
  async function readSet(name: 'outfits' | 'characters') {
    const path = manifest.sets[name]
    const entries = manifest.files.filter(ref => ref.path === path)
    if (entries.length !== 1 || !path) throw new Error('Master identity set is not pinned')
    const file = await storage.readMasterIdentity!('files/' + path)
    const ref = entries[0]!
    if (!file || file.bytes.length !== ref.bytes || hash(file.bytes) !== ref.sha256) throw new Error('Master identity set differs')
    const set = json(file.bytes) as { set: string; items: { id: number; characterId?: number }[] }
    if (set.set !== name || !Array.isArray(set.items)) throw new Error('Master identity set is invalid')
    return set.items
  }
  const [outfits, characters] = await Promise.all([readSet('outfits'), readSet('characters')])
  const exact = outfits.filter(row => row.id === pin.speaker)
  if (exact.length !== 1 || exact[0]?.characterId !== pin.character ||
      characters.filter(row => row.id === pin.character).length !== 1) throw new Error('Archived outfit does not belong to the approved master character')
}

async function approvedRankedArmor(storage: Reader, actorId: string, source: CyberArchiveArmorSource) {
  if (!validCyberArchiveArmorSource(source)) throw new Error('Invalid approved Ranked armor receipt')
  if (source.master) await verifyMasterArmorIdentity(storage, actorId, source.master)
  const catalog = await storage.read(source.catalog)
  if (!catalog || catalog.generation !== source.generation) throw new Error('Ranked armor approval generation differs')
  const data = json(catalog.bytes) as { schemaVersion: unknown; kind: unknown; assets?: Record<string, unknown>[] }
  const dataPath = source.path.slice('character-art/'.length)
  const hits = data.assets?.filter(row => row.actorId === actorId && row.path === dataPath)
  const hit = hits?.[0]
  const { file } = source
  if (data.schemaVersion !== 1 || data.kind !== 'uma-art-catalog' || hits?.length !== 1 || !hit ||
      hit.sha256 !== file.sha256 || hit.bytes !== file.bytes || hit.width !== file.width || hit.height !== file.height) {
    throw new Error('Ranked armor actor and exact source bytes are not in the approved catalog')
  }
  const media = await storage.read(source.path)
  if (!media || (await image(file.path, media.bytes, { ...file })).extension !== '.png') {
    throw new Error('Ranked armor source is missing or is not its approved PNG')
  }
  return media.bytes
}

export async function stageCyberArchiveArmor(storage: ArtStorage, actorId: string, source: CyberArchiveArmorSource) {
  const bytes = await approvedRankedArmor(storage, actorId, source)
  if (!await storage.read(key(source.file.path))) await storage.put(key(source.file.path), bytes, '0', true)
  await checked(storage, source.file)
  return source.file
}

/** Existing archives retain their original declarations, with replacement bytes checked before omission. */
export async function readHostedArchiveMedia(storage: Reader, archive: string, sha256: string, release: EditionRelease | CampaignRelease) {
  const current = await storage.read(key(CYBER_ARCHIVE_MEDIA_POINTER))
  const pin = current && parseCyberArchiveMediaIndex(json(current.bytes)).archives[sha256]
  return pin ? prepared(storage, parseCyberArchiveMedia(json(await checked(storage, pin))), archive, sha256, release) : undefined
}

export async function getEditionDocuments(storage: Pick<ArtStorage, 'read'>, release: EditionRelease) {
  const result: Record<string, unknown> = Object.create(null)
  await concurrent(release.pages, async page => {
    const value = json(await checked(storage, page)) as Record<string, unknown>
    for (const [name, doc] of Object.entries(value)) {
      if (Object.hasOwn(result, name)) throw new Error('Duplicate archived Edition document')
      result[name] = doc
    }
  })
  return result
}

export async function getCampaignDocuments(storage: Pick<ArtStorage, 'read'>, release: CampaignRelease) {
  const files: Record<string, unknown> = Object.create(null)
  const base = release.storyPages ? release.files.filter(ref => ref.source === 'campaign.json') : release.files
  await concurrent(base, async ref => { files[ref.source] = json(await checked(storage, ref)) })
  await concurrent(release.storyPages ?? [], async ref => {
    Object.assign(files, documentsInStoryPage(ref, json(await checked(storage, ref))))
  })
  return files
}

function usesImage(value: unknown, ids: ReadonlySet<string>): boolean {
  if (typeof value === 'string') return ids.has(value)
  if (Array.isArray(value)) return value.some(row => usesImage(row, ids))
  return !!value && typeof value === 'object' && Object.entries(value).some(([key, row]) => ids.has(key) || usesImage(row, ids))
}

export async function verifyCyberArchiveMedia(storage: Reader, bytes: Buffer) {
  const scope = parseCyberArchiveMedia(json(bytes))
  const current = await storage.read(key(CYBER_BASE_POINTER))
  if (!current || parseCyberBaseSelection(json(current.bytes)).sha256 !== scope.base.sha256) {
    throw new Error('New archive media scopes must use the current approved Standard Base Art selection')
  }
  const raw = await storage.read(key(scope.archive.path))
  if (!raw || hash(raw.bytes) !== scope.archive.sha256) throw new Error('Archive media source manifest differs')
  const release = scope.archive.path.split('/').at(-1)!.slice(0, -5)
  if (EDITION_ARCHIVE.test(scope.archive.path)) {
    const manifest = parseEditionRelease(json(raw.bytes))
    if (manifest.release !== release) throw new Error('Edition archive media identity differs')
    const rules = await prepared(storage, scope, scope.archive.path, scope.archive.sha256, manifest)
    const files = await getEditionDocuments(storage, manifest)
    const { 'edition-catalog.json': value, 'source-pins.json': _pins, 'edition-source.json': _source, ...story } = files
    if (usesImage(story, new Set([...rules.values()].flatMap(row => [row.old.path, row.old.sha256])))) {
      throw new Error('Archive media scope refers to an authored Edition image')
    }
    applyEditionArchiveMedia(value as EditionCatalog, rules)
  } else {
    const manifest = parseCampaignRelease(json(raw.bytes), scope.archive.path)
    if (manifest.release !== release) throw new Error('Campaign archive media identity differs')
    await concurrent(scope.images, async row => {
      if (row.replacement.kind === 'neutral' && row.replacement.source) {
        await approvedRankedArmor(storage, row.replacement.actorId, row.replacement.source)
      }
    })
    const rules = await prepared(storage, scope, scope.archive.path, scope.archive.sha256, manifest)
    const files = await getCampaignDocuments(storage, manifest)
    const assets = new Map(manifest.assets.map(file => [file.id, file]))
    const ids = new Set(manifest.assets.filter(file => rules.has(file.path)).map(file => file.id))
    const direct = new Set([...ids, ...[...rules.values()].flatMap(row => [row.old.path, row.old.sha256])])
    const { assets: _assets, ...config } = files['campaign.json'] as Record<string, unknown>
    const { wardrobe: value, art: _art, portraitFaces: _faces, ...other } = config
    const { 'campaign.json': _config, ...story } = files
    const unused = new Set([...rules.values()].flatMap(row => row.unusedAliases ?? []))
    if (unused.size && (usesImage(config, unused) || usesImage(story, unused))) {
      throw new Error('A retired archive alias still has a configuration or authored reference')
    }
    const wardrobe = value as { members?: Record<string, unknown>[]; scenes?: unknown; crops?: unknown } | undefined
    const otherWardrobe = (wardrobe?.members ?? []).map(({ looks: _looks, ...row }) => row)
    if (usesImage(other, direct) || usesImage(otherWardrobe, direct) || usesImage(story, direct)) {
      throw new Error('Archive media scope refers to another required campaign consumer')
    }
    applyCampaignArchiveMedia(parseCampaignBook(files, manifest.campaign), assets, rules)
  }
  return { archive: scope.archive, sha256: hash(bytes), images: scope.images.length, baseArt: scope.base.release }
}

export async function selectCyberArchiveMediaBatch(storage: ArtStorage, scopes: readonly Buffer[], expected: string) {
  if (!/^\d+$/.test(expected) || !scopes.length) throw new Error('Expected archive media scopes and the current generation')
  const pointer = key(CYBER_ARCHIVE_MEDIA_POINTER)
  const current = await storage.read(pointer)
  if ((current?.generation ?? '0') !== expected) throw new Error('Archive media generation changed')
  const index = current ? parseCyberArchiveMediaIndex(json(current.bytes)) : { schemaVersion: 1 as const, archives: {} as Record<string, EditionArtFile> }
  const baseBefore = await storage.read(key(CYBER_BASE_POINTER))
  const indexEntries = new Map<string, { bytes: Buffer; pin: EditionArtFile }>()
  const results: Awaited<ReturnType<typeof verifyCyberArchiveMedia>>[] = []
  for (const bytes of scopes) {
    const result = await verifyCyberArchiveMedia(storage, bytes)
    if (indexEntries.has(result.archive.sha256)) throw new Error('Duplicate archive in archive media batch')
    const oldPin = index.archives[result.archive.sha256]
    if (oldPin && oldPin.sha256 !== result.sha256) {
      const previous = parseCyberArchiveMedia(json(await checked(storage, oldPin)))
      const next = parseCyberArchiveMedia(json(bytes))
      const images = new Map(next.images.map(image => [image.original.path, image]))
      if (previous.archive.path !== next.archive.path || previous.archive.sha256 !== next.archive.sha256 ||
          previous.images.some(image => JSON.stringify(image) !== JSON.stringify(images.get(image.original.path)))) {
        throw new Error('Archive media updates must retain all previously selected bindings')
      }
    }
    indexEntries.set(result.archive.sha256, { bytes, pin: { path: cyberArchiveMediaPath(result.sha256), sha256: result.sha256, bytes: bytes.length } })
    results.push(result)
  }
  let changed = false
  for (const [archiveSha, { bytes, pin }] of indexEntries) {
    if (index.archives[archiveSha]?.sha256 !== pin.sha256) {
      if (!await storage.read(key(pin.path))) await storage.put(key(pin.path), bytes, '0', true)
      index.archives[archiveSha] = pin
      changed = true
    }
    await checked(storage, pin)
  }
  const baseAfter = await storage.read(key(CYBER_BASE_POINTER))
  if (!baseBefore || !baseAfter || baseBefore.generation !== baseAfter.generation || !baseBefore.bytes.equals(baseAfter.bytes)) {
    throw new Error('Standard Base Art selection changed during archive media verification')
  }
  if (changed) await storage.put(pointer, Buffer.from(JSON.stringify(index)), expected)
  const selected = await storage.read(pointer)
  const readback = selected && parseCyberArchiveMediaIndex(json(selected.bytes))
  if (!selected || !readback || results.some(row => readback.archives[row.archive.sha256]?.sha256 !== row.sha256)) {
    throw new Error('Archive media selection readback differs')
  }
  return { scopes: results, generation: selected.generation }
}

export async function selectCyberArchiveMedia(storage: ArtStorage, bytes: Buffer, expected: string) {
  const result = await selectCyberArchiveMediaBatch(storage, [bytes], expected)
  return { ...result.scopes[0]!, generation: result.generation }
}

export async function selectCyberSourceRetirement(storage: ArtStorage, bytes: Buffer, expected: string) {
  if (!/^\d+$/.test(expected)) throw new Error('Expected the current Cyberpunk source retirement generation')
  const approved = parseCyberSourceRetirement(json(bytes))
  if (!approved.size) throw new Error('Cyberpunk source retirement has no approved pins')
  const pointer = key(CYBER_SOURCE_RETIREMENT)
  const current = await storage.read(pointer)
  if ((current?.generation ?? '0') !== expected) throw new Error('Cyberpunk source retirement generation changed')
  if (current) {
    for (const [path, pin] of parseCyberSourceRetirement(json(current.bytes))) {
      const next = approved.get(path)
      if (!next || next.sha256 !== pin.sha256 || next.bytes !== pin.bytes) {
        throw new Error('Previously retired source pins must remain withdrawn')
      }
    }
  }
  if (!current?.bytes.equals(bytes)) await storage.put(pointer, bytes, expected)
  const selected = await storage.read(pointer)
  if (!selected?.bytes.equals(bytes)) throw new Error('Cyberpunk source retirement readback differs')
  return { sha256: hash(bytes), sources: approved.size, generation: selected.generation }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [mode, path, expected, ...extra] = process.argv.slice(2)
  async function run() {
    const storage = new GcsArtStorage()
    if (mode === 'source-selection' && !path) {
      const file = await storage.read(key(CYBER_SOURCE_RETIREMENT))
      return { sha256: file && hash(file.bytes), sources: file ? parseCyberSourceRetirement(json(file.bytes)).size : 0, generation: file?.generation ?? '0' }
    }
    if (mode === 'selection' && path && !expected) {
      const file = await storage.read(key(CYBER_ARCHIVE_MEDIA_POINTER))
      const pin = file && parseCyberArchiveMediaIndex(json(file.bytes)).archives[path]
      return { scope: pin ?? null, generation: file?.generation ?? '0' }
    }
    if (!path || extra.length) throw new Error('Use selection <archive-sha256>, verify <file> select <file> <expected-generation>, or select-batch <directory> <expected-generation>')
    if (mode === 'select-batch' && expected) {
      const names = (await readdir(path)).filter(name => /^[a-f0-9]{64}\.json$/.test(name)).sort()
      return selectCyberArchiveMediaBatch(storage, await Promise.all(names.map(name => readFile(join(path, name)))), expected)
    }
    const bytes = await readFile(path)
    if (mode === 'stage-archive-armor' && !expected) {
      const payload = json(bytes) as { actorId: string; source: CyberArchiveArmorSource }
      return stageCyberArchiveArmor(storage, payload.actorId, payload.source)
    }
    if (mode === 'select-source-retirement' && expected) return selectCyberSourceRetirement(storage, bytes, expected)
    if (mode === 'verify' && !expected) return verifyCyberArchiveMedia(storage, bytes)
    if (mode === 'select' && expected) return selectCyberArchiveMedia(storage, bytes, expected)
    throw new Error('Invalid Cyberpunk archive media command')
  }
  void run().then(value => console.log(JSON.stringify(value)), (error: Error) => { console.error(error.message); process.exitCode = 1 })
}
