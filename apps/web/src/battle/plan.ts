// The turn the player's building, tap by tap (docs/rpg/definition.md §4 and §15): what a tap means, what else could go into it, and
// what's lit while they choose. It's all pure. The rules say what's allowed, and nothing here offers a turn they'd refuse.
import {
  afterwards, aimedAt, at, calls, cantSay, canUse, chargedStrikes, coneTiles, coverBetween, dropIns, fieldTiles, flooded, isGuest, jobs, lineTiles, liveTiles, openings, painted, pairMoves, partnersOf, reachable, same, setupOf, shellTiles, shielded, sideOf, signHelps,
  signs, smashes, standing, strikes, take, throws, toward, unitOf, watchTiles, weaponOf, worthOf, orbitTiles, DIRS, type Aim, type ArmSide, type Charged, type Dir, type GroundKind, type Job, type Option, type Order, type Part, type State, type Step, type SwitchSetup, type Tile, type Turn,
} from '@cyber/rules/battle'
import type { Marked } from './board/scene'

export interface Plan {
  to: Tile
  option: Option | null
  part?: Part
  /** Crewmates asked to keep their Charge. */
  hold: readonly string[]
  /** Spends a Charge on her weapon's charged move. */
  charged?: boolean
  /** Their own move, with this partner. */
  pair?: string
  /** Opens this woman's Collar. */
  open?: string
  /** Breaks this barrel, pipe or shut way open. */
  smash?: { prop: string; arm: ArmSide }
  /** What the unit on her back does. */
  job?: Job
  /** Where her signature's pointed. */
  sign?: Aim
  /** Two more tiles afterwards. */
  then?: Tile
  /** Who she picks to go after her. */
  next?: string
  /** Which way she ends up looking, when she's only moved. */
  face?: Dir
}
/** What the next tap is for, when it isn't somebody to strike or somewhere to go. */
export type Picking = Job['kind'] | 'sign' | 'then' | null
export interface Hit { unit?: string; tile?: Tile }
/** What a tap did: the plan as it is now, or a few words on why nothing happened. */
export interface Reply { plan: Plan | null; picking?: Picking; says?: Said }
export type Said = 'far' | 'ask' | 'after'

const acts = (p: Plan) => !!(p.option || p.open || p.smash || p.job || p.sign)
export const walking = (to: Tile): Plan => ({ to, option: null, hold: [] })
export function turnOf(s: State, p: Plan): Turn {
  const o = p.option
  return {
    unit: s.acting!, to: p.to,
    ...(o && { strike: { target: o.target, arm: o.arm, ...(p.part && { part: p.part }), ...(p.hold.length && { hold: p.hold }), ...((p.charged || o.charged) && { charged: true as const }), ...(o.called && { called: true as const }), ...(p.pair && { pair: p.pair }) }, ...(o.drop && { drop: o.drop }) }),
    ...(p.open && { open: p.open }), ...(p.smash && { smash: p.smash }), ...(p.job && { job: p.job }), ...(p.sign && { sign: p.sign }), ...(p.then && { then: p.then }), ...(p.next && { next: p.next }), ...(p.face && !acts(p) && { face: p.face }),
  }
}
/** Whether the rules would take it. */
export const allowed = (s: State, turn: Turn): boolean => { try { take(s, turn); return true } catch { return false } }
/** Who this plan is about: whoever she'd strike, or free. */
export const aimedOf = (p: Plan | null): string | null => p?.option?.target ?? p?.open ?? null

/** Everything open to whoever's turn it is, worked out once a turn. */
export interface Reach { s: State; id: string; guest: boolean; paths: readonly Step[]; doors: ReturnType<typeof openings>; switches: ReturnType<typeof throws>; props: ReturnType<typeof smashes> }
export const reachOf = (s: State): Reach => { const id = s.acting!; return { s, id, guest: isGuest(s, id), paths: reachable(s, id), doors: openings(s, id), switches: throws(s, id), props: smashes(s, id) } }
export const here = ({ s, id }: Pick<Reach, 's' | 'id'>): Tile => at(unitOf(s, id))
/** Where she'd be working from: where she's been told to walk, or where she is. A tile only a lunge reaches isn't somewhere to stay. */
export const stoodAt = (r: Reach, plan: Plan | null): Tile => (plan && r.paths.some((p) => same(p.to, plan.to)) ? plan.to : here(r))

