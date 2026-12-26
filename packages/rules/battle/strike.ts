// One attack from start to finish: the strike, whoever joins it, and the answer. The forecast runs this same code on a
// copy, which is why it can promise what it shows.
import { fromSide, at, distance, heightAt, inside, keyOf, present, same, setupOf, sideOf, solid, standing, STEP, toward, unitOf, wallsFor } from './board'
import { lands } from './luck'
import { armedWith, coverBetween, reaches, weaponOf } from './reach'
import { crack, groundAt, isLive, liveTiles, pour, smokeBetween } from './terrain'
import { ARMS, BELOW_SHARE, BUMP, BURN, CHARGED_COST, COVER_SHARE, DRAG, FALL, FROM_SHARE, HEIGHT_MOST, HEIGHT_SHARE, JOIN_SHARE, JOINERS, MARK_SHARE, PUSH, SHIELD_SHARE, SHOCK } from './tuning'
import { RpgError, type ArmSide, type Cue, type From, type HitBy, type Part, type State, type Strike, type Tile, type Unit, type Weapon } from './types'

/** What an attacker on that side can hit. A broken arm leaves that side of the Core open; a broken part is gone; and a
 * Collared woman's Core is never a target. */
export function showing(u: Unit, from: From): Part[] {
  const parts: Part[] = from === 'front' ? ['core', 'right', 'left', 'legs'] : from === 'back' ? ['core', 'legs'] : [u.hp[from] > 0 ? from : 'core', 'legs']
  return parts.filter((p) => u.hp[p] > 0 && !(p === 'core' && u.held))
}

/** Of the parts she's showing, the ones that weapon can hit. */
export const aimable = (w: Weapon, seen: readonly Part[]): Part[] => (w.only ? seen.filter((p) => w.only!.includes(p)) : [...seen])

/** A shield or a plate halves what comes from the front and from its own side. */
export function shielded(s: State, u: Unit, from: From): boolean {
  return (['left', 'right'] as const).some((arm) => {
    const held = setupOf(s.mission, u.id).arms[arm]
    return !!held && !!ARMS[held].shield && u.hp[arm] > 0 && (from === 'front' || from === arm)
  })
}

export interface Blow { from: From; dull: boolean; amount: number; cover: string | null; smoke: boolean }
const heightShare = (rise: number) => (rise < 0 ? BELOW_SHARE : Math.min(HEIGHT_MOST, HEIGHT_SHARE * rise))
/** What one hit from there does to one part, whoever it is. */
export function blowFrom(s: State, w: Weapon, where: Tile, target: Unit, by: HitBy, facing?: From): Blow {
  const from = facing ?? fromSide(target, where)
  const rise = heightAt(s.mission, where) - heightAt(s.mission, at(target))
  const height = heightShare(rise)
  const guard = shielded(s, target, from), cover = setupOf(s.mission, target.id).hovers ? null : coverBetween(s, where, at(target))
  // One thing in the way is as good as two.
  const smoke = !cover && smokeBetween(s, where, at(target))
  const full = Math.floor(w.power * FROM_SHARE[from] * (1 + height) * (guard ? SHIELD_SHARE : 1) * (cover || smoke ? COVER_SHARE : 1) * (target.marked > s.time ? MARK_SHARE : 1))
  return { from, dull: guard || !!cover || smoke, cover, smoke, amount: Math.max(1, by === 'join' ? Math.floor(full * JOIN_SHARE) : full) }
}

/** What's next to what, for a weapon that hits two: the Core first. */
const NEXT: Readonly<Record<Part, readonly Part[]>> = { core: ['legs', 'right', 'left'], left: ['core', 'legs'], right: ['core', 'legs'], legs: ['core', 'right', 'left'] }
export const closest = (u: Unit, parts: readonly Part[]): Part => parts.reduce((a, b) => (u.hp[b] < u.hp[a] ? b : a))

