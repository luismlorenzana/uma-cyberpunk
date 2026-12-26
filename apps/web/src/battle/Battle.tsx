// The fight on screen: tap an enemy or a tile, see what would happen, strike. Two or three taps a turn (RG23). The rules
// live in @cyber/rules/battle, the board and its camera in ./board and ./view, and what a turn looks like in ./director.
import { aimedAt, at, canUse, fieldTiles, jobs, jobsOf, lineTiles, shellTiles, signHelps, signs, take, CHARGE_MAX, SIGN_COST, chargedStrikes, coverBetween, flooded, forecast, harmed, isCrewTurn, isGuest, openings, ordered, playTurn, reachable, reopen, replay, reportOf, same, setupOf, shielded, sideOf, standing, step, strikes, throws, toward, unitOf, weaponOf, worthOf, type Aim, type Fight, type Forecast, type Job, type Option, type Order, type Pace, type Part, type SavedFight, type State, type Tile, type Turn } from '@cyber/rules/battle'
import type { BattleReport } from '@luismlorenzana/uma-engine'
import { SettingsRows, Sheet } from '@luismlorenzana/uma-engine/react'
import type { TierName } from '@luismlorenzana/uma-stage/look'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BoardView, type Marked } from './board/scene'
import { CastContext, useCast, type Cast } from './cast'
import { Director, type Pop } from './director'
import { before as statesOf, helpFor, turnThatMattered, wasPoor, type Help } from './lesson'
import { Channel, NO_VOICE, type Voice } from './radio'
import { SILENT, type Sounds } from './sound'
import { stagingOf, type Line, type Say, type Staging } from './staging'
import { Doll } from './ui/doll'
import { Orders } from './ui/orders'
import { Card, Face, Goal, JobPanel, Opening, Pips, Preview, Radio, Says, Strip } from './ui/parts'
import { CutIn, SignPanel } from './ui/sign'
import { ASK, CHARGED, FOUND, JOB, NOBODY, PART, partName, signName } from './words'
import './ui/rpg.css'

