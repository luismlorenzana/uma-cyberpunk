// Who you fight (docs/foes.md): the ranks, what the rank and file do together, and each people's one way of fighting. The names,
// lines and pictures are the pack's, by slot. A foe picks from the same rules as anybody else, and everything here can be seen
// before it happens.
import { at, distance, heightAt, inside, isGuest, keyOf, present, same, setupOf, sideOf, standing, unitOf, wallsFor } from './board'
import { around, flooded, groundAt, pour } from './terrain'
import { DECK_REACH, FAST, HEAVIER, LIGHTER, SEAL_HP } from './tuning'
import type { Cue, Part, State, Tile, Unit, UnitSetup } from './types'

/** `duel`: one of them picks one of yours, and the rest leave her to it. `seal`: every way out is shut but one. `flood`: the water
 * keeps rising. `decoy`: the first blow lands on nothing. `burn`: the floor's alight where they strike. `shrug`: the first break
 * doesn't take. `unseen`: nobody can aim at her from a distance until she's struck. `freeze`: where one's charged, nobody can run.
 * `pack`: three of them strike as one. */
export type Way = 'duel' | 'seal' | 'flood' | 'decoy' | 'burn' | 'shrug' | 'unseen' | 'freeze' | 'pack' | 'unlit'
/** By the first two parts of a slot, as the canon's `games/cyberpunk/foes.md` has it, and the tenth as the book set it (#249). */
export const WAYS: Readonly<Record<string, Way | null>> = {
  'arclight.outer': 'duel', 'arclight.inner': 'seal', 'nacre.outer': 'flood', 'nacre.inner': 'decoy', 'cindervale.outer': 'burn',
  'cindervale.inner': 'shrug', 'far-meridian.outer': 'unseen', 'far-meridian.inner': 'freeze', 'virelai.outer': 'pack', 'virelai.inner': 'unlit',
}
export type Rank = 'lieutenant' | 'herald' | 'queen'
export interface Slot { people: string; rank: Rank; n: number; way: Way | null }
/** `arclight.outer.herald-1`, as its parts, or null when it isn't one of the ninety. */
export function slotOf(slot: string): Slot | null {
  const m = /^([a-z-]+\.(?:outer|inner))\.(queen|herald|lieutenant)(?:-([1-5]))?$/.exec(slot), people = m?.[1] ?? '', rank = m?.[2] as Rank | undefined, n = Number(m?.[3] ?? 1)
  if (!rank || !(people in WAYS) || (rank === 'queen') !== !m![3] || n > { queen: 1, herald: 3, lieutenant: 5 }[rank]) return null
  return { people, rank, n, way: WAYS[people]! }
}

/** What becomes of her when she's beaten. A woman of the ten peoples is cut free and goes home. Only the Choir itself ends: its
 * machines, and its ten Queens. Nobody's hurt, and nobody joins the crew. */
export type Fate = 'freed' | 'ends'
export const fateOf = (setup: UnitSetup): Fate => (setup.machine || setup.fixed || setup.tier === 'queen' ? 'ends' : 'freed')

export const wayOf = (s: State, id: string): Way | undefined => setupOf(s.mission, id).way
/** The highest of them still standing. She's the one who challenges, seals and floods. */
const RANKS = ['queen', 'herald', 'lieutenant', 'voice'] as const
export function leaderOf(s: State, way: Way): Unit | null {
  const theirs = standing(s).filter((u) => wayOf(s, u.id) === way && !u.taken), place = (u: Unit) => { const i = RANKS.indexOf(setupOf(s.mission, u.id).tier as (typeof RANKS)[number]); return i < 0 ? RANKS.length : i }
  return theirs.reduce<Unit | null>((a, b) => (!a || place(b) < place(a) ? b : a), null)
}
const yours = (s: State) => standing(s).filter((u) => sideOf(s, u.id) === 'crew' && !u.taken && !isGuest(s, u.id) && !setupOf(s.mission, u.id).fixed)
const nearest = (all: Unit[], to: Unit) => [...all].sort((a, b) => distance(at(a), at(to)) - distance(at(b), at(to)))[0]

