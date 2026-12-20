import {
  campaignPreviewIndex, campaignReleasePath, documentsInStoryPage, parseCampaignBook, parseCampaignRelease, requireCampaignIdentity,
  type CyberBaseArt, type CampaignBook, type CampaignIdentity, type CampaignRelease, type CampaignReleaseFile,
} from '@cyber/domain'
import { fourActLocations } from './four-act-locations'
import { loadCyberBaseArt } from '../content/base-art'
import { CONTENT } from '../content/client'
import { readCampaignPointer, writeCampaignPointer } from '../save/db'

const decode = (data: Uint8Array): unknown => JSON.parse(new TextDecoder().decode(data))

export interface LoadedCampaign {
  book: CampaignBook
  release: CampaignRelease
  assets: ReadonlyMap<string, CampaignReleaseFile>
  baseArt?: CyberBaseArt
}

const storageKeyFor = (owner: string, identity: CampaignIdentity) => {
  const key = { current: 'cyber-campaign-release', pilot: 'cyber-pilot-release', 'four-act': 'cyber-four-act-release' }[identity]
  return `${key}:${owner}`
}

export async function loadDeviceCampaign(owner: string, identity: CampaignIdentity, pinned?: string,
  content: Pick<typeof CONTENT, 'pack'> = CONTENT): Promise<LoadedCampaign | null> {
  const saved = await readCachedRelease(storageKeyFor(owner, identity))
  if (!saved || (pinned && saved.release !== pinned)) return null
  return loadRelease(content, requireCampaignIdentity(saved, identity), identity)
}

export function accessDenied(error: unknown): boolean {
  return error instanceof Error && 'status' in error && (error.status === 401 || error.status === 403)
}

/** Refresh the selected release. Resume uses its pinned archive when the current selection differs. */
export async function loadCampaign(content: Pick<typeof CONTENT, 'pack'> = CONTENT, owner?: string, identity: CampaignIdentity = 'current', pinned?: string,
  device?: Promise<LoadedCampaign | null>): Promise<LoadedCampaign> {
  const storageKey = owner ? storageKeyFor(owner, identity) : undefined
  const index = campaignPreviewIndex(identity)
  try {
    let release = requireCampaignIdentity(parseCampaignRelease(decode(await content.pack(index)), index), identity)
    if (pinned && release.release !== pinned) {
      const path = campaignReleasePath(pinned, identity)
      release = requireCampaignIdentity(parseCampaignRelease(decode(await content.pack(path)), path), identity)
      if (release.release !== pinned) throw new Error('The saved scene release does not match its archive')
    }
    const prior = storageKey && device ? await readCachedRelease(storageKey) : undefined
    const cached = prior?.release === release.release ? await device : null
    const loaded = cached?.release.release === release.release ? cached : await loadRelease(content, release, identity)
    if (storageKey && !pinned && prior?.release !== release.release && !await writeCampaignPointer(storageKey, release)) {
      try { localStorage.setItem(storageKey, JSON.stringify(release)) } catch { /* The current session can still play. */ }
    }
    const baseArt = identity === 'four-act' && !pinned && content === CONTENT ? await loadCyberBaseArt(content) : undefined
    return baseArt ? { ...loaded, baseArt } : loaded
  } catch (error) {
    if (!storageKey || !interrupted(error)) throw error
    const cached = await device
    if (cached && (!pinned || cached.release.release === pinned)) return cached
    const saved = await readCachedRelease(storageKey)
    if (!saved || pinned && saved.release !== pinned) throw error
    return loadRelease(content, requireCampaignIdentity(saved, identity), identity)
  }
}

function interrupted(error: unknown): boolean {
  if (error instanceof Error && 'status' in error) {
    const { status } = error
    return status === null || (typeof status === 'number' && status >= 500)
  }
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

async function readCachedRelease(key: string): Promise<CampaignRelease | undefined> {
  try {
    const device = await readCampaignPointer(key)
    if (device) return parseCampaignRelease(device)
    const saved = localStorage.getItem(key)
    return saved ? parseCampaignRelease(JSON.parse(saved)) : undefined
  } catch {
    return undefined
  }
}

async function loadRelease(content: Pick<typeof CONTENT, 'pack'>, release: CampaignRelease, identity: CampaignIdentity): Promise<LoadedCampaign> {
  const fetchDocument = async (ref: CampaignReleaseFile) => decode(await content.pack(ref.path, ref))
  const read = async (refs: CampaignRelease['files']) => Object.fromEntries(await Promise.all(
    refs.map(async ref => [ref.source, await fetchDocument(ref)] as const)))
  const files = release.storyPages
    ? Object.assign(await read(release.files.filter(ref => ref.source === 'campaign.json')), ...await Promise.all(
      release.storyPages.map(async page => documentsInStoryPage(page, await fetchDocument(page)))))
    : await read(release.files)
  const book = parseCampaignBook(files, identity)
  const assets = new Map(release.assets.map((asset) => [asset.id, asset]))
  for (const { id, file } of book.assets) {
    const ref = assets.get(id)
    if (!ref || !ref.path.endsWith(file.endsWith('.png') ? '.png' : '.webp')) {
      throw new Error(`campaign.json: assets: ${id} is missing or has a different format in the release`)
    }
  }
  return { book: fourActLocations(book, assets), release, assets }
}

export async function campaignImage(ref: CampaignReleaseFile): Promise<string> {
  const data = await CONTENT.pack(ref.path, ref)
  return URL.createObjectURL(new Blob([Uint8Array.from(data)], { type: ref.path.endsWith('.png') ? 'image/png' : 'image/webp' }))
}
