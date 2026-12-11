import { editionArchiveRequest, EDITION_POINTER, parseEditionRelease, parsePack, type EditionCatalog, type EditionRelease, type StoryPack } from '@cyber/domain'
import { CONTENT } from '../content/client'

export interface LoadedEdition { release: EditionRelease; catalog: EditionCatalog; story: StoryPack }

const decode = (bytes: Uint8Array): unknown => JSON.parse(new TextDecoder().decode(bytes))

async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function loadEdition(pinned?: string): Promise<LoadedEdition> {
  const path = pinned ? editionArchiveRequest(pinned, await sha256(new TextEncoder().encode(pinned))) : EDITION_POINTER
  const release = parseEditionRelease(decode(await CONTENT.pack(path)))
  if (pinned && release.release !== pinned) throw new Error('Edition archive does not match the saved chapter')
  const entries: Record<string, unknown> = Object.create(null)
  // Fetch the private pages in batches so a full Story drop does not start every request at once.
  for (let i = 0; i < release.pages.length; i += 5) {
    const pages = await Promise.all(release.pages.slice(i, i + 5).map(async ref => {
      const bytes = new Uint8Array(await CONTENT.pack(ref.path))
      if (bytes.length !== ref.bytes || await sha256(bytes) !== ref.sha256) throw new Error('Edition page failed verification')
      const body = decode(bytes)
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Edition page is unreadable')
      return Object.entries(body)
    }))
    for (const page of pages) for (const [name, body] of page) {
      if (Object.hasOwn(entries, name)) throw new Error('Duplicate edition document')
      entries[name] = body
    }
  }
  const catalog = entries['edition-catalog.json'] as EditionCatalog | undefined
  if (catalog?.schemaVersion !== 1 || catalog.parties.length !== 50 || catalog.pairs.length !== 25 ||
      catalog.chapters.length !== 1420 || catalog.enemies.length !== 90) throw new Error('Edition catalog is incomplete')
  delete entries['edition-catalog.json']
  delete entries['source-pins.json']
  const { pack, errors } = parsePack(entries)
  if (!pack || errors.length) throw new Error('Edition story failed validation')
  return { release, catalog, story: pack }
}
