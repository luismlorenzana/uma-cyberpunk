// The battle's part of the save, as a uma-engine module with the id `rpg`: the fight that's on, and what's come home from the ones
// that are over. A fight is kept as how it began and the player's own turns, which play it back exactly, so closing the game in the
// middle loses nothing and a save stays small.
import { battleOrder, refuse, type BattleReport, type HeroineId, type Module } from '@luismlorenzana/uma-engine'
import { approachOf, repaired, type Approach, type Site } from './approach'
import { order, resume, STATIONS, type Command, type Crewed, type Sortie, type Station, type StationHabits, type StationPerks, type StationStats } from './bridge'
import { CONTRACTS } from './missions/contracts'
import { PATROL, PICKET, sortieAt } from './missions/picket'
import { keepable, MISSIONS, replay, salvage, step, type Crew, type Fight } from './battle'
import { groundStop, wornBy, type Carried, type StopChoice } from './operation'
import type { Drop } from './landing'
import { RESONANCE_BAR, SALVAGE_KEEP, SORTIE_BAR } from './tuning'
import { battleOf, seatsOf, type Going, type Own } from './contract'
import { managed, type Aboard, type Difficulty, type Room, type Terms } from './difficulty'
import { scars } from './foes'

import { canChip, flown, grown, NEW_CREW, ownOf, type Act, type CrewBook } from './crewbook'
import type { Sheet } from './sheet'
import type { SkillId } from './skills'
import { RpgError, type BackId, type Kit, type Managed, type Part, type Rig, type Turn } from './types'

// What the bag lets go of, for the ship's stores to hear (docs/ship.md, "The ship's stores"): a kept part sold at port, or broken down.
declare module '@luismlorenzana/uma-engine' {
  interface GameEvents { 'rpg/parted': { id: string; how: 'sell' | 'scrap' } }
}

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
  /** The Operation it's part of, by its chapter's address: what breaks carries to its next board (`operationOf`). */
  operation?: string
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
  /** The sortie that's on, from the bridge (docs/bridge.md). */
  sortie?: SavedSortie
  /** How the last sortie ended, kept for the board below it until that fight begins, and who leads the five going down to it. */
  approach?: { below: string; approach: Approach; down?: HeroineId }
  /** What the crew's grown into over its fights (`crewbook.ts`). */
  crew?: CrewBook
  /** What each named foe remembers of the first fight with you: the first part you broke, by her slot (RG11). */
  scars?: Readonly<Record<string, Part>>
  /** Story, Standard or Hard, as picked at the last briefing (RG21). */
  difficulty?: Difficulty
  /** The first fight's lesson, asked back (docs/rpg/definition.md §5): the next opening teaches again, on the board it teaches on. */
  lesson?: true
  /** Inside an Operation, what its earlier boards left each of them, and its one stop (docs/rpg/definition.md §3). */
  carried?: Carried
  /** The patrols flown, and the day of the last (docs/bridge.md, "Patrols"): open once the deck's picket has been flown. */
  patrols?: { flown: number; day?: number }
  /** Each Heroine's rig, by her soul id: what she last went out in, or was given in the Hangar since. Her next Hangar starts from it
   * (docs/rpg/definition.md §3, "Every action saves"). */
  rigs?: Readonly<Record<HeroineId, Rig>>
  /** A briefing that hasn't gone in yet, as it stands: who's in which seat, where they land, and what the Hangar's put on them. */
  briefing?: Briefing
}
/** The briefing's choices, kept as each is made, so closing the game there loses none of them. */
export interface Briefing { encounter: string; party: readonly HeroineId[]; landing: number; /** Where each of the five is dropped, by seat. */ drop?: Drop; kit?: Kit }
/** Each Heroine's whole rig on a board where the rigs can change, by her soul id: her seat's own with what she was given over it, and no
 * Chip (that's the Crew Book's). `only` keeps just the seats that were given something. */