/** Who'd join a strike on that target, from where they stand now, in the order they'd go. */
export function joiners(s: State, striker: string, target: string, part?: Part): { unit: string; arm: ArmSide; part: Part }[] {
  const side = sideOf(s, striker), t = unitOf(s, target)
  // Nobody piles on somebody who's being made to do it.
  if (t.held) return []
  const out: { unit: string; arm: ArmSide; part: Part }[] = []
  for (const u of standing(s)) {
    if (u.id === striker || sideOf(s, u.id) !== side || u.charge < 1 || !setupOf(s.mission, u.id).reactions.includes('join')) continue
    const arm = armedWith(s, u.id).find((a) => reaches(s, weaponOf(s, u.id, a)!, at(u), at(t)))
    if (!arm) continue
    const seen = aimable(weaponOf(s, u.id, arm)!, showing(t, fromSide(t, at(u))))
    if (seen.length) out.push({ unit: u.id, arm, part: part && seen.includes(part) ? part : closest(t, seen) })
    if (out.length === JOINERS) break
  }
  return out
}

function spend(s: State, u: Unit, cues: Cue[]) {
  u.charge -= 1
  cues.push({ kind: 'charge', unit: u.id, now: u.charge, why: 'spent' })
}

function breakPart(s: State, by: string, t: Unit, part: Part, cues: Cue[]) {
  cues.push({ kind: 'break', target: t.id, part })
  if (t.charge > 0) { t.charge = 0; cues.push({ kind: 'charge', unit: t.id, now: 0, why: 'spilled' }) }
  if (part === 'core') {
    t.kneels = true
    cues.push({ kind: 'kneel', unit: t.id })
    const { goal } = s.mission
    if (goal.kind !== 'cancel' && goal.unit === t.id) s.over = { won: false, why: goal.kind === 'rescue' ? 'hurt' : 'fell' }
  }
  for (const c of [...s.counts]) {
    const setup = s.mission.counts.find((k) => k.id === c.id)!
    if (setup.unit !== t.id || (part !== 'core' && setup.part !== part)) continue
    s.counts = s.counts.filter((k) => k.id !== c.id)
    s.happened.push({ kind: 'disarmed', by, foe: t.id })
    cues.push({ kind: 'cancel', count: c.id })
    if (s.mission.goal.kind === 'cancel' && s.mission.goal.count === c.id) s.over = { won: true }
  }
}

/** Harm landing on one part, whatever sent it. Says whether the part broke. */
export function dealt(s: State, by: HitBy, unit: string, t: Unit, part: Part, amount: number, dull: boolean, cues: Cue[], led = unit): boolean {
  const was = t.hp[part], took = Math.min(was, amount)
  t.hp[part] = was - took
  cues.push({ kind: 'hit', by, unit, target: t.id, part, amount: took, was, now: t.hp[part], dull })
  const broke = t.hp[part] === 0
  if (broke) breakPart(s, led, t, part, cues)
  const setup = setupOf(s.mission, t.id)
  if (setup.retreats && !t.kneels && t.here && t.hp.core <= setup.hp.core / 2) {
    t.here = false; t.left = true
    for (const c of s.counts.filter((k) => s.mission.counts.find((x) => x.id === k.id)!.unit === t.id)) cues.push({ kind: 'cancel', count: c.id })
    s.counts = s.counts.filter((k) => s.mission.counts.find((x) => x.id === k.id)!.unit !== t.id)
    cues.push({ kind: 'leave', unit: t.id })
  }
  return broke
}
/** Knelt, or broken off and left: either way there's nobody there to hit. */
const gone = (t: Unit) => t.kneels || !t.here
const legsOf = (u: Unit): Part => (u.hp.legs > 0 ? 'legs' : 'core')