/** Every way she could strike that one: from wherever she can walk, by a lunge from where she can't, or by coming down behind her. */
export function waysTo(s: State, id: string, target: string): Option[] {
  const plain = strikes(s, id, target), all = [...plain, ...chargedStrikes(s, id, target).filter((o) => !plain.some((p) => p.arm === o.arm && same(p.to, o.to)))]
  return all.length ? all : dropIns(s, id).filter((o) => o.target === target)
}
/** She aims where it does the most from there. Where to stand is the player's to find; the part can be tapped to change. */
export function striking(s: State, o: Option, keep?: Plan | null): Plan {
  const plan: Plan = { to: o.to, option: o, hold: keep?.hold ?? [] }, worth = (part: Part) => worthOf(s, turnOf(s, { ...plan, part }))
  if (!o.parts.length) return plan
  return { ...plan, part: keep?.part && o.parts.includes(keep.part) ? keep.part : o.parts.reduce((a, b) => (worth(b) > worth(a) ? b : a)) }
}
/** Of the ways to strike from one tile, the arm that does the most. */
function bestArm(s: State, all: readonly Option[], keep?: Plan | null): Plan | null {
  const plans = all.map((o) => striking(s, o, keep))
  return plans.length < 2 ? plans[0] ?? null : plans.reduce((a, b) => (worthOf(s, turnOf(s, b)) > worthOf(s, turnOf(s, a)) ? b : a))
}

// --- What else could go into a strike --------------------------------------------------------------------------------------------
export type Extra =
  | { kind: 'charged'; move: Charged; on: boolean; /** It's how she got there, so it isn't a choice. */ fixed?: true; plan: Plan }
  | { kind: 'called' | 'drop'; on: boolean; plan: Plan }
  | { kind: 'pair'; whom: string; on: boolean; plan: Plan }
  | { kind: 'arm'; arm: ArmSide; on: false; plan: Plan }
/** The choices beside Strike, each with the plan it would make. */
export function extrasFor(s: State, id: string, plan: Plan): Extra[] {
  const o = plan.option
  if (!o) return []
  const out: Extra[] = [], there = (k: Option) => same(k.to, o.to) && k.arm === o.arm, plain = strikes(s, id, o.target), move = weaponOf(s, id, o.arm)?.charged
  if (o.charged && move) out.push({ kind: 'charged', move, on: true, fixed: true, plan })
  else if (move && move !== 'lunge' && !o.called && !o.drop && !plan.pair && chargedStrikes(s, id, o.target).some(there)) out.push({ kind: 'charged', move, on: !!plan.charged, plan: { ...plan, charged: !plan.charged } })
  // Any part, whichever side she's on. Taken off again, she aims at what she can see.
  if (o.called) { const back = plain.find(there); if (back) out.push({ kind: 'called', on: true, plan: striking(s, back, { ...plan, charged: false }) }) } else if (!o.drop && !plan.charged && !plan.pair) { const called = calls(s, id, o.target).find(there); if (called) out.push({ kind: 'called', on: false, plan: striking(s, called) }) }
  for (const whom of [...new Set([...Object.keys(setupOf(s.mission, id).partners ?? {}), ...s.units.filter((u) => partnersOf(s, id, u.id) >= 3).map((u) => u.id)])]) if (!plan.charged && !o.called && !o.drop && !o.charged && (plan.pair === whom || pairMoves(s, id, o.target).some((k) => k.pair === whom && there(k)))) { const { pair, ...rest } = plan; out.push({ kind: 'pair', whom, on: pair === whom, plan: pair === whom ? rest : { ...rest, pair: whom } }) }
  const down = dropIns(s, id).filter((k) => k.target === o.target)
  if (o.drop) { const back = bestArm(s, nearestFirst(plain)); if (back) out.push({ kind: 'drop', on: true, plan: back }) } else { const plans = bestArm(s, down); if (plans) out.push({ kind: 'drop', on: false, plan: plans }) }
  const other = waysTo(s, id, o.target).find((k) => same(k.to, o.to) && k.arm !== o.arm && !!k.drop === !!o.drop)
  if (other) out.push({ kind: 'arm', arm: other.arm, on: false, plan: striking(s, other) })
  return out.filter((e) => allowed(s, turnOf(s, e.plan)))
}
/** The ways from the tile that takes the least walking. */
const nearestFirst = (all: readonly Option[]): Option[] => all.filter((o) => same(o.to, all[0]!.to))