/** Where a fight's kept as it's played: the save, or a page's own memory. */
export interface Keep { turn(turn: Turn): void; back(to: number): void; again(): void; pace(pace: Pace): void }
export interface BattleProps {
  /** How it began, and the turns so far. Read once: another fight is another `<Battle>`. */
  fight: SavedFight
  cast: Cast
  keep: Keep
  /** It's over, and the player's seen it. Lost, it's only told when they've had enough of it. */
  onDone: (report: BattleReport) => void
  /** Puts it down for now. It's kept. */
  onLeave?: () => void
  /** What everybody has to say. */
  voice?: Voice
  /** No pack behind it, so a mission's own lines are heard. */
  invented?: boolean
  /** They've been taught this one before, so nobody explains it again. */
  plain?: boolean
  pace?: Pace
  /** Less movement. */
  still?: boolean
  /** Her own picture, for the moments that are hers alone. */
  portrait?: (heroine: string) => ReactNode
  sounds?: Sounds
  tier?: TierName
  /** Leaves a way in for whoever's testing. */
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

export function Battle(props: BattleProps) {
  /** Another go at drawing the board, after one that didn't come or was lost. */
  const [round, setRound] = useState(0), [broken, setBroken] = useState(false)
  if (broken) return <div className="rg rg-title"><div role="alert"><h2>The board won’t draw on this phone right now.</h2><p>Your place in the fight is kept.</p><div><button type="button" className="rg-act" data-main onClick={() => { setBroken(false); setRound(round + 1) }}>Try again</button>{props.onLeave && <button type="button" className="rg-act" onClick={props.onLeave}>Come back to it later</button>}</div></div></div>
  return <CastContext.Provider value={props.cast}><Field key={round} {...props} onBroken={() => setBroken(true)} /></CastContext.Provider>
}

function Field({ fight: saved, cast: who, keep, onDone, onLeave, onBroken, voice = NO_VOICE, invented = false, plain = false, pace = 'full', still = false, portrait, sounds = SILENT, tier = 'medium', debug }: BattleProps & { onBroken: () => void }) {
  const encounter = saved.encounter, staging = stagingOf(encounter), nameOf = useCallback((id: string) => who(id).name, [who])
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<BoardView | null>(null), director = useRef<Director | null>(null)
  const [fight, setFight] = useState<Fight>(() => reopen(saved))
  const latest = useRef(fight), ours = useRef(new Set(Object.keys(saved.who)))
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
  /** How many faces the turn strip has room for. */
  const [faces, setFaces] = useState(8)
  const [cancelled, setCancelled] = useState(false)
  const [paused, setPaused] = useState(false)
  /** Whether each of the player's turns so far could still be won from. */
  const known = useRef<(boolean | undefined)[]>([])
  const channel = useRef<Channel>(null as never)
  channel.current ??= new Channel(staging, voice, { invented, plain })
  const heads = useRef(new Map<string, HTMLDivElement>()), quiet = useRef(0), count = useRef(0)

  const hear = useCallback((next: Line | null) => {
    if (!next) return
    sounds.play('radio.open')
    setLine(next)
    window.clearTimeout(quiet.current)
    quiet.current = window.setTimeout(() => setLine(null), 3800)
  }, [sounds])
  const say = useCallback((all: readonly Say[]) => hear(channel.current.say(all)), [hear])
  useEffect(() => () => window.clearTimeout(quiet.current), [])
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 1500); return () => window.clearTimeout(t) }, [toast])

  // --- The board, for as long as the screen is up
  useEffect(() => {
    const box = canvas.current!
    let v: BoardView
    // A phone that won't give it a picture gets told so, and the fight's kept.
    try { v = new BoardView({ canvas: box, mission: latest.current.state.mission, state: latest.current.state, build: staging.build, cast: who, tier, still }) } catch (error) { console.warn('No board:', error); onBroken(); return }
    view.current = v
    v.onFrame = () => { for (const [id, el] of heads.current) { const p = v.point(id); el.style.transform = `translate(${p.x}px, ${p.y}px)` } }
    const measure = () => v.resize()
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    // The phone took the picture back while the game was away. It's drawn again from where things stand.
    let gone = 0
    const lost = (e: Event) => { e.preventDefault(); gone = window.setTimeout(onBroken, 4000) }, back = () => { window.clearTimeout(gone); v.sync(latest.current.state) }
    box.addEventListener('webglcontextlost', lost); box.addEventListener('webglcontextrestored', back)
    v.start()
    let live = true
    direct(v)
    const open = async () => {
      director.current!.heat(latest.current.state)
      if (!latest.current.turns.length) await v.cameraReveal(staging.reveal)
      if (!live) return
      settle(latest.current)
      if (!latest.current.turns.length) say([...(staging.opens?.(latest.current.state) ?? []), 'start'])
    }
    void open()
    return () => { live = false; window.clearTimeout(gone); box.removeEventListener('webglcontextlost', lost); box.removeEventListener('webglcontextrestored', back); watch.disconnect(); v.dispose(); view.current = null; sounds.hum(0); sounds.music(0) }
    // The board is built once. Another fight is another <Battle>.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  /** Whoever shows what happened, at the speed that's been asked for. */
  function direct(v: BoardView) {
    director.current = new Director(v, sounds, {
      // Words stay clear of the strip across the top, and inside the frame.
      pop: (raw) => { const { clientWidth: wide, clientHeight: high } = canvas.current!, p = raw.tone === 'call' ? { ...raw, x: Math.max(wide * 0.1, Math.min(wide * 0.9, raw.x)), y: Math.max(high * 0.27, raw.y) } : raw; count.current += 1; const id = count.current; setPops((all) => [...all.slice(-6), { ...p, id }]); window.setTimeout(() => setPops((all) => all.filter((x) => x.id !== id)), 900) },
      cancelled: () => setCancelled(true),
      clear: () => setPops([]),
      cut: (id) => { setCut(id); window.setTimeout(() => setCut(null), 1250) },
    }, staging, pace)
  }
  useEffect(() => { if (view.current) direct(view.current) }, [pace]) // eslint-disable-line react-hooks/exhaustive-deps -- the rest is made once
  // --- The stylesheet sizes everything from the frame and the player's own text size. The strip only has to know what's left for it.
  useEffect(() => {
    const box = root.current!, measure = () => setFaces(Math.max(5, Math.min(8, Math.floor((box.clientWidth / Number.parseFloat(getComputedStyle(box).fontSize || '14') - 35) / 3))))
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box); if (box.querySelector('.rg-probe')) watch.observe(box.querySelector('.rg-probe')!)
    return () => watch.disconnect()
  }, [])

  /** Everything's been shown: over to the player, or to how it ended. */
  function settle(f: Fight) {
    setShown(f.state); setPlan(null); setTarget(null); setOrders([]); setJob(null)
    setCancelled(f.state.mission.counts.length > 0 && !f.state.counts.length && !f.state.over)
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
  const signed = (id: string) => signName(who(id), setupOf(shown.mission, id).signature!.shape)

  const good = choosing ? help?.tile ?? null : null

  // --- What's lit on the ground
  useEffect(() => {
    const v = view.current
    if (!v) return
    if (!choosing || !acting) { v.overlay([]); return }
    const { goal } = shown.mission, out = guest && goal.kind === 'rescue' ? goal.exit : [], marks: Marked[] = []
    if (job === 'sign') {
      const from = plan?.to ?? at(unitOf(shown, acting)), where = (a: Aim): Tile[] => (a.kind === 'line' ? lineTiles(shown, from, a.dir) : a.kind === 'field' ? [a.at] : 'unit' in a ? [at(unitOf(shown, a.unit))] : []), on = plan?.sign
      const lit = new Map(aims.flatMap(where).map((t) => [t.join(), t] as const))
      for (const tile of lit.values()) marks.push({ tile, kind: aims[0]?.kind === 'field' ? 'reach' : 'use' })
      if (on?.kind === 'leap') for (const a of aims) if (a.kind === 'leap' && a.unit === on.unit) marks.push({ tile: a.at, kind: 'side' })
      if (on) for (const tile of on.kind === 'field' ? fieldTiles(shown, on.at) : on.kind === 'leap' ? [on.at] : where(on)) marks.push({ tile, kind: 'here' })
      v.overlay(marks)
      return
    }
    const onJob = job ? tasks.filter((t) => t.kind === job) : null
    if (onJob) {
      const lit = new Map(onJob.flatMap((t) => { const tile = 'at' in t ? t.at : 'unit' in t ? at(unitOf(shown, t.unit)) : null; return tile ? [[tile.join(), tile] as const] : [] }))
      for (const tile of lit.values()) marks.push({ tile, kind: job === 'shell' ? 'reach' : 'use' })
      if (plan?.job?.kind === 'shell') for (const tile of shellTiles(shown, plan.job.at)) marks.push({ tile, kind: 'danger' })
      const on = plan?.job && ('at' in plan.job ? plan.job.at : 'unit' in plan.job ? at(unitOf(shown, plan.job.unit)) : null)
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
    const of = (whom: string | undefined) => mine.filter((t) => ('at' in t ? !!hit.tile && same(t.at, hit.tile) : 'unit' in t && t.unit === whom)), first = of(hit.unit ?? on)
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
    const from = plan?.to ?? at(unitOf(shown, acting!)), tile = hit.tile, on = plan?.sign, stoodAt = (id: string) => at(unitOf(shown, id))
    const worth = (a: Aim) => worthOf(shown, { unit: acting!, to: from, sign: a }), best = (all: readonly Aim[]) => (all.length ? all.reduce((a, b) => (worth(b) > worth(a) ? b : a)) : undefined)
    const down = on?.kind === 'leap' && tile ? best(aims.filter((a) => a.kind === 'leap' && a.unit === on.unit && same(a.at, tile))) : undefined
    const next = down ?? best(aims.filter((a) => (a.kind === 'line' ? lineTiles(shown, from, a.dir).some((t) => (tile && same(t, tile)) || (hit.unit && same(t, stoodAt(hit.unit)))) : a.kind === 'field' ? !!tile && same(a.at, tile) : 'unit' in a && (a.unit === hit.unit || (!!tile && same(tile, stoodAt(a.unit)))))))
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
    const all = waysTo(shown, acting!, id), stay = plan && bestArm(all.filter((o) => same(o.to, plan.to))), option = stay || (all[0] && bestArm(all.filter((o) => same(o.to, all[0]!.to))))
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

  async function go(alone: Turn) {
    const turn: Turn = orders.length ? { ...alone, orders } : alone
    const v = view.current, d = director.current
    if (!v || !d || stage !== 'choose') return
    sounds.play('turn.confirm')
    const before = latest.current, poor = wasPoor(before.state, turn)
    const { fight: next, played } = playTurn(before, turn)
    latest.current = next
    // Kept before it's shown: closing the game now comes back to the turn after.
    setFight(next); keep.turn(turn)
    setStage('playing'); v.overlay([]); v.showGhost(before.state, turn.unit, null, 'N', false); v.sync(before.state)
    for (const p of played) {
      if (view.current !== v) return
      await d.perform(p.before, p.cues, p.state)
      setShown(p.state)
    }
    if (view.current !== v) return
    // Looking to the end of the fight takes a moment, so it's done here, while nothing's moving.
    const aid = next.state.over || plain ? null : helpFor(next.state, poor)
    known.current[next.turns.length] = !aid?.late
    setHelp(aid)
    settle(next)
    if (next.state.over) { setLine(null); sounds.play(next.state.over.won ? 'music.won' : 'music.lost'); return }
    const lesson = channel.current.say([...(aid?.late ? ['late' as const] : []), ...staging.onPlayed(played)])
    hear(lesson ?? channel.current.call(next.state.mission, played, ours.current))
  }
  function takeBack(n: number) {
    const v = view.current
    if (!v) return
    sounds.play('rewind')
    const next = step(latest.current, { rewind: n })
    latest.current = next
    setFight(next); keep.back(n)
    v.sync(next.state); director.current!.heat(next.state)
    setHelp(plain ? null : helpFor(next.state, true)); settle(next)
  }
  function again() {
    const f = latest.current, next = replay(f.mission, f.seed, [], f.kit, f.approach, f.crew, f.terms)
    latest.current = next
    setFight(next); known.current = []; keep.again(); view.current!.sync(next.state); director.current!.heat(next.state); setHelp(null); settle(next)
  }

  useEffect(() => {
    if (!debug) return
    /** Steps the board by hand: a hidden page draws no frames of its own, and a slow machine needn't draw them all. */
    const run = async (ms: number) => { for (let left = ms; left > 0; left -= 16) { view.current?.step(16, left % 320 < 16 || left <= 16); await Promise.resolve(); await Promise.resolve(); if (left % 160 < 16) await new Promise((done) => setTimeout(done, 0)) } }
    Object.assign(window, { __rpg: { run, get view() { return view.current }, get fight() { return latest.current }, tile: (x: number, z: number) => view.current!.tilePoint([x, z]), unit: (id: string) => view.current!.point(id, 'core') } })
  }, [debug])

  /** As it stands once the Orders on the table are given. */
  const calm = useMemo(() => (choosing && orders.length ? ordered(shown, orders) : shown), [choosing, orders, shown])
  /** The same strike with her other arm. */
  const other = plan?.option ? ways.find((o) => same(o.to, plan.to) && o.arm !== plan.option!.arm) : undefined
  const over = stage === 'won' || stage === 'asked' || stage === 'lost', report = over ? reportOf(fight, saved.who) : null
  const last = useMemo(() => (stage === 'won' ? channel.current.last() : null), [stage]), ending = useRef<Line | null>(null)
  if (last) ending.current = last
  const back = fight.state.mission.rewinds - fight.rewinds, canBack = fight.turns.length > 0 && back > 0
  const hurt = shown.units.filter((u) => u.here && !u.kneels && (Object.keys(u.hp) as Part[]).some((p) => u.hp[p] < setupOf(shown.mission, u.id).hp[p]))
  // Four buttons at most: with a switch, a charged move, another arm or a strike on offer, going back can wait.
  const crowded = [chip, handy.length, other, plan?.option].filter(Boolean).length > 1
  return <div className="rg" ref={root} data-stage={stage} data-still={still || undefined}>
    <i className="rg-probe" aria-hidden />
    <canvas ref={canvas} aria-label="The board, with everyone on it" onClick={(e) => tap(e.nativeEvent.offsetX, e.nativeEvent.offsetY)} />
    {hurt.map((u) => <div key={u.id} className="rg-over" ref={(el) => { if (el) heads.current.set(u.id, el); else heads.current.delete(u.id) }}><Doll mission={shown.mission} id={u.id} hp={u.hp} small /></div>)}
    {pops.map((p) => <div key={p.id} style={{ position: 'absolute', left: p.x, top: p.y, pointerEvents: 'none' }}><b className="rg-pop" data-tone={p.tone}>{p.text}</b></div>)}
    {stage !== 'opening' && <div className="rg-hud" data-quiet={!choosing || undefined}>
      <div className="rg-top"><Goal {...staging.goal(calm, cancelled)} close={!shown.over && !cancelled && staging.tension(calm) > 0.8} />{!shown.over && <Strip state={calm} length={faces} cancelled={cancelled} cards={staging.cards} />}<Radio line={line} />{!shown.over && <button type="button" className="rg-pause" aria-label="Pause" onClick={() => setPaused(true)}><i /></button>}</div>
      {choosing && !!shown.mission.orders && <Orders state={shown} given={orders} onGive={(o) => { sounds.play('radio.open'); setOrders(o) }} />}
      {choosing && acting && <Card state={shown} id={acting} holding={!!plan && !plan.option} harm={cast?.answer ?? undefined}>{jobsOf(shown, acting).map((k) => <button key={k} type="button" className="rg-job" aria-pressed={job === k} disabled={!tasks.some((t) => t.kind === k)} onClick={() => toggleJob(k)}>{JOB[k].name}{k === 'shell' && <small>{unitOf(shown, acting).shells} left</small>}</button>)}{full && <button type="button" className="rg-sign" data-idle={!aims.length || undefined} aria-pressed={job === 'sign'} onClick={() => (aims.length || job === 'sign' ? toggleJob('sign') : setToast(NOBODY[full.shape]))}><b>{signed(acting)}{!aims.length && <small>{NOBODY[full.shape]}</small>}</b><Pips n={3} /></button>}</Card>}
      {choosing && acting && plan?.sign && <SignPanel state={shown} id={acting} from={plan.to} cues={take(shown, turnOf(shown, plan)).cues} />}
      {choosing && cast && plan?.option && <Preview state={shown} option={plan.option} cast={cast} held={plan.hold} onAim={aimPart} onHold={holdBack} />}
      {choosing && plan?.job && <JobPanel state={shown} job={plan.job} hits={harmed(shown, turnOf(shown, plan))} onPart={(part) => { sounds.play('tile.pick'); setPlan((p) => (p?.job?.kind === 'mend' ? { ...p, job: { ...p.job, part } } : p)) }} />}
      {choosing && acting && plan?.open && <Opening whom={plan.open} charge={unitOf(shown, acting).charge} />}
      {choosing && acting && <div className="rg-actions">
        {!crowded && (help || fight.rewinds > 0) && canBack && <button type="button" className="rg-act" data-quiet data-lit={help?.late || undefined} onClick={() => takeBack(fight.turns.length - 1)}>Take back<small>{Number.isFinite(back) ? `${back} left` : 'any time'}</small></button>}
        <button type="button" className="rg-act" data-main={(plan && !target && !plan.job && !plan.sign) || undefined} onClick={() => void go({ unit: acting, to: plan?.to ?? at(unitOf(shown, acting)) })}>{guest ? (plan ? 'Walk' : 'Wait') : 'Hold'}<small>{guest ? (plan ? 'here' : 'where she is') : unitOf(shown, acting).charge >= CHARGE_MAX ? 'Charge is full' : plan ? 'here, one more Charge' : 'one more Charge'}</small></button>
        {handy.map((k) => { const hit = harmed(shown, { unit: acting!, to: here!, use: k.id }), foes = hit.filter((x) => sideOf(shown, x.unit) === 'foe').length; return <button key={k.id} type="button" className="rg-act" data-use onClick={() => void go({ unit: acting!, to: here!, use: k.id })}>{k.does === 'live' ? 'Drop the cable' : 'Drop the load'}<small>hits {foes}{hit.length > foes ? `, and ${hit.length - foes} of yours` : ''}</small></button> })}
        {plan?.sign && acting && <button type="button" className="rg-act" data-main data-wins onClick={() => void go(turnOf(shown, plan))}>{signed(acting)}</button>}
        {job && plan?.job && <button type="button" className="rg-act" data-main onClick={() => void go(turnOf(shown, plan))}>{JOB[plan.job.kind].go}</button>}
        {plan?.open && <button type="button" className="rg-act" data-main data-wins onClick={() => void go(turnOf(shown, plan))}>Open it</button>}
        {other && <button type="button" className="rg-act" data-arm onClick={() => { sounds.play('tile.pick'); setPlan({ to: other.to, option: other, hold: [], ...bestPart(other) }) }}>{PART[setupOf(shown.mission, acting).arms[other.arm]!]!.name}<small>instead</small></button>}
        {chip && <button type="button" className="rg-act" data-charge aria-pressed={!!cast?.charged} disabled={!chip.free} onClick={spend}><span>{CHARGED[chip.move].name}<Pips n={1} of={1} /></span><small>{CHARGED[chip.move].does}</small></button>}
        {plan?.option && <button type="button" className="rg-act" data-main data-wins={cast?.wins || undefined} onClick={() => void go(turnOf(shown, plan))}>Strike</button>}
      </div>}
      {toast && <div className="rg-toast" role="status">{toast}</div>}
    </div>}
    {cut && <CutIn key={cut} id={cut} says={signed(cut)} picture={who(cut).heroine && portrait?.(who(cut).heroine!)} />}
    {stage === 'lost' && <Lost fight={fight} staging={staging} known={known.current} left={back} onBack={takeBack} onAgain={again} onLeave={() => onDone(report!)} />}
    {stage === 'won' && report && <Won report={report} staging={staging} onKeep={() => { sounds.play('salvage'); setLine(null); if (ending.current) setStage('asked'); else onDone(report) }} />}
    {stage === 'asked' && report && ending.current && <div className="rg-sheet"><div>
      <div className="rg-found" style={{ borderColor: 'var(--good)' }}><Face id={ending.current.who} /><h2>“<Says line={ending.current.says} />”</h2></div>
      <button type="button" className="rg-act" data-main onClick={() => onDone(report)}>{staging.last.button}</button>
    </div></div>}
    {paused && <Sheet title={staging.title} onClose={() => setPaused(false)}>
      <div className="ue-row"><button type="button" className="ue-button" data-main onClick={() => setPaused(false)}>Go on</button>
        {canBack && choosing && <button type="button" className="ue-button" onClick={() => { setPaused(false); takeBack(fight.turns.length - 1) }}>Take the last turn back</button>}
        {fight.turns.length > 0 && choosing && <button type="button" className="ue-button" onClick={() => { setPaused(false); again() }}>Start again</button>}
        {onLeave && <button type="button" className="ue-button" onClick={onLeave}>Come back to it later</button>}</div>
      <div className="ue-setting"><span>A turn plays</span><div className="ue-segments" role="group" aria-label="How a turn plays">{(['full', 'quick', 'off'] as const).map((p) => <button key={p} type="button" aria-pressed={pace === p} onClick={() => keep.pace(p)}>{PACES[p]}</button>)}</div></div>
      <SettingsRows />
    </Sheet>}
  </div>
}
const PACES: Readonly<Record<Pace, string>> = { full: 'In full', quick: 'Quicker', off: 'From up here' }

function Won({ report, staging, onKeep }: { report: BattleReport; staging: Staging; onKeep: () => void }) {
  const found = (report.found ?? []).flatMap((f) => FOUND[f.id] ?? [])
  return <div className="rg-sheet"><div>
    <h2>{staging.won.title}</h2>
    <p>{staging.won.text}</p>
    {found.length > 0 && <div className="rg-found" data-many={found.length > 1 || undefined}><i /><div>{found.map((f) => <b key={f}>{f}</b>)}<p>{found.length > 1 ? 'You left them whole, so they’re yours.' : 'You left it whole, so it’s yours.'}</p></div></div>}
    <button type="button" className="rg-act" data-main onClick={onKeep}>{found.length > 1 ? 'Keep them' : found.length ? 'Keep it' : 'Go on'}</button>
  </div></div>
}

/** Losing is where Rewind is learned: the turn that mattered is offered first (§5). */
function Lost({ fight, staging, known, left, onBack, onAgain, onLeave }: { fight: Fight; staging: Staging; known: readonly (boolean | undefined)[]; left: number; onBack: (n: number) => void; onAgain: () => void; onLeave: () => void }) {
  const cast = useCast(), nameOf = (id: string) => cast(id).name
  const best = useMemo(() => turnThatMattered(fight, known), [fight, known]), states = useMemo(() => statesOf(fight), [fight]), list = useRef<HTMLDivElement>(null)
  // The one that mattered is the one in view.
  useEffect(() => { const box = list.current, row = box?.children[best] as HTMLElement | undefined; if (box && row) box.scrollTop = row.offsetTop - box.offsetTop - row.offsetHeight }, [best])
  const did = (t: Turn, i: number) => {
    const s = states[i]!
    if (t.sign) return `used ${signName(cast(t.unit), t.sign.kind)}`
    if (t.job) return `used ${JOB[t.job.kind].name}${'unit' in t.job && t.job.unit !== t.unit ? ` on ${sideOf(s, t.job.unit) === 'crew' ? nameOf(t.job.unit) : `the ${nameOf(t.job.unit).toLowerCase()}`}` : ''}`
    if (t.use) return s.mission.switches!.find((k) => k.id === t.use)!.does === 'live' ? 'dropped the cable' : 'dropped the load'
    if (t.open) return `opened the ${nameOf(t.open).toLowerCase()}’s Collar`
    if (!t.strike) return isGuest(s, t.unit) ? 'walked' : 'held'
    const cast_ = forecast(s, t as Turn & { strike: NonNullable<Turn['strike']> }), part = cast_.parts[0]
    return `${cast_.charged ? `used ${CHARGED[cast_.charged].name}` : 'struck'}${cast_.charged ? ' on' : ''} the ${nameOf(t.strike.target).toLowerCase()}${part ? `, ${partName(s.mission, t.strike.target, part.part)} −${part.was - part.now}` : ''}`
  }
  const { title, text } = staging.lost(fight.state.over as { won: false; why: 'count' })
  return <div className="rg-sheet"><div>
    <h2>{title}</h2>
    <p>{text} {left > 0 ? 'Take a turn back?' : 'Start again?'}</p>
    {left > 0 && <div className="rg-turns" ref={list}>{fight.turns.map((t, i) => <button key={i} type="button" className="rg-turn" data-best={i === best || undefined} onClick={() => onBack(i)}>
      <Face id={t.unit} /><b>{i + 1}. {nameOf(t.unit)} {did(t, i)}</b>{i === best && <small>This one mattered</small>}
    </button>)}</div>}
    <div className="rg-row"><button type="button" className="rg-act" onClick={onAgain}>Start again</button><button type="button" className="rg-act" onClick={onLeave}>Leave it there</button></div>
  </div></div>
}
