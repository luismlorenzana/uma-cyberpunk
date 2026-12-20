import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { editionArchive, editionChapterScenes, editionNightFlag, parseEditionRelease, parsePack, walkSteps,
  type EditionCatalog, type EditionContinuity, type StoryPack } from '../../packages/domain/src/index'
import { editionDigest } from './edition-source'

type Book = { catalog: EditionCatalog; story: StoryPack }

function identity({ catalog, story }: Book, omitExpanded?: ReadonlySet<string>) {
  const chapters = new Map(catalog.chapters.map(row => [row.id, row.kind === 'night' && row.member && omitExpanded?.has(row.member)
    ? { ...row, romance: undefined } : row]))
  const social = Object.entries(catalog.relationships?.profiles ?? {}).flatMap(([seat, rows]) =>
    rows.map(({ title: _, ...row }) => [row.chapter, { seat, ...row }] as const))
  const routes = new Map(social)
  const partitions = {
    parties: catalog.parties.map(({ name: _, place: _place, seats, ...party }) => ({ ...party, seats: seats.map(
      ({ name: _name, tastes: _tastes, ...seat }) => omitExpanded?.has(seat.id) ? { ...seat, romance: undefined } : seat) })),
    pairs: catalog.pairs,
    enemies: catalog.enemies.map(({ name: _, ...enemy }) => enemy),
    finaleOpponent: catalog.finaleOpponent?.slug,
    sorties: Object.entries(catalog.sorties ?? {}).map(([id, row]) => [id, row.placement, row.scope]),
    consumers: Object.entries(catalog.bridgeByChapter ?? {}).sort(),
  }
  const identities = new Map(Object.values(story.chapters).map(chapter => {
    const plan = chapters.get(chapter.id) ?? routes.get(chapter.id)
    if (!plan) throw new Error('Missing edition identity for ' + chapter.id)
    const registered = chapters.get(chapter.id)
    const expandedNight = registered?.kind === 'night' && registered.member && omitExpanded?.has(registered.member) ? registered.member : undefined
    return [chapter.id, { plan, world: chapter.world, needs: chapter.needs, leads: chapter.leads,
      missions: chapter.missions.map(mission => [mission.id, mission.objective.kind]),
      outcomes: editionChapterScenes(chapter).flatMap(scene => [...walkSteps(scene.steps, 'steps')].flatMap(({ step }) =>
        step.kind === 'flag' && !(expandedNight && step.set && step.flag === editionNightFlag(expandedNight, 'heart')) ? [[step.flag, step.set]] : [])),
      rest: expandedNight ? undefined : catalog.relationships?.rest[chapter.id],
    }] as const
  }))
  return { partitions, identities, chapters }
}

/** Prove the successor can use the same profile IDs. No re-key is supported in this version. */
export function proveEditionCompatibility(prior: Book, next: Book) {
  if (prior.catalog.parties.length !== 40 || next.catalog.parties.length !== 40 ||
      prior.catalog.placeholders.length || next.catalog.placeholders.length) throw new Error('Continuity requires two authored 40-party books')
  const expanded = new Set(!prior.catalog.social ? next.catalog.social?.expandedSeats : undefined)
  if (expanded.size) {
    const priorSeats = new Map(prior.catalog.parties.flatMap(party => party.seats.map(seat => [seat.id, seat.romance] as const)))
    const nextSeats = new Map(next.catalog.parties.flatMap(party => party.seats.map(seat => [seat.id, seat.romance] as const)))
    for (const id of expanded) {
      const eligibility = nextSeats.get(id)
      if (priorSeats.get(id) !== 'friend-only' || (eligibility !== 'yes' && eligibility !== 'adult-canon')) {
        throw new Error('Invalid Story-approved route expansion: ' + id)
      }
    }
  }
  const before = identity(prior, expanded)
  const after = identity(next, expanded)
  const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  for (const key of Object.keys(before.partitions) as (keyof typeof before.partitions)[]) {
    if (!equal(before.partitions[key], after.partitions[key])) throw new Error('Edition profile continuity differs: ' + key)
  }
  for (const [id, row] of before.chapters) {
    if (!equal(row, after.chapters.get(id))) throw new Error('Edition chapter plan continuity differs: ' + id)
  }
  for (const [id, row] of before.identities) {
    if (!equal(row, after.identities.get(id))) throw new Error('Edition chapter identity continuity differs: ' + id)
  }
  return { priorChapters: before.identities.size, successorChapters: after.identities.size }
}

export function readEditionPredecessor(root: string, predecessor: string) {
  const manifestBytes = readFileSync(resolve(root, editionArchive(predecessor)))
  const manifest = parseEditionRelease(JSON.parse(manifestBytes.toString('utf8')))
  if (manifest.frame || manifest.release !== predecessor) throw new Error('Expected the exact authored predecessor archive')
  const entries: Record<string, unknown> = Object.create(null)
  for (const ref of [...manifest.pages, ...(manifest.art ?? [])]) {
    const bytes = readFileSync(resolve(root, ref.path))
    if (ref.bytes !== bytes.length || ref.sha256 !== editionDigest(bytes)) throw new Error('Predecessor payload differs: ' + ref.path)
    if (!manifest.pages.includes(ref)) continue
    for (const [name, value] of Object.entries(JSON.parse(bytes.toString('utf8')) as Record<string, unknown>)) {
      if (Object.hasOwn(entries, name)) throw new Error('Duplicate predecessor document: ' + name)
      entries[name] = value
    }
  }
  return { manifest, manifestSha256: editionDigest(manifestBytes), entries }
}

export type VerifiedEditionPredecessor = ReturnType<typeof readEditionPredecessor>

export function bindEditionPredecessor({ manifest, manifestSha256, entries }: VerifiedEditionPredecessor, next: Book) {
  const catalog = entries['edition-catalog.json'] as EditionCatalog
  const { pack, errors } = parsePack(entries)
  if (!pack || errors.length || catalog?.schemaVersion !== 1) throw new Error('Predecessor edition book is invalid')
  const proof = proveEditionCompatibility({ catalog, story: pack }, next)
  const continuity: EditionContinuity = {
    profile: manifest.continuity?.profile ?? { partyRevision: catalog.partyRevision, canonRevision: catalog.canonRevision },
    prior: { release: manifest.release, sha256: manifestSha256 },
  }
  return { continuity, proof }
}