/** What she could set off from there: a switch beside her, or from further off with a Deck on her back. */
export const handy = (r: Reach, plan: Plan | null): readonly SwitchSetup[] => { const where = plan?.to ?? here(r); return plan && acts(plan) ? [] : r.paths.some((p) => same(p.to, where)) ? (r.s.mission.switches ?? []).filter((k) => canUse(r.s, r.id, where, k.id)) : [] }
/** Where she could go on to, once this is done. */
export const goesOnTo = (s: State, plan: Plan | null): readonly Tile[] => (plan && (plan.option || plan.job?.kind === 'mend') && allowed(s, turnOf(s, plan)) ? afterwards(s, turnOf(s, plan)).map((p) => p.to) : [])
/** Which way she'd be looking when it's done. */
export const facing = (s: State, plan: Plan): Dir => take(s, turnOf(s, plan)).cues.reduce((face, c) => (c.kind === 'face' && c.unit === s.acting ? c.face : face), unitOf(s, s.acting!).face)

// --- Taps ------------------------------------------------------------------------------------------------------------------------
/** A tap on the board, with the plan as it was. */
export function tap(r: Reach, plan: Plan | null, picking: Picking, hit: Hit): Reply {
  const { s, id, guest } = r
  if (picking === 'sign') return pickSign(r, plan, hit)
  if (picking === 'then') { const to = hit.tile && goesOnTo(s, plan).find((t) => same(t, hit.tile!)); return to ? { plan: { ...plan!, then: to }, picking: null } : { plan, says: 'after' } }
  if (picking) return pickJob(r, plan, picking, hit)
  const target = aimedOf(plan), ways = target ? waysTo(s, id, target) : [], tile = hit.tile
  const lit = !!tile && (ways.some((o) => same(o.to, tile)) || (!!target && unitOf(s, target).held && r.doors.some((o) => same(o.to, tile))))
  // She's in front of a tile you could walk to. The first tap means her; the same tap again means what's behind her.
  if (target && hit.unit === target && !lit && tile && !unitOf(s, target).held && !same(tile, at(unitOf(s, target))) && r.paths.some((p) => same(p.to, tile))) return { plan: walking(tile) }
  // Somebody else's body in front of a tile she could go to only counts if there's something she could do to her.
  const blocks = !!hit.unit && hit.unit !== target && !!tile && (lit || r.paths.some((p) => same(p.to, tile))) && !r.doors.some((o) => o.whom === hit.unit) && !waysTo(s, id, hit.unit).length
  if (hit.unit && !guest && !blocks && (hit.unit !== target || !lit)) return aimAt(r, plan, hit.unit)
  return tile ? stand(r, plan, tile, ways) : { plan }
}
function aimAt({ s, id, doors }: Reach, plan: Plan | null, whom: string): Reply {
  const door = doors.find((o) => o.whom === whom && plan && same(o.to, plan.to)) ?? doors.find((o) => o.whom === whom)
  // She's right there and the Collar can come off: that's what tapping her means, until it's tapped again.
  if (door && plan?.open !== whom) return { plan: { ...walking(door.to), open: whom } }
  const all = waysTo(s, id, whom)
  // When the objective is a particular part, start the preview on its exposed side.
  // A tile the player has already picked still wins.
  const goal = s.mission.goal
  const count = s.mission.hintSide && goal.kind === 'cancel' && s.mission.counts.find((c) => c.id === goal.count)
  const flank = count && count.unit === whom && all.find((o) => o.from === count.part)
  const stay = plan && bestArm(s, all.filter((o) => same(o.to, plan.to)))
  const next = stay ?? bestArm(s, flank ? [flank] : nearestFirst(all))
  return next ? { plan: next } : { plan: null, says: 'far' }
}
function stand({ s, paths, doors, props }: Reach, plan: Plan | null, tile: Tile, ways: readonly Option[]): Reply {
  const target = aimedOf(plan), strike = bestArm(s, ways.filter((o) => same(o.to, tile)), plan), door = strike && !unitOf(s, strike.option!.target).held ? undefined : doors.find((o) => same(o.to, tile) && (!target || o.whom === target))
  if (door) return { plan: { ...walking(tile), open: door.whom } }
  if (strike) return { plan: strike }
  // Something to break open. She stays where she's been told to stand, if she can do it from there.
  const thing = s.cover.find((c) => (c.holds || c.shut) && same(c.at, tile))
  if (thing) { const all = props.filter((p) => p.prop === thing.id), way = all.find((p) => plan && same(p.to, plan.to)) ?? [...all].sort((a, b) => a.path.length - b.path.length)[0]; return way ? { plan: { ...walking(way.to), smash: { prop: way.prop, arm: way.arm } } } : { plan: null, says: 'far' } }
  if (!paths.some((p) => same(p.to, tile))) return { plan: null }
  // The same tile again turns her where she stands.
  if (plan && same(plan.to, tile) && !acts(plan)) return { plan: { ...plan, face: DIRS[(DIRS.indexOf(plan.face ?? facing(s, plan)) + 1) % 4]! } }
  return { plan: walking(tile) }
}
/** A tap while she's picking something for her job: whoever it lands on, or the tile. */
function pickJob(r: Reach, plan: Plan | null, kind: Job['kind'], { unit, tile }: Hit): Reply {
  const { s, id } = r, from = stoodAt(r, plan), all = jobs(s, id, from).filter((t) => t.kind === kind), done = (job: Job | undefined): Reply => (job ? { plan: { ...walking(from), job } } : { plan, says: 'ask' })
  if (kind === 'watch') return done(tile && !same(tile, from) ? all.find((t) => t.kind === 'watch' && t.face === toward(from, tile)) : undefined)
  const on = tile && s.units.find((u) => u.here && same(at(u), tile))?.id, of = (whom: string | undefined) => all.filter((t) => ('at' in t ? !!tile && same(t.at, tile) : 'unit' in t && t.unit === whom)), first = of(unit ?? on)
  // Whoever's in front may not be who it's for: somebody kneeling behind her is on the tile that was tapped.
  const found = first.length ? first : of(on), armed = (whom: string, part: Part) => ((part === 'left' || part === 'right') && setupOf(s.mission, whom).arms[part] ? 1 : 0)
  // Of the parts that need mending, the one that's lost the most, and an arm with something in it before an empty one. Of two arms to
  // lock, the one she'd strike with.
  const rank = (t: Job) => (t.kind === 'mend' ? unitOf(s, t.unit).hp[t.part] / setupOf(s.mission, t.unit).hp[t.part] - 0.15 * armed(t.unit, t.part) : t.kind === 'lock' ? -(weaponOf(s, t.unit, t.arm) || s.mission.counts.some((c) => c.unit === t.unit && c.part === t.arm) ? 1 : 0) : 0)
  return done([...found].sort((a, b) => rank(a) - rank(b))[0])
}
/** Every way she could point it from there that would do something. */
export const aimsFrom = (s: State, id: string, from: Tile): Aim[] => signs(s, id, from).filter((a) => signHelps(s, id, from, a))
/** The same, for her signature. A leap and a throw ask twice at most: who, and then where. */
function pickSign(r: Reach, plan: Plan | null, { unit, tile }: Hit): Reply {
  const { s, id } = r, from = stoodAt(r, plan), aims = aimsFrom(s, id, from), on = plan?.sign, whereIs = (whom: string) => at(unitOf(s, whom))
  const best = (all: readonly Aim[]) => (all.length ? all.reduce((a, b) => (worthOf(s, { unit: id, to: from, sign: b }) > worthOf(s, { unit: id, to: from, sign: a }) ? b : a)) : undefined)
  const down = on && 'unit' in on && 'at' in on && tile ? best(aims.filter((a) => 'unit' in a && 'at' in a && a.unit === on.unit && same(a.at, tile))) : undefined
  const meant = (a: Aim): boolean => {
    if (a.kind === 'ring') return true
    if (a.kind === 'line') return lineTiles(s, from, a.dir).some((t) => (tile && same(t, tile)) || (unit && same(t, whereIs(unit))))
    if (a.kind === 'cone') { const t = unit ? whereIs(unit) : tile; return !!t && !same(t, from) && (toward(from, t) === a.dir || coneTiles(s, from, a.dir, true).some((k) => same(k, t))) }
    if (a.kind === 'field') return !!tile && same(a.at, tile)
    return a.unit === unit || (!!tile && same(tile, whereIs(a.unit)))
  }
  const next = down ?? best(aims.filter(meant))
  return next ? { plan: { ...walking(from), sign: next } } : { plan, says: 'ask' }
}
/** Takes up what she could do with her back unit or her signature, or puts it down again. Where she's walking to stays. */
export function pickUp(r: Reach, plan: Plan | null, picking: Picking, kind: Exclude<Picking, null>): Reply {
  if (kind === 'then') return { plan, picking: picking === 'then' ? null : 'then' }
  const stay = plan && r.paths.some((p) => same(p.to, plan.to)) ? walking(plan.to) : null
  if (picking === kind) return { plan: stay, picking: null }
  // Some of them ask for nothing.
  const from = stoodAt(r, stay), only = kind === 'blackout' ? jobs(r.s, r.id, from).filter((t) => t.kind === kind).map((job) => ({ job }))[0] : kind === 'sign' ? aimsFrom(r.s, r.id, from).filter((a) => a.kind === 'ring').map((sign) => ({ sign }))[0] : undefined
  return { plan: only ? { ...walking(from), ...only } : stay, picking: kind }
}
/** An Order that needs a place or a person, from a tap. A wall lies along the back first, and the same tap again turns it. */
export function placed(s: State, kind: 'strike-from-orbit' | 'drop-a-wall' | 'pull-her-out', { unit, tile }: Hit, was?: Order): Order | null {
  const can = (o: Order) => (cantSay(s, o) ? null : o)
  if (kind === 'pull-her-out') { const whom = unit ?? (tile && s.units.find((u) => u.kneels && same(at(u), tile))?.id); return whom ? can({ kind, unit: whom }) : null }
  if (!tile) return null
  if (kind === 'strike-from-orbit') return can({ kind, at: tile })
  const [x, z] = tile, rows: Order[] = [{ kind, tiles: [[x - 1, z], tile, [x + 1, z]] }, { kind, tiles: [[x, z - 1], tile, [x, z + 1]] }], ok = rows.filter((o) => !cantSay(s, o))
  return (was?.kind === kind ? ok.find((o) => o.kind === kind && !same(o.tiles[0]!, was.tiles[0]!)) : undefined) ?? ok[0] ?? null
}

