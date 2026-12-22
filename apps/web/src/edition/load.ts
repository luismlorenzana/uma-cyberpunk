import { CANON_EDITION_GROUPS, applyEditionArchiveMedia, projectEditionDerivedMedia, editionArchive, editionArchiveRequest, editionPresentationFiles, editionRosterShape, EDITION_POINTER, parseEditionRelease, parsePack, type EditionCatalog, type EditionRelease, type StoryPack } from '@cyber/domain'
import { contentProblem } from '@luismlorenzana/uma-kit/content'
import { loadCyberBasePresentation, type CyberBasePresentation } from '../content/base-art'
import { CONTENT } from '../content/client'
import { loadArchiveMedia, loadDerivedMedia } from '../content/archive-media'
import { CANON_ROSTER_PACK, readEditionRoster } from './canon-roster'

export interface LoadedEdition extends CyberBasePresentation { release: EditionRelease; catalog: EditionCatalog; story: StoryPack; manifestSha256?: string }

const decode = (bytes: Uint8Array): unknown => JSON.parse(new TextDecoder().decode(bytes))

async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function loadEdition(pinned?: string, uid?: string): Promise<LoadedEdition> {
  const path = pinned ? editionArchiveRequest(pinned, await sha256(new TextEncoder().encode(pinned))) : EDITION_POINTER
  const pointerKey = uid ? `cyber.edition.pointer.${uid}.${pinned ?? 'selected'}` : undefined
  let manifest: string
  try { manifest = new TextDecoder().decode(await CONTENT.pack(path)) }
  catch (error) {
    if (!pointerKey || contentProblem(error) !== 'offline') throw error
    const cached = localStorage.getItem(pointerKey)
    if (!cached) throw error
    manifest = cached
  }
  const release = parseEditionRelease(JSON.parse(manifest))
  const manifestSha256 = await sha256(new TextEncoder().encode(manifest))
  if (!pinned && release.frame && import.meta.env.VITE_CYBER_INSTALLED_EDITION === '1') throw new Error('A fixture cannot open in the installed edition')
  if (pinned && release.release !== pinned) throw new Error('Edition archive does not match the saved chapter')
  const entries: Record<string, unknown> = Object.create(null)
  // Fetch the private pages in batches so a full Story drop does not start every request at once.
  for (let i = 0; i < release.pages.length; i += 5) {
    const pages = await Promise.all(release.pages.slice(i, i + 5).map(async ref => {
      const bytes = await CONTENT.pack(ref.path, ref)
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
  const shape = editionRosterShape(catalog?.parties?.length ?? 0)
  if (catalog?.schemaVersion !== 1 || !shape || catalog.pairs.length !== shape.pairs ||
      catalog.chapters.filter(plan => plan.kind !== 'duet' && plan.kind !== 'date' && plan.kind !== 'personal-ending' && !plan.prism).length !== shape.chapters || catalog.enemies.length !== shape.enemies) {
    throw new Error('Edition catalog is incomplete')
  }
  const seats = catalog.parties.flatMap(party => party.seats)
  const native = seats.filter(seat => seat.id.startsWith('soul-'))
  if (native.length && (native.length !== seats.length || new Set(native.map(seat => seat.id)).size !== seats.length ||
      native.some(seat => !/^soul-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(seat.id) ||
        !(CANON_EDITION_GROUPS as readonly string[]).includes(seat.board)))) {
    throw new Error('The edition mixes canon and legacy roster identities')
  }
  const picturePins = new Map((release.art ?? []).map(file => [file.path, file]))
  const files = Object.values(catalog.looks ?? {}).flatMap(seat => Object.values(seat))
  if (catalog.presentation) files.push(...editionPresentationFiles(catalog.presentation))
  for (const file of files) {
    const pin = picturePins.get(file.path)
    if (!pin || pin.bytes !== file.bytes || pin.sha256 !== file.sha256) throw new Error('Edition artwork is missing its release pin')
  }
  delete entries['edition-catalog.json']
  delete entries['source-pins.json']
  const { pack, errors } = parsePack(entries)
  if (!pack || errors.length) throw new Error('Edition story failed validation')
  if (pointerKey) try {
    localStorage.setItem(pointerKey, manifest)
    localStorage.setItem('cyber.edition.pointer.' + uid + '.' + release.release, manifest)
  } catch { /* A full cache still permits play in this session. */ }
  const [presentation, media, derived, feed] = await Promise.all([
    !pinned && !release.frame ? loadCyberBasePresentation() : undefined,
    release.frame ? undefined : loadArchiveMedia(CONTENT, editionArchive(release.release), manifestSha256, release),
    release.frame ? undefined : loadDerivedMedia(CONTENT),
    release.frame ? undefined : CONTENT.pack('edition/' + CANON_ROSTER_PACK).then(decode).catch(() => undefined),
  ])
  const current = media ? applyEditionArchiveMedia(catalog, media) : catalog
  const projected = derived ? projectEditionDerivedMedia(current, derived) : current
  const roster = readEditionRoster(feed, 'uma-cyberpunk', manifestSha256)
  const bindings = roster?.edition.parties
  const parties = Array.isArray(bindings) ? projected.parties.map(party => {
    const binding = bindings.find(row => row && row.number === party.number)
    const slots = roster?.locate(binding?.slots, party.seats.length)
    if (!slots || slots.some(soul => !soul)) return party
    return { ...party, seats: party.seats.map((seat, index) => ({ ...seat,
      canonId: slots[index]!.id, name: slots[index]!.displayName, keywords: slots[index]!.keywords,
    })) }
  }) : projected.parties
  return { release, catalog: { ...projected, parties }, story: pack, manifestSha256, ...presentation }
}
