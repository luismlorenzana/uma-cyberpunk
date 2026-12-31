// One attack from start to finish: the strike, whoever joins it, and the answer. The forecast runs this same code on a
// copy, which is why it can promise what it shows.
import { atPar, DIRS, fromSide, at, distance, heightAt, inside, keyOf, present, same, setupOf, sideOf, solid, standing, STEP, toward, unitOf, wallsFor } from './board'
import { lands } from './luck'
import { decoyAt, duelShare, inSight, packed, sheds, silenced, unlitSide, wayOf } from './foes'
import { armedWith, coneTiles, coverBetween, crosses, isGun, reaches, weaponOf } from './reach'
import { ABOVE, coverShare, does, EACH_FRIEND, hangsOn, STILL, UNHURT } from './sheet'
import { has, sideOn, within } from './skills'
import { crack, groundAt, isLive, liveTiles, pour, smokeBetween } from './terrain'
import { ARMS, BELOW_SHARE, BLAST_WEAR, SPARE_TURN, BUMP, BURN, CHARGED_COST, COVER_SHARE, DRAG, FALL, FAR_COVER, FROM_SHARE, HEIGHT_MOST, HEIGHT_SHARE, HIGH_MOST, HIGH_SHARE, CALL_COST, CHARGE_MAX, JOIN_SHARE, JOINERS, MARK_SHARE, PAIR_SHARE, PLUNGE_SHARE, PUSH, SHIELD_SHARE, SHOCK, THROUGH } from './tuning'
import { PARTS, RpgError, type ArmSide, type Cue, type From, type HitBy, type Part, type State, type Strike, type Tile, type Unit, type Weapon } from './types'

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
  if (u.bared > s.time) return false
  return (['left', 'right'] as const).some((arm) => {
    const held = setupOf(s.mission, u.id).arms[arm]
    return !!held && !!ARMS[held].shield && u.hp[arm] > 0 && u.locked !== arm && (from === 'front' || from === arm)
  })
}

export interface Blow { from: From; dull: boolean; amount: number; cover: string | null; smoke: boolean }
const heightShare = (rise: number, high = false) => (rise < 0 ? BELOW_SHARE : high ? Math.min(HIGH_MOST, HIGH_SHARE * rise) : Math.min(HEIGHT_MOST, HEIGHT_SHARE * rise))
/** The parts somebody on that tile could aim at with that. Called, it's any of them. */
export const targetable = (s: State, t: Unit, where: Tile, w: Weapon, called = false): Part[] => !inSight(t, where) ? [] : aimable(w, called ? PARTS.filter((p) => t.hp[p] > 0 && !(p === 'core' && t.held)) : showing(t, sideOn(s, t, where)))
/** What one hit from there does to one part, whoever it is. */
/** `facing` is the side a blow lands on when it isn't the side it comes from: whoever Covers takes it on her front, and the unlit way comes
 * in on the flank that isn't lit. Only a Cover is helped by her Guts (`covered`): the unlit flank is an ordinary side blow (docs/foes.md). */
export function blowFrom(s: State, w: Weapon, where: Tile, target: Unit, by: HitBy, facing?: From, share = by === 'join' ? JOIN_SHARE : 1, covered = !!facing): Blow {
  const from = facing ?? sideOn(s, target, where)
  const rise = heightAt(s.mission, where) - heightAt(s.mission, at(target))
  const height = heightShare(rise, w.high), plunge = by === 'strike' ? 1 + PLUNGE_SHARE * (w.plunge ?? 0) : 1
  const guard = shielded(s, target, from), bare = target.bared > s.time, cover = bare || setupOf(s.mission, target.id).hovers ? null : coverBetween(s, where, at(target))
  // One thing in the way is as good as two.
  const smoke = !cover && !bare && !w.clear && smokeBetween(s, where, at(target))
  const full = Math.floor(w.power * FROM_SHARE[from] * (1 + height) * plunge * (guard ? SHIELD_SHARE : 1) * (cover || smoke ? COVER_SHARE : 1) * (target.marked > s.time ? MARK_SHARE : 1) * (covered ? coverShare(setupOf(s.mission, target.id).guts) : 1))
  return { from, dull: guard || !!cover || smoke, cover, smoke, amount: Math.max(1, Math.floor(full * share)) }
}