// --- the rank and file -------------------------------------------------------------------------------------------------------
/** Soldiers near each other earn a Charge more while their lead voice is standing and whole. */
export function inVoice(s: State, u: Unit): boolean {
  const setup = setupOf(s.mission, u.id), sings = (o: Unit) => { const k = setupOf(s.mission, o.id); return !!k.sings && !o.taken && sideOf(s, o.id) === sideOf(s, u.id) }
  return !!setup.sings && !u.taken && standing(s).some((o) => setupOf(s.mission, o.id).tier === 'voice' && sings(o)) && standing(s).some((o) => o.id !== u.id && sings(o) && distance(at(o), at(u)) <= 2)
}
/** Break any part of her and they all lose the Charge they were holding. */
export function silenced(s: State, voice: Unit, cues: Cue[]): void {
  for (const o of standing(s)) if (setupOf(s.mission, o.id).sings && o.id !== voice.id && o.charge > 0) { o.charge = 0; cues.push({ kind: 'charge', unit: o.id, now: 0, why: 'spilled' }) }
}

// --- as one of them starts her turn ------------------------------------------------------------------------------------------
/** The ways out that are still open. */
export const openExits = (s: State) => (s.mission.exits ?? []).filter((e) => !s.sealed.includes(e.id))
/** What she does before she moves, if she's the one who does it: a challenge, a door shut, the water let in, a word to one of hers. */
export function opens(s: State, u: Unit, cues: Cue[]): void {
  const way = wayOf(s, u.id), setup = setupOf(s.mission, u.id)
  if (u.taken || sideOf(s, u.id) !== 'foe') return
  if (way && leaderOf(s, way)?.id === u.id) {
    if (way === 'duel' && !(s.duel?.by === u.id && yours(s).some((o) => o.id === s.duel!.whom))) {
      const whom = nearest(yours(s), u)
      s.duel = whom ? { by: u.id, whom: whom.id } : null
      if (whom) cues.push({ kind: 'challenge', unit: u.id, whom: whom.id })
    }
    if (way === 'seal' && openExits(s).length > 1 && !s.shutting) seal(s, u, cues)
    if (way === 'flood') {
      // From her own feet at first, then a tile further each time, on her feet's level and below, never up: so getting above it answers it.
      const wet = flooded(s), level = heightAt(s.mission, at(u))
      pour(s, (wet.length ? wet.flatMap((t) => around(s, t)) : around(s, at(u))).filter((t) => heightAt(s.mission, t) <= level), 'water', cues)
    }
  }
  if (setup.tier === 'herald') {
    u.beat = !u.beat
    // Every other turn, one of hers goes again: whoever's nearest to one of yours and has already been, of those within a Deck's reach of
    // her, so cutting her off from her soldiers answers it (docs/foes.md, "The ranks").
    const theirs = u.beat ? standing(s).filter((o) => setupOf(s.mission, o.id).sings && !o.taken && o.next > s.time && distance(at(o), at(u)) <= DECK_REACH) : [], target = yours(s)
    const again = theirs.sort((a, b) => Math.min(...target.map((t) => distance(at(a), at(t)))) - Math.min(...target.map((t) => distance(at(b), at(t)))))[0]
    if (again && target.length) { again.next = s.time; cues.push({ kind: 'conducts', unit: u.id, whom: again.id }) }
  }
}
/** Shuts one way out: whichever most of yours are nearest to, so the last one's the one you didn't choose. A way somebody's standing in
 * can't shut: it waits, still open, and shuts the moment its tile's clear (`shutWaiting`). */
function seal(s: State, u: Unit, cues: Cue[]) {
  const near = (tiles: readonly Tile[]) => yours(s).reduce((n, o) => n + Math.min(...tiles.map((t) => distance(t, at(o)))), 0)
  const exit = [...openExits(s)].sort((a, b) => near(a.tiles) - near(b.tiles))[0]!
  s.shutting = exit.id
  shutWaiting(s, cues, u.id)
}
/** The way she's shutting, shut, once nobody's in it: then it counts as shut, with its barrier down. Checked after every turn. */
export function shutWaiting(s: State, cues: Cue[], by = leaderOf(s, 'seal')?.id ?? ''): void {
  const exit = s.shutting && (s.mission.exits ?? []).find((e) => e.id === s.shutting)
  if (!exit || exit.tiles.some((t) => present(s).some((o) => same(at(o), t)))) return
  delete s.shutting
  s.sealed.push(exit.id)
  for (const [i, t] of exit.tiles.entries()) if (!s.cover.some((c) => same(c.at, t))) s.cover.push({ id: `seal-${exit.id}-${i}`, hp: SEAL_HP, at: t, shut: true })
  cues.push({ kind: 'sealed', unit: by, exit: exit.id })
}

