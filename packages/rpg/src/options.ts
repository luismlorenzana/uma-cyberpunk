import { at, distance, fromSide, setupOf, sideOf, standing, unitOf } from './board'
import { armedWith, lunges, reachable, reaches, tilesOf, weaponOf, type Step } from './reach'
import { aimable, hoseTarget, showing } from './strike'
import { canJob, canOpen, canUse, jobsOf } from './turn'
import { CHARGED_COST } from './tuning'
import { PARTS, type ArmSide, type From, type Job, type Part, type State, type Tile } from './types'

/** One way for her to strike someone: where from, with which arm, and what she could aim at from there. */
export interface Option extends Step { target: string; arm: ArmSide; from: From; parts: Part[]; charged?: true }

/** Every way she could strike this turn, the least walking first. */
export function strikes(s: State, id: string, target?: string): Option[] {
  const side = sideOf(s, id), arms = armedWith(s, id)
  const foes = standing(s).filter((u) => sideOf(s, u.id) !== side && (!target || u.id === target))
  return reachable(s, id).flatMap((step) => foes.flatMap((f) => arms.flatMap((arm): Option[] => {
    if (!reaches(s, weaponOf(s, id, arm)!, step.to, at(f))) return []
    const from = fromSide(f, step.to)
    const parts = aimable(weaponOf(s, id, arm)!, showing(f, from))
    return parts.length ? [{ ...step, target: f.id, arm, from, parts }] : []
  }))).sort((a, b) => a.path.length - b.path.length)
}

/** The tile a tap on an enemy proposes: the nearest she can strike from. Finding a better side is the game (RG2). */
export const nearestStrike = (s: State, id: string, target: string): Option | null => strikes(s, id, target)[0] ?? null

/** Every way she could spend a Charge on her weapon's charged move: the tiles a lunge adds, the foes a pin or a hose could
 * take. */
export function chargedStrikes(s: State, id: string, target?: string): Option[] {
  if (!setupOf(s.mission, id).charged || unitOf(s, id).charge < CHARGED_COST) return []
  const plain = strikes(s, id, target)
  return armedWith(s, id).flatMap((arm): Option[] => {
    const w = weaponOf(s, id, arm)!, side = sideOf(s, id)
    if (w.charged === 'pin' || w.charged === 'blast' || w.charged === 'launch') return plain.filter((o) => o.arm === arm).map((o) => ({ ...o, charged: true }))
    if (w.charged === 'hose') return plain.filter((o) => o.arm === arm && hoseTarget(s, id, { target: o.target, arm }, o.to)).map((o) => ({ ...o, charged: true }))
    if (w.charged !== 'lunge') return []
    const foes = standing(s).filter((u) => sideOf(s, u.id) !== side && (!target || u.id === target))
    return lunges(s, id).flatMap((step) => foes.flatMap((f): Option[] => {
      if (!reaches(s, w, step.to, at(f))) return []
      const from = fromSide(f, step.to), parts = showing(f, from)
      return parts.length ? [{ ...step, target: f.id, arm, from, parts, charged: true }] : []
    }))
  }).sort((a, b) => a.path.length - b.path.length)
}

/** The tiles she could open somebody's Collar from this turn. */
export const openings = (s: State, id: string): (Step & { whom: string })[] => s.units.filter((t) => t.held)
  .flatMap((t) => reachable(s, id).filter((p) => distance(p.to, at(t)) === 1 && canOpen(s, id, p.to, t.id)).map((p) => ({ ...p, whom: t.id })))

/** The switches she could throw this turn, and where from. */
export const throws = (s: State, id: string): (Step & { what: string })[] => (s.mission.switches ?? [])
  .flatMap((w) => reachable(s, id).filter((p) => canUse(s, id, p.to, w.id)).map((p) => ({ ...p, what: w.id })))

/** Every job she could do from there with the unit on her back. */
export function jobs(s: State, id: string, where: Tile = at(unitOf(s, id))): Job[] {
  const all = jobsOf(s, id).flatMap((kind): Job[] => {
    if (kind === 'wall' || kind === 'shell') return tilesOf(s).map((t) => ({ kind, at: t }))
    if (kind === 'mend') return s.units.flatMap((u) => PARTS.map((part): Job => ({ kind, unit: u.id, part })))
    return s.units.map((u): Job => ({ kind, unit: u.id }))
  })
  return all.filter((job) => canJob(s, id, where, job))
}
