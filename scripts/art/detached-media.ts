import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { retiredCyberBaseLook } from '../../packages/domain/src/cyberpunk-base-art'
import { CAMPAIGN_RELEASE_PATH, parseCampaignRelease, type CampaignRelease } from '../../packages/domain/src/story/campaign'
import { concurrent } from './concurrent'
import { CAMPAIGN_PREFIX, GcsArtStorage, type ArtStorage } from './storage'

export const CAMPAIGN_DETACHED_MEDIA = 'campaign/detached-media.json'
const selection = CAMPAIGN_PREFIX + CAMPAIGN_DETACHED_MEDIA
const imagePath = /^campaign\/files\/pack\.([a-f0-9]{64})\.(png|webp)$/
const digest = /^[a-f0-9]{64}$/
const hash = (body: Uint8Array) => createHash('sha256').update(body).digest('hex')

interface RetiredImage { path: string; sha256: string; bytes: number }
interface ArchivedImages { path: string; sha256: string; images: string[] }
interface DetachedMedia {
  files: Map<string, RetiredImage>
  archives: Map<string, ArchivedImages>
}

function parseSidecar(bytes: Buffer): DetachedMedia {
  const value = JSON.parse(bytes.toString('utf8')) as {
    schemaVersion?: number; kind?: string; files?: RetiredImage[]; archives?: ArchivedImages[]
  } | null
  const files = new Map<string, RetiredImage>(), archives = new Map<string, ArchivedImages>()
  if (value?.schemaVersion !== 2 || value.kind !== 'retired-helmet-only' || !Array.isArray(value.files) ||
      !value.files.length || value.files.length > 257 || !Array.isArray(value.archives) ||
      !value.archives.length || value.archives.length > 100) {
    throw new Error('Expected an exact logical helmet detachment sidecar')
  }
  for (const file of value.files) {
    if (!file || typeof file.path !== 'string' || typeof file.sha256 !== 'string' || imagePath.exec(file.path)?.[1] !== file.sha256 ||
        !Number.isSafeInteger(file.bytes) || file.bytes <= 0 || file.bytes > 20 * 1024 * 1024 || files.has(file.path)) {
      throw new Error('Invalid detached image pin')
    }
    files.set(file.path, file)
  }
  const used = new Set<string>()
  for (const archive of value.archives) {
    if (!archive || typeof archive.path !== 'string' || !CAMPAIGN_RELEASE_PATH.test(archive.path) ||
        typeof archive.sha256 !== 'string' || !digest.test(archive.sha256) || archives.has(archive.path) ||
        !Array.isArray(archive.images) || !archive.images.length || new Set(archive.images).size !== archive.images.length ||
        archive.images.some(path => !files.has(path))) {
      throw new Error('Invalid detached archive pin')
    }
    for (const path of archive.images) used.add(path)
    archives.set(archive.path, archive)
  }
  if (used.size !== files.size) throw new Error('Detached image has no approved archive')
  return { files, archives }
}

function strings(value: unknown, result = new Set<string>()) {
  if (typeof value === 'string') result.add(value)
  else if (Array.isArray(value)) value.forEach(item => strings(item, result))
  else if (value && typeof value === 'object') Object.entries(value).forEach(([key, item]) => {
    result.add(key)
    strings(item, result)
  })
  return result
}

export function retiredWardrobeAssets(bytes: Uint8Array) {
  const { assets: _assets, wardrobe, ...book } = JSON.parse(new TextDecoder().decode(bytes)) as {
    assets: unknown
    wardrobe?: {
      members: Array<{ default?: string; looks: Record<string, { asset: string; dialogue?: string; profile?: string; portrait?: string }> }>
      crops?: Array<{ base: string; dialogue: { asset: string }; profile: { asset: string } }>
    }
    [key: string]: unknown
  }
  const retired = new Set<string>()
  const live = strings(book)
  if (!wardrobe) return { retired, live }
  const members = wardrobe.members.map(member => ({ ...member, looks: Object.fromEntries(Object.entries(member.looks).filter(([role, image]) => {
    if (!retiredCyberBaseLook(role) || role === member.default) return true
    for (const id of [image.asset, image.dialogue, image.profile, image.portrait]) if (id) retired.add(id)
    return false
  })) }))
  strings({ ...wardrobe, members, crops: [] }, live)
  for (const crop of wardrobe.crops ?? []) {
    const ids = [crop.base, crop.dialogue.asset, crop.profile.asset]
    if (ids.some(id => !retired.has(id) || live.has(id))) strings(crop, live)
  }
  for (const id of live) retired.delete(id)
  return { retired, live }
}

