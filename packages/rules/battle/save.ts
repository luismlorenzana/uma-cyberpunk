// The battle's part of the save, as a uma-engine module with the id `rpg`: the fight that's on, and what's come home from the ones
// that are over. A fight is kept as how it began and the player's own turns, which play it back exactly, so closing the game in the
// middle loses nothing and a save stays small.
import { battleOrder, refuse, type BattleReport, type HeroineId, type Module } from '@luismlorenzana/uma-engine'
import type { Approach } from './approach'
import { replay, step, type Crew, type Fight } from './battle'
import { battleOf, seatsOf, type Going } from './contract'
import { managed, type Terms } from './difficulty'
import { RpgError, type Kit, type Managed, type Turn } from './types'

export interface SavedFight {
  encounter: string
  seed: number
  /** Who's in each seat. */
  who: Readonly<Record<string, HeroineId>>
  kit: Kit
  /** What each of them brought, as it was when they went: a bar that moves later doesn't change a fight that's on. */
  crew?: Crew
  terms?: Terms
  approach?: Approach
  turns: readonly Turn[]
  /** How many times a turn's been taken back. */
  rewinds: number
}
export interface RpgState {
  fight?: SavedFight
  /** What's come home, and how many of each: `arm/shield`, `legs/runners`. */
  bag: Readonly<Record<string, number>>
  /** How often each fight's been won. */
  won: Readonly<Record<string, number>>
  /** How much of a fight there is to watch, once the player's said. */
  pace?: Pace
  /** What the five in the last fight managed, for a board linked to it (docs/operations.md). */
  last?: { encounter: string; managed: Managed }
}
export type Pace = 'full' | 'quick' | 'off'
/** All of it the first time, and quicker once they've seen one through. */
export const paceOf = (state: RpgState): Pace => state.pace ?? (Object.keys(state.won).length ? 'quick' : 'full')
export type RpgCommand =
  /** Goes in. Whatever was on is put down for it. `kit` is by seat. */
  | { type: 'rpg/begin'; encounter: string; party: readonly HeroineId[]; kit?: Kit; terms?: Terms; approach?: Approach }
  /** One of the player's turns. */
  | { type: 'rpg/turn'; turn: Turn }
  /** Back to the start of the player's nth turn. */
  | { type: 'rpg/back'; to: number }
  /** The same fight from its first turn, with nothing taken back yet. */
  | { type: 'rpg/again' }
  /** It's over, won or lost. The rules read it back and say how it went. */
  | { type: 'rpg/finish' }
  /** Puts it down with nothing said about it. */
  | { type: 'rpg/leave' }
  | { type: 'rpg/pace'; pace: Pace }

// Unversioned commands and saves both predate the shorter opening.
function pinned(encounter: string, terms?: Terms): Terms | undefined {
  return encounter === 'last-lift' && !terms?.opening ? { ...terms, opening: 'original' } : terms
}

/** The fight as it stands. */
export const reopen = ({ encounter, seed, kit, crew, terms, approach, turns, rewinds }: SavedFight): Fight => ({ ...replay(encounter, seed, turns, kit, approach, crew, pinned(encounter, terms)), rewinds })
/** What it hands to the story and to Life, or null while it's still being fought. */
export const reportOf = (fight: Fight, who: SavedFight['who']): BattleReport | null => battleOf().result({ ...fight, who } satisfies Going)

/** A rule's own words for the player, when it can't be done. */
function read<T>(work: () => T): T {
  try { return work() } catch (error) { return refuse(error instanceof RpgError ? error.message : 'This fight can’t be picked up again. Start it over.') }
}
const more = (bag: RpgState['bag'], found: BattleReport['found'] = []): RpgState['bag'] => found.reduce<Record<string, number>>((all, { id, count }) => ({ ...all, [id]: (all[id] ?? 0) + count }), { ...bag })
const without = ({ fight: _, ...rest }: RpgState): RpgState => rest

export const rpg: Module<RpgState, RpgCommand> = {
  id: 'rpg',
  version: 1,
  start: () => ({ bag: {}, won: {} }),
  apply(state, command, world) {
    const { fight } = state
    switch (command.type) {
      case 'rpg/begin': {
        const { encounter, party, kit = {}, terms, approach } = command, seats = seatsOf(encounter)
        // Her bond comes from Life, whatever the command says, and so does everything it lights.
        const order = battleOrder(party, encounter, 1 + Math.floor(world.random('fight')() * 1e9), world.bond)
        const own = (her: HeroineId) => { const rig = kit[seats[party.indexOf(her)] ?? '']; return rig ? { rig } : {} }
        const { seed, who, crew, kit: worn } = read(() => battleOf(own, pinned(encounter, terms), approach).prepare(order))
        return { state: { ...without(state), fight: { encounter, seed, who, kit: worn, ...(crew && Object.keys(crew).length && { crew }), ...(terms && { terms }), ...(approach && { approach }), turns: [], rewinds: 0 } } }
      }
      // Read back whole each time, which takes a few milliseconds: a turn the rules won't take never gets into a save.
      case 'rpg/turn':
      case 'rpg/back': {
        if (!fight) return refuse('There’s no fight on.')
        const { turns, rewinds } = read(() => step(reopen(fight), command.type === 'rpg/turn' ? command.turn : { rewind: command.to }))
        return { state: { ...state, fight: { ...fight, turns, rewinds } } }
      }
      case 'rpg/again': return fight ? { state: { ...state, fight: { ...fight, turns: [], rewinds: 0 } } } : refuse('There’s no fight on.')
      case 'rpg/finish': {
        if (!fight) return refuse('There’s no fight on.')
        const report = read(() => reportOf(reopen(fight), fight.who))
        if (!report) return refuse('It isn’t over yet.')
        return {
          state: { ...without(state), bag: more(state.bag, report.found), last: { encounter: report.encounter, managed: managed(reopen(fight).state) }, ...(report.won && { won: { ...state.won, [report.encounter]: (state.won[report.encounter] ?? 0) + 1 } }) },
          events: [{ type: 'battle/done', report }],
        }
      }
      case 'rpg/leave': return { state: without(state) }
      case 'rpg/pace': return { state: { ...state, pace: command.pace } }
      default: return refuse('That isn’t something you can do in a fight.')
    }
  },
}