// --- the ground ------------------------------------------------------------------------------------------------------------
/** She's above it, or she's part of the board. */
const clearOf = (s: State, u: Unit) => { const setup = setupOf(s.mission, u.id); return !!setup.hovers || !!setup.fixed }
/** She's gone through live ground. */
export function shock(s: State, by: string, u: Unit, tiles: readonly Tile[], cues: Cue[]): void {
  if (!s.over && !gone(u) && !clearOf(s, u) && tiles.some((t) => isLive(s, t))) dealt(s, 'ground', by, u, 'core', SHOCK, false, cues)
}
/** Changes the ground, and shocks whoever's standing where it's just gone live. */
export function charge(s: State, by: string | null, cues: Cue[], how: () => void): void {
  const was = liveTiles(s)
  how()
  if (liveTiles(s) !== was) for (const u of standing(s)) if (!was.has(keyOf(u.x, u.z))) shock(s, by ?? u.id, u, [at(u)], cues)
}
/** A blast on those tiles breaks open whatever holds something there, and lights any oil. */
export function blast(s: State, by: string | null, tiles: readonly Tile[], power: number, cues: Cue[]): void {
  charge(s, by, cues, () => {
    for (const c of s.cover.filter((k) => k.holds && tiles.some((t) => same(t, k.at)))) crack(s, c.id, power, cues)
    const oil = tiles.filter((t) => groundAt(s, t) === 'oil')
    if (oil.length) pour(s, oil, 'fire', cues)
  })
}
/** What the ground does to whoever ends her turn on it. Live ground has already had her if she walked in. */
export function linger(s: State, u: Unit, cues: Cue[]): void {
  if (s.over || gone(u) || clearOf(s, u)) return
  if (groundAt(s, at(u)) === 'fire') dealt(s, 'ground', u.id, u, legsOf(u), BURN, false, cues)
  if (!cues.some((c) => c.kind === 'hit' && c.by === 'ground' && c.target === u.id && c.part === 'core')) shock(s, u.id, u, [at(u)], cues)
}
/** An open airlock drags everyone in its line toward it, the nearest first. Whoever can't be shoved stays put. */
export function drag(s: State, by: string, line: readonly Tile[], cues: Cue[]): void {
  for (const [i, t] of line.entries()) {
    const u = present(s).find((o) => same(at(o), t))
    if (!u || u.held || setupOf(s.mission, u.id).fixed || setupOf(s.mission, u.id).steady) continue
    const path = [t], walls = wallsFor(s, u.id)
    for (const to of line.slice(Math.max(0, i - DRAG), i).reverse()) {
      if (walls.has(keyOf(...to)) || present(s).some((o) => same(at(o), to))) break
      path.push(to)
    }
    if (path.length < 2) continue
    ;[u.x, u.z] = path.at(-1)!
    cues.push({ kind: 'push', unit: u.id, by, path, fell: 0, into: null })
    shock(s, by, u, path.slice(1), cues)
  }
}

/** Shoves her straight away from `from`: off a ledge, into somebody, or into the water. A wall or a step up stops her dead. */
export function push(s: State, by: string, t: Unit, from: Tile, tiles: number, cues: Cue[]): void {
  const [dx, dz] = STEP[toward(from, at(t))], walls = new Set([...solid(s), ...s.cover.map((c) => c.at)].map((w) => keyOf(...w)))
  const path: Tile[] = [at(t)]
  let fell = 0, into: Unit | null = null
  // A Collar keeps her on her route.
  for (let i = 0; i < (setupOf(s.mission, t.id).steady || t.held ? 0 : tiles); i += 1) {
    const [x, z] = path.at(-1)!, to: Tile = [x + dx, z + dz], drop = heightAt(s.mission, [x, z]) - heightAt(s.mission, to)
    if (!inside(s.mission, to) || walls.has(keyOf(...to)) || drop < 0) break
    into = present(s).find((o) => o.id !== t.id && same(at(o), to)) ?? null
    if (into) break
    path.push(to); fell += drop
  }
  ;[t.x, t.z] = path.at(-1)!
  cues.push({ kind: 'push', unit: t.id, by, path, fell, into: into?.id ?? null })
  // A fall and a bump both land on the Legs, or on the Core once those are gone.
  if (fell) dealt(s, 'push', by, t, legsOf(t), FALL * fell, false, cues)
  if (into) { if (!gone(t)) dealt(s, 'push', by, t, legsOf(t), BUMP, false, cues); if (!s.over && !gone(into)) dealt(s, 'push', by, into, legsOf(into), BUMP, false, cues) }
  if (path.length > 1) shock(s, by, t, [at(t)], cues)
}

