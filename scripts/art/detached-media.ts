import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  CAMPAIGN_DETACHED_MEDIA, coldCampaignImagePath, parseDetachedCampaignMedia, readDetachedCampaignFile,
} from '../../packages/domain/src/story/campaign-detached-media'
import { retiredCyberBaseLook } from '../../packages/domain/src/cyberpunk-base-art'
import { parseCampaignRelease } from '../../packages/domain/src/story/campaign'
import { concurrent } from './concurrent'
import { immutable } from './publish'
import { CAMPAIGN_PREFIX, GcsArtStorage, type ArtStorage } from './storage'

const hash = (body: Uint8Array) => createHash('sha256').update(body).digest('hex')
const sidecar = CAMPAIGN_PREFIX + CAMPAIGN_DETACHED_MEDIA

function strings(value: unknown, result = new Set<string>()) {
  if (typeof value === 'string') result.add(value)
  else if (Array.isArray(value)) value.forEach(item => strings(item, result))
  else if (value && typeof value === 'object') Object.entries(value).forEach(([key, item]) => {
    result.add(key)
    strings(item, result)
  })
  return result
}

function retiredWardrobeAssets(bytes: Uint8Array) {
  const { assets: _assets, wardrobe, ...book } = JSON.parse(new TextDecoder().decode(bytes)) as {
    assets: unknown
    wardrobe?: {
      members: Array<{ default?: string; looks: Record<string, { asset: string; dialogue?: string; profile?: string; portrait?: string }> }>
      crops?: Array<{ base: string; dialogue: { asset: string }; profile: { asset: string } }>
    }
    [key: string]: unknown
  }
  const retired = new Set<string>()
  if (!wardrobe) return retired
  const members = wardrobe.members.map(member => ({ ...member, looks: Object.fromEntries(Object.entries(member.looks).filter(([role, image]) => {
    if (!retiredCyberBaseLook(role) || role === member.default) return true
    for (const id of [image.asset, image.dialogue, image.profile, image.portrait]) if (id) retired.add(id)
    return false
  })) }))
  const live = strings({ ...book, wardrobe: { ...wardrobe, members, crops: [] } })
  for (const crop of wardrobe.crops ?? []) {
    const ids = [crop.base, crop.dialogue.asset, crop.profile.asset]
    if (ids.some(id => !retired.has(id) || live.has(id))) strings(crop, live)
  }
  for (const id of live) retired.delete(id)
  return retired
}

/** Verify the same cold read used by the private game route and rollback, with the hot path hidden. */
export async function verifyDetachedCampaignArchive(storage: Pick<ArtStorage, 'read'>, bytes: Buffer) {
  const entries = parseDetachedCampaignMedia(bytes)
  if (!entries?.size) throw new Error('Expected an exact retired helmet media sidecar')
  const archives = new Map<string, ReturnType<typeof storage.read>>()
  const retired = new Map<string, Promise<Set<string>>>()
  const readArchive = (path: string) => {
    let found = archives.get(path)
    if (!found) {
      found = storage.read(CAMPAIGN_PREFIX + path)
      archives.set(path, found)
    }
    return found
  }
  await concurrent([...entries.values()], async file => {
    const archived = await readArchive(file.archive.path)
    if (!archived || hash(archived.bytes) !== file.archive.sha256) throw new Error('Detached archive fingerprint differs')
    const manifest = parseCampaignRelease(JSON.parse(archived.bytes.toString('utf8')), file.archive.path)
    const config = manifest.files.find(row => row.source === 'campaign.json')!
    let approved = retired.get(config.sha256)
    if (!approved) {
      approved = storage.read(CAMPAIGN_PREFIX + config.path).then(current => {
        if (!current || current.bytes.length !== config.bytes || hash(current.bytes) !== config.sha256) {
          throw new Error('Detached archive campaign config differs')
        }
        return retiredWardrobeAssets(current.bytes)
      })
      retired.set(config.sha256, approved)
    }
    const detached = await approved
    const aliases = manifest.assets.filter(asset => asset.path === file.path)
    if (!aliases.length || aliases.some(asset => !detached.has(asset.id))) {
      throw new Error('Detached image has a surviving or unverified wardrobe binding: ' + file.path)
    }
    const cold = await readDetachedCampaignFile(file.path, async path => {
      if (path === file.path) return null
      if (path === CAMPAIGN_DETACHED_MEDIA) return { bytes, generation: '0' }
      if (path.startsWith('campaign/releases/')) return readArchive(path)
      return storage.read(CAMPAIGN_PREFIX + path)
    }, found => found.bytes, hash)
    if (!cold) throw new Error('Detached campaign image, size, digest or original archive differs: ' + file.path)
  })
  return { sha256: hash(bytes), images: entries.size }
}

export async function stageDetachedCampaignArchive(storage: ArtStorage, bytes: Buffer) {
  const entries = parseDetachedCampaignMedia(bytes)
  if (!entries?.size) throw new Error('Expected an exact retired helmet media sidecar')
  await concurrent([...entries.values()], async file => {
    const hot = await storage.read(CAMPAIGN_PREFIX + file.path)
    if (!hot || hot.bytes.length !== file.bytes || hash(hot.bytes) !== file.sha256) {
      throw new Error('Hot retired campaign image differs from the audited pin: ' + file.path)
    }
    const cold = coldCampaignImagePath(file.path)
    if (!cold) throw new Error('Invalid detached campaign path')
    await immutable(storage, CAMPAIGN_PREFIX + cold, hot.bytes)
  })
  return verifyDetachedCampaignArchive(storage, bytes)
}

export async function selectDetachedCampaignArchive(storage: ArtStorage, bytes: Buffer, expected: string) {
  if (!/^\d+$/.test(expected)) throw new Error('Expected the prior sidecar generation')
  const current = await storage.read(sidecar)
  if ((current?.generation ?? '0') !== expected) throw new Error('Detached media sidecar generation changed')
  if (current && !current.bytes.equals(bytes)) throw new Error('Preserve the existing detached media sidecar')
  const verified = await verifyDetachedCampaignArchive(storage, bytes)
  if (!current) await storage.put(sidecar, bytes, expected)
  const selected = await storage.read(sidecar)
  if (!selected?.bytes.equals(bytes)) throw new Error('Detached media sidecar readback differs')
  return { ...verified, generation: selected.generation }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [action, filename, expected, ...extra] = process.argv.slice(2)
  async function run() {
    const storage = new GcsArtStorage()
    if (action === 'selection' && !filename) {
      const present = await storage.read(sidecar)
      return present ? { sha256: hash(present.bytes), generation: present.generation } : { generation: '0' }
    }
    if (!filename || extra.length) throw new Error('Use selection, stage|verify <sidecar.json>, or select <sidecar.json> <generation>')
    const bytes = await readFile(filename)
    if (action === 'stage' && !expected) return stageDetachedCampaignArchive(storage, bytes)
    if (action === 'verify' && !expected) return verifyDetachedCampaignArchive(storage, bytes)
    if (action === 'select' && expected) return selectDetachedCampaignArchive(storage, bytes, expected)
    throw new Error('Invalid detached campaign archive command')
  }
  void run().then(value => console.log(JSON.stringify(value)), (error: Error) => { console.error(error.message); process.exitCode = 1 })
}
