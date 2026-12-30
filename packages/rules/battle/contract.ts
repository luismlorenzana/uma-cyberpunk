// The battle as uma-engine's contract has it: `prepare`, `step`, `result` (uma-platform's docs/ecosystem/contracts.md). The order brings
// who's going, their bonds, the encounter and the seed. The rest is this game's own, from its own part of the save (`save.ts`).
import type { Battle, BattleOrder, BattleReport, BondView, HeroineId } from '@luismlorenzana/uma-engine'
import type { Approach } from './approach'
import { MISSIONS, prepare, result, step, type Crew, type Fight, type Move } from './battle'
import { sideOf, setupOf } from './board'
import type { Terms } from './difficulty'
import { fateOf } from './foes'
import type { Grown } from './rig'
import { RpgError, type Kit, type Rig } from './types'

/** What this game knows about her that a bond doesn't say: her sheet, her ranks, the crew's level, and the rig you've put on her. */
export interface Own extends Omit<Grown, 'partners' | 'moved' | 'perks'> {
  rig?: Partial<Rig>
  /** Her partners, by who they are, how far, and whether they've made their move before. */
  partners?: Readonly<Record<HeroineId, { rank: 1 | 2 | 3; moved?: boolean }>>
}
export interface Going extends Fight {
  /** Who's in each seat. */
  who: Readonly<Record<string, HeroineId>>
}

/** The seats a mission has for yours, in its own order. Whoever lives there has her own, and so does whoever you're bringing through. */
export const seatsOf = (encounter: string): string[] => (MISSIONS[encounter]?.units ?? []).filter((u) => u.side === 'crew' && !u.fixed && !u.local && !u.ward).map((u) => u.id)

function crewOf(seats: readonly string[], { party, bonds }: BattleOrder, own: (her: HeroineId) => Own): { crew: Crew; kit: Kit } {
  const seatOf = (her: HeroineId) => seats[party.indexOf(her)], bondOf = (her: HeroineId): BondView | undefined => bonds.find((b) => b.heroine === her)
  const crew: Record<string, Grown> = {}, kit: Record<string, Partial<Rig>> = {}
  party.forEach((her, i) => {
    const { rig, partners = {}, ...grown } = own(her), here = Object.entries(partners).flatMap(([them, p]) => { const seat = seatOf(them); return seat ? [[seat, p] as const] : [] }), perks = bondOf(her)?.perks
    crew[seats[i]!] = {
      ...grown,
      ...(here.length && { partners: Object.fromEntries(here.map(([seat, p]) => [seat, p.rank])), moved: here.flatMap(([seat, p]) => (p.moved ? [seat] : [])) }),
      ...(perks && { perks: { ...perks } }),
    }
    if (rig) kit[seats[i]!] = rig
  })
  return { crew, kit }
}

/** This game's battle, for whoever's going. `own` says what the save knows of her, and `terms` and `approach` are the briefing's. */
export function battleOf(own: (her: HeroineId) => Own = () => ({}), terms?: Terms, approach?: Approach): Battle<Going, Move> {
  return {
    prepare(order) {
      const seats = seatsOf(order.encounter)
      if (order.party.length !== seats.length || new Set(order.party).size !== seats.length) throw new RpgError(`That takes ${seats.length}, and ${order.party.length} ${order.party.length === 1 ? 'is' : 'are'} going.`)
      const { crew, kit } = crewOf(seats, order, own)
      return { ...prepare(order.encounter, order.seed, kit, approach, crew, terms), who: Object.fromEntries(seats.map((seat, i) => [seat, order.party[i]!])) }
    },
    step: (going, move) => ({ ...step(going, move), who: going.who }),
    result(going): BattleReport | null {
      const said = result(going, going.who)
      if (!said) return null
      // Theirs who knelt or were freed. The Collared woman was never one of them.
      const { state } = going, freed = state.over?.won ? state.units.filter((u) => u.kneels && sideOf(state, u.id) === 'foe' && fateOf(setupOf(state.mission, u.id)) === 'freed').map((u) => setupOf(state.mission, u.id).slot ?? u.id) : []
      return { encounter: said.encounter, won: said.won, fought: said.fought, barSpent: said.barSpent, moments: said.moments, found: said.found, ...(freed.length && { freed }) }
    },
  }
}