/** One weapon's hits on one target. Says whether anything broke. What comes of it is told of whoever `led` the attack. */
function hit(s: State, by: HitBy, unit: string, arm: ArmSide, target: string, pick: Part | undefined, cues: Cue[], led = unit, facing?: From): boolean {
  const a = unitOf(s, unit), t = unitOf(s, target), w = weaponOf(s, unit, arm)!
  const blow = blowFrom(s, w, at(a), t, by, facing), seen = aimable(w, showing(t, blow.from))
  if (!seen.length) return false
  cues.push({ kind: 'attack', by, unit, target, arm, from: blow.from, cover: blow.cover, ...(blow.smoke && { smoke: true as const }) })
  const first = pick && seen.includes(pick) ? pick : closest(t, seen)
  const parts = w.pattern === 'all' ? seen : w.pattern === 'two' ? [first, ...NEXT[first].filter((p) => seen.includes(p)).slice(0, 1)] : [first]
  let broke = false
  for (const [n, part] of parts.entries()) {
    broke = dealt(s, by, unit, t, part, lands(blow.amount, { seed: s.seed, turn: s.turns, by: unit, target, part, n }), blow.dull, cues, led) || broke
    if (gone(t)) break
  }
  if (blow.cover) charge(s, led, cues, () => crack(s, blow.cover!, blow.amount, cues))
  return broke
}

/** Whether she could strike that barrel or that pipe from `where`. A crate isn't worth a turn. */
export function canSmash(s: State, unit: string, where: Tile, { prop, arm }: { prop: string; arm: ArmSide }): boolean {
  const c = s.cover.find((k) => k.id === prop), w = weaponOf(s, unit, arm)
  return !!c?.holds && !!w && reaches(s, w, where, c.at)
}
export function smash(s: State, u: Unit, { prop, arm }: { prop: string; arm: ArmSide }, cues: Cue[]): void {
  const c = s.cover.find((k) => k.id === prop)!, { power } = weaponOf(s, u.id, arm)!
  u.face = toward(at(u), c.at)
  cues.push({ kind: 'face', unit: u.id, face: u.face }, { kind: 'smash', unit: u.id, prop, arm })
  charge(s, u.id, cues, () => crack(s, prop, Math.floor(power * (1 + heightShare(heightAt(s.mission, at(u)) - heightAt(s.mission, c.at)))), cues))
}

export function checkStrike(s: State, unit: string, where: Tile, strike: Strike): void {
  const t = s.units.find((u) => u.id === strike.target), w = weaponOf(s, unit, strike.arm)
  if (!t || !t.here || t.kneels || sideOf(s, t.id) === sideOf(s, unit)) throw new RpgError('There’s nobody to strike there.')
  if (!w) throw new RpgError('That arm has nothing to strike with.')
  if (!reaches(s, w, where, at(t))) throw new RpgError('She can’t reach from there.')
  const seen = aimable(w, showing(t, fromSide(t, where)))
  if (!seen.length) throw new RpgError('There’s nothing there she’d want to hit.')
  if (strike.charged && (!w.charged || !setupOf(s.mission, unit).charged || unitOf(s, unit).charge < CHARGED_COST)) throw new RpgError('She hasn’t the Charge for that.')
  if (strike.part && w.pattern !== 'all' && !seen.includes(strike.part)) throw new RpgError('That part can’t be hit from there.')
}

