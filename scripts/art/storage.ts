import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash, randomUUID } from 'node:crypto'

export interface StoredObject { bytes: Buffer; generation: string }
export interface ArtStorage {
  read(path: string): Promise<StoredObject | null>
  readMasterIdentity?(path: string): Promise<StoredObject | null>
  put(path: string, bytes: Buffer, generation: string, immutable?: boolean): Promise<void>
}
export class GenerationConflict extends Error {}
export const ART_BUCKET = 'uma-platform-content'
export const CAMPAIGN_PREFIX = 'campaign/cyberpunk/'
export const SCENE_SPLASH_PREFIX = 'art/universes/cyberpunk/scene-splashes/'
export const COMBAT_SPRITE_PREFIX = 'art/universes/cyberpunk/combat-sprites/'
export const ORIGINAL_ART_PREFIX = 'art/universes/cyberpunk/originals/'
export const SOURCE_PREFIXES = ['art/universes/cyberpunk/', 'enemy-art/cyberpunk/'] as const
// Published art is filed by the five groups. The four older folder names are readable until those copies are cleared.
const standardBase = /^character-art\/uma-cyberpunk\/(?:(?:uma|gen|hsr|wuwa|zzz)\/base-art\/board-index\.json|(?:uma|gen|hsr|wuwa|zzz|human|elf|devil|angel)\/base-art\/index\.json|(?:uma|gen|hsr|wuwa|zzz|human|elf|devil|angel)\/base-art\/images\/[a-z0-9-]+\.[a-f0-9]{16}\.(?:png|webp))$/
const SOURCE_LAYOUT = 'character-art/uma-cyberpunk/source-layout.json'
const sourceKey = /^(?:(?:art\/universes\/cyberpunk\/(?:images|profiles|portraits\/(?:bases|faces))|enemy-art\/cyberpunk\/images)\/([a-z0-9][a-z0-9-]*\.[a-f0-9]{16}\.(?:png|webp))|art\/universes\/cyberpunk\/scene-splashes\/images\/([a-f0-9]{64}\.png))$/
const targetKey = /^character-art\/uma-cyberpunk\/(?:uma|gen|hsr|wuwa|zzz|human|elf|devil|angel)\/(?:base-art|splash-art|expressions|duos|weapons|sprites)\/images\/([a-z0-9][a-z0-9-]*\.[a-f0-9]{16}\.(?:png|webp))$/
const sceneTarget = /^character-art\/uma-cyberpunk\/(?:uma|gen|hsr|wuwa|zzz|human|elf|devil|angel)\/splash-art\/images\/([a-f0-9]{64}\.png)$/
interface SourceRelocation { from: string; to: string; sha256: string; bytes: number }

function readSourceLayout(bytes: Buffer) {
  const value = JSON.parse(bytes.toString('utf8')) as { schemaVersion?: unknown; kind?: unknown; world?: unknown; moves?: unknown } | null
  if (value?.schemaVersion !== 1 || value.kind !== 'uma-art-source-layout' || value.world !== 'uma-cyberpunk' || !Array.isArray(value.moves)) {
    throw new Error('Invalid Cyberpunk art source layout')
  }
  const relocations = new Map<string, SourceRelocation>(), targets = new Set<string>()
  for (const entry of value.moves as Partial<SourceRelocation>[]) {
    const source = typeof entry?.from === 'string' ? sourceKey.exec(entry.from) : null
    const scene = source?.[2]
    const file = source?.[1] ?? scene
    if (!file || typeof entry.from !== 'string' || typeof entry.to !== 'string' || (scene ? sceneTarget : targetKey).exec(entry.to)?.[1] !== file ||
        typeof entry.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256) ||
        (scene ? scene !== entry.sha256 + '.png' : file.split('.')[1] !== entry.sha256.slice(0, 16)) ||
        typeof entry.bytes !== 'number' || !Number.isSafeInteger(entry.bytes) || entry.bytes < 1 ||
        relocations.has(entry.from) || targets.has(entry.to)) {
      throw new Error('Invalid Cyberpunk art relocation')
    }
    relocations.set(entry.from, { from: entry.from, to: entry.to, sha256: entry.sha256, bytes: entry.bytes })
    targets.add(entry.to)
  }
  return relocations
}

export function safeObject(path: string): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(path) || path.split('/').some(s => !s || s === '.' || s === '..')) {
    throw new Error(`Unsafe storage path: ${path}`)
  }
  return path
}

