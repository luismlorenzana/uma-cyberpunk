// The fight on screen: tap an enemy or a tile, see what would happen, strike. Two or three taps a turn (RG23). The rules
// live in @cyber/rules/battle, the board and its camera in ./board and ./view, and what a turn looks like in ./director.
import { aimedAt, at, canUse, fieldTiles, jobs, jobsOf, lineTiles, shellTiles, signHelps, signs, take, CHARGE_MAX, SIGN_COST, chargedStrikes, coverBetween, flooded, forecast, harmed, isCrewTurn, isGuest, MISSIONS, openings, ordered, playTurn, prepare, reachable, replay, result, same, setupOf, shielded, sideOf, standing, step, strikes, throws, toward, unitOf, weaponOf, worthOf, type Aim, type Approach, type Fight, type Forecast, type Job, type Kit, type Option, type Order, type Part, type Report, type State, type Tile, type Turn } from '@cyber/rules/battle'
import type { TierName } from '@luismlorenzana/uma-stage/look'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BoardView, type Marked } from './board/scene'
import { Director, type Pop } from './director'
import { before as statesOf, helpFor, turnThatMattered, wasPoor, type Help } from './lesson'
import { SILENT, type Sounds } from './sound'
import { stagingOf, type Line, type Say, type Staging } from './staging'
import { Bench } from './ui/bench'
import { Hangar } from './ui/hangar'
import { Doll } from './ui/doll'
import { Orders } from './ui/orders'
import { Card, Face, Goal, JobPanel, Opening, Pips, Preview, Radio, Strip } from './ui/parts'
import { CutIn, SignPanel } from './ui/sign'
import { ASK, CHARGED, FOUND, JOB, nameOf, NOBODY, partName, signName } from './words'
import './ui/rpg.css'

export interface Saved { kit: Kit; turns: readonly Turn[]; rewinds: number }
export interface BattleProps {
  encounter: string
  seed?: number
  /** A fight already under way: the player's turns so far, and how many they've taken back. */
  saved?: Saved
  /** How it went on the bridge, if that's how they came. */
  approach?: Approach | undefined
  /** What they've brought home so far, for the bench. */
  kept?: readonly string[]
  /** The rigs they went out in last time, and somewhere to keep this time's. */
  rigs?: Kit | undefined
  onRigs?: (kit: Kit) => void
  /** The mission's seats and whose they are; a seat with no Heroine isn't in the report. */
  who: Readonly<Record<string, string>>
  sounds?: Sounds
  tier?: TierName
  /** After every turn, so a phone that closes the app opens it at the same one. */
  onTurn?: (saved: Saved) => void
  onDone: (report: Report) => void
  debug?: boolean
}
interface Plan { to: Tile; option: Option | null; part?: Part; hold: readonly string[]; /** Spends a Charge on her weapon's charged move. */ charged?: boolean; /** Opens this woman's Collar. */ open?: string; /** What the unit on her back does. */ job?: Job; /** Where her signature's pointed. */ sign?: Aim }
type Stage = 'opening' | 'choose' | 'playing' | 'lost' | 'won' | 'asked'

const turnOf = (s: State, p: Plan): Turn => ({ unit: s.acting!, to: p.to, ...(p.option && { strike: { target: p.option.target, arm: p.option.arm, ...(p.part && { part: p.part }), ...(p.hold.length && { hold: p.hold }), ...((p.charged || p.option.charged) && { charged: true as const }) } }), ...(p.open && { open: p.open }), ...(p.job && { job: p.job }), ...(p.sign && { sign: p.sign }) })
const castOf = (s: State, p: Plan | null): Forecast | null => (p?.option ? forecast(s, turnOf(s, p) as Turn & { strike: NonNullable<Turn['strike']> }) : null)

/** Every way she could strike that one: from wherever she can walk, and by a lunge from where she can't. */
function waysTo(s: State, id: string, target: string): Option[] {
  const plain = strikes(s, id, target)
  return [...plain, ...chargedStrikes(s, id, target).filter((o) => !plain.some((p) => p.arm === o.arm && same(p.to, o.to)))]
}
/** The charged move open to her with this plan. A lunge isn't a choice once she's standing where only a lunge gets her. */
function chargedOf(s: State, id: string, o: Option) {
  const move = weaponOf(s, id, o.arm)?.charged
  if (o.charged) return { move: move!, free: false }
  return move && move !== 'lunge' && chargedStrikes(s, id, o.target).some((k) => k.arm === o.arm && same(k.to, o.to)) ? { move, free: true } : null
}