/** What's next to what, for a weapon that hits two: the Core first. */
const NEXT: Readonly<Record<Part, readonly Part[]>> = { core: ['legs', 'right', 'left'], left: ['core', 'legs'], right: ['core', 'legs'], legs: ['core', 'right', 'left'] }
export const closest = (u: Unit, parts: readonly Part[]): Part => parts.reduce((a, b) => (u.hp[b] < u.hp[a] ? b : a))

/** How far two of them have got as partners, if they are. */
export const partnersOf = (s: State, a: string, b: string): 0 | 1 | 2 | 3 => setupOf(s.mission, a).partners?.[b] ?? setupOf(s.mission, b).partners?.[a] ?? 0
/** Who'd join a strike on that target, from where they stand now, in the order they'd go. When you've called her name it's
 * everybody who can reach, whatever they've got left. A Friend follows up on a crewmate's hit once a mission for nothing, with no
 * Charge and whether or not she'd join (the canon's `games/cyberpunk/power.md`; definition §11, "Got you"). */
export function joiners(s: State, striker: string, target: string, part?: Part): { unit: string; arm: ArmSide; part: Part; /** It takes nothing out of her. */ free: boolean; /** It's her Friend's follow-up, once a mission. */ follow?: true }[] {
  const side = sideOf(s, striker), t = unitOf(s, target)
  // Nobody piles on somebody who's being made to do it.
  const { resonant } = unitOf(s, striker)
  if (t.held || (hushed(s, side) && !resonant)) return []
  const out: { unit: string; arm: ArmSide; part: Part; free: boolean; follow?: true }[] = []
  for (const u of standing(s)) {
    // The pack strikes as one only with the three of them within two tiles of her, each of them (docs/foes.md, `pack`).
    const free = resonant || (inPack(s, striker, t) && inPack(s, u.id, t)), follow = !free && !!setupOf(s.mission, u.id).perks?.friend && !u.once.includes('follow')
    if (u.id === striker || sideOf(s, u.id) !== side || (!free && !follow && (u.charge < 1 || !setupOf(s.mission, u.id).reactions.includes('join')))) continue
    const arm = armedWith(s, u.id).find((a) => reaches(s, weaponOf(s, u.id, a)!, at(u), at(t)))
    if (!arm) continue
    const seen = targetable(s, t, at(u), weaponOf(s, u.id, arm)!)
    if (seen.length) out.push({ unit: u.id, arm, part: part && seen.includes(part) ? part : closest(t, seen), free: free || follow, ...(follow && { follow: true as const }) })
    if (out.length === JOINERS && !resonant) break
  }
  return out
}

/** Her own strike finds somebody unseen (docs/foes.md, `unseen`). A Queen's Core is out of sight up on her rig all fight. */
function reveal(s: State, u: Unit, cues: Cue[]) {
  if (u.hidden && !setupOf(s.mission, u.id).aloft) { u.hidden = false; cues.push({ kind: 'seen', unit: u.id }) }
}
/** One of the pack's three round her: of her people, within two tiles, with three of them there. */
const inPack = (s: State, id: string, t: Unit) => packed(s, id, t) && distance(at(unitOf(s, id)), at(t)) <= 2
/** Somebody's blacked them out, so none of them answers. */
const hushed = (s: State, side: string) => !!s.quiet && s.quiet.side === side && s.quiet.until > s.time
function spend(s: State, u: Unit, cues: Cue[], n = 1) {
  u.charge -= n
  cues.push({ kind: 'charge', unit: u.id, now: u.charge, why: 'spent' })
}