function rigsOf(encounter: string, party: readonly HeroineId[], kit: Kit, only = false): Record<HeroineId, Rig> {
  const m = MISSIONS[encounter]
  if (!m?.hangar) return {}
  return Object.fromEntries(seatsOf(encounter).flatMap((seat, i) => {
    const base = m.units.find((u) => u.id === seat)?.rig, her = party[i], given = kit[seat]
    if (!base || !her || (only && !given)) return []
    const { chip: _, ...rig } = { ...base, ...given }
    return [[her, rig as Rig]]
  }))
}
/** What the women at the galley's table shared, said in the sortie's report so Life keeps it (docs/ship.md, "The ship's stores"): one each
 * for whoever flew of them, with another of them who flew. */
function tableOf(sortie: SavedSortie, flew: readonly HeroineId[]): { kind: string; by: HeroineId; whom?: HeroineId }[] {
  const sat = (sortie.table ?? []).filter((her) => flew.includes(her))
  return sat.map((her) => { const whom = sat.find((o) => o !== her); return { kind: 'table', by: her, ...(whom && { whom }) } })
}
/** A sortie is which ship, who's at each station, and the rounds' orders: they play it back exactly. */
export interface SavedSortie {
  picket: string
  who: Readonly<Partial<Record<Station, HeroineId>>>
  crew: Crewed
  /** The rooms the freed places have given the ship, as it flew. */
  rooms?: readonly Aboard[]
  /** Each Heroine's stats, by the station she's at, as she flew. */
  stats?: StationStats
  /** Who leads the five who go down after it: which pair it is, when more than one is aboard (docs/bridge.md). */
  down?: HeroineId
  /** What was lit between you and whoever's at each station when she went up, from Life (docs/bridge.md, "Her perks at her station"). */
  perks?: StationPerks
  /** Each one's habit, by the station she's at, as she flew (docs/bridge.md, "Her habit at her station"). */
  habits?: StationHabits
  /** Who sat at the galley's table since the last sortie (docs/ship.md, "The ship's stores"): what they shared goes in its report. */
  table?: readonly HeroineId[]
  rounds: readonly (readonly Command[])[]
  rewinds: number
}
export type Pace = 'full' | 'quick' | 'off'
/** All of it the first time, and quicker once they've seen one through. */
/** Whether her opening teaches (docs/rpg/definition.md §5): the first time, and whenever the lesson's asked back. */
export const teaches = (state: RpgState): boolean => !state.won['last-lift'] || !!state.lesson
/** Which board her opening's on: the one that teaches, or, for a later Heroine's opening with no lesson, the last lift turned over. */
export const openingOf = (state: RpgState): 'short' | 'mirrored' => (teaches(state) ? 'short' : 'mirrored')
export const paceOf = (state: RpgState): Pace => state.pace ?? (Object.keys(state.won).length ? 'quick' : 'full')
export type RpgCommand =
  /** Goes in. Whatever was on is put down for it. `kit` is by seat. */
  | { type: 'rpg/begin'; encounter: string; party: readonly HeroineId[]; kit?: Kit; terms?: Terms; approach?: Approach
    /** Each Heroine's sheet, from the pack. Whoever has none fights on the seat's own. */
    sheets?: Readonly<Record<HeroineId, Sheet>>
    /** The act it's fought in, for the floor under her ranks. */
    act?: Act
    /** The Operation it's part of, by its chapter's address (`operationOf`): what its earlier board left carries in. */
    operation?: string }
  /** How hard the fights are from here on. The opening is always Standard. */
  | { type: 'rpg/difficulty'; difficulty: Difficulty }
  /** The briefing as it stands: its seats, its landing and the Hangar's rigs, by seat. */
  | { type: 'rpg/brief'; encounter: string; party: readonly HeroineId[]; landing: number; drop?: Drop; kit?: Kit }
  /** What she carries in her Chip, or nothing. */
  | { type: 'rpg/chip'; her: HeroineId; skill: SkillId | null; role: BackId; /** The act she's in, for her ranks' floor. */ act?: Act }
  /** One of the player's turns. */
  | { type: 'rpg/turn'; turn: Turn }
  /** Back to the start of the player's nth turn. */
  | { type: 'rpg/back'; to: number }
  /** The same fight from its first turn, with nothing taken back yet. */
  | { type: 'rpg/again' }
  /** It's over, won or lost. The rules read it back and say how it went. Won, `keep` is the parts you keep of what you left whole: two
   * at most, and the first two if it's left out. */
  | { type: 'rpg/finish'; keep?: readonly string[] }
  /** Puts it down with nothing said about it. */
  | { type: 'rpg/leave' }
  | { type: 'rpg/pace'; pace: Pace }
  /** Show the first fight's lesson again, or not. */
  | { type: 'rpg/lesson'; on: boolean }
  /** Up to the bridge: a sortie begins, with these four at the stations, by her job. */
  | { type: 'rpg/embark'; picket: string; who: Readonly<Partial<Record<Station, HeroineId>>>; crew: Crewed; rooms?: readonly Aboard[]; stats?: StationStats; habits?: StationHabits; /** Who leads the five going down after. */ down?: HeroineId
    /** Who sat at the galley's table since the last sortie. */ table?: readonly HeroineId[] }
  /** One round's orders. */
  | { type: 'rpg/sail'; orders: readonly Command[] }
  /** Back to the start of the nth round. */
  | { type: 'rpg/sail-back'; to: number }
  /** It's over up there: down to the board below, where it was won, or anyway, with everything mended there. */
  | { type: 'rpg/land'; site?: Site; anyway?: true }
  /** A kept part let go of: sold at port, or broken down for the ship's parts (docs/ship.md, "The ship's stores"). */
  | { type: 'rpg/part-out'; id: string; how: 'sell' | 'scrap' }
  /** The Operation's one repair stop: the ship's, between the bridge and the board below (docs/bridge.md), or with `ground`, the ground's
   * choice of three before its next board (docs/rpg/definition.md §3). */
  | { type: 'rpg/repair'; ground?: StopChoice }

