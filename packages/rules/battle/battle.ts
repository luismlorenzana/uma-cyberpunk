// The fight as contracts have it: `prepare`, `step`, `result`, pure and seeded. A step is one of the player's turns, or a
// rewind; the foes' turns are played inside it, so the player's moves alone replay the whole fight.
import { below, type Approach } from './approach'
import { isGuest, setupOf, sideOf } from './board'
import { fateOf, slotOf } from './foes'
import { foeTurn } from './brain'
import { onTerms, type Terms, type Worn } from './difficulty'
import { extraTiles } from './landing'
import { DRY_LOCK } from './missions/dry-lock'
import { LAST_LIFT, MIRRORED_LIFT, ORIGINAL_LIFT } from './missions/last-lift'
import { CHALLENGE, LAST_WAY } from './missions/leads'
import { HERALDS } from './missions/heralds'
import { SHIFT_CHANGE } from './missions/shift-change'
import { APPROACH, CAGE_CAR, FAR_SIDE, GATE, RELAY, RELAY_3, ROOFS, SWEEP, SWEEP_3 } from './missions/operations'
import { CAPITALS, HUSHES, QUEENS } from './missions/last'
import { LIEUTENANTS } from './missions/lieutenants'
import { CONTRACTS } from './missions/contracts'
import { CORES, eased, rigged, unfit, type Grown } from './rig'
import { CHARGE_MAX, RESONANCE_BAR, SALVAGE_KEEP } from './tuning'
import { begin, play, type Took } from './turn'
import { RpgError, type Kit, type Mission, type State, type Turn, type UnitSetup } from './types'

export const MISSIONS: Readonly<Record<string, Mission>> = Object.fromEntries([LAST_LIFT, SHIFT_CHANGE, DRY_LOCK, CHALLENGE, LAST_WAY, SWEEP, ROOFS, CAGE_CAR, RELAY, GATE, FAR_SIDE, APPROACH, SWEEP_3, RELAY_3, ...LIEUTENANTS, ...HERALDS, ...CAPITALS, ...QUEENS, ...HUSHES, ...CONTRACTS].map((m) => [m.id, m]))

/** What each of yours brings to her rig, by the seat she's in. */
export type Crew = Readonly<Record<string, Grown>>
export interface Fight {
  mission: string
  seed: number
  /** What went on at the bench. */
  kit: Kit
  /** How far each of them has got. Left out, they've only what their rigs do. */
  crew?: Crew | undefined
  /** How hard it is, and what the ship lets the Captain say. */
  terms?: Terms | undefined
  /** How it went on the bridge, if they came that way. */
  approach?: Approach | undefined
  /** The player's turns. */
  turns: Turn[]
  rewinds: number
  state: State
}
/** Take her turn, or go back to the start of the player's nth turn. */
export type Move = Turn | { rewind: number }

export const isCrewTurn = (s: State) => !!s.acting && sideOf(s, s.acting) === 'crew'

/** One turn as it was played, for a screen to show. */
export interface Played extends Took { before: State; turn: Turn }

/** Plays foes until it's the player's turn or it's over. */
function foes(state: State): Played[] {
  const out: Played[] = []
  while (state.acting && !isCrewTurn(state)) {
    const turn = foeTurn(state), next = play(state, turn)
    out.push({ ...next, before: state, turn })
    state = next.state
  }
  return out
}
/** The player's turn and every foe's after it, one by one. `step` without the pictures. */
export function playTurn(fight: Fight, turn: Turn): { fight: Fight; played: Played[] } {
  const mine: Played = { ...play(fight.state, turn), before: fight.state, turn }
  const played = [mine, ...foes(mine.state)]
  return { fight: { ...fight, turns: [...fight.turns, turn], state: played.at(-1)!.state }, played }
}

/** Her setup with what she was given: a whole rig from the Hangar, or just an arm from a bench. */
function outfit(u: UnitSetup, given: Kit[string] | undefined, grown: Grown | undefined): UnitSetup {
  // The first fights are in whatever came to hand, but what's between you comes along.
  if (!u.rig) return { ...u, ...(given && { arms: { left: given.left ?? u.arms.left, right: given.right ?? u.arms.right } }), ...(grown?.partners && { partners: grown.partners }), ...(grown?.moved && { moved: grown.moved }), ...(grown?.perks && { perks: grown.perks }) }
  // Nobody's sent out in more than she can carry. What you've put on her yourself is up to you, so that's refused.
  const rig = given ? { ...u.rig, ...given } : eased(u.rig, grown), why = unfit(rig, grown)
  if (why) throw new RpgError(`${u.id}: ${why}`)
  // What she came with is on her already, so she's built again from where she stood.
  return rigged({ ...u, charge: u.charge - (CORES[u.rig.core].charge ?? 0) }, rig, grown)
}

/** Inside an Operation (docs/rpg/definition.md §3, "What carries"): what broke on its earlier board comes in cracked, by slot, whatever's
 * fitted there now, and she has the Charge she had left, never more than she'd start with. The stop's full Charge is the most anybody
 * holds. */
function wear(u: UnitSetup, worn: Worn | undefined, full: boolean): UnitSetup {
  if (u.side !== 'crew' || (!worn && !full)) return u
  return { ...u, charge: full ? CHARGE_MAX : Math.min(u.charge, worn!.charge), ...(worn?.broken.length && { worn: worn.broken }) }
}