function breakPart(s: State, by: string, t: Unit, part: Part, cues: Cue[]) {
  cues.push({ kind: 'break', target: t.id, part })
  t.broken.push(part)
  if (setupOf(s.mission, t.id).tier === 'voice') silenced(s, t, cues)
  if (t.charge > 0 && !does(s, t.id, 'holds-on')) { t.charge = 0; cues.push({ kind: 'charge', unit: t.id, now: 0, why: 'spilled' }) }
  if (part === 'core') {
    t.kneels = true
    t.taken = t.watching = null
    t.knelt = s.time
    if (sideOf(s, t.id) === 'crew' && !setupOf(s.mission, t.id).fixed) {
      const near = standing(s).filter((u) => u.id !== t.id && sideOf(s, u.id) === 'crew' && !setupOf(s.mission, u.id).fixed).sort((a, b) => distance(at(a), at(t)) - distance(at(b), at(t)))[0]
      s.happened.push({ kind: 'knelt', by: t.id, ...(near && { whom: near.id }) })
    }
    cues.push({ kind: 'kneel', unit: t.id })
    // Whoever fights for her partner doesn't wait to be asked.
    for (const p of standing(s)) if (p.id !== s.acting && does(s, p.id, 'for-her-partner') && setupOf(s.mission, p.id).partners?.[t.id]) p.next = s.time
    const { goal } = s.mission
    if (goal.kind === 'beat' && goal.unit === t.id) s.over = { won: true }
    else if ((goal.kind === 'hold' || goal.kind === 'rescue' || goal.kind === 'escort') && goal.unit === t.id) s.over = { won: false, why: goal.kind === 'hold' ? 'fell' : 'hurt' }
  }
  for (const c of [...s.counts]) {
    const setup = s.mission.counts.find((k) => k.id === c.id)!
    if (setup.unit !== t.id || (part !== 'core' && setup.part !== part)) continue
    s.counts = s.counts.filter((k) => k.id !== c.id)
    // Disarmed is breaking it with a turn to spare (docs/rpg/definition.md §11): a turn's time or more still left on its countdown.
    if (c.at - s.time >= SPARE_TURN) s.happened.push({ kind: 'disarmed', by, foe: t.id })
    cues.push({ kind: 'cancel', count: c.id })
    if (s.mission.goal.kind === 'cancel' && s.mission.goal.count === c.id) s.over = { won: true }
  }
}

/** Harm landing on one part, whatever sent it. Says whether the part broke. */
/** Blows that aren't a weapon's: a duellist takes half of them from anybody but the one she picked, as she does a weapon's (docs/foes.md,
 * `duel`). A weapon's hit is halved where it's dealt (`hit`), with what her habit does. */