// --- What's lit on the ground ------------------------------------------------------------------------------------------------------
/** The tiles an Order would land on. */
export const orderTiles = (s: State, o: Order): readonly Tile[] => (o.kind === 'strike-from-orbit' ? orbitTiles(s, o.at) : o.kind === 'drop-a-wall' ? o.tiles : o.kind === 'pull-her-out' ? [at(unitOf(s, o.unit))] : [])
export function litFor(r: Reach, plan: Plan | null, picking: Picking, hint: Tile | null): Marked[] {
  const { s, id } = r, { goal } = s.mission, marks: Marked[] = [], put = (kind: Marked['kind'], tiles: readonly Tile[]) => { for (const tile of tiles) marks.push({ tile, kind }) }, from = stoodAt(r, plan)
  if (picking === 'sign') {
    const aims = aimsFrom(s, id, from), on = plan?.sign, where = (a: Aim): readonly Tile[] => (a.kind === 'line' ? lineTiles(s, from, a.dir) : a.kind === 'cone' ? coneTiles(s, from, a.dir, true) : a.kind === 'ring' ? fieldTiles(s, from).filter((t) => !same(t, from)) : a.kind === 'field' ? [a.at] : [at(unitOf(s, a.unit))])
    put(aims[0]?.kind === 'field' ? 'reach' : 'use', aims.flatMap(where))
    if (on && 'unit' in on && 'at' in on) put('side', aims.flatMap((a) => ('unit' in a && 'at' in a && a.unit === on.unit ? [a.at] : [])))
    if (on) put('here', on.kind === 'field' ? fieldTiles(s, on.at) : 'at' in on ? [on.at] : where(on))
    return once(marks)
  }
  if (picking === 'then') { put('exit', goesOnTo(s, plan)); if (plan) put('here', [plan.to]); if (plan?.then) put('here', [plan.then]); return once(marks) }
  if (picking) {
    const all = jobs(s, id, from).filter((t) => t.kind === picking), where = (t: Job): readonly Tile[] => ('at' in t ? [t.at] : 'unit' in t ? [at(unitOf(s, t.unit))] : t.kind === 'watch' ? watchTiles({ ...s, units: s.units.map((u) => (u.id === id ? { ...u, x: from[0], z: from[1] } : u)) }, id, t.face) : [])
    put(picking === 'shell' || picking === 'watch' ? 'reach' : 'use', all.flatMap(where))
    if (plan?.job?.kind === 'shell') put('danger', shellTiles(s, plan.job.at))
    if (plan?.job) put('here', where(plan.job))
    return once(marks)
  }
  const target = aimedOf(plan), out = r.guest && goal.kind === 'rescue' ? goal.exit : []
  if (!target) for (const p of r.paths) marks.push({ tile: p.to, kind: out.some((t) => same(t, p.to)) ? 'exit' : 'reach' })
  else for (const o of waysTo(s, id, target)) marks.push({ tile: o.to, kind: shielded(s, unitOf(s, target), o.from) || coverBetween(s, o.to, at(unitOf(s, target))) ? 'front' : o.from === 'back' ? 'back' : 'side' })
  if (!target || unitOf(s, target).held) put('open', r.doors.map((p) => p.to))
  if (!target) { put('use', r.switches.map((p) => p.to)); put('use', s.cover.filter((c) => r.props.some((p) => p.prop === c.id)).map((c) => c.at)) }
  for (const c of s.counts) put('danger', aimedAt(s, c.id))
  // What's about to come down, for as long as there's a turn left to walk out from under it.
  for (const c of s.mission.changes ?? []) if (c.shells && !s.changed.includes(c.id) && c.at - s.time <= 100) put('danger', c.shells.tiles)
  // Where somebody's gun is waiting for the first of you to walk in.
  for (const u of standing(s)) if (u.watching && sideOf(s, u.id) === 'foe') put('watch', watchTiles(s, u.id))
  // Beside a switch, what it would hit is lit as well: a load's own tiles, or just whoever's standing in the water.
  const wet = flooded(s)
  if (!target) for (const k of handy(r, plan)) put('danger', k.does === 'drop' ? k.tiles! : k.does === 'live' ? standing(s).map(at).filter((t) => wet.some((x) => same(x, t))) : [])
  if (hint && !(plan && same(plan.to, hint))) put('hint', [hint])
  if (plan) put('here', [plan.then ?? plan.to])
  return marks
}
const once = (all: readonly Marked[]): Marked[] => [...new Map(all.map((m) => [`${m.tile.join()}|${m.kind}`, m] as const)).values()]
/** What the ground would be when it's done, wherever that's different from now, and what would be live. */
export function wouldLie(s: State, turn: Turn): { tiles: { at: Tile; kind: GroundKind | null }[]; live: Tile[] } {
  const { tiles, live } = painted(s, turn), now = liveTiles(s)
  return { tiles, live: live.filter((k) => !now.has(k)).map((k) => k.split(',').map(Number) as unknown as Tile) }
}