/** A mission with a bench starts there; a fight already under way doesn't go back to it. */
export function Battle(props: BattleProps) {
  const [kit, setKit] = useState<Kit | null>(() => props.saved?.kit ?? (MISSIONS[props.encounter]?.bench || MISSIONS[props.encounter]?.hangar ? null : {}))
  if (!kit && MISSIONS[props.encounter]!.hangar) return <div className="rg rg-title"><Hangar encounter={props.encounter} kept={props.kept ?? []} last={props.rigs} onTry={() => props.sounds?.play('part.fit')} onReady={(k) => { props.sounds?.play('turn.confirm'); props.onRigs?.(k); setKit(k) }} /></div>
  if (!kit) return <div className="rg rg-title"><Bench encounter={props.encounter} kept={!!props.kept?.includes(`arm/${MISSIONS[props.encounter]!.bench!.arm}`)} onTry={() => props.sounds?.play('part.fit')} onReady={(k) => { props.sounds?.play('turn.confirm'); setKit(k) }} /></div>
  return <Field {...props} kit={kit} />
}

function Field({ encounter, seed = 1, saved, approach, kit, who, sounds = SILENT, tier = 'medium', onTurn, onDone, debug }: BattleProps & { kit: Kit }) {
  const staging = stagingOf(encounter)
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<BoardView | null>(null), director = useRef<Director | null>(null)
  const [fight, setFight] = useState<Fight>(() => { const f = saved ? replay(encounter, seed, saved.turns, kit, approach) : prepare(encounter, seed, kit, approach); return { ...f, rewinds: saved?.rewinds ?? 0 } })
  const latest = useRef(fight)
  /** What the page shows: the fight as far as it's been played out. */
  const [shown, setShown] = useState<State>(fight.state)
  const [stage, setStage] = useState<Stage>('opening')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [orders, setOrders] = useState<readonly Order[]>([])
  /** Picking a target for the unit on her back. */
  const [job, setJob] = useState<Job['kind'] | 'sign' | null>(null)
  const [cut, setCut] = useState<string | null>(null)
  const [help, setHelp] = useState<Help | null>(null)
  const [line, setLine] = useState<Line | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [pops, setPops] = useState<Pop[]>([])
  const [em, setEm] = useState(14)
  const [cancelled, setCancelled] = useState(false)
  /** Whether each of the player's turns so far could still be won from. */
  const known = useRef<(boolean | undefined)[]>([])
  const said = useRef(new Set<string>()), heads = useRef(new Map<string, HTMLDivElement>()), quiet = useRef(0), count = useRef(0)

  const say = useCallback((all: readonly Say[]) => {
    const next = all.map((x) => (typeof x === 'string' ? { line: x, who: staging.lines[x]!.who } : x)).find((x) => !said.current.has(x.line))
    if (!next) return
    said.current.add(next.line)
    sounds.play('radio.open')
    setLine({ who: next.who, says: staging.lines[next.line]!.says })
    window.clearTimeout(quiet.current)
    quiet.current = window.setTimeout(() => setLine(null), 3800)
  }, [sounds, staging])
  useEffect(() => () => window.clearTimeout(quiet.current), [])
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 1500); return () => window.clearTimeout(t) }, [toast])

  // --- The board, for as long as the screen is up
  useEffect(() => {
    const v = new BoardView(canvas.current!, latest.current.state.mission, latest.current.state, tier, staging.build)
    view.current = v
    director.current = new Director(v, sounds, {
      // Words stay clear of the strip across the top, and inside the frame.
      pop: (raw) => { const { clientWidth: wide, clientHeight: high } = canvas.current!, p = raw.tone === 'call' ? { ...raw, x: Math.max(wide * 0.1, Math.min(wide * 0.9, raw.x)), y: Math.max(high * 0.27, raw.y) } : raw; count.current += 1; const id = count.current; setPops((all) => [...all.slice(-6), { ...p, id }]); window.setTimeout(() => setPops((all) => all.filter((x) => x.id !== id)), 900) },
      cancelled: () => setCancelled(true),
      clear: () => setPops([]),
      cut: (id) => { setCut(id); window.setTimeout(() => setCut(null), 1250) },
    }, staging)
    v.onFrame = () => { for (const [id, el] of heads.current) { const p = v.point(id); el.style.transform = `translate(${p.x}px, ${p.y}px)` } }
    const size = () => { const box = canvas.current!; setEm(Math.max(11.5, Math.min(22, Math.min(box.clientHeight / 27.5, box.clientWidth / 58)))); v.resize() }
    size()
    const watch = new ResizeObserver(size)
    watch.observe(canvas.current!)
    v.start()
    let live = true
    const open = async () => {
      director.current!.heat(latest.current.state)
      if (!latest.current.turns.length) await v.cameraReveal(staging.reveal)
      if (!live) return
      settle(latest.current)
      if (!latest.current.turns.length) say([...(staging.opens?.(latest.current.state) ?? []), 'start'])
    }
    void open()
    return () => { live = false; watch.disconnect(); v.dispose(); view.current = null; sounds.hum(0); sounds.music(0) }
    // The board is built once. Another fight is another <Battle>.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Everything's been shown: over to the player, or to how it ended. */
  function settle(f: Fight) {
    setShown(f.state); setPlan(null); setTarget(null); setOrders([]); setJob(null)
    setStage(!f.state.over ? 'choose' : f.state.over.won ? 'won' : 'lost')
  }

  const choosing = stage === 'choose' && isCrewTurn(shown)
  const acting = shown.acting
  const paths = useMemo(() => (choosing && acting ? reachable(shown, acting) : []), [choosing, acting, shown])
  /** Where she could open a Collar from this turn. */
  const doors = useMemo(() => (choosing && acting ? openings(shown, acting) : []), [choosing, acting, shown])
  const ways = useMemo(() => (choosing && acting && target ? waysTo(shown, acting, target) : []), [choosing, acting, shown, target])
  /** Where she could set something off this turn, and what's in reach from where she'd be standing. */
  const near = useMemo(() => (choosing && acting ? throws(shown, acting) : []), [choosing, acting, shown])
  const here = acting ? plan?.to ?? at(unitOf(shown, acting)) : null, handy = choosing && acting && here && !plan?.open && !job && paths.some((p) => same(p.to, here)) ? (shown.mission.switches ?? []).filter((k) => canUse(shown, acting, here, k.id)) : []
  /** The charged move she could put into this strike: a choice beside Strike, or how she got there. */
  const chip = choosing && acting && plan?.option ? chargedOf(shown, acting, plan.option) : null
  /** Where she'd be: where she's been told to walk, or where she is. A tile only a lunge reaches isn't somewhere to work from. */
  const stood = acting ? (plan && paths.some((p) => same(p.to, plan.to)) ? plan.to : at(unitOf(shown, acting))) : null, spot = stood?.join()
  const tasks = useMemo(() => (choosing && acting && stood ? jobs(shown, acting, stood) : []), [choosing, acting, shown, spot]) // eslint-disable-line react-hooks/exhaustive-deps -- `spot` is `stood`, by value
  /** Every way she could point her signature from there. Three Charge, so mostly none. */
  const aims = useMemo(() => (choosing && acting && stood ? signs(shown, acting, stood).filter((a) => signHelps(shown, acting, stood, a)) : []), [choosing, acting, shown, spot]) // eslint-disable-line react-hooks/exhaustive-deps -- `spot` is `stood`, by value
  /** Her signature, once she's full. The band's there either way, and dim while there's nothing for it to do. */
  const full = choosing && acting && unitOf(shown, acting).charge >= SIGN_COST ? setupOf(shown.mission, acting).signature : undefined
  const guest = !!acting && isGuest(shown, acting)
  const cast = useMemo(() => (choosing ? castOf(shown, plan) : null), [choosing, shown, plan])

  const good = choosing ? help?.tile ?? null : null

  // --- What's lit on the ground
  useEffect(() => {
    const v = view.current
    if (!v) return
    if (!choosing || !acting) { v.overlay([]); return }
    const { goal } = shown.mission, out = guest && goal.kind === 'rescue' ? goal.exit : [], marks: Marked[] = []
    if (job === 'sign') {
      const from = plan?.to ?? at(unitOf(shown, acting)), where = (a: Aim): Tile[] => (a.kind === 'line' ? lineTiles(shown, from, a.dir) : a.kind === 'field' ? [a.at] : [at(unitOf(shown, a.unit))]), on = plan?.sign
      const lit = new Map(aims.flatMap(where).map((t) => [t.join(), t] as const))
      for (const tile of lit.values()) marks.push({ tile, kind: aims[0]?.kind === 'field' ? 'reach' : 'use' })
      if (on?.kind === 'leap') for (const a of aims) if (a.kind === 'leap' && a.unit === on.unit) marks.push({ tile: a.at, kind: 'side' })
      if (on) for (const tile of on.kind === 'field' ? fieldTiles(shown, on.at) : on.kind === 'leap' ? [on.at] : where(on)) marks.push({ tile, kind: 'here' })
      v.overlay(marks)
      return
    }
    const onJob = job ? tasks.filter((t) => t.kind === job) : null
    if (onJob) {
      const lit = new Map(onJob.map((t) => { const tile = 'at' in t ? t.at : at(unitOf(shown, t.unit)); return [tile.join(), tile] as const }))
      for (const tile of lit.values()) marks.push({ tile, kind: job === 'shell' ? 'reach' : 'use' })
      if (plan?.job?.kind === 'shell') for (const tile of shellTiles(shown, plan.job.at)) marks.push({ tile, kind: 'danger' })
      const on = plan?.job && ('at' in plan.job ? plan.job.at : at(unitOf(shown, plan.job.unit)))
      if (on) marks.push({ tile: on, kind: 'here' })
      v.overlay(marks)
      return
    }
    if (!target) for (const p of paths) marks.push({ tile: p.to, kind: out.some((t) => same(t, p.to)) ? 'exit' : 'reach' })
    if (target) for (const o of ways) marks.push({ tile: o.to, kind: shielded(shown, unitOf(shown, target), o.from) || coverBetween(shown, o.to, at(unitOf(shown, target))) ? 'front' : o.from === 'back' ? 'back' : 'side' })
    if (!target || unitOf(shown, target).held) for (const p of doors) marks.push({ tile: p.to, kind: 'open' })
    if (!target) for (const p of near) marks.push({ tile: p.to, kind: 'use' })
    for (const c of shown.counts) for (const tile of aimedAt(shown, c.id)) marks.push({ tile, kind: 'danger' })
    // What's about to come down, for as long as there's a turn left to walk out from under it.
    for (const c of shown.mission.changes ?? []) if (c.shells && !shown.changed.includes(c.id) && c.at - shown.time <= 100) for (const tile of c.shells.tiles) marks.push({ tile, kind: 'danger' })
    // Beside a switch, what it would hit is lit as well: a load's own tiles, or just whoever's standing in the water.
    const wet = flooded(shown)
    if (!target) for (const k of handy) for (const tile of k.does === 'drop' ? k.tiles! : standing(shown).map(at).filter((t) => wet.some((x) => same(x, t)))) marks.push({ tile, kind: 'danger' })
    if (good && !(plan && same(plan.to, good))) marks.push({ tile: good, kind: 'hint' })
    if (plan) marks.push({ tile: plan.to, kind: 'here' })
    v.overlay(marks)
  }, [choosing, acting, shown, paths, ways, doors, near, guest, plan, target, good, job, tasks, aims]) // eslint-disable-line react-hooks/exhaustive-deps -- `handy` follows `plan`
  // --- Where she'd be standing
  useEffect(() => {
    const v = view.current
    if (!v || !choosing || !acting) return
    const u = unitOf(shown, acting), to = plan?.to ?? null
    const eyed = plan?.option?.target ?? plan?.open, look = plan && eyed ? toward(plan.to, at(unitOf(shown, eyed))) : u.face
    v.sync(shown)
    v.showGhost(shown, acting, to, look, !!eyed)
    // A machine you're about to hit goes thin, so the tiles behind it can be seen and tapped.
    v.clear(shown.units.filter((k) => setupOf(shown.mission, k.id).fixed).map((k) => k.id), !!good || (!!target && !!setupOf(shown.mission, target).fixed))
  }, [choosing, acting, shown, plan, target, good])
  useEffect(() => { if (plan && choosing && (plan.option || plan.open)) say(staging.onLook(shown, turnOf(shown, plan), cast)) }, [plan, cast, choosing, shown, say, staging])

  // --- Taps
  function tap(x: number, y: number) {
    const v = view.current
    if (!v) return
    if (stage === 'playing' || stage === 'opening') { director.current?.hurry(); return }
    if (!choosing || !acting) return
    const foes = standing(shown).filter((u) => sideOf(shown, u.id) === 'foe').map((u) => u.id)
    const hit = v.pick(x, y, foes)
    // Once she has a target, a lit tile beats the body in front of it: the best one is often behind the thing you're hitting.
    if (job === 'sign') { pickSign(v.pick(x, y, shown.units.filter((u) => u.here && !u.kneels).map((u) => u.id))); return }
    if (job) { pickJob(v.pick(x, y, shown.units.filter((u) => u.here).map((u) => u.id))); return }
    const lit = !!hit.tile && (ways.some((o) => same(o.to, hit.tile!)) || (!!target && !!unitOf(shown, target).held && doors.some((o) => same(o.to, hit.tile!))))
    // She's in front of a tile you could walk to. The first tap means her; the same tap again means what's behind her.
    const behind = hit.unit === target && !lit && !!hit.tile && !unitOf(shown, target!).held && !same(hit.tile, at(unitOf(shown, target!))) && paths.some((p) => same(p.to, hit.tile!))
    if (behind) { sounds.play('tile.pick'); setTarget(null); setPlan({ to: hit.tile!, option: null, hold: [] }); return }
    // Somebody else's body in front of a tile she could go to only counts if there's something she could do to her.
    const blocks = !!hit.unit && hit.unit !== target && !!hit.tile && (lit || paths.some((p) => same(p.to, hit.tile!))) && !doors.some((o) => o.whom === hit.unit) && !waysTo(shown, acting, hit.unit).length
    if (hit.unit && !guest && !blocks && (hit.unit !== target || !lit)) { aimAt(hit.unit); return }
    if (hit.tile) stand(hit.tile)
  }
  /** A tap while she's picking something for her job: whoever it lands on, or the tile. */
  function pickJob(hit: { unit?: string; tile?: Tile }) {
    const mine = tasks.filter((t) => t.kind === job), on = hit.tile && shown.units.find((u) => u.here && same(at(u), hit.tile!))?.id
    const of = (who: string | undefined) => mine.filter((t) => ('at' in t ? !!hit.tile && same(t.at, hit.tile) : t.unit === who)), first = of(hit.unit ?? on)
    // Whoever's in front may not be who it's for: somebody kneeling behind her is on the tile that was tapped.
    const found = first.length ? first : of(on)
    // Of the parts that need mending, the one that's lost the most, and an arm with something in it before an empty one.
    const hp = (t: Job) => (t.kind !== 'mend' ? 0 : unitOf(shown, t.unit).hp[t.part] / setupOf(shown.mission, t.unit).hp[t.part] - ((t.part === 'left' || t.part === 'right') && setupOf(shown.mission, t.unit).arms[t.part] ? 0.15 : 0)), best = found.sort((a, b) => hp(a) - hp(b))[0]
    if (!best) { setToast(JOB[job as Job['kind']].ask); return }
    sounds.play('tile.pick')
    setPlan((p) => ({ to: p?.to ?? at(unitOf(shown, acting!)), option: null, hold: [], job: best }))
  }
  /** The same, for her signature. A leap asks twice at most: who, and then where she comes down. */
  function pickSign(hit: { unit?: string; tile?: Tile }) {
    const from = plan?.to ?? at(unitOf(shown, acting!)), tile = hit.tile, on = plan?.sign, stood = (id: string) => at(unitOf(shown, id))
    const worth = (a: Aim) => worthOf(shown, { unit: acting!, to: from, sign: a }), best = (all: readonly Aim[]) => (all.length ? all.reduce((a, b) => (worth(b) > worth(a) ? b : a)) : undefined)
    const down = on?.kind === 'leap' && tile ? best(aims.filter((a) => a.kind === 'leap' && a.unit === on.unit && same(a.at, tile))) : undefined
    const next = down ?? best(aims.filter((a) => (a.kind === 'line' ? lineTiles(shown, from, a.dir).some((t) => (tile && same(t, tile)) || (hit.unit && same(t, stood(hit.unit)))) : a.kind === 'field' ? !!tile && same(a.at, tile) : a.unit === hit.unit || (!!tile && same(tile, stood(a.unit))))))
    if (!next) { setToast(ASK[setupOf(shown.mission, acting!).signature!.shape]); return }
    sounds.play('tile.pick')
    setPlan({ to: from, option: null, hold: [], sign: next })
  }
  function toggleJob(kind: Job['kind'] | 'sign') {
    sounds.play('tile.pick')
    // Where she's walking to stays; what she was aiming at doesn't.
    // Unless only a lunge would have got her there.
    setPlan((p) => (p && paths.some((k) => same(k.to, p.to)) ? { to: p.to, option: null, hold: [] } : null)); setTarget(null)
    setJob((j) => (j === kind ? null : kind))
  }
  /** Of the ways to strike from one tile, the arm that does the most. */
  function bestArm(all: readonly Option[]): Option | undefined {
    const worth = (o: Option) => worthOf(shown, { unit: acting!, to: o.to, strike: { target: o.target, arm: o.arm, ...bestPart(o), ...(o.charged && { charged: true }) } })
    return all.length < 2 ? all[0] : all.reduce((a, b) => (worth(b) > worth(a) ? b : a))
  }
  function aimAt(id: string) {
    const door = doors.find((o) => o.whom === id && plan && same(o.to, plan.to)) ?? doors.find((o) => o.whom === id)
    // She's right there and the Collar can come off: that's what tapping her means, until it's tapped again.
    if (door && plan?.open !== id) { sounds.play('tile.pick'); setTarget(id); setPlan({ to: door.to, option: null, hold: [], open: id }); return }
    const all = waysTo(shown, acting!, id), here = plan && bestArm(all.filter((o) => same(o.to, plan.to))), option = here || (all[0] && bestArm(all.filter((o) => same(o.to, all[0]!.to))))
    if (!option) { setTarget(null); setPlan(null); setToast('Too far this turn'); sounds.play('hit.dull'); return }
    sounds.play('tile.pick')
    setTarget(id); setPlan({ to: option.to, option, hold: [], ...bestPart(option) })
  }
  /** She aims where it does the most from there. Where to stand is the player's to find; the part can be tapped to change. */
  function bestPart(o: Option): { part?: Part } {
    const worth = (part: Part) => worthOf(shown, { unit: acting!, to: o.to, strike: { target: o.target, arm: o.arm, part, ...(o.charged && { charged: true }) } })
    return o.parts.length ? { part: o.parts.reduce((a, b) => (worth(b) > worth(a) ? b : a)) } : {}
  }
  function stand(tile: Tile) {
    const option = bestArm(ways.filter((o) => same(o.to, tile))) ?? null, door = option && !unitOf(shown, option.target).held ? undefined : doors.find((o) => same(o.to, tile) && (!target || o.whom === target))
    if (door) { sounds.play('tile.pick'); setTarget(door.whom); setPlan({ to: tile, option: null, hold: [], open: door.whom }); return }
    const path = option ?? paths.find((p) => same(p.to, tile))
    if (!path) { if (plan) { setPlan(null); setTarget(null) } return }
    sounds.play('tile.pick')
    if (option) { setPlan((p) => ({ to: tile, option, hold: p?.hold ?? [], ...(p?.part && option.parts.includes(p.part) ? { part: p.part } : bestPart(option)) })); return }
    setTarget(null); setPlan({ to: tile, option: null, hold: [] })
  }
  const aimPart = (part: Part) => { sounds.play('tile.pick'); setPlan((p) => p && { ...p, part }) }
  const spend = () => { sounds.play(plan?.charged ? 'tile.pick' : `charge.1`); setPlan((p) => p && { ...p, charged: !p.charged }) }
  const holdBack = (id: string) => { sounds.play('tile.pick'); setPlan((p) => p && { ...p, hold: p.hold.includes(id) ? p.hold.filter((x) => x !== id) : [...p.hold, id] }) }

  async function go(plain: Turn) {
    const turn: Turn = orders.length ? { ...plain, orders } : plain
    const v = view.current, d = director.current
    if (!v || !d || stage !== 'choose') return
    sounds.play('turn.confirm')
    const before = latest.current, poor = wasPoor(before.state, turn)
    const { fight: next, played } = playTurn(before, turn)
    latest.current = next
    setFight(next); onTurn?.({ kit, turns: next.turns, rewinds: next.rewinds })
    setStage('playing'); v.overlay([]); v.showGhost(before.state, turn.unit, null, 'N', false); v.sync(before.state)
    for (const p of played) {
      if (view.current !== v) return
      await d.perform(p.before, p.cues, p.state)
      setShown(p.state)
    }
    if (view.current !== v) return
    // Looking to the end of the fight takes a moment, so it's done here, while nothing's moving.
    const aid = next.state.over ? null : helpFor(next.state, poor)
    known.current[next.turns.length] = !aid?.late
    setHelp(aid)
    settle(next)
    if (next.state.over) setLine(null)
    if (next.state.over) sounds.play(next.state.over.won ? 'music.won' : 'music.lost')
    else say([...(aid?.late ? ['late' as const] : []), ...staging.onPlayed(played)])
  }
  function takeBack(n: number) {
    const v = view.current
    if (!v) return
    sounds.play('rewind')
    const next = step(latest.current, { rewind: n })
    latest.current = next
    setFight(next); onTurn?.({ kit, turns: next.turns, rewinds: next.rewinds })
    v.sync(next.state); director.current!.heat(next.state)
    setHelp(helpFor(next.state, true)); settle(next)
  }
  function again() {
    const next = prepare(encounter, seed, kit, approach)
    latest.current = next
    setFight(next); known.current = []; onTurn?.({ kit, turns: [], rewinds: 0 }); view.current!.sync(next.state); director.current!.heat(next.state); setHelp(null); settle(next)
  }

  useEffect(() => {
    if (!debug) return
    /** Steps the board by hand: a hidden page draws no frames of its own. */
    const run = async (ms: number) => { for (let left = ms; left > 0; left -= 16) { view.current?.step(16); await Promise.resolve(); await Promise.resolve(); if (left % 160 < 16) await new Promise((r) => setTimeout(r, 0)) } }
    Object.assign(window, { __rpg: { run, get view() { return view.current }, get fight() { return latest.current }, tile: (x: number, z: number) => view.current!.tilePoint([x, z]), unit: (id: string) => view.current!.point(id, 'core') } })
  }, [debug])

  /** As it stands once the Orders on the table are given. */
  const calm = useMemo(() => (choosing && orders.length ? ordered(shown, orders) : shown), [choosing, orders, shown])
  /** The same strike with her other arm. */
  const other = plan?.option ? ways.find((o) => same(o.to, plan.to) && o.arm !== plan.option!.arm) : undefined
  const report = stage === 'won' || stage === 'asked' ? result(fight, who) : null
  const back = fight.state.mission.rewinds - fight.rewinds
  const hurt = shown.units.filter((u) => u.here && !u.kneels && (Object.keys(u.hp) as Part[]).some((p) => u.hp[p] < setupOf(shown.mission, u.id).hp[p]))
  return <div className="rg" ref={root} style={{ fontSize: em }} data-stage={stage}>
    <canvas ref={canvas} aria-label="The port, with everyone on it" onClick={(e) => tap(e.nativeEvent.offsetX, e.nativeEvent.offsetY)} />
    {hurt.map((u) => <div key={u.id} className="rg-over" ref={(el) => { if (el) heads.current.set(u.id, el); else heads.current.delete(u.id) }}><Doll mission={shown.mission} id={u.id} hp={u.hp} small /></div>)}
    {pops.map((p) => <div key={p.id} style={{ position: 'absolute', left: p.x, top: p.y, pointerEvents: 'none' }}><b className="rg-pop" data-tone={p.tone}>{p.text}</b></div>)}
    {stage !== 'opening' && <div className="rg-hud" data-quiet={!choosing || undefined}>
      <div className="rg-top"><Goal {...staging.goal(calm, cancelled)} close={!shown.over && !cancelled && staging.tension(calm) > 0.8} />{!shown.over && <Strip state={calm} length={em * 58 < 760 ? 7 : 8} cancelled={cancelled} cards={staging.cards} />}<Radio line={line} /></div>
      {choosing && !!shown.mission.orders && <Orders state={shown} given={orders} onGive={(o) => { sounds.play('radio.open'); setOrders(o) }} />}
      {choosing && acting && <Card state={shown} id={acting} holding={!!plan && !plan.option} harm={cast?.answer ?? undefined}>{jobsOf(shown, acting).map((k) => <button key={k} type="button" className="rg-job" aria-pressed={job === k} disabled={!tasks.some((t) => t.kind === k)} onClick={() => toggleJob(k)}>{JOB[k].name}{k === 'shell' && <small>{unitOf(shown, acting).shells} left</small>}</button>)}{full && <button type="button" className="rg-sign" data-idle={!aims.length || undefined} aria-pressed={job === 'sign'} onClick={() => (aims.length || job === 'sign' ? toggleJob('sign') : setToast(NOBODY[full.shape]))}><b>{signName(acting)}{!aims.length && <small>{NOBODY[full.shape]}</small>}</b><Pips n={3} /></button>}</Card>}
      {choosing && acting && plan?.sign && <SignPanel state={shown} id={acting} from={plan.to} cues={take(shown, turnOf(shown, plan)).cues} />}
      {choosing && cast && plan?.option && <Preview state={shown} option={plan.option} cast={cast} held={plan.hold} onAim={aimPart} onHold={holdBack} other={other && (() => { sounds.play('tile.pick'); setPlan({ to: other.to, option: other, hold: [], ...bestPart(other) }) })} />}
      {choosing && plan?.job && <JobPanel state={shown} job={plan.job} hits={harmed(shown, turnOf(shown, plan))} onPart={(part) => { sounds.play('tile.pick'); setPlan((p) => (p?.job?.kind === 'mend' ? { ...p, job: { ...p.job, part } } : p)) }} />}
      {choosing && acting && plan?.open && <Opening whom={plan.open} charge={unitOf(shown, acting).charge} />}
      {choosing && acting && <div className="rg-actions">
        {/* Four buttons at most: with a switch, a charged move and a strike on offer, going back can wait. */}
        {!(chip && handy.length) && (help || fight.rewinds > 0) && fight.turns.length > 0 && back > 0 && <button type="button" className="rg-act" data-quiet data-lit={help?.late || undefined} onClick={() => takeBack(fight.turns.length - 1)}>Take back<small>{back} left</small></button>}
        <button type="button" className="rg-act" data-main={(plan && !target && !plan.job && !plan.sign) || undefined} onClick={() => void go({ unit: acting, to: plan?.to ?? at(unitOf(shown, acting)) })}>{guest ? (plan ? 'Walk' : 'Wait') : 'Hold'}<small>{guest ? (plan ? 'here' : 'where she is') : unitOf(shown, acting).charge >= CHARGE_MAX ? 'Charge is full' : plan ? 'here, one more Charge' : 'one more Charge'}</small></button>
        {handy.map((k) => { const hit = harmed(shown, { unit: acting!, to: here!, use: k.id }), foes = hit.filter((x) => sideOf(shown, x.unit) === 'foe').length; return <button key={k.id} type="button" className="rg-act" data-use onClick={() => void go({ unit: acting!, to: here!, use: k.id })}>{k.does === 'live' ? 'Drop the cable' : 'Drop the load'}<small>hits {foes}{hit.length > foes ? `, and ${hit.length - foes} of yours` : ''}</small></button> })}
        {plan?.sign && acting && <button type="button" className="rg-act" data-main data-wins onClick={() => void go(turnOf(shown, plan))}>{signName(acting)}</button>}
        {job && plan?.job && <button type="button" className="rg-act" data-main onClick={() => void go(turnOf(shown, plan))}>{JOB[plan.job.kind].go}</button>}
        {plan?.open && <button type="button" className="rg-act" data-main data-wins onClick={() => void go(turnOf(shown, plan))}>Open it</button>}
        {chip && <button type="button" className="rg-act" data-charge aria-pressed={!!cast?.charged} disabled={!chip.free} onClick={spend}><span>{CHARGED[chip.move].name}<Pips n={1} of={1} /></span><small>{CHARGED[chip.move].does}</small></button>}
        {plan?.option && <button type="button" className="rg-act" data-main data-wins={cast?.wins || undefined} onClick={() => void go(turnOf(shown, plan))}>Strike</button>}
      </div>}
      {toast && <div className="rg-toast" role="status">{toast}</div>}
    </div>}
    {cut && <CutIn key={cut} id={cut} />}
    {stage === 'lost' && <Lost fight={fight} staging={staging} known={known.current} left={back} onBack={takeBack} onAgain={again} />}
    {stage === 'won' && report && <Won report={report} staging={staging} onKeep={() => { sounds.play('salvage'); setLine(null); setStage('asked') }} />}
    {stage === 'asked' && report && <div className="rg-sheet"><div>
      <div className="rg-found" style={{ borderColor: 'var(--good)' }}><Face id={staging.lines[staging.last.line]!.who} /><h2>“{staging.lines[staging.last.line]!.says}”</h2></div>
      <button type="button" className="rg-act" data-main onClick={() => onDone(report)}>{staging.last.button}</button>
    </div></div>}
  </div>
}

function Won({ report, staging, onKeep }: { report: Report; staging: Staging; onKeep: () => void }) {
  const found = report.found.flatMap((f) => FOUND[f.id] ?? [])
  return <div className="rg-sheet"><div>
    <h2>{staging.won.title}</h2>
    <p>{staging.won.text}</p>
    {found.length > 0 && <div className="rg-found" data-many={found.length > 1 || undefined}><i /><div>{found.map((f) => <b key={f}>{f}</b>)}<p>{found.length > 1 ? 'You left them whole, so they’re yours.' : 'You left it whole, so it’s yours.'}</p></div></div>}
    <button type="button" className="rg-act" data-main onClick={onKeep}>{found.length > 1 ? 'Keep them' : found.length ? 'Keep it' : 'Go on'}</button>
  </div></div>
}

/** Losing is where Rewind is learned: the turn that mattered is offered first (§5). */
function Lost({ fight, staging, known, left, onBack, onAgain }: { fight: Fight; staging: Staging; known: readonly (boolean | undefined)[]; left: number; onBack: (n: number) => void; onAgain: () => void }) {
  const best = useMemo(() => turnThatMattered(fight, known), [fight, known]), states = useMemo(() => statesOf(fight), [fight]), list = useRef<HTMLDivElement>(null)
  // The one that mattered is the one in view.
  useEffect(() => { const box = list.current, row = box?.children[best] as HTMLElement | undefined; if (box && row) box.scrollTop = row.offsetTop - box.offsetTop - row.offsetHeight }, [best])
  const did = (t: Turn, i: number) => {
    const s = states[i]!
    if (t.sign) return `used ${signName(t.unit)}`
    if (t.job) return `used ${JOB[t.job.kind].name}${'unit' in t.job && t.job.unit !== t.unit ? ` on ${sideOf(s, t.job.unit) === 'crew' ? nameOf(t.job.unit) : `the ${nameOf(t.job.unit).toLowerCase()}`}` : ''}`
    if (t.use) return s.mission.switches!.find((k) => k.id === t.use)!.does === 'live' ? 'dropped the cable' : 'dropped the load'
    if (t.open) return `opened the ${nameOf(t.open).toLowerCase()}’s Collar`
    if (!t.strike) return isGuest(s, t.unit) ? 'walked' : 'held'
    const cast = forecast(s, t as Turn & { strike: NonNullable<Turn['strike']> }), part = cast.parts[0]
    return `${cast.charged ? `used ${CHARGED[cast.charged].name}` : 'struck'}${cast.charged ? ' on' : ''} the ${nameOf(t.strike.target).toLowerCase()}${part ? `, ${partName(s.mission, t.strike.target, part.part)} −${part.was - part.now}` : ''}`
  }
  const { title, text } = staging.lost(fight.state.over as { won: false; why: 'count' })
  return <div className="rg-sheet"><div>
    <h2>{title}</h2>
    <p>{text} {left > 0 ? 'Take a turn back?' : 'Start again?'}</p>
    {left > 0 && <div className="rg-turns" ref={list}>{fight.turns.map((t, i) => <button key={i} type="button" className="rg-turn" data-best={i === best || undefined} onClick={() => onBack(i)}>
      <Face id={t.unit} /><b>{i + 1}. {nameOf(t.unit)} {did(t, i)}</b>{i === best && <small>This one mattered</small>}
    </button>)}</div>}
    <button type="button" className="rg-act" onClick={onAgain}>Start again</button>
  </div></div>
}
