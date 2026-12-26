import { at, distance, DIRS, setupOf, sideOf, standing, unitOf } from './board'
import { armedWith, isGun, lunges, reachable, reaches, tilesOf, weaponOf, type Step } from './reach'
import { has, sideOn } from './skills'
import { armFor, canSmash, hoseTarget, pairArm, runTo, targetable } from './strike'
import { canJob, canOpen, canUse, dropped, jobsOf, take } from './turn'
import { CALL_COST, CHARGED_COST } from './tuning'
import { PARTS, type Aim, type ArmSide, type From, type Job, type Part, type State, type Tile } from './types'

/** One way for her to strike someone: where from, with which arm, and what she could aim at from there. */
export interface Option extends Step { target: string; arm: ArmSide; from: From; parts: Part[]; charged?: true; called?: true; /** She comes down behind this foe first. */ drop?: string }

/** Every way she could strike this turn, the least walking first. */
export const strikes = (s: State, id: string, target?: string): Option[] => ways(s, id, reachable(s, id), {}, target).sort((a, b) => a.path.length - b.path.length)
function ways(s: State, id: string, steps: readonly Step[], how: { charged?: true; called?: true }, target?: string): Option[] {
  const side = sideOf(s, id), arms = armedWith(s, id)
  const foes = standing(s).filter((u) => sideOf(s, u.id) !== side && (!target || u.id === target))
  return steps.flatMap((step) => arms.flatMap((arm) => {
    const w = armFor(s, id, step.to, { arm, ...how })!
    return foes.flatMap((f): Option[] => {
      if (!reaches(s, w, step.to, at(f))) return []
      const parts = targetable(s, f, step.to, w, how.called)
      return parts.length ? [{ ...step, target: f.id, arm, from: sideOn(s, f, step.to), parts, ...how }] : []
    })
  }))
}
/** Every way she could call it: any part, whichever side she's on. */
export const calls = (s: State, id: string, target?: string): Option[] => (has(s, id, 'call-it') && unitOf(s, id).charge >= CALL_COST ? ways(s, id, reachable(s, id), { called: true }, target).filter((o) => { const w = weaponOf(s, id, o.arm)!; return isGun(w) && w.pattern !== 'all' }) : [])
/** Every way she could come down behind somebody and strike. */
export const dropIns = (s: State, id: string): Option[] => (has(s, id, 'drop-in') ? standing(s).flatMap((f) => { const there = dropped(s, id, f.id), to = there && at(unitOf(there, id)); return there && to ? ways(there, id, [{ to, path: [at(unitOf(s, id)), to] }], {}).map((o) => ({ ...o, drop: f.id })) : [] }) : [])

/** Every way she could make a move with a partner, and which of them. */
export const pairMoves = (s: State, id: string, target?: string): (Option & { pair: string })[] => Object.keys(setupOf(s.mission, id).partners ?? {}).flatMap((pair) => strikes(s, id, target).filter((o) => pairArm(s, id, pair, o.target, o.to)).map((o) => ({ ...o, pair })))

/** The tile a tap on an enemy proposes: the nearest she can strike from. Finding a better side is the game (RG2). */
export const nearestStrike = (s: State, id: string, target: string): Option | null => strikes(s, id, target)[0] ?? null

/** Every way she could spend a Charge on her weapon's charged move: the tiles a lunge adds, the foes a pin or a hose could
 * take. */