// --- as she's struck -----------------------------------------------------------------------------------------------------------
/** Whether the first blow at her lands on a decoy, and where she'd really be: the furthest she can get in two tiles. */
export function decoyAt(s: State, t: Unit, from: Tile): Tile | null {
  // A Queen's rig is part of the board: none of it slips away.
  if (wayOf(s, t.id) !== 'decoy' || t.once.includes('decoy') || t.taken || setupOf(s.mission, t.id).limb || setupOf(s.mission, t.id).aloft) return null
  const walls = wallsFor(s, t.id), out: Tile[] = []
  for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) { const k: Tile = [t.x + dx, t.z + dz], n = Math.abs(dx) + Math.abs(dz); if (n >= 1 && n <= 2 && inside(s.mission, k) && !walls.has(keyOf(...k)) && !present(s).some((o) => same(at(o), k)) && groundAt(s, k) !== 'fire') out.push(k) }
  return out.sort((a, b) => distance(b, from) - distance(a, from) || a[1] - b[1] || a[0] - b[0])[0] ?? null
}
/** Whether she can be reached from there, by any blow there is: a weapon, a join, a hack, a drop-in, a signature of any shape, a shell or
 * a watch. Somebody unseen has to be found: stand beside her, or wait until she strikes; a Queen's Core, up on her rig, only from beside
 * her (docs/foes.md). `there` is where she is, or is stepping to. */
export const inSight = (t: Unit, where: Tile, there: Tile = at(t)): boolean => !t.hidden || distance(where, there) <= 1
/** The Lift Exchange's way (the book's, #249): she lights one of your sides each turn, and comes in from the other. Her blow from the front
 * lands on the flank that isn't lit, which turns over with every turn taken, so it's on the forecast before anybody moves. */
export const unlitSide = (s: State): 'left' | 'right' => (s.turns % 2 ? 'left' : 'right')
/** What a duel does to a blow: anybody but the one she picked does half. */
export const duelShare = (s: State, by: string, target: string): number => (s.duel?.by === target && s.duel.whom !== by && unitOf(s, target).here ? 0.5 : 1)
/** Whether the pack's all there: three of them round the same one of yours, and they strike as one. */
export const packed = (s: State, id: string, target: Unit): boolean => wayOf(s, id) === 'pack' && standing(s).filter((o) => wayOf(s, o.id) === 'pack' && sideOf(s, o.id) === sideOf(s, id) && distance(at(o), at(target)) <= 2).length >= 3

/** A Herald at half her Core: she drops her armour, and she's fast. */
export function sheds(s: State, t: Unit, cues: Cue[]): void {
  const setup = setupOf(s.mission, t.id)
  if (setup.tier !== 'herald' || t.fast || t.kneels || t.hp.core > setup.hp.core / 2) return
  t.fast = true
  for (const arm of ['left', 'right'] as const) if (setup.arms[arm] === 'shield' || setup.arms[arm] === 'plate') t.hp[arm] = 0
  t.next = Math.max(s.time, s.time + (t.next - s.time) * FAST)
  cues.push({ kind: 'sheds', unit: t.id })
}

// --- when she comes back --------------------------------------------------------------------------------------------------------
/** What a named foe will remember of a fight: the first part you broke, by her slot. */
export function scars(s: State): Record<string, Part> {
  return Object.fromEntries(s.mission.units.flatMap((u) => { const { broken } = unitOf(s, u.id); return u.slot && broken.length ? [[u.slot, broken[0]!]] : [] }))
}
/** A Lieutenant in the third act: the part you broke has been built again heavier, and the one across from it paid for that. This
 * time she stays to the end. */
export function returned({ retreats: _, ...setup }: UnitSetup, scar: Part | undefined): UnitSetup {
  if (!scar) return setup
  const thin: Part = ({ left: 'right', right: 'left', legs: 'core', core: 'legs' } as const)[scar]
  return { ...setup, hp: { ...setup.hp, [scar]: Math.round(setup.hp[scar] * HEAVIER), [thin]: Math.round(setup.hp[thin] * LIGHTER) } }
}