export function prepare(mission: string, seed: number, kit: Kit = {}, approach?: Approach, crew?: Crew, terms?: Terms): Fight {
  const alone = mission === LAST_LIFT.id && terms?.opening === 'original' ? ORIGINAL_LIFT : mission === LAST_LIFT.id && terms?.opening === 'mirrored' ? MIRRORED_LIFT : MISSIONS[mission]
  if (!alone) throw new RpgError(`There’s no mission called ${mission}.`)
  const plain = approach ? below(alone, approach) : alone
  for (const id of Object.keys(kit)) if (!plain.bench?.seats.includes(id) && !(plain.hangar && plain.units.some((u) => u.id === id && u.rig))) throw new RpgError(`${id} has no bench before ${mission}.`)
  // The landing's marked tiles beyond the five: the crew's level, and the Flight deck (docs/rpg/definition.md §3, "Landing").
  const level = Math.max(1, ...Object.values(crew ?? {}).map((c) => c.level ?? 1)), extra = extraTiles(level, !!terms?.rooms?.includes('flight-deck'))
  const met = onTerms(plain, terms, extra), m: Mission = { ...met, units: met.units.map((u) => wear(outfit(u, kit[u.id], crew?.[u.id]), terms?.carried?.[u.id], !!terms?.full)) }
  const { state } = begin(m, seed)
  return { mission, seed, kit, ...(crew && { crew }), ...(terms && { terms }), ...(approach && { approach }), turns: [], rewinds: 0, state: foes(state).at(-1)?.state ?? state }
}

export function step(fight: Fight, move: Move): Fight {
  if (!('rewind' in move)) return playTurn(fight, move).fight
  if (fight.state.over?.won) throw new RpgError('It’s already won.')
  if (fight.rewinds >= fight.state.mission.rewinds) throw new RpgError('No more turns to take back.')
  if (!Number.isInteger(move.rewind) || move.rewind < 0 || move.rewind >= fight.turns.length) throw new RpgError('There’s no such turn.')
  const turns = fight.turns.slice(0, move.rewind)
  return { ...replay(fight.mission, fight.seed, turns, fight.kit, fight.approach, fight.crew, fight.terms), rewinds: fight.rewinds + 1 }
}

export const replay = (mission: string, seed: number, turns: readonly Turn[], kit: Kit = {}, approach?: Approach, crew?: Crew, terms?: Terms): Fight => turns.reduce<Fight>(step, prepare(mission, seed, kit, approach, crew, terms))

/** What the fight hands back, in the shape of uma-engine's `BattleReport`. `who` maps the mission's seats to Heroines. */
export interface Report {
  encounter: string
  won: boolean
  fought: string[]
  barSpent: Record<string, number>
  moments: { kind: string; by: string; whom?: string; foe?: string }[]
  found: { id: string; count: number }[]
  /** Who goes home (docs/foes.md, "Freed"): every beaten woman of the ten peoples, by her slot, and whoever's Collar came open, by her
   * slot or, with none, her place on the board. */
  freed?: string[]
}

/** Null while it's still being fought. What broke can't be taken home (RG14): of the arms still whole on whoever knelt, two can, the
 * first two unless the player picks (`rpg/finish`'s `keep`), and whatever was fetched besides. */
export function result(fight: Fight, who: Readonly<Record<string, string>>): Report | null {
  const { state } = fight
  if (!state.over) return null
  const { bar } = state.mission, setup = (id: string) => setupOf(state.mission, id)
  const opened = state.units.filter((u) => isGuest(state, u.id) && !!setup(u.id).collar).map((u) => setup(u.id).slot ?? u.id)
  const beaten = state.units.filter((u) => (u.kneels || u.left) && sideOf(state, u.id) === 'foe' && !!setup(u.id).slot && !!slotOf(setup(u.id).slot!) && fateOf(setup(u.id)) === 'freed').map((u) => setup(u.id).slot!)
  const freed = [...new Set([...opened, ...beaten])]
  const moments = state.happened.flatMap((h) => {
    const by = who[h.by], whom = h.whom && who[h.whom]
    return by ? [{ kind: h.kind, by, ...(whom && { whom }), ...(h.foe && { foe: h.foe }) }] : []
  })
  return {
    encounter: fight.mission, won: state.over.won, fought: Object.values(who),
    // What the mission takes, the same won or lost, and more for a name that was called.
    barSpent: Object.fromEntries(Object.entries(who).flatMap(([seat, id]) => { const spent = (bar ?? 0) + (state.happened.some((h) => h.kind === 'resonance' && h.by === seat) ? RESONANCE_BAR : 0); return spent ? [[id, spent]] : [] })),
    moments, found: state.over.won ? [...salvage(state).slice(0, SALVAGE_KEEP), ...state.found].map((id) => ({ id, count: 1 })) : [],
    ...(state.over.won && freed.length && { freed }),
  }
}
/** Whether those can come home of what was offered: two at most, each one of the whole parts, so two of a kind only if two were left. */
export function keepable(offered: readonly string[], keep: readonly string[]): boolean {
  const left = [...offered]
  return keep.length <= SALVAGE_KEEP && keep.every((id) => { const at = left.indexOf(id); if (at < 0) return false; left.splice(at, 1); return true })
}
/** Every arm still whole on whoever knelt, each by itself (definition section 8): two whole rifles are two rifles to choose from. */
export function salvage(s: State): string[] {
  return s.units.filter((u) => u.kneels && sideOf(s, u.id) === 'foe').flatMap((u) => {
    const { arms } = s.mission.units.find((x) => x.id === u.id)!
    return (['right', 'left'] as const).flatMap((side) => (arms[side] && u.hp[side] > 0 ? [`arm/${arms[side]}`] : []))
  })
}