export function chargedStrikes(s: State, id: string, target?: string): Option[] {
  if (!setupOf(s.mission, id).charged || unitOf(s, id).charge < CHARGED_COST) return []
  const plain = strikes(s, id, target)
  return armedWith(s, id).flatMap((arm): Option[] => {
    const w = weaponOf(s, id, arm)!
    if (w.charged === 'pin' || w.charged === 'blast' || w.charged === 'launch') return plain.filter((o) => o.arm === arm).map((o) => ({ ...o, charged: true }))
    if (w.charged === 'run') return plain.filter((o) => o.arm === arm && runTo(s, id, o.to, unitOf(s, o.target))).map((o) => ({ ...o, charged: true }))
    if (w.charged === 'sweep') return ways(s, id, reachable(s, id), { charged: true }, target).filter((o) => o.arm === arm)
    if (w.charged === 'hose') return plain.filter((o) => o.arm === arm && hoseTarget(s, id, { target: o.target, arm }, o.to)).map((o) => ({ ...o, charged: true }))
    if (w.charged !== 'lunge') return []
    return ways(s, id, lunges(s, id), { charged: true }, target).filter((o) => o.arm === arm)
  }).sort((a, b) => a.path.length - b.path.length)
}

/** The tiles she could open somebody's Collar from this turn. */
export const openings = (s: State, id: string): (Step & { whom: string })[] => s.units.filter((t) => t.held)
  .flatMap((t) => reachable(s, id).filter((p) => distance(p.to, at(t)) === 1 && canOpen(s, id, p.to, t.id)).map((p) => ({ ...p, whom: t.id })))

/** The switches she could throw this turn, and where from. */
export const throws = (s: State, id: string): (Step & { what: string })[] => (s.mission.switches ?? [])
  .flatMap((w) => reachable(s, id).filter((p) => canUse(s, id, p.to, w.id)).map((p) => ({ ...p, what: w.id })))

/** The barrels and pipes she could break open this turn, and where from. */
export const smashes = (s: State, id: string): (Step & { prop: string; arm: ArmSide })[] => s.cover.filter((c) => c.holds || c.shut)
  .flatMap((c) => armedWith(s, id).flatMap((arm) => reachable(s, id).filter((p) => canSmash(s, id, p.to, { prop: c.id, arm })).map((p) => ({ ...p, prop: c.id, arm }))))

/** Every job she could do from there with the unit on her back. */
export function jobs(s: State, id: string, where: Tile = at(unitOf(s, id))): Job[] {
  const all = jobsOf(s, id).flatMap((kind): Job[] => {
    if (kind === 'wall' || kind === 'shell') return tilesOf(s).map((t) => ({ kind, at: t }))
    if (kind === 'mend') return s.units.flatMap((u) => PARTS.map((part): Job => ({ kind, unit: u.id, part })))
    if (kind === 'watch') return DIRS.map((face) => ({ kind, face }))
    if (kind === 'blackout') return [{ kind }]
    if (kind === 'lock') return s.units.flatMap((u) => (['right', 'left'] as const).map((arm): Job => ({ kind, unit: u.id, arm })))
    return s.units.map((u): Job => ({ kind, unit: u.id }))
  })
  return all.filter((job) => canJob(s, id, where, job))
}

/** Whether a signature pointed there would do anything for three Charge. A Field can land on nobody it's for. A Swap always
 * moves two people, but that only matters if it leaves a wall, or if one of them has a foe beside her. */
export function signHelps(s: State, id: string, where: Tile, aim: Aim): boolean {
  const { cues } = take(s, { unit: id, to: where, sign: aim }), after = cues.slice(cues.findIndex((c) => c.kind === 'sign') + 1)
  if (after.some((c) => c.kind === 'hit' || c.kind === 'marked' || c.kind === 'later' || c.kind === 'mend' || c.kind === 'walled' || c.kind === 'sooner' || c.kind === 'bared' || c.kind === 'pinned' || (c.kind === 'charge' && c.why === 'spilled'))) return true
  return aim.kind === 'swap' && [where, at(unitOf(s, aim.unit))].some((t) => foesBeside(s, id, t).length > 0)
}
/** Whoever's standing right beside that tile, and not on her side. */
export const foesBeside = (s: State, id: string, tile: Tile): string[] => standing(s).filter((u) => sideOf(s, u.id) !== sideOf(s, id) && !u.held && distance(at(u), tile) === 1).map((u) => u.id)