// Unversioned commands and saves both predate the shorter opening.
function pinned(encounter: string, terms?: Terms): Terms | undefined {
  return encounter === 'last-lift' && !terms?.opening ? { ...terms, opening: 'original' } : terms
}

/** The fight as it stands. */
export const reopen = ({ encounter, seed, kit, crew, terms, approach, turns, rewinds }: SavedFight): Fight => ({ ...replay(encounter, seed, turns, kit, approach, crew, pinned(encounter, terms)), rewinds })
/** The sortie as it stands. */
export function reopenSortie({ picket, crew, rooms, stats, perks, habits, rounds, rewinds }: SavedSortie): Sortie {
  const at = sortieAt(picket)
  if (!at) throw new RpgError(`There’s no sortie called ${picket}.`)
  return { ...resume(at.picket, rounds, crew, rooms, stats, perks, habits), rewinds }
}
/** Going down anyway, after a sortie that never got there: they've had time to mend everything, and it's one Order and no Charge. */
export const ANYWAY: Approach = { broken: [], low: true, quick: false, hard: true }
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
      // Every action saves (docs/rpg/definition.md §3), the briefing's too: its seats, where they land, and what the Hangar's put on them.
      case 'rpg/brief': {
        const { encounter, party, landing, drop, kit } = command, m = MISSIONS[encounter], seats = seatsOf(encounter)
        if (!m || party.length !== seats.length || new Set(party).size !== party.length) return refuse('That isn’t who this briefing sends.')
        if (!Number.isInteger(landing) || landing < 0 || landing > (m.landings?.length ?? 0)) return refuse('There’s nowhere else to come down.')
        const given = kit && Object.keys(kit).length ? kit : undefined, rigs = given ? rigsOf(encounter, party, given, true) : {}
        return { state: { ...state, briefing: { encounter, party: [...party], landing, ...(drop && Object.keys(drop).length && { drop }), ...(given && { kit: given }) }, ...(Object.keys(rigs).length && { rigs: { ...state.rigs, ...rigs } }) } }
      }
      case 'rpg/begin': {
        // A board under the last sortie is fought as the sortie left it, once.
        const kept = state.approach?.below === command.encounter ? state.approach.approach : undefined
        const { encounter, party, kit = {}, approach = kept } = command, seats = seatsOf(encounter)
        // The briefing's difficulty, everywhere but her opening, and what any foe who comes back remembers of you.
        const again = MISSIONS[encounter]?.units.some((u) => u.again), opening = encounter === 'last-lift'
        // A contract's played on its next twist: how often it's been won.
        // Inside an Operation, each of them comes in as its earlier board left her, and nothing carries into anything else.
        const op = command.operation, carried = op && state.carried?.operation === op ? state.carried : undefined
        const brought = carried ? Object.fromEntries(seats.flatMap((seat, i) => { const w = carried.worn[party[i] ?? '']; return w ? [[seat, w]] : [] })) : {}
        const asked: Terms = { ...command.terms, ...(state.difficulty && !opening && !command.terms?.difficulty && { difficulty: state.difficulty }), ...(again && state.scars && { scars: state.scars }), ...(MISSIONS[encounter]?.variations && { variation: state.won[encounter] ?? 0 }), ...(Object.keys(brought).length && { carried: brought }), ...(carried?.full && { full: true as const }) }
        const terms = Object.keys(asked).length ? asked : undefined
        // Her bond comes from Life, whatever the command says, and so does everything it lights.
        const order = battleOrder(party, encounter, 1 + Math.floor(world.random('fight')() * 1e9), world.bond)
        // What she's grown into comes from the save and her sheet from the pack. A Chip goes only where the rigs can change.
        const rigs = !!MISSIONS[encounter]?.hangar
        const own = (her: HeroineId): Own => {
          const { rig: chip, ...grown } = ownOf(state.crew, her, party, command.act, command.sheets?.[her]), rig = kit[seats[party.indexOf(her)] ?? '']
          const both = { ...(rigs && chip), ...rig }
          return { ...grown, ...(Object.keys(both).length && { rig: both }) }
        }
        const { seed, who, crew, kit: worn } = read(() => battleOf(own, pinned(encounter, terms), approach).prepare(order))
        // What came in is kept whole while she fights it, a stop's full Charge too, so a board that's lost is fought again as it began.
        const { approach: _, carried: __, briefing: ____, ...left } = without(state)
        // Each of them goes out in the rig she was given, kept by her soul id for her next Hangar (docs/rpg/definition.md §3).
        const wore = rigsOf(encounter, party, worn)
        return { state: { ...(kept ? left : { ...left, ...(state.approach && { approach: state.approach }) }), ...(carried && { carried }), ...(Object.keys(wore).length && { rigs: { ...state.rigs, ...wore } }), fight: { encounter, seed, who, kit: worn, ...(crew && Object.keys(crew).length && { crew }), ...(terms && { terms }), ...(approach && { approach }), ...(op && { operation: op }), turns: [], rewinds: 0 } } }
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
        const told = read(() => reportOf(reopen(fight), fight.who)), after = reopen(fight).state
        if (!told) return refuse('It isn’t over yet.')
        // What you break you can't take home, and of what you left whole you keep two (docs/rpg/definition.md §8). What was fetched is kept.
        // Each whole part is offered by itself, so two of a kind can both come home.
        const offered = told.won ? salvage(after) : [], keep = command.keep ?? offered.slice(0, SALVAGE_KEEP)
        if (!keepable(offered, keep)) return refuse('Two parts, from what you left whole.')
        const report = { ...told, found: told.won ? [...keep, ...after.found].map((id) => ({ id, count: 1 })) : [] }
        // Inside an Operation, what each of them leaves broken on a board that's won, and the Charge she has, goes on to its next board. A
        // board that's lost is fought again, as any fight is (docs/rpg/definition.md §3, "What carries"): it carries nothing, and whatever
        // came into it waits, as it was, for the next try.
        const before = state.carried?.operation === fight.operation ? state.carried : undefined
        const going = fight.operation && (report.won
          ? { operation: fight.operation, worn: { ...before?.worn, ...wornBy(after, fight.who) }, ...(before?.stopped && { stopped: true as const }) }
          : before)
        // The lesson, asked back, plays once: a won opening is taught again only when it's asked for again.
        const { carried: _, ...kept } = without(state), rest = report.won && report.encounter === 'last-lift' ? (({ lesson: __, ...r }) => r)(kept) : kept
        return {
          state: {
            ...rest, ...(going && { carried: going }), bag: more(state.bag, report.found), last: { encounter: report.encounter, managed: managed(reopen(fight).state) }, ...(report.won && { won: { ...state.won, [report.encounter]: (state.won[report.encounter] ?? 0) + 1 } }),
            // Whatever's over, it's a mission each for whoever went, and a level for the crew if it was won.
            // A level only for a story mission (definition section 10, "nobody grinds"): never a contract, which can be taken again and again.
            crew: grown(state.crew, reopen(fight), fight.who, report.won && !CONTRACTS.some((m) => m.id === report.encounter), report.moments),
            // She remembers the first part you ever broke, and nothing after it.
            ...(() => { const all = { ...scars(reopen(fight).state), ...state.scars }; return Object.keys(all).length ? { scars: all } : {} })(),
          },
          events: [{ type: 'battle/done', report }],
        }
      }
      case 'rpg/leave': return { state: without(state) }
      case 'rpg/pace': return { state: { ...state, pace: command.pace } }
      case 'rpg/lesson': { const { lesson: _, ...rest } = state; return { state: command.on ? { ...rest, lesson: true as const } : rest } }
      case 'rpg/difficulty': return { state: { ...state, difficulty: command.difficulty } }
      case 'rpg/chip': {
        const { her, skill, role } = command, book = state.crew ?? NEW_CREW, { [her]: _, ...rest } = book.chips
        if (skill && !canChip(book, her, skill, role, command.act)) return refuse('She hasn’t learned that yet.')
        return { state: { ...state, crew: { ...book, chips: skill ? { ...rest, [her]: skill } : rest } } }
      }
      case 'rpg/embark': {
        const { picket, who, crew } = command
        if (!sortieAt(picket)) return refuse(`There’s no sortie called ${picket}.`)
        // A patrol: the next one, once the picket's been flown, and once a day.
        const patrolled = PATROL.exec(picket)?.[1]
        if (patrolled) {
          if (!state.patrols) return refuse('Fly the picket first.')
          if (Number(patrolled) !== state.patrols.flown + 1) return refuse('That isn’t the next patrol.')
          if (state.patrols.day !== undefined && state.patrols.day === world.read<{ day?: number }>('life')?.day) return refuse('One patrol a day: the next is tomorrow.')
        }
        if (Object.values(who).length !== STATIONS.length || new Set(Object.values(who)).size !== STATIONS.length) return refuse('A station each, and four of them.')
        // Her bond comes from Life, whatever the command says, and so does whatever it lights at her station.
        const perks: StationPerks = Object.fromEntries(STATIONS.flatMap((at) => {
          const her = who[at], lit = her ? Object.fromEntries(Object.entries(world.bond(her).perks).filter(([, on]) => on)) : {}
          return Object.keys(lit).length ? [[at, lit]] : []
        }))
        const { sortie: _, ...rest } = state
        return { state: { ...rest, sortie: { picket, who, crew, ...(command.rooms?.length && { rooms: command.rooms }), ...(command.stats && Object.keys(command.stats).length && { stats: command.stats }), ...(command.habits && Object.keys(command.habits).length && { habits: command.habits }), ...(command.down && { down: command.down }), ...(command.table?.length && { table: [...command.table] }), ...(Object.keys(perks).length && { perks }), rounds: [], rewinds: 0 } } }
      }
      // Read back whole each time, like a fight's turns.
      case 'rpg/sail':
      case 'rpg/sail-back': {
        const { sortie } = state
        if (!sortie) return refuse('There’s no sortie on.')
        const { rounds, rewinds } = read(() => order(reopenSortie(sortie), command.type === 'rpg/sail' ? command.orders : { rewind: command.to }))
        return { state: { ...state, sortie: { ...sortie, rounds, rewinds } } }
      }
      case 'rpg/land': {
        const { sortie, ...rest } = state
        if (!sortie) return refuse('There’s no sortie on.')
        const { ship } = read(() => reopenSortie(sortie))
        if (!ship.over) return refuse('It isn’t over up there yet.')
        if (!ship.over.landed && !command.anyway) return refuse('You never got there.')
        const approach = ship.over.landed ? read(() => approachOf(ship)) : ANYWAY
        if (command.site === 'ledge' && !approach.quick) return refuse('You weren’t quick enough to choose.')
        // It reports back like a ground fight (docs/bridge.md, "What it takes, and what comes back"): a short mission's Morale from each of
        // the four, 20 more from whoever's name was called, what's worth talking about, and a mission together for each two of them.
        const flew = Object.entries(sortie.who) as [Station, HeroineId][], calledAt = sortie.rounds.flat().find((c): c is Extract<Command, { do: 'call' }> => c.do === 'call')?.station
        const held = ship.spentPerks.includes('friend') ? STATIONS.filter((at) => sortie.perks?.[at]?.friend).slice(0, 1) : []
        const report: BattleReport = {
          encounter: sortie.picket, won: !!ship.over.landed, fought: flew.map(([, her]) => her),
          barSpent: Object.fromEntries(flew.map(([at, her]) => [her, SORTIE_BAR + (at === calledAt ? RESONANCE_BAR : 0)])),
          moments: [...held.flatMap((at) => (sortie.who[at] ? [{ kind: 'covered', by: sortie.who[at]! }] : [])), ...(calledAt && sortie.who[calledAt] ? [{ kind: 'resonance', by: sortie.who[calledAt]! }] : []), ...tableOf(sortie, flew.map(([, her]) => her))],
          found: [],
        }
        // A patrol has no board below, and counts towards the next; the deck's picket, flown once, opens them.
        const below = sortieAt(sortie.picket)!.below, patrolled = PATROL.exec(sortie.picket)?.[1]
        const patrols = patrolled ? { flown: Number(patrolled), day: world.read<{ day?: number }>('life')?.day } : sortie.picket === PICKET.id ? state.patrols ?? { flown: 0 } : state.patrols
        return {
          state: { ...rest, crew: flown(state.crew, report.fought, Object.fromEntries(flew.map(([at, her]) => [her, sortie.crew?.[at]]))), ...(below && { approach: { below, approach: { ...approach, ...(command.site && { site: command.site }) }, ...(sortie.down && { down: sortie.down }) } }), ...(patrols && { patrols }) },
          events: [{ type: 'battle/done', report }],
        }
      }
      case 'rpg/part-out': {
        const n = state.bag[command.id] ?? 0
        if (n < 1) return refuse('That isn’t in the bag.')
        const { [command.id]: _, ...rest } = state.bag
        return { state: { ...state, bag: n > 1 ? { ...rest, [command.id]: n - 1 } : rest }, events: [{ type: 'rpg/parted', id: command.id, how: command.how }] }
      }
      case 'rpg/repair': {
        // One stop an Operation (docs/rpg/definition.md §3): the ship's or the ground's, and once either's taken it's gone.
        const kept = state.approach, carried = state.carried
        if (command.ground) {
          if (!carried) return refuse('There’s nothing carried to stop for.')
          if (kept?.approach.repaired) return refuse('You’ve had your stop.')
          return { state: { ...state, carried: read(() => groundStop(carried, command.ground!)) } }
        }
        if (!kept) return refuse('There’s nothing between the bridge and a board to stop for.')
        if (carried?.stopped) return refuse('You’ve had your stop.')
        return { state: { ...state, approach: { ...kept, approach: read(() => repaired(kept.approach)) }, ...(carried && { carried: { ...carried, stopped: true } }) } }
      }
      default: return refuse('That isn’t something you can do in a fight.')
    }
  },
}