const NOT_A_WEAPON: readonly HitBy[] = ['sign', 'shell', 'push']
export function dealt(s: State, by: HitBy, unit: string, t: Unit, part: Part, amount: number, dull: boolean, cues: Cue[], led = unit): boolean {
  const share = NOT_A_WEAPON.includes(by) ? duelShare(s, unit, t.id) : 1
  return deal(s, by, unit, t, part, share < 1 ? Math.max(1, Math.floor(amount * share)) : amount, dull, cues, led)
}
function deal(s: State, by: HitBy, unit: string, t: Unit, part: Part, amount: number, dull: boolean, cues: Cue[], led = unit): boolean {
  const was = t.hp[part], took = Math.min(was, amount)
  if (part === 'core' && amount >= was && was > 1 && hangsOn(setupOf(s.mission, t.id).guts) && !t.once.includes('guts')) { t.once.push('guts'); return deal(s, by, unit, t, part, was - 1, dull, cues, led) }
  // The first break doesn't take.
  if (amount >= was && was > 0 && wayOf(s, t.id) === 'shrug' && !t.once.includes('shrug')) {
    t.once.push('shrug')
    cues.push({ kind: 'shrugs', unit: t.id, part })
    return was > 1 ? dealt(s, by, unit, t, part, was - 1, dull, cues, led) : false
  }
  // “Not today”: the blow that would have broken her Core lands on somebody else's, wherever she is.
  const saver = part === 'core' && amount >= was && !setupOf(s.mission, t.id).fixed ? standing(s).find((u) => u.id !== t.id && sideOf(s, u.id) === sideOf(s, t.id) && has(s, u.id, 'not-today') && !u.once.includes('not-today')) : undefined
  if (saver) {
    saver.once.push('not-today')
    cues.push({ kind: 'cover', unit: saver.id, whom: t.id })
    s.happened.push({ kind: 'covered', by: saver.id, whom: t.id })
    dealt(s, by, unit, saver, part, amount, dull, cues, led)
    return false
  }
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
    if (s.mission.goal.kind === 'beat' && s.mission.goal.unit === t.id) s.over = { won: true }
  }
  // Taking a hit never gives her away (docs/foes.md): only her own strike does.
  sheds(s, t, cues)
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
  if (s.over || gone(u) || clearOf(s, u) || !tiles.some((t) => isLive(s, t))) return
  if (does(s, u.id, 'live-wire')) { if (u.charge < CHARGE_MAX) { u.charge += 1; cues.push({ kind: 'charge', unit: u.id, now: u.charge, why: 'given' }) } } else dealt(s, 'ground', by, u, 'core', atPar(s, SHOCK), false, cues)
}
/** Changes the ground, and shocks whoever's standing where it's just gone live. */
export function charge(s: State, by: string | null, cues: Cue[], how: () => void): void {
  const was = liveTiles(s)
  how()
  if (liveTiles(s) !== was) for (const u of standing(s)) if (!was.has(keyOf(u.x, u.z))) shock(s, by ?? u.id, u, [at(u)], cues)
}
/** A blast on those tiles breaks open whatever holds something there, and lights any oil. */
export function blast(s: State, by: string | null, tiles: readonly Tile[], power: number, cues: Cue[], lights: readonly Tile[] = tiles): void {
  charge(s, by, cues, () => {
    for (const c of s.cover.filter((k) => (k.holds || k.shut) && tiles.some((t) => same(t, k.at)))) crack(s, c.id, power, cues)
    const oil = lights.filter((t) => groundAt(s, t) === 'oil')
    if (oil.length) pour(s, oil, 'fire', cues)
  })
}
/** What the ground does to whoever ends her turn on it. Live ground has already had her if she walked in. */
export function linger(s: State, u: Unit, cues: Cue[]): void {
  if (s.over || gone(u) || clearOf(s, u)) return
  if (groundAt(s, at(u)) === 'fire' && !does(s, u.id, 'fireproof') && wayOf(s, u.id) !== 'burn') dealt(s, 'ground', u.id, u, legsOf(u), atPar(s, BURN), false, cues)
  if (!cues.some((c) => c.kind === 'hit' && c.by === 'ground' && c.target === u.id && c.part === 'core')) shock(s, u.id, u, [at(u)], cues)
}
/** An open airlock drags everyone in its line toward it, the nearest first. Whoever can't be shoved stays put. */
export function drag(s: State, by: string, line: readonly Tile[], cues: Cue[]): void {
  for (const [i, t] of line.entries()) {
    const u = present(s).find((o) => same(at(o), t))
    // Vacuum is ground, and hovers feel none of it (docs/rpg/definition.md §4).
    if (!u || u.held || setupOf(s.mission, u.id).fixed || setupOf(s.mission, u.id).steady || setupOf(s.mission, u.id).hovers) continue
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
  if (fell) dealt(s, 'push', by, t, legsOf(t), atPar(s, FALL) * fell, false, cues)
  if (into) { if (!gone(t)) dealt(s, 'push', by, t, legsOf(t), atPar(s, BUMP), false, cues); if (!s.over && !gone(into)) dealt(s, 'push', by, into, legsOf(into), atPar(s, BUMP), false, cues) }
  if (path.length > 1) shock(s, by, t, [at(t)], cues)
}

/** What her habit adds to a hit on that part. */
function habitShare(s: State, a: Unit, t: Unit, part: Part): number {
  const { habit } = setupOf(s.mission, a.id)
  if (habit === 'looks-down') return heightAt(s.mission, at(a)) > heightAt(s.mission, at(t)) ? ABOVE : 1
  if (habit === 'catches-still') return t.still ? STILL : 1
  if (habit === 'in-company') return 1 + EACH_FRIEND * standing(s).filter((u) => u.id !== a.id && u.id !== t.id && sideOf(s, u.id) === sideOf(s, a.id) && distance(at(u), at(t)) === 1).length
  return habit === 'first-mark' && t.hp[part] === setupOf(s.mission, t.id).hp[part] ? UNHURT : 1
}
/** One weapon's hits on one target. Says whether anything broke. What comes of it is told of whoever `led` the attack. */
export function hit(s: State, by: HitBy, unit: string, arm: ArmSide, target: string, pick: Part | undefined, cues: Cue[], { led = unit, facing, called = false, share }: { led?: string; facing?: From; called?: boolean | undefined; share?: number } = {}): boolean {
  const a = unitOf(s, unit), t = unitOf(s, target), w = weaponOf(s, unit, arm)!
  // The Lift Exchange lights one side and comes in from the other (docs/foes.md): from the front, her blow lands on a flank, the
  // one that isn't lit this turn.
  const side = facing ?? (wayOf(s, unit) === 'unlit' && sideOn(s, t, at(a)) === 'front' ? unlitSide(s) : undefined)
  const blow = blowFrom(s, w, at(a), t, by, side, share, !!facing), seen = !inSight(t, at(a)) ? [] : side ? aimable(w, showing(t, side)) : targetable(s, t, at(a), w, called)
  if (!seen.length) return false
  // Answering a blow is striking one: somebody unseen is found by it. A Queen up on her rig never is.
  if (by === 'counter') reveal(s, a, cues)
  cues.push({ kind: 'attack', by, unit, target, arm, from: blow.from, cover: blow.cover, ...(blow.smoke && { smoke: true as const }) })
  const first = pick && seen.includes(pick) ? pick : closest(t, seen)
  const parts = w.pattern === 'all' ? seen : w.pattern === 'two' ? [first, ...NEXT[first].filter((p) => seen.includes(p)).slice(0, 1)] : [first]
  let broke = false
  for (const [n, part] of parts.entries()) {
    broke = dealt(s, by, unit, t, part, lands(Math.max(1, Math.floor(blow.amount * habitShare(s, a, t, part) * duelShare(s, unit, target) + 1e-9)), { seed: s.seed, turn: s.turns, by: unit, target, part, n }), blow.dull, cues, led) || broke
    if (gone(t)) break
  }
  if (blow.cover) charge(s, led, cues, () => crack(s, blow.cover!, blow.amount, cues))
  return broke
}

/** Whether she could strike that barrel or that pipe from `where`. A crate isn't worth a turn. */
export function canSmash(s: State, unit: string, where: Tile, { prop, arm }: { prop: string; arm: ArmSide }): boolean {
  const c = s.cover.find((k) => k.id === prop), w = weaponOf(s, unit, arm)
  return !!(c?.holds || c?.shut) && !!w && reaches(s, w, where, c.at)
}
export function smash(s: State, u: Unit, { prop, arm }: { prop: string; arm: ArmSide }, cues: Cue[]): void {
  const c = s.cover.find((k) => k.id === prop)!, { power } = weaponOf(s, u.id, arm)!
  u.face = toward(at(u), c.at)
  cues.push({ kind: 'face', unit: u.id, face: u.face }, { kind: 'smash', unit: u.id, prop, arm })
  charge(s, u.id, cues, () => crack(s, prop, Math.floor(power * (1 + heightShare(heightAt(s.mission, at(u)) - heightAt(s.mission, c.at)))), cues))
}

/** The other foe a lance takes with that one: whoever else is in the row. */
export function rowMate(s: State, unit: string, where: Tile, target: Unit): Unit | null {
  const [dx, dz] = STEP[toward(where, at(target))], side = sideOf(s, unit)
  return [1, 2].flatMap((n) => standing(s).filter((u) => u.id !== target.id && sideOf(s, u.id) !== side && same(at(u), [where[0] + dx * n, where[1] + dz * n]) && Math.abs(heightAt(s.mission, at(u)) - heightAt(s.mission, where)) <= 1))[0] ?? null
}
/** Where running them through leaves her: the first tile past the last of them, if there's room. */
export function runTo(s: State, unit: string, where: Tile, target: Unit): Tile | null {
  const [dx, dz] = STEP[toward(where, at(target))], mate = rowMate(s, unit, where, target)
  const n = Math.max(distance(where, at(target)), mate ? distance(where, at(mate)) : 0) + 1, to: Tile = [where[0] + dx * n, where[1] + dz * n]
  return inside(s.mission, to) && !wallsFor(s, unit).has(keyOf(...to)) && !present(s).some((u) => u.id !== unit && same(at(u), to)) && Math.abs(heightAt(s.mission, to) - heightAt(s.mission, where)) <= 1 ? to : null
}
/** The next foe a rifle shot carries on to, past the one it's for. */
function beyond(s: State, unit: string, target: Unit): Unit | null {
  const a = at(unitOf(s, unit)), t = at(target), long = Math.hypot(t[0] - a[0], t[1] - a[1]), side = sideOf(s, unit)
  const past: Tile = [t[0] + ((t[0] - a[0]) / long) * (THROUGH + 1), t[1] + ((t[1] - a[1]) / long) * (THROUGH + 1)]
  return standing(s).filter((u) => u.id !== target.id && sideOf(s, u.id) !== side && !u.held && distance(at(u), t) <= THROUGH && crosses(at(u), t, past)).sort((x, y) => distance(at(x), t) - distance(at(y), t))[0] ?? null
}
/** What she'd strike with from there: a sweep reaches wider. */
export function armFor(s: State, unit: string, where: Tile, { arm, charged }: Pick<Strike, 'arm' | 'charged'>): Weapon | null {
  const w = weaponOf(s, unit, arm, where)
  return w && charged && w.charged === 'sweep' ? { ...w, wide: true } : w
}
export function checkStrike(s: State, unit: string, where: Tile, strike: Strike): void {
  const t = s.units.find((u) => u.id === strike.target), w = armFor(s, unit, where, strike), { charge: pips } = unitOf(s, unit)
  if (!t || !t.here || t.kneels || sideOf(s, t.id) === sideOf(s, unit)) throw new RpgError('There’s nobody to strike there.')
  if (!w) throw new RpgError('That arm has nothing to strike with.')
  if (!reaches(s, w, where, at(t))) throw new RpgError('She can’t reach from there.')
  if (strike.called && !(has(s, unit, 'call-it') && isGun(w) && w.pattern !== 'all')) throw new RpgError('She can’t call it with that.')
  const seen = targetable(s, t, where, w, strike.called)
  if (!seen.length) throw new RpgError('There’s nothing there she’d want to hit.')
  if ((strike.charged && (!w.charged || !setupOf(s.mission, unit).charged)) || pips < (strike.charged ? CHARGED_COST : 0) + (strike.called ? CALL_COST : 0)) throw new RpgError('She hasn’t the Charge for that.')
  if (strike.pair && !pairArm(s, unit, strike.pair, strike.target, where)) throw new RpgError('They can’t do that together from there.')
  if (strike.charged && w.charged === 'run' && !runTo(s, unit, where, t)) throw new RpgError('There’s no room behind them.')
  if (strike.part && w.pattern !== 'all' && !seen.includes(strike.part)) throw new RpgError('That part can’t be hit from there.')
}

/** A heavy rig takes the first one between her turns for nothing. */
const onTheHouse = (s: State, u: Unit) => does(s, u.id, 'one-for-free') && !u.once.includes('one-for-free')
const freeCover = (s: State, u: Unit) => (!!setupOf(s.mission, u.id).bulky && !u.covered) || onTheHouse(s, u)
/** The arm she could shove or cover with, or null. */
export const shieldArm = (s: State, u: Unit): ArmSide | null => (['left', 'right'] as const).find((arm) => { const held = setupOf(s.mission, u.id).arms[arm]; return !!held && !!ARMS[held].shield && u.hp[arm] > 0 && u.locked !== arm }) ?? null
/** Who'd step in front of a strike on `target`: somebody beside her with a shield arm, a Charge, and nothing already in the way. */
/** Once a mission, stepping in for her partner is free. */
const forPartner = (s: State, u: Unit, whom: string) => partnersOf(s, u.id, whom) >= 2 && !u.once.includes('pair-cover')
/** “Got you”: once a mission, whoever's beside somebody about to fall takes it for her. No Charge, and no shield. */
function gotYou(s: State, striker: string, t: Unit, strike: Strike): Unit | null {
  if (hushed(s, sideOf(s, t.id)) || setupOf(s.mission, t.id).fixed || !breaks(s, striker, t, strike, ['core'])) return null
  return standing(s).find((u) => u.id !== t.id && sideOf(s, u.id) === sideOf(s, t.id) && setupOf(s.mission, u.id).perks?.friend && !u.once.includes('friend') && distance(at(u), at(t)) === 1) ?? null
}
/** Whether that strike would break anything of hers, or one of those. */
function breaks(s: State, striker: string, t: Unit, { arm, part, called }: Pick<Strike, 'arm' | 'part' | 'called'>, of: readonly Part[] = PARTS): boolean {
  const w = weaponOf(s, striker, arm)!, where = at(unitOf(s, striker)), seen = targetable(s, t, where, w, called), { amount } = blowFrom(s, w, where, t, 'strike')
  return (w.pattern === 'all' ? seen : [part && seen.includes(part) ? part : closest(t, seen)]).some((p) => of.includes(p) && t.hp[p] <= amount)
}
export function coverFor(s: State, striker: string, target: string, strike?: Pick<Strike, 'arm' | 'part' | 'called'>): Unit | null {
  const t = unitOf(s, target), side = sideOf(s, target)
  if (hushed(s, side) || shielded(s, t, sideOn(s, t, at(unitOf(s, striker))))) return null
  return standing(s).find((u) => u.id !== target && sideOf(s, u.id) === side && (u.charge > 0 || freeCover(s, u) || forPartner(s, u, target)) && setupOf(s.mission, u.id).reactions.includes('cover')
    // From further off she only comes for a blow that would break something. Taking them all is how she'd be broken herself.
    && (distance(at(u), at(t)) === 1 || (has(s, u.id, 'far-cover') && within(at(u), at(t), FAR_COVER) && !!strike && breaks(s, striker, t, strike))) && Math.abs(heightAt(s.mission, at(u)) - heightAt(s.mission, at(t))) <= 1 && shieldArm(s, u)) ?? null
}
/** A hose's second target: whoever stands beside the first and is still in reach. */
export function hoseTarget(s: State, unit: string, strike: Pick<Strike, 'target' | 'arm'>, where: Tile = at(unitOf(s, unit))): string | null {
  const w = weaponOf(s, unit, strike.arm, where)!, t = unitOf(s, strike.target), side = sideOf(s, unit)
  return standing(s).find((u) => u.id !== t.id && sideOf(s, u.id) !== side && !u.held && distance(at(u), at(t)) === 1 && reaches(s, w, where, at(u)) && showing(u, sideOn(s, u, where)).length > 0)?.id ?? null
}

/** Whether those two could make their own move on somebody: partners all the way, a Charge each, once a mission, and both able to
 * reach her. */
export function pairArm(s: State, unit: string, partner: string, target: string, where: Tile = at(unitOf(s, unit))): ArmSide | null {
  const p = s.units.find((u) => u.id === partner), t = unitOf(s, target)
  if (!p || !p.here || p.kneels || partner === unit || partnersOf(s, unit, partner) < 3 || p.charge < 1 || unitOf(s, unit).charge < 1 || p.once.includes(`pair:${unit}`) || t.held || same(where, at(p))) return null
  return armedWith(s, partner).find((arm) => { const w = weaponOf(s, partner, arm)!; return reaches(s, w, at(p), at(t)) && targetable(s, t, at(p), w).length > 0 }) ?? null
}
/** A pair's own move: both at once, from where they stand, harder than either. Nobody steps in and nobody answers. */
function together(s: State, a: Unit, t: Unit, strike: Strike, cues: Cue[]) {
  const p = unitOf(s, strike.pair!), arm = pairArm(s, a.id, p.id, t.id)!
  a.once.push(`pair:${p.id}`); p.once.push(`pair:${a.id}`)
  spend(s, a, cues); spend(s, p, cues)
  p.face = toward(at(p), at(t))
  cues.push({ kind: 'pair', unit: a.id, with: p.id }, { kind: 'face', unit: p.id, face: p.face })
  if (!setupOf(s.mission, a.id).moved?.includes(p.id) && !setupOf(s.mission, p.id).moved?.includes(a.id)) s.happened.push({ kind: 'first-pair', by: a.id, whom: p.id })
  hit(s, 'strike', a.id, strike.arm, t.id, strike.part, cues, { share: PAIR_SHARE })
  if (!s.over && !gone(t)) hit(s, 'pair', p.id, arm, t.id, strike.part, cues, { led: a.id, share: PAIR_SHARE })
}
/** The whole exchange, on `s` as it stands after the move. */
export function exchange(s: State, unit: string, strike: Strike, cues: Cue[]): void {
  const a = unitOf(s, unit), t = unitOf(s, strike.target)
  a.face = toward(at(a), at(t))
  cues.push({ kind: 'face', unit, face: a.face })
  const where = at(a), w = armFor(s, unit, where, strike)!, move = strike.charged ? w.charged! : null
  if (move) { spend(s, a, cues); cues.push({ kind: 'charged', unit, move }) }
  if (strike.called) spend(s, a, cues, CALL_COST)
  // Nobody can step in front of a fire. Striking, somebody unseen is seen.
  reveal(s, a, cues)
  // What was standing there wasn't her. Everybody's blow is spent on it.
  const real = w.pattern === 'cone' ? null : decoyAt(s, t, where)
  if (real) {
    t.once.push('decoy')
    cues.push({ kind: 'decoy', unit: t.id, from: at(t), at: real })
    ;[t.x, t.z] = real
    return
  }
  if (strike.pair) { together(s, a, t, strike, cues); return }
  const steps = w.pattern === 'cone' ? null : coverFor(s, unit, t.id, strike), guard = steps ?? (w.pattern === 'cone' ? null : gotYou(s, unit, t, strike))
  if (guard) {
    // She steps in front and takes it on her own front, shield up. That ends the exchange: nobody joins, nobody answers.
    if (!steps) guard.once.push('friend')
    else if (freeCover(s, guard)) { if (!setupOf(s.mission, guard.id).bulky || guard.covered) guard.once.push('one-for-free') }
    else if (forPartner(s, guard, t.id)) guard.once.push('pair-cover')
    else spend(s, guard, cues)
    // Worth talking about when it would have cost her something.
    const saved = breaks(s, unit, t, strike)
    guard.covered = true
    guard.face = toward(at(guard), at(a))
    cues.push({ kind: 'cover', unit: guard.id, whom: t.id })
    if (saved) s.happened.push({ kind: 'covered', by: guard.id, whom: t.id })
    hit(s, 'strike', unit, strike.arm, guard.id, strike.part, cues, { facing: 'front' })
    return
  }
  const mate = w.pattern === 'line' ? rowMate(s, unit, where, t) : has(s, unit, 'through') && setupOf(s.mission, unit).arms[strike.arm] === 'rifle' ? beyond(s, unit, t) : null, past = move === 'run' ? runTo(s, unit, where, t) : null
  let broke = hit(s, 'strike', unit, strike.arm, t.id, strike.part, cues, { called: strike.called })
  const aimed = cues.reduce<Part | undefined>((p, c) => (c.kind === 'hit' && c.by === 'strike' && c.target === t.id ? p ?? c.part : p), undefined)
  // A scattergun's Blast lights the oil under her, and wears a barrel or a pipe beside her down by its power (docs/rpg/definition.md §4).
  if (move === 'blast' && !s.over) blast(s, unit, [at(t), ...DIRS.map((d): Tile => [t.x + STEP[d][0], t.z + STEP[d][1]])], Math.floor(w.power * BLAST_WEAR), cues, [at(t)])
  if ((move === 'blast' || move === 'launch') && !s.over && !gone(t) && !setupOf(s.mission, t.id).fixed) push(s, unit, t, at(a), PUSH[move], cues)
  if (move === 'pin' && !gone(t)) { t.pinned = true; cues.push({ kind: 'pinned', unit: t.id }) }
  if (move === 'hose' && !s.over) {
    const beside = hoseTarget(s, unit, strike)
    if (beside) hit(s, 'strike', unit, strike.arm, beside, undefined, cues)
  }
  if (mate && !s.over && !gone(mate)) hit(s, 'strike', unit, strike.arm, mate.id, undefined, cues)
  if (w.pattern === 'cone') {
    // Everybody in it, yours too, and then the floor.
    const tiles = coneTiles(s, where, a.face, w.wide)
    for (const u of standing(s)) if (!s.over && u.id !== unit && u.id !== t.id && !setupOf(s.mission, u.id).fixed && tiles.some((k) => same(k, at(u))) && Math.abs(heightAt(s.mission, at(u)) - heightAt(s.mission, where)) <= 1) hit(s, 'strike', unit, strike.arm, u.id, undefined, cues)
    if (!s.over) charge(s, unit, cues, () => pour(s, tiles, 'fire', cues))
  }
  if (wayOf(s, unit) === 'burn' && !s.over) charge(s, unit, cues, () => pour(s, [at(t)], 'fire', cues))
  if (past && !s.over) {
    ;[a.x, a.z] = past
    cues.push({ kind: 'move', unit, path: [where, past], lunge: distance(where, past) })
    if (!gone(t)) { a.face = toward(past, at(t)); cues.push({ kind: 'face', unit, face: a.face }) }
    shock(s, unit, a, [past], cues)
    if (s.over || gone(a)) return
  }
  // A joiner keeps her Charge when what they were after is already broken.
  for (const j of joiners(s, unit, t.id, aimed)) {
    if (s.over || gone(t) || (broke && !a.resonant) || strike.hold?.includes(j.unit)) continue
    if (j.follow) unitOf(s, j.unit).once.push('follow')
    else if (!j.free) spend(s, unitOf(s, j.unit), cues)
    broke = hit(s, 'join', j.unit, j.arm, t.id, j.part, cues, { led: unit, ...(partnersOf(s, unit, j.unit) >= 1 && { share: 1 }) }) || broke
  }
  if (s.over || gone(t) || t.charge < 1 || hushed(s, sideOf(s, t.id)) || (fromSide(t, at(a)) === 'back' && !does(s, t.id, 'eyes-behind')) || !setupOf(s.mission, t.id).reactions.includes('counter')) return
  const arm = armedWith(s, t.id).find((x) => reaches(s, weaponOf(s, t.id, x)!, at(t), at(a)))
  if (!arm) return
  spend(s, t, cues)
  const best = showing(a, sideOn(s, a, at(t))).find((p) => (p === 'left' || p === 'right') && weaponOf(s, a.id, p))
  hit(s, 'counter', t.id, arm, a.id, best, cues)
}
