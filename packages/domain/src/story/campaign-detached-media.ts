import { CAMPAIGN_RELEASE_PATH } from './campaign'

export const CAMPAIGN_DETACHED_MEDIA = 'campaign/detached-media.json'
const campaignImage = /^campaign\/files\/pack\.([a-f0-9]{64})\.(png|webp)$/
const digest = /^[a-f0-9]{64}$/

export interface DetachedCampaignFile {
  path: string
  sha256: string
  bytes: number
  asset: string
  archive: { path: string; sha256: string }
}

export function coldCampaignImagePath(path: string) {
  return campaignImage.test(path) ? path.replace('/files/', '/cold-media/') : undefined
}

export function parseDetachedCampaignMedia(bytes: Uint8Array): Map<string, DetachedCampaignFile> | undefined {
  const source = parse(bytes) as { schemaVersion?: number; kind?: string; files?: DetachedCampaignFile[] } | null
  if (source?.schemaVersion !== 1 || source.kind !== 'retired-helmet-only' || !Array.isArray(source.files) || source.files.length > 257) return
  const files = new Map<string, DetachedCampaignFile>()
  for (const file of source.files) {
    if (!file || typeof file.path !== 'string' || typeof file.sha256 !== 'string' || campaignImage.exec(file.path)?.[1] !== file.sha256 || !Number.isSafeInteger(file.bytes) || file.bytes <= 0 ||
      file.bytes > 20 * 1024 * 1024 || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(file.asset) || !file.archive ||
      typeof file.archive.path !== 'string' || !CAMPAIGN_RELEASE_PATH.test(file.archive.path) ||
      typeof file.archive.sha256 !== 'string' || !digest.test(file.archive.sha256) || files.has(file.path)) return
    files.set(file.path, file)
  }
  return files
}

function parse(bytes: Uint8Array): unknown {
  try { return JSON.parse(new TextDecoder().decode(bytes)) }
  catch { return null }
}

/** Hot files are served as before. A cold copy is eligible only through an exact retired-media and archive binding. */
export async function readDetachedCampaignFile<T>(path: string, read: (path: string) => Promise<T | null>,
  bytesOf: (file: T) => Uint8Array, hash: (bytes: Uint8Array) => string): Promise<T | null> {
  const hot = await read(path)
  if (hot) return hot
  const coldPath = coldCampaignImagePath(path)
  if (!coldPath) return null
  const index = await read(CAMPAIGN_DETACHED_MEDIA)
  const pin = index && parseDetachedCampaignMedia(bytesOf(index))?.get(path)
  if (!pin) return null
  const storedArchive = await read(pin.archive.path)
  if (!storedArchive || hash(bytesOf(storedArchive)) !== pin.archive.sha256) return null
  const archive = parse(bytesOf(storedArchive)) as {
    schemaVersion?: number; release?: string; assets?: Array<{ id?: string; path?: string; sha256?: string; bytes?: number }>
  } | null
  if (archive?.schemaVersion !== 1 || archive.release !== pin.archive.path.split('/').at(-1)?.slice(0, -5) ||
      !Array.isArray(archive.assets) || !archive.assets.some(asset => asset?.id === pin.asset &&
        asset.path === path && asset.sha256 === pin.sha256 && asset.bytes === pin.bytes)) return null
  const cold = await read(coldPath)
  if (!cold) return null
  const body = bytesOf(cold)
  return body.length === pin.bytes && hash(body) === pin.sha256 ? cold : null
}