async function verifyArchive(storage: Pick<ArtStorage, 'read'>, sidecar: DetachedMedia, path: string,
  original: Buffer, manifest: CampaignRelease) {
  const scope = sidecar.archives.get(path)
  const targets = manifest.assets.filter(asset => sidecar.files.has(asset.path))
  if (!scope && !targets.length) return new Set<string>()
  if (!scope || hash(original) !== scope.sha256 || manifest.release !== path.split('/').at(-1)?.slice(0, -5)) {
    throw new Error('Detached archive fingerprint differs')
  }
  const allowed = new Set(scope.images)
  if (new Set(targets.map(ref => ref.path)).size !== allowed.size ||
      targets.some(ref => !allowed.has(ref.path) || ref.sha256 !== sidecar.files.get(ref.path)?.sha256 ||
        ref.bytes !== sidecar.files.get(ref.path)?.bytes)) {
    throw new Error('Detached asset is absent from the exact archived manifest or has a different pin')
  }
  const required = [...manifest.files, ...manifest.storyPages ?? [],
    ...(manifest.combatSprites ?? []).flatMap(row => [row.manifest, row.placements, ...row.pages])]
  if (required.some(file => allowed.has(file.path))) throw new Error('Detached path also binds a required payload')
  const config = manifest.files.find(row => row.source === 'campaign.json')!
  const current = await storage.read(CAMPAIGN_PREFIX + config.path)
  if (!current || current.bytes.length !== config.bytes || hash(current.bytes) !== config.sha256) {
    throw new Error('Detached archive campaign config differs')
  }
  const { retired, live } = retiredWardrobeAssets(current.bytes)
  if (targets.some(ref => !retired.has(ref.id) || live.has(ref.path) || live.has(ref.sha256))) {
    throw new Error('Detached image has a surviving or unverified wardrobe binding')
  }
  return allowed
}

/** Required asset and Story validation still uses the original manifest. Only verified retired image rows are optional. */
export async function campaignArchiveDetachment(storage: Pick<ArtStorage, 'read'>, path: string, original: Buffer) {
  const sidecar = await storage.read(selection)
  if (!sidecar) return new Set<string>()
  const manifest = parseCampaignRelease(JSON.parse(original.toString('utf8')), path)
  return verifyArchive(storage, parseSidecar(sidecar.bytes), path, original, manifest)
}

export async function verifyDetachedCampaignArchive(storage: Pick<ArtStorage, 'read'>, bytes: Buffer) {
  const sidecar = parseSidecar(bytes)
  let bindings = 0
  const read = storage.read.bind(storage)
  const configCache = new Map<string, ReturnType<typeof read>>()
  const distinctConfigs = { read: (path: string) => {
    const previous = configCache.get(path)
    if (previous) return previous
    const pending = read(path)
    configCache.set(path, pending)
    return pending
  } }
  await concurrent([...sidecar.archives], async ([path]) => {
    const archived = await storage.read(CAMPAIGN_PREFIX + path)
    if (!archived) throw new Error('Detached immutable archive is missing')
    const manifest = parseCampaignRelease(JSON.parse(archived.bytes.toString('utf8')), path)
    const detached = await verifyArchive(distinctConfigs, sidecar, path, archived.bytes, manifest)
    bindings += detached.size
  })
  return { sha256: hash(bytes), images: sidecar.files.size, archives: sidecar.archives.size, bindings }
}

export async function selectDetachedCampaignArchive(storage: ArtStorage, bytes: Buffer, expected: string) {
  if (!/^\d+$/.test(expected)) throw new Error('Expected the prior sidecar generation')
  const current = await storage.read(selection)
  if ((current?.generation ?? '0') !== expected) throw new Error('Detached media sidecar generation changed')
  if (current && !current.bytes.equals(bytes)) throw new Error('Preserve the existing detached media sidecar')
  const verified = await verifyDetachedCampaignArchive(storage, bytes)
  if (!current) await storage.put(selection, bytes, expected)
  const selected = await storage.read(selection)
  if (!selected?.bytes.equals(bytes)) throw new Error('Detached media sidecar readback differs')
  return { ...verified, generation: selected.generation }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [action, filename, expected, ...extra] = process.argv.slice(2)
  async function run() {
    const storage = new GcsArtStorage()
    if (action === 'selection' && !filename) {
      const present = await storage.read(selection)
      return present ? { sha256: hash(present.bytes), generation: present.generation } : { generation: '0' }
    }
    if (!filename || extra.length) throw new Error('Use selection, verify <sidecar.json>, or select <sidecar.json> <generation>')
    const bytes = await readFile(filename)
    if (action === 'verify' && !expected) return verifyDetachedCampaignArchive(storage, bytes)
    if (action === 'select' && expected) return selectDetachedCampaignArchive(storage, bytes, expected)
    throw new Error('Invalid detached campaign archive command')
  }
  void run().then(value => console.log(JSON.stringify(value)), (error: Error) => { console.error(error.message); process.exitCode = 1 })
}