/** Cyberpunk write scopes are selected explicitly for campaign or Platform combat sprites. */
export class GcsArtStorage implements ArtStorage {
  private token: Promise<string> | undefined
  private sourceLayout: Promise<ReturnType<typeof readSourceLayout> | null> | undefined
  constructor(private readonly request: typeof fetch = fetch, private readonly accessToken = async () => {
    const run = promisify(execFile)
    const args = ['auth', 'print-access-token']
    const result = process.platform === 'win32'
      ? await run(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', 'gcloud.cmd auth print-access-token'], { windowsHide: true })
      : await run('gcloud', args)
    const token = result.stdout.trim()
    if (!token || /\s/.test(token)) throw new Error('No Google Cloud access token')
    return token
  }, private readonly writePrefix: typeof CAMPAIGN_PREFIX | typeof COMBAT_SPRITE_PREFIX | typeof SCENE_SPLASH_PREFIX | typeof ORIGINAL_ART_PREFIX = CAMPAIGN_PREFIX) {}

  private async authenticated(url: string, init: RequestInit = {}) {
    const send = async (token: Promise<string>) => {
      const headers = new Headers(init.headers)
      headers.set('Authorization', `Bearer ${await token}`)
      return this.request(url, { ...init, headers, signal: AbortSignal.timeout(60_000) })
    }
    const token = this.token ??= this.accessToken()
    const first = await send(token)
    if (first.status !== 401) return first
    await first.body?.cancel()
    if (this.token === token) this.token = undefined
    return send(this.token ??= this.accessToken())
  }
  async read(path: string): Promise<StoredObject | null> {
    safeObject(path)
    if (!standardBase.test(path) && ![CAMPAIGN_PREFIX, ...SOURCE_PREFIXES].some(prefix => path.startsWith(prefix))) throw new Error('Read outside Cyberpunk content')
    if (sourceKey.test(path)) {
      this.sourceLayout ??= this.readObject(SOURCE_LAYOUT).then(file => file && readSourceLayout(file.bytes))
      const move = (await this.sourceLayout)?.get(path)
      if (move) {
        const file = await this.readObject(move.to) ?? await this.readObject(path) ?? await this.readObject(move.to)
        if (file && (file.bytes.length !== move.bytes || createHash('sha256').update(file.bytes).digest('hex') !== move.sha256)) {
          throw new Error('A relocated Cyberpunk art file failed its approved hash or size')
        }
        return file
      }
    }
    return this.readObject(path)
  }
  async readMasterIdentity(path: string): Promise<StoredObject | null> {
    if (!/^(?:manifests\/v1\/[a-f0-9]{12}\.json|files\/data\/(?:outfits|characters)\.[a-f0-9]{16}\.json)$/.test(path)) {
      throw new Error('Master identity read outside the approved object shapes')
    }
    return this.readObject(path, 'uma-platform-master-data')
  }
  private async readObject(path: string, bucket = ART_BUCKET): Promise<StoredObject | null> {
    const response = await this.authenticated(`https://storage.googleapis.com/storage/v1/b/${bucket}/o/${encodeURIComponent(path)}?alt=media`, {
      cache: 'no-store',
    })
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`Read ${path}: HTTP ${response.status}`)
    const generation = response.headers.get('x-goog-generation')
    if (!generation || !/^\d+$/.test(generation)) throw new Error(`Missing generation for ${path}`)
    return { bytes: Buffer.from(await response.arrayBuffer()), generation }
  }
  async put(path: string, bytes: Buffer, generation: string, immutable = false): Promise<void> {
    safeObject(path)
    if (!path.startsWith(this.writePrefix) || !/^\d+$/.test(generation)) throw new Error('Write outside Cyberpunk scope or missing precondition')
    const boundary = `cyber-${randomUUID()}`
    const metadata = { name: path, cacheControl: immutable ? 'private,max-age=31536000,immutable' : 'private,no-store' }
    const mime = path.endsWith('.png') ? 'image/png' : path.endsWith('.webp') ? 'image/webp' : 'application/json'
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`),
      bytes, Buffer.from(`\r\n--${boundary}--\r\n`),
    ])
    const response = await this.authenticated(`https://storage.googleapis.com/upload/storage/v1/b/${ART_BUCKET}/o?uploadType=multipart&ifGenerationMatch=${generation}`, {
      method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body: Uint8Array.from(body),
    })
    if (response.status === 412) throw new GenerationConflict(`${path} changed; rebuild on the new selection`)
    if (!response.ok) throw new Error(`Write ${path}: HTTP ${response.status}`)
  }
}
