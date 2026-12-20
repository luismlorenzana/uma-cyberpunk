import { createCyberArchiveMediaResolver, CYBER_ARCHIVE_MEDIA_POINTER, parseCyberArchiveMedia, parseCyberArchiveMediaIndex, parseCyberBaseArt,
  CYBER_DERIVED_MEDIA_POINTER, parseCyberDerivedMedia, type CampaignRelease, type EditionRelease } from '@cyber/domain'
import { contentProblem } from '@luismlorenzana/uma-kit/content'
import type { CONTENT } from './client'

const decode = (value: Uint8Array) => JSON.parse(new TextDecoder().decode(value)) as unknown

export async function archiveMediaFingerprint(bytes: Uint8Array) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from(bytes)))
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
}

/** Read the separately published presentation scope. Saves and cached Story keep their archive identity. */
export async function loadArchiveMedia(content: Pick<typeof CONTENT, 'pack'>, archive: string, sha256: string,
  release: CampaignRelease | EditionRelease) {
  let raw: Uint8Array
  try { raw = await content.pack(CYBER_ARCHIVE_MEDIA_POINTER) }
  catch (error) {
    if (error instanceof Error && 'status' in error && error.status === 404 || contentProblem(error) === 'offline') return
    throw error
  }
  const selection = parseCyberArchiveMediaIndex(decode(raw)).archives[sha256]
  if (!selection) return
  const scope = parseCyberArchiveMedia(decode(await content.pack(selection.path, selection)))
  const base = parseCyberBaseArt(decode(await content.pack(scope.base.path, scope.base)))
  return createCyberArchiveMediaResolver(scope, archive, sha256, release, base)
}

const derivedCache = 'cyber.derived-media.v1'

/** A last verified retirement policy can still suppress old media during an offline resume. */
export async function loadDerivedMediaPolicy(content: Pick<typeof CONTENT, 'pack'>) {
  let policy: ReturnType<typeof parseCyberDerivedMedia>
  try {
    policy = parseCyberDerivedMedia(decode(await content.pack(CYBER_DERIVED_MEDIA_POINTER)))
    try { localStorage.setItem(derivedCache, JSON.stringify(policy)) } catch { /* Storage is optional. */ }
  } catch (error) {
    if (contentProblem(error) === 'missing') return
    if (contentProblem(error) !== 'offline') throw error
    try {
      const cached = localStorage.getItem(derivedCache)
      if (!cached) return
      policy = parseCyberDerivedMedia(JSON.parse(cached))
    } catch { return }
  }
  return policy
}

export async function loadDerivedMedia(content: Pick<typeof CONTENT, 'pack'>) {
  const policy = await loadDerivedMediaPolicy(content)
  if (!policy) return
  const base = await content.pack(policy.base.path, policy.base).then(bytes => parseCyberBaseArt(decode(bytes)), error => {
    if (contentProblem(error) !== 'offline') throw error
    return { schemaVersion: 1 as const, rankerRevision: 0, actors: [] } // Native portraits remain available offline.
  })
  return { retired: policy, base }
}
