import { editionBoardedPairCount, editionRoster, type EditionCatalog, type EditionChapterPlan, type EditionParty, type EditionSeat } from '@cyber/domain'
import type { LoadedEdition } from './load'

export const CANONICAL_PLACES = ['district', 'decks', 'calendar', 'crew-book', 'party', 'operations', 'roster', 'quarters', 'engineering', 'navigation', 'workshop'] as const
export type CanonicalPlace = typeof CANONICAL_PLACES[number]
export const canonicalPlaceBlocked = (place: CanonicalPlace, boarded: boolean) =>
  !boarded && place !== 'district' && place !== 'party' && place !== 'crew-book'

export function canonicalHasBoarded(catalog: EditionCatalog, progress: { completed: string[]; flags: string[] }) {
  return editionBoardedPairCount(editionRoster(catalog, progress.completed, progress.flags)) > 0
}

export interface CanonicalOpening {
  party: EditionParty
  seat: EditionSeat
  plan: EditionChapterPlan
}

export function canonicalOpenings(book: LoadedEdition): CanonicalOpening[] {
  const published = new Map(book.catalog.chapters.filter(plan => plan.act === 'prologue' && plan.kind === 'home' &&
    plan.member && book.story.chapters[plan.id] && !book.catalog.placeholders.includes(plan.id))
    .map(plan => [plan.member, plan] as const))
  return book.catalog.parties.flatMap(party => party.seats.flatMap(seat => {
    const plan = published.get(seat.id)
    return plan?.party === party.number ? [{ party, seat, plan }] : []
  }))
}

export function canonicalBookAvailable(book: LoadedEdition) {
  return !book.release.frame && !!book.manifestSha256 && !!book.catalog.social && !!book.catalog.relationships &&
    book.catalog.parties.length === 40 && book.catalog.parties.every(party => party.seats.length === 5) &&
    new Set(canonicalOpenings(book).map(row => row.seat.id)).size === 200
}

export function recommendedOpening(openings: readonly CanonicalOpening[]) {
  return openings.find(row => row.party.number === 1 && row.seat.id === row.party.leader)
}
