import {
  applyCampaignArchiveMedia, projectCampaignDerivedMedia, campaignArchiveRequest, campaignPreviewIndex, campaignReleasePath, documentsInStoryPage, parseCampaignBook, parseCampaignRelease, requireCampaignIdentity,
  type CampaignBook, type CampaignIdentity, type CampaignRelease, type CampaignReleaseFile,
} from '@cyber/domain'
import { fourActLocations } from './four-act-locations'
import { loadCyberBasePresentation, type CyberBasePresentation } from '../content/base-art'
import { CONTENT } from '../content/client'
import { archiveMediaFingerprint, loadArchiveMedia, loadDerivedMedia } from '../content/archive-media'
import { readCampaignPointer, writeCampaignPointer } from '../save/db'

const decode = (data: Uint8Array): unknown => JSON.parse(new TextDecoder().decode(data))

export interface LoadedCampaign extends CyberBasePresentation {
  book: CampaignBook
  release: CampaignRelease
  assets: ReadonlyMap<string, CampaignReleaseFile>
  manifestSha256?: string
  visualCombatSprites?: CampaignRelease['combatSprites']
  splashFallbacks?: ReadonlySet<string>
}

const storageKeyFor = (owner: string, identity: CampaignIdentity) => {
  const key = { current: 'cyber-campaign-release', pilot: 'cyber-pilot-release', 'four-act': 'cyber-four-act-release' }[identity]
  return `${key}:${owner}`
}

export async function loadDeviceCampaign(owner: string, identity: CampaignIdentity, pinned?: string,
  content: Pick<typeof CONTENT, 'pack'> = CONTENT): Promise<LoadedCampaign | null> {
  const saved = await readCachedRelease(storageKeyFor(owner, identity))
  if (!saved || (pinned && saved.release.release !== pinned)) return null
  return loadRelease(content, requireCampaignIdentity(saved.release, identity), identity, saved.manifestSha256)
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
    let raw = await content.pack(index)
    let release = requireCampaignIdentity(parseCampaignRelease(decode(raw), index), identity)
    const usingSelectedRelease = !pinned || release.release === pinned
    if (!usingSelectedRelease) {
      const path = campaignArchiveRequest(pinned, await archiveMediaFingerprint(new TextEncoder().encode(pinned)), identity)
      raw = await content.pack(path)
      release = requireCampaignIdentity(parseCampaignRelease(decode(raw), path), identity)
      if (release.release !== pinned) throw new Error('The saved scene release does not match its archive')
    }
    const manifestSha256 = await archiveMediaFingerprint(raw)
    const prior = storageKey && device ? await readCachedRelease(storageKey) : undefined
    const cached = prior?.manifestSha256 === manifestSha256 ? await device : null
    const loaded = cached ?? await loadRelease(content, release, identity, manifestSha256)
    const pointer = { release, manifestSha256 }
    if (storageKey && !pinned && prior?.manifestSha256 !== manifestSha256 && !await writeCampaignPointer(storageKey, pointer)) {
      try { localStorage.setItem(storageKey, JSON.stringify(pointer)) } catch { /* The current session can still play. */ }
    }
    const presentation = identity === 'four-act' && usingSelectedRelease && content === CONTENT
      ? await loadCyberBasePresentation(content) : undefined
    return presentation ? { ...loaded, ...presentation } : loaded
  } catch (error) {
    if (!storageKey || !interrupted(error)) throw error
    const cached = await device
    if (cached && (!pinned || cached.release.release === pinned)) return cached
    const saved = await readCachedRelease(storageKey)
    if (!saved || pinned && saved.release.release !== pinned) throw error
    return loadRelease(content, requireCampaignIdentity(saved.release, identity), identity, saved.manifestSha256)
  }
}

function interrupted(error: unknown): boolean {
  if (error instanceof Error && 'status' in error) {
    const { status } = error
    return status === null || (typeof status === 'number' && status >= 500)
  }
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

interface CachedCampaignRelease { release: CampaignRelease; manifestSha256?: string }

async function readCachedRelease(key: string): Promise<CachedCampaignRelease | undefined> {
  try {
    const device = await readCampaignPointer(key)
    const stored = device ?? JSON.parse(localStorage.getItem(key) ?? 'null') as unknown
    if (!stored) return
    if (typeof stored === 'object' && 'manifestSha256' in stored && 'release' in stored && typeof stored.manifestSha256 === 'string' &&
        /^[0-9a-f]{64}$/.test(stored.manifestSha256)) {
      return { release: parseCampaignRelease(stored.release), manifestSha256: stored.manifestSha256 }
    }
    return { release: parseCampaignRelease(stored) }
  } catch {
    return undefined
  }
}

async function loadRelease(content: Pick<typeof CONTENT, 'pack'>, release: CampaignRelease, identity: CampaignIdentity,
  manifestSha256?: string): Promise<LoadedCampaign> {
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
  const [rules, derived] = content === CONTENT ? await Promise.all([
    manifestSha256 ? loadArchiveMedia(content, campaignReleasePath(release.release, identity), manifestSha256, release) : undefined,
    loadDerivedMedia(content),
  ]) : []
  const current = rules ? applyCampaignArchiveMedia(book, assets, rules) : { book, assets }
  const projected = derived ? projectCampaignDerivedMedia(current.book, release, current.assets, derived) : current
  const visualCombatSprites = 'combatSprites' in projected ? projected.combatSprites : release.combatSprites
  const splashFallbacks = 'splashFallbacks' in projected ? projected.splashFallbacks : undefined
  return { book: fourActLocations(projected.book, projected.assets), release, assets: projected.assets, manifestSha256, visualCombatSprites, splashFallbacks }
}

export async function campaignImage(ref: CampaignReleaseFile): Promise<string> {
  const data = await CONTENT.pack(ref.path, ref)
  return URL.createObjectURL(new Blob([Uint8Array.from(data)], { type: ref.path.endsWith('.png') ? 'image/png' : 'image/webp' }))
}