/** A heavy rig takes the first one between her turns for nothing. */
const freeCover = (s: State, u: Unit) => !!setupOf(s.mission, u.id).bulky && !u.covered
/** Who'd step in front of a strike on `target`: somebody beside her with a shield arm, a Charge, and nothing already in the way. */
export function coverFor(s: State, striker: string, target: string): Unit | null {
  const t = unitOf(s, target), side = sideOf(s, target)
  if (shielded(s, t, fromSide(t, at(unitOf(s, striker))))) return null
  return standing(s).find((u) => u.id !== target && sideOf(s, u.id) === side && (u.charge > 0 || freeCover(s, u)) && setupOf(s.mission, u.id).reactions.includes('cover')
    && distance(at(u), at(t)) === 1 && Math.abs(heightAt(s.mission, at(u)) - heightAt(s.mission, at(t))) <= 1
    && (['left', 'right'] as const).some((arm) => { const held = setupOf(s.mission, u.id).arms[arm]; return !!held && !!ARMS[held].shield && u.hp[arm] > 0 })) ?? null
}
/** A hose's second target: whoever stands beside the first and is still in reach. */
export function hoseTarget(s: State, unit: string, strike: Pick<Strike, 'target' | 'arm'>, where: Tile = at(unitOf(s, unit))): string | null {
  const w = weaponOf(s, unit, strike.arm)!, t = unitOf(s, strike.target), side = sideOf(s, unit)
  return standing(s).find((u) => u.id !== t.id && sideOf(s, u.id) !== side && !u.held && distance(at(u), at(t)) === 1 && reaches(s, w, where, at(u)) && showing(u, fromSide(u, where)).length > 0)?.id ?? null
}

/** The whole exchange, on `s` as it stands after the move. */
export function exchange(s: State, unit: string, strike: Strike, cues: Cue[]): void {
  const a = unitOf(s, unit), t = unitOf(s, strike.target)
  a.face = toward(at(a), at(t))
  cues.push({ kind: 'face', unit, face: a.face })
  const move = strike.charged ? weaponOf(s, unit, strike.arm)!.charged! : null
  if (move) { spend(s, a, cues); cues.push({ kind: 'charged', unit, move }) }
  const guard = coverFor(s, unit, t.id)
  if (guard) {
    // She steps in front and takes it on her own front, shield up. That ends the exchange: nobody joins, nobody answers.
    if (!freeCover(s, guard)) spend(s, guard, cues)
    guard.covered = true
    guard.face = toward(at(guard), at(a))
    cues.push({ kind: 'cover', unit: guard.id, whom: t.id })
    s.happened.push({ kind: 'covered', by: guard.id, whom: t.id })
    hit(s, 'strike', unit, strike.arm, guard.id, strike.part, cues, unit, 'front')
    return
  }
  let broke = hit(s, 'strike', unit, strike.arm, t.id, strike.part, cues)
  const aimed = cues.reduce<Part | undefined>((p, c) => (c.kind === 'hit' && c.by === 'strike' && c.target === t.id ? p ?? c.part : p), undefined)
  if (move === 'blast' && !s.over) blast(s, unit, [at(t)], 0, cues)
  if ((move === 'blast' || move === 'launch') && !s.over && !gone(t) && !setupOf(s.mission, t.id).fixed) push(s, unit, t, at(a), PUSH[move], cues)
  if (move === 'pin' && !gone(t)) { t.pinned = true; cues.push({ kind: 'pinned', unit: t.id }) }
  if (move === 'hose' && !s.over) {
    const beside = hoseTarget(s, unit, strike)
    if (beside) hit(s, 'strike', unit, strike.arm, beside, undefined, cues)
  }
  // A joiner keeps her Charge when what they were after is already broken.
  for (const j of joiners(s, unit, t.id, aimed)) {
    if (s.over || gone(t) || broke || strike.hold?.includes(j.unit)) continue
    spend(s, unitOf(s, j.unit), cues)
    broke = hit(s, 'join', j.unit, j.arm, t.id, j.part, cues, unit) || broke
  }
  if (s.over || gone(t) || t.charge < 1 || fromSide(t, at(a)) === 'back' || !setupOf(s.mission, t.id).reactions.includes('counter')) return
  const arm = armedWith(s, t.id).find((x) => reaches(s, weaponOf(s, t.id, x)!, at(t), at(a)))
  if (!arm) return
  spend(s, t, cues)
  const best = showing(a, fromSide(a, at(t))).find((p) => (p === 'left' || p === 'right') && weaponOf(s, a.id, p))
  hit(s, 'counter', t.id, arm, a.id, best, cues)
}
