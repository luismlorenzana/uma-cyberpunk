// The fight on screen: tap an enemy or a tile, see what would happen, strike. Two or three taps a turn (RG23). The rules
// live in @cyber/rules/battle, the board and its camera in ./board and ./view, and what a turn looks like in ./director.
import { at, forecast, harmed, isCrewTurn, isGuest, unlitSide, wayOf, jobs, jobsOf, canPick, CHARGE_MAX, ordered, playTurn, reopen, replay, reportOf, salvage, SALVAGE_KEEP, setupOf, sideOf, SIGN_COST, step, take, turnsOf, unitOf, type Fight, type Forecast, type Job, type Order, type Pace, type Part, type SavedFight, type State, type Turn } from '@cyber/rules/battle'
import type { BattleReport } from '@luismlorenzana/uma-engine'
import { SettingsRows, Sheet } from '@luismlorenzana/uma-engine/react'
import type { TierName } from '@luismlorenzana/uma-stage/look'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { BoardView } from './board/scene'
import { CastContext, useCast, type Cast } from './cast'
import { Director, type Pop } from './director'
import { before as statesOf, helpFor, turnThatMattered, wasPoor, type Help } from './lesson'
import { groundTold, told } from './outcome'
import { aimedOf, aimsFrom, allowed, extrasFor, facing, goesOnTo, handy, litFor, orderTiles, pickUp, placed, reachOf, stoodAt, tap as tapped, turnOf, walking, wouldLie, type Extra, type Picking, type Plan } from './plan'
import { Channel, NO_VOICE, openingOf, type Voice } from './radio'
import { SILENT, type Sounds } from './sound'
import { stagingOf, type Line, type Say, type Staging } from './staging'
import { readGesture } from './view'
import { Doll } from './ui/doll'
import { Orders, type Placing } from './ui/orders'
import { Card, Face, Goal, Opening, Outcome, Pips, Preview, Radio, Says, Strip } from './ui/parts'
import { CutIn, SignPanel } from './ui/sign'
import { ASK, CHARGED, EXTRA, FOUND, JOB, MOMENT, NOBODY, PART, partName, signName, SWITCH } from './words'
import { payOf } from '../ship/economy'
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
  /** The pack's line for what the board looks like after a win, and a hint after a loss (docs/operations.md). */
  after?: { won?: string | undefined; lost?: string | undefined }
  /** No pack behind it, so a mission's own lines are heard. */
  invented?: boolean
  /** Which system it's being fought in, so the board's dressed as that place (`board/places.ts`). */
  system?: string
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
type Stage = 'opening' | 'choose' | 'playing' | 'lost' | 'won' | 'asked'

const castOf = (s: State, p: Plan | null): Forecast | null => (p?.option ? forecast(s, turnOf(s, p) as Turn & { strike: NonNullable<Turn['strike']> }) : null)

export function Battle(props: BattleProps) {
  /** Another go at drawing the board, after one that didn't come or was lost. */
  const [round, setRound] = useState(0), [broken, setBroken] = useState(false)
  if (broken) return <div className="rg rg-title"><div role="alert"><h2>The board won’t draw on this phone right now.</h2><p>Your place in the fight is kept.</p><div><button type="button" className="rg-act" data-main onClick={() => { setBroken(false); setRound(round + 1) }}>Try again</button>{props.onLeave && <button type="button" className="rg-act" onClick={props.onLeave}>Come back to it later</button>}</div></div></div>
  return <CastContext.Provider value={props.cast}><Field key={round} {...props} onBroken={() => setBroken(true)} /></CastContext.Provider>
}

function Field({ fight: saved, cast: who, keep, onDone, onLeave, onBroken, voice = NO_VOICE, after, invented = false, system, plain = false, pace = 'full', still = false, portrait, sounds = SILENT, tier = 'medium', debug }: BattleProps & { onBroken: () => void }) {
  const encounter = saved.encounter, staging = stagingOf(encounter), nameOf = useCallback((id: string) => who(id).name, [who])
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<BoardView | null>(null), director = useRef<Director | null>(null)
  const [fight, setFight] = useState<Fight>(() => reopen(saved))
  const latest = useRef(fight), ours = useRef(new Set(Object.keys(saved.who)))
  /** What the page shows: the fight as far as it's been played out. */
  const [shown, setShown] = useState<State>(fight.state)
  const [stage, setStage] = useState<Stage>('opening')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [orders, setOrders] = useState<readonly Order[]>([])
  /** What the next tap is for, when it isn't somebody to strike or somewhere to go. */
  const [picking, setPicking] = useState<Picking>(null)
  const [placing, setPlacing] = useState<Placing | null>(null)
  /** The faces she could pick from are out. */
  const [choosingNext, setChoosingNext] = useState(false)
  /** How many buttons fit beside her card, for the buttons there are now. */
  const [room, setRoom] = useState({ of: '', n: ROW })
  const [cut, setCut] = useState<{ id: string; says?: string } | null>(null)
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
  channel.current ??= new Channel(staging, voice, { invented, plain, opening: openingOf(fight.state.mission, voice) })
  const heads = useRef(new Map<string, HTMLDivElement>()), quiet = useRef(0), count = useRef(0)
  // The camera's two gestures (RG22): a pinch for the two sizes, and a two-finger pull down for the flat plan, with the heights written on.
  const [flat, setFlat] = useState(false), levels = useRef(new Map<string, HTMLElement>())
  const fingers = useRef(new Map<number, { x: number; y: number }>()), gesture = useRef<{ apart: number; y: number; at: number } | null>(null)
  const spread = () => { const [a, b] = [...fingers.current.values()]; return a && b ? { apart: Math.hypot(a.x - b.x, a.y - b.y), y: (a.y + b.y) / 2 } : null }
  const onDown = (e: PointerEvent) => { fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); const s = spread(); if (s) gesture.current = { ...s, at: 0 } }
  const onMove = (e: PointerEvent) => {
    if (!fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const s = spread(), g = gesture.current, v = view.current
    if (!s || !g || !v) return
    const read = readGesture(g, s)
    if (read && 'near' in read) { void v.zoom(read.near); gesture.current = { ...s, at: Date.now() } }
    else if (read) { void v.plan(read.flat); setFlat(read.flat); gesture.current = { ...s, at: Date.now() } }
  }
  const onUp = (e: PointerEvent) => { fingers.current.delete(e.pointerId); if (fingers.current.size < 2 && gesture.current) gesture.current = { ...gesture.current, apart: 0, y: 0 } }
  /** A tap straight after a gesture was part of it. */
  const gestured = () => !!gesture.current?.at && Date.now() - gesture.current.at < 400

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
    try { v = new BoardView({ canvas: box, mission: latest.current.state.mission, state: latest.current.state, build: (m) => staging.build(m, system), cast: who, tier, still }) } catch (error) { console.warn('No board:', error); onBroken(); return }
    view.current = v
    v.onFrame = () => {
      for (const [id, el] of heads.current) { const p = v.point(id); el.style.transform = `translate(${p.x}px, ${p.y}px)` }
      if (levels.current.size) for (const h of v.heights()) { const el = levels.current.get(h.key); if (el) el.style.transform = `translate(${h.x}px, ${h.y}px)` }
    }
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
      cut: (id, says) => { setCut({ id, ...(says && { says }) }); window.setTimeout(() => setCut(null), 1250) },
    }, staging, pace)
  }
  useEffect(() => { if (view.current) direct(view.current) }, [pace]) // eslint-disable-line react-hooks/exhaustive-deps -- the rest is made once
  // --- The stylesheet sizes everything from the frame and the player's own text size. The strip and the buttons only have to know
  // what's left for them.
  useEffect(() => {
    const box = root.current!, measure = () => { setRoom({ of: '', n: ROW }); setFaces(Math.max(5, Math.min(8, Math.floor((box.clientWidth / Number.parseFloat(getComputedStyle(box).fontSize || '14') - 35) / 3)))) }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box); if (box.querySelector('.rg-probe')) watch.observe(box.querySelector('.rg-probe')!)
    return () => watch.disconnect()
  }, [])

  /** Everything's been shown: over to the player, or to how it ended. */
  function settle(f: Fight) {
    setShown(f.state); setPlan(null); setOrders([]); setPicking(null); setPlacing(null); setChoosingNext(false)
    setCancelled(f.state.mission.counts.length > 0 && !f.state.counts.length && !f.state.over)
    setStage(!f.state.over ? 'choose' : f.state.over.won ? 'won' : 'lost')
  }

  const choosing = stage === 'choose' && isCrewTurn(shown)
  const acting = shown.acting
  /** As it stands once the Orders on the table are given. */
  const calm = useMemo(() => (choosing && orders.length ? ordered(shown, orders) : shown), [choosing, orders, shown])
  const reach = useMemo(() => (choosing && acting ? reachOf(shown) : null), [choosing, acting, shown])
  const target = aimedOf(plan), from = reach && stoodAt(reach, plan), spot = from?.join()
  /** What she could do with the unit on her back from there, and every way she could point her signature. Three Charge, so mostly none. */
  const tasks = useMemo(() => new Set(reach && from ? jobs(shown, reach.id, from).map((t) => t.kind) : []), [reach, spot]) // eslint-disable-line react-hooks/exhaustive-deps -- `spot` is `from`, by value
  const aims = useMemo(() => (reach && from ? aimsFrom(shown, reach.id, from) : []), [reach, spot]) // eslint-disable-line react-hooks/exhaustive-deps -- `spot` is `from`, by value
  /** Her signature, once she's full. The band's there either way, and dim while there's nothing for it to do. */
  const full = choosing && acting && unitOf(shown, acting).charge >= SIGN_COST ? setupOf(shown.mission, acting).signature : undefined
  const guest = !!acting && isGuest(shown, acting)
  const cast = useMemo(() => (choosing ? castOf(shown, plan) : null), [choosing, shown, plan])
  const extras = useMemo(() => (choosing && acting && plan ? extrasFor(shown, acting, plan) : []), [choosing, acting, shown, plan])
  const onward = useMemo(() => (choosing ? goesOnTo(shown, plan) : []), [choosing, shown, plan])
  const picks = choosing && acting ? shown.units.filter((u) => canPick(shown, acting, u.id)).map((u) => u.id) : []
  const switches = reach && !picking ? handy(reach, plan) : []
  /** What it would do to the floor, and what a turn that isn't a strike would do to anybody. */
  const floor = useMemo(() => (choosing && plan && (plan.option || plan.job || plan.sign || plan.smash) ? wouldLie(shown, turnOf(shown, plan)) : null), [choosing, shown, plan])
  const cues = useMemo(() => (choosing && plan && (plan.option || plan.job || plan.sign || plan.smash) ? take(shown, turnOf(shown, plan)).cues : []), [choosing, shown, plan])
  const signed = (id: string) => signName(who(id), setupOf(shown.mission, id).signature!.shape)

  const good = choosing ? help?.tile ?? null : null

  // --- What's lit on the ground, and what would be lying there
  useEffect(() => {
    const v = view.current
    if (!v) return
    v.ground.paint(floor)
    v.overlay(!reach ? [] : [...(placing === 'pull-her-out' ? shown.units.filter((u) => u.kneels && sideOf(shown, u.id) === 'crew').map((u) => ({ tile: at(u), kind: 'use' as const })) : litFor(reach, plan, picking, good)), ...orders.flatMap((o) => orderTiles(shown, o).map((tile) => ({ tile, kind: o.kind === 'strike-from-orbit' ? 'danger' as const : 'use' as const }))),
      // Where she'd really be, when the one standing there is a decoy (docs/foes.md, `decoy`): the forecast marks it.
      ...(cast?.decoy ? [{ tile: cast.decoy, kind: 'hint' as const }] : [])])
  }, [reach, shown, plan, picking, good, floor, orders, placing, cast])
  // --- Where she'd be standing
  useEffect(() => {
    const v = view.current
    if (!v || !choosing || !acting) return
    const aiming = !!(plan && (plan.option || plan.open || plan.smash)), look = plan ? facing(shown, plan) : unitOf(shown, acting).face
    v.sync(shown)
    v.ground.paint(floor)
    v.showGhost(shown, acting, plan?.to ?? null, look, aiming || !!plan?.face)
    // A machine you're about to hit goes thin, so the tiles behind it can be seen and tapped.
    v.clear(shown.units.filter((k) => setupOf(shown.mission, k.id).fixed).map((k) => k.id), !!good || (!!target && !!setupOf(shown.mission, target).fixed))
  }, [choosing, acting, shown, plan, target, good, floor])
  useEffect(() => { if (plan && choosing && (plan.option || plan.open)) say(staging.onLook(shown, turnOf(shown, plan), cast)) }, [plan, cast, choosing, shown, say, staging])

  // --- Taps
  function tap(x: number, y: number) {
    const v = view.current
    if (!v) return
    if (stage === 'playing' || stage === 'opening') { director.current?.hurry(); return }
    if (!reach || !acting) return
    const hit = v.pick(x, y, shown.units.filter((u) => u.here && (picking || placing ? picking === 'raise' || placing || !u.kneels : !u.kneels && sideOf(shown, u.id) === 'foe')).map((u) => u.id))
    if (placing) {
      const was = orders.find((o) => o.kind === placing), next = placed(shown, placing, hit, was)
      if (!next) { setToast(TOO_FAR[placing]); return }
      sounds.play('radio.open')
      const all = [...orders.filter((o) => o !== was), next]
      setOrders(all)
      // A wall in the way of where she was going, and she isn't going there.
      if (plan && !allowed(shown, { ...turnOf(shown, plan), orders: all })) setPlan(null)
      if (placing !== 'drop-a-wall') setPlacing(null)
      return
    }
    const said = tapped(reach, plan, picking, hit)
    if (said.says) { setToast(said.says === 'far' ? 'Too far this turn' : said.says === 'after' ? 'Two tiles at most' : picking === 'sign' ? ASK[setupOf(shown.mission, acting).signature!.shape] : JOB[picking as Job['kind']].ask); sounds.play('hit.dull') } else sounds.play('tile.pick')
    setPlan(said.plan); if (said.picking !== undefined) setPicking(said.picking)
  }
  function pickUpFor(kind: Exclude<Picking, null>) {
    if (!reach) return
    sounds.play('tile.pick')
    const said = pickUp(reach, plan, picking, kind)
    setPlan(said.plan); setPicking(said.picking ?? null)
  }
  const aimPart = (part: Part) => { sounds.play('tile.pick'); setPlan((p) => p && { ...p, part }) }
  const holdBack = (id: string) => { sounds.play('tile.pick'); setPlan((p) => p && { ...p, hold: p.hold.includes(id) ? p.hold.filter((x) => x !== id) : [...p.hold, id] }) }

  async function go(alone: Turn) {
    const turn: Turn = { ...alone, ...(orders.length && { orders }), ...(plan?.next && { next: plan.next }) }
    const v = view.current, d = director.current
    if (!v || !d || stage !== 'choose') return
    // An Order can put a wall in her way. Nothing's played that the rules wouldn't.
    if (!allowed(latest.current.state, turn)) { setToast('Not with that Order'); return }
    sounds.play('turn.confirm')
    const before = latest.current, poor = wasPoor(before.state, turn)
    const { fight: next, played } = playTurn(before, turn)
    latest.current = next
    // Kept before it's shown: closing the game now comes back to the turn after.
    setFight(next); keep.turn(turn)
    setStage('playing'); v.overlay([]); v.ground.paint(null); v.showGhost(before.state, turn.unit, null, 'N', false); v.sync(before.state)
    for (const p of played) {
      if (view.current !== v) return
      // It's only the showing of it. If that ever goes wrong, the fight's still where the rules say it is.
      try { await d.perform(p.before, p.cues, p.state) } catch (error) { console.error('Showing a turn:', error); if (view.current !== v) return; v.sync(p.state) }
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

  const plays = useRef(go)
  plays.current = go
  useEffect(() => {
    if (!debug) return
    /** Steps the board by hand: a hidden page draws no frames of its own, and a slow machine needn't draw them all. */
    const run = async (ms: number, draw = true) => { for (let left = ms; left > 0; left -= 16) { view.current?.step(16, draw && (left % 320 < 16 || left <= 16)); await Promise.resolve(); await Promise.resolve(); if (left % 160 < 16) await new Promise((done) => setTimeout(done, 0)) } }
    Object.assign(window, { __rpg: { run, get view() { return view.current }, get fight() { return latest.current }, /** Every turn there is, and any of them as if it had been tapped out. */ turns: () => turnsOf(latest.current.state), play: (turn: Turn) => plays.current(turn), tile: (x: number, z: number) => view.current!.tilePoint([x, z]), unit: (id: string) => view.current!.point(id, 'core') } })
  }, [debug])

  // Won, it's what you chose to keep that goes home (§8): two of what you left whole, and whatever was fetched.
  const kept = useRef<BattleReport | null>(null)
  const over = stage === 'won' || stage === 'asked' || stage === 'lost', report = over ? kept.current ?? reportOf(fight, saved.who) : null
  const last = useMemo(() => (stage === 'won' ? channel.current.last() : null), [stage]), ending = useRef<Line | null>(null)
  if (last) ending.current = last
  // With nothing to collect the reply can share the victory screen.
  const reply = stage === 'asked' || (stage === 'won' && !report?.found?.length) ? ending.current : null
  const back = fight.state.mission.rewinds - fight.rewinds, canBack = fight.turns.length > 0 && back > 0
  const hurt = shown.units.filter((u) => u.here && !u.kneels && (Object.keys(u.hp) as Part[]).some((p) => u.hp[p] < setupOf(shown.mission, u.id).hp[p]))
  const hold = () => void go({ unit: acting!, to: plan?.to ?? at(unitOf(shown, acting!)), ...(plan?.face && { face: plan.face }) }), doing = !!plan && !!(plan.option || plan.job || plan.sign || plan.open || plan.smash)
  // --- The buttons, the most wanted first. Four in a row at most: the rest go above, and going back can wait (RG23).
  const buttons: ReactNode[] = !choosing || !acting ? [] : [
    plan?.option && <button key="go" type="button" className="rg-act" data-main data-wins={cast?.wins || undefined} onClick={() => void go(turnOf(shown, plan))}>Strike</button>,
    plan?.open && <button key="go" type="button" className="rg-act" data-main data-wins onClick={() => void go(turnOf(shown, plan))}>Open it</button>,
    plan?.sign && <button key="go" type="button" className="rg-act" data-main data-wins onClick={() => void go(turnOf(shown, plan))}>{signed(acting)}</button>,
    plan?.job && <button key="go" type="button" className="rg-act" data-main onClick={() => void go(turnOf(shown, plan))}>{JOB[plan.job.kind].go}</button>,
    plan?.smash && <button key="go" type="button" className="rg-act" data-main onClick={() => void go(turnOf(shown, plan))}>Break it</button>,
    ...extras.map((e) => <button key={`${e.kind}${e.kind === 'pair' ? e.whom : ''}`} type="button" className="rg-act" data-charge={e.kind === 'arm' ? undefined : ''} data-arm={e.kind === 'arm' || undefined} aria-pressed={e.kind === 'arm' ? undefined : e.on} disabled={e.kind === 'charged' && !!e.fixed} onClick={() => { sounds.play(e.on ? 'tile.pick' : 'charge.1'); setPlan(e.plan) }}><span>{extraName(e, (arm) => PART[setupOf(shown.mission, acting).arms[arm]!]!.name)}{e.kind !== 'arm' && <Pips n={1} of={1} />}</span><small>{e.kind === 'pair' ? `with ${nameOf(e.whom)}` : e.kind === 'arm' ? 'instead' : e.kind === 'charged' ? CHARGED[e.move].does : EXTRA[e.kind].does}</small></button>),
    onward.length > 0 && <button key="then" type="button" className="rg-act" data-arm aria-pressed={picking === 'then'} onClick={() => pickUpFor('then')}>{EXTRA.then.name}<small>{plan?.then ? 'there' : EXTRA.then.does}</small></button>,
    ...switches.map((k) => { const hit = harmed(shown, { unit: acting, to: plan?.to ?? at(unitOf(shown, acting)), use: k.id }), foes = hit.filter((x) => sideOf(shown, x.unit) === 'foe').length; return <button key={k.id} type="button" className="rg-act" data-use onClick={() => void go({ unit: acting, to: plan?.to ?? at(unitOf(shown, acting)), use: k.id })}>{SWITCH[k.does].go}<small>{hit.length ? `hits ${foes}${hit.length > foes ? `, and ${hit.length - foes} of yours` : ''}` : SWITCH[k.does].does}</small></button> }),
    picks.length > 0 && <button key="next" type="button" className="rg-act" data-arm aria-pressed={choosingNext || !!plan?.next} onClick={() => { sounds.play('tile.pick'); if (plan?.next) { const { next: _, ...rest } = plan; setPlan(rest); setChoosingNext(false) } else setChoosingNext(!choosingNext) }}>{EXTRA.next.name}<small>{plan?.next ? nameOf(plan.next) : EXTRA.next.does}</small></button>,
    <button key="hold" type="button" className="rg-act" data-main={(plan && !doing) || undefined} onClick={hold}>{guest ? (plan ? 'Walk' : 'Wait') : 'Hold'}{holdNote(!!staging.first, guest, !!plan, unitOf(shown, acting).charge >= CHARGE_MAX) && <small>{holdNote(!!staging.first, guest, !!plan, unitOf(shown, acting).charge >= CHARGE_MAX)}</small>}</button>,
    (help || fight.rewinds > 0) && canBack && <button key="back" type="button" className="rg-act" data-quiet data-lit={help?.late || undefined} onClick={() => takeBack(fight.turns.length - 1)}>Take back<small>{Number.isFinite(back) ? `${back} left` : 'any time'}</small></button>,
  ].filter(Boolean)
  // Going back is in the pause as well, so it's the first to give way.
  const kinds = buttons.map((b) => (b as { key: string }).key).join(), most = room.of === kinds ? room.n : ROW
  const row = buttons.slice(0, most), above = buttons.slice(most).filter((b) => (b as { key?: string }).key !== 'back')
  // A crew that's learned a lot has a wide card. Whatever would run into it goes up as well.
  useLayoutEffect(() => {
    const card = root.current?.querySelector<HTMLElement>('.rg-card'), acts = root.current?.querySelector<HTMLElement>('.rg-actions:not(.rg-above)')
    if (card && acts && most > 1 && acts.offsetLeft < card.offsetLeft + card.offsetWidth + 4) setRoom({ of: kinds, n: most - 1 })
  })
  const mended = plan?.job?.kind === 'mend' ? plan.job : null, locked = plan?.job?.kind === 'lock' ? plan.job : null, subject = mended ?? locked
  return <div className="rg" ref={root} data-stage={stage} data-still={still || undefined}>
    <i className="rg-probe" aria-hidden />
    <canvas ref={canvas} aria-label="The board, with everyone on it" data-flat={flat || undefined} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      onWheel={(e) => { if (e.ctrlKey && view.current) void view.current.zoom(e.deltaY < 0) }} onClick={(e) => { if (!gestured()) tap(e.nativeEvent.offsetX, e.nativeEvent.offsetY) }} />
    {flat && view.current?.heights().map((h) => <span key={h.key} className="rg-over rg-level" aria-hidden ref={(el) => { if (el) levels.current.set(h.key, el); else levels.current.delete(h.key) }}>{h.level}</span>)}
    {hurt.map((u) => <div key={u.id} className="rg-over" ref={(el) => { if (el) heads.current.set(u.id, el); else heads.current.delete(u.id) }}><Doll mission={shown.mission} id={u.id} hp={u.hp} small /></div>)}
    {pops.map((p) => <div key={p.id} style={{ position: 'absolute', left: p.x, top: p.y, pointerEvents: 'none' }}><b className="rg-pop" data-tone={p.tone}>{p.text}</b></div>)}
    {stage !== 'opening' && <div className="rg-hud" data-quiet={!choosing || undefined}>
      <div className="rg-top"><Goal {...staging.goal(calm, cancelled)} close={!shown.over && !cancelled && staging.tension(calm) > 0.8} />{!shown.over && <Strip state={calm} length={faces} cancelled={cancelled} cards={staging.cards} />}
        {/* The unlit way's flank, as the rules have it this turn (docs/foes.md): on the screen before anybody moves. */}
        {!shown.over && shown.units.some((u) => u.here && !u.kneels && wayOf(shown, u.id) === 'unlit') && <p className="rg-lit" data-lit={unlitSide(shown)}>Your {unlitSide(shown)} flank is lit: a blow of theirs from the front lands on your {unlitSide(shown) === 'left' ? 'right' : 'left'}</p>}<Radio line={line} />{!shown.over && <button type="button" className="rg-pause" aria-label="Pause" onClick={() => setPaused(true)}><i /></button>}</div>
      {choosing && !!shown.mission.orders && <Orders state={shown} given={orders} placing={placing} onGive={(o) => { sounds.play('radio.open'); setOrders(o) }} onPlace={setPlacing} />}
      {choosing && acting && <Card state={shown} id={acting} holding={!!plan && !doing} harm={cast?.answer ?? undefined}>{jobsOf(shown, acting).length > 0 && <div className="rg-jobs">{jobsOf(shown, acting).map((k) => <button key={k} type="button" className="rg-job" aria-pressed={picking === k} disabled={!tasks.has(k) && picking !== k} onClick={() => pickUpFor(k)}>{JOB[k].name}{k === 'shell' && <small>{unitOf(shown, acting).shells} left</small>}</button>)}</div>}{full && <button type="button" className="rg-sign" data-idle={!aims.length || undefined} aria-disabled={!aims.length && picking !== 'sign'} aria-pressed={picking === 'sign'} onClick={() => (aims.length || picking === 'sign' ? pickUpFor('sign') : setToast(NOBODY[full.shape]))}><b>{signed(acting)}{!aims.length && <small>{NOBODY[full.shape]}</small>}</b><Pips n={3} /></button>}</Card>}
      {choosing && acting && plan?.sign && <SignPanel state={shown} id={acting} lines={told(shown, cues, who, floor?.live.length)} />}
      {choosing && cast && plan?.option && <Preview state={shown} option={plan.option} cast={cast} held={plan.hold} ground={groundTold(shown, cues, floor?.live.length ?? 0)} onAim={aimPart} onHold={holdBack} first={!!staging.first} />}
      {choosing && plan?.job && <Outcome title={`${JOB[plan.job.kind].name}${'unit' in plan.job ? ` · ${nameOf(plan.job.unit)}` : ''}`} says={SAYS[plan.job.kind]} lines={told(shown, cues, who, floor?.live.length)}
        pick={subject ? { mission: shown.mission, unit: unitOf(shown, subject.unit), on: mended ? mended.part : locked!.arm, aim: jobs(shown, acting!, plan.to).flatMap((t) => (t.kind === 'mend' && mended && t.unit === mended.unit ? [t.part] : t.kind === 'lock' && locked && t.unit === locked.unit ? [t.arm] : [])), onPick: (part) => { sounds.play('tile.pick'); setPlan((p) => (p?.job?.kind === 'mend' ? { ...p, job: { ...p.job, part } } : p?.job?.kind === 'lock' && (part === 'left' || part === 'right') ? { ...p, job: { ...p.job, arm: part } } : p)) } } : undefined} />}
      {choosing && plan?.smash && <Outcome title={shown.cover.find((c) => c.id === plan.smash!.prop)?.shut ? 'A shut way' : shown.cover.find((c) => c.id === plan.smash!.prop)?.holds === 'oil' ? 'A barrel of oil' : 'A water main'} lines={told(shown, cues, who, floor?.live.length)} />}
      {choosing && acting && plan?.open && <Opening whom={plan.open} charge={unitOf(shown, acting).charge} />}
      {above.length > 0 && <div className="rg-actions rg-above" data-beside={!!plan && doing || undefined}>{[...above].reverse()}</div>}
      {row.length > 0 && <div className="rg-actions">{[...row].reverse()}</div>}
      {toast && <div className="rg-toast" role="status">{toast}</div>}
    </div>}
    {cut && <CutIn key={cut.id} id={cut.id} says={cut.says ?? signed(cut.id)} picture={who(cut.id).heroine && portrait?.(who(cut.id).heroine!)} />}
    {stage === 'lost' && <Lost fight={fight} staging={staging} hint={after?.lost} known={known.current} left={back} onBack={takeBack} onAgain={again} onLeave={() => onDone(report!)} />}
    {report && reply ? <div className="rg-sheet"><div>
      {stage === 'won' && <h2>{staging.won.title}</h2>}
      <div className="rg-found" style={{ borderColor: 'var(--good)' }}><Face id={reply.who} /><h2>“<Says line={reply.says} />”</h2></div>
      <button type="button" className="rg-act" data-main onClick={() => onDone(report)}>{staging.last.button}</button>
    </div></div> : stage === 'won' && report && <Won state={fight.state} staging={staging} board={after?.won} onKeep={(found) => { kept.current = { ...report, found: found.map((id) => ({ id, count: 1 })) }; sounds.play('salvage'); setLine(null); if (ending.current) setStage('asked'); else onDone(kept.current) }} />}
    {choosing && choosingNext && !plan?.next && <Sheet title="Who goes next?" onClose={() => setChoosingNext(false)}><div className="rg-next">{picks.map((id) => <button key={id} type="button" onClick={() => { sounds.play('tile.pick'); setPlan((p) => ({ ...(p ?? walking(at(unitOf(shown, acting!)))), next: id })); setChoosingNext(false) }}><Face id={id} /><b>{nameOf(id)}</b></button>)}</div></Sheet>}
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
/** Buttons in a row. */
const ROW = 4
const TOO_FAR: Readonly<Record<Placing, string>> = { 'strike-from-orbit': 'That’s off the map', 'drop-a-wall': 'It needs three clear tiles in a row', 'pull-her-out': 'She doesn’t need pulling out' }
/** What a job is, for the ones that aren't plain from what they'd do. */
const SAYS: Partial<Readonly<Record<Job['kind'], string>>> = { watch: 'The first to walk into it is shot at', wall: 'Halves what crosses it', shell: 'Core and Legs, whoever’s there' }
const extraName = (e: Extra, armed: (arm: 'left' | 'right') => string): string => (e.kind === 'charged' ? CHARGED[e.move].name : e.kind === 'arm' ? armed(e.arm) : EXTRA[e.kind].name)
const PACES: Readonly<Record<Pace, string>> = { full: 'In full', quick: 'Quicker', off: 'From up here' }
/** Hold's small print, which the first fight leaves out (definition §5): where she'll wait, and the Charge it earns. */
export const holdNote = (first: boolean, guest: boolean, plan: boolean, full: boolean): string | null =>
  first ? null : guest ? (plan ? 'here' : 'where she is') : full ? 'Charge is full' : plan ? 'here, one more Charge' : 'one more Charge'

/** What came home: two of the parts left whole, chosen when there are more (docs/rpg/definition.md §8, "Salvage"), and whatever was
 * fetched besides. */
export function Won({ state, staging, board, onKeep }: { state: State; staging: Staging; board?: string | undefined; onKeep: (found: readonly string[]) => void }) {
  const offered = state.over?.won ? salvage(state) : [], fetched = state.found, choose = offered.length > SALVAGE_KEEP
  // Each whole part is one to choose, by where it is in the list: two rifles are two choices.
  const [picked, pick] = useState<readonly number[]>(() => offered.slice(0, SALVAGE_KEEP).map((_, i) => i))
  const toggle = (i: number) => pick((p) => (p.includes(i) ? p.filter((x) => x !== i) : p.length < SALVAGE_KEEP ? [...p, i] : [...p.slice(1), i]))
  const keeps = [...(choose ? picked.map((i) => offered[i]!) : offered), ...fetched], found = keeps.map((id) => FOUND[id] ?? id)
  // What it paid into the ship's stores, and what happened, as the debrief says it (docs/rpg/definition.md §3).
  const cast = useCast(), pay = payOf({ encounter: state.mission.id, won: !!state.over?.won })
  const paid = Object.entries(pay).filter(([, n]) => n > 0).map(([id, n]) => `${n} ${id}`)
  const said = state.happened.filter((h) => sideOf(state, h.by) === 'crew' && !isGuest(state, h.by) && MOMENT[h.kind]).map((h) => MOMENT[h.kind]!(cast(h.by).name, h.whom && cast(h.whom).name))
  return <div className="rg-sheet"><div>
    <h2>{staging.won.title}</h2>
    <p>{board ?? staging.won.text}</p>
    {choose && <div className="rg-sites" role="group" aria-label={`Keep ${SALVAGE_KEEP} of what you left whole`}>{offered.map((id, i) => <button key={i} type="button" className="rg-act" data-order aria-pressed={picked.includes(i)} onClick={() => toggle(i)}>{FOUND[id] ?? id}</button>)}</div>}
    {paid.length > 0 && <p className="rg-paid" data-paid>Paid {paid.join(' and ')}</p>}
    {said.length > 0 && <ul className="rg-moments" aria-label="What happened">{said.map((m, i) => <li key={i}>{m}</li>)}</ul>}
    {found.length > 0 && <div className="rg-found" data-many={found.length > 1 || undefined}><i /><div>{found.map((f, i) => <b key={i}>{f}</b>)}<p>{choose ? `You left ${offered.length} whole. Two come home.` : found.length > 1 ? 'You left them whole, so they’re yours.' : 'You left it whole, so it’s yours.'}</p></div></div>}
    <button type="button" className="rg-act" data-main disabled={choose && picked.length < SALVAGE_KEEP} onClick={() => onKeep(keeps)}>{found.length > 1 ? 'Keep them' : found.length ? 'Keep it' : 'Go on'}</button>
  </div></div>
}

/** Losing is where Rewind is learned: the turn that mattered is offered first (§5). */
function Lost({ fight, staging, hint, known, left, onBack, onAgain, onLeave }: { fight: Fight; staging: Staging; hint?: string | undefined; known: readonly (boolean | undefined)[]; left: number; onBack: (n: number) => void; onAgain: () => void; onLeave: () => void }) {
  const cast = useCast(), nameOf = (id: string) => cast(id).name
  const best = useMemo(() => turnThatMattered(fight, known), [fight, known]), states = useMemo(() => statesOf(fight), [fight]), list = useRef<HTMLDivElement>(null)
  // The one that mattered is the one in view.
  useEffect(() => { const box = list.current, row = box?.children[best] as HTMLElement | undefined; if (box && row) box.scrollTop = row.offsetTop - box.offsetTop - row.offsetHeight }, [best])
  const did = (t: Turn, i: number) => {
    const s = states[i]!
    if (t.sign) return `used ${signName(cast(t.unit), t.sign.kind)}`
    if (t.job) return `used ${JOB[t.job.kind].name}${'unit' in t.job && t.job.unit !== t.unit ? ` on ${sideOf(s, t.job.unit) === 'crew' ? nameOf(t.job.unit) : `the ${nameOf(t.job.unit).toLowerCase()}`}` : ''}`
    if (t.use) { const { go } = SWITCH[s.mission.switches!.find((k) => k.id === t.use)!.does]; return `chose “${go}”` }
    if (t.smash) return s.cover.find((c) => c.id === t.smash!.prop)?.shut ? 'broke a way open' : 'broke something open'
    if (t.open) return `opened the ${nameOf(t.open).toLowerCase()}’s Collar`
    if (!t.strike) return isGuest(s, t.unit) ? 'walked' : 'held'
    const cast_ = forecast(s, t as Turn & { strike: NonNullable<Turn['strike']> }), part = cast_.parts[0]
    return `${cast_.charged ? `used ${CHARGED[cast_.charged].name}` : 'struck'}${cast_.charged ? ' on' : ''} the ${nameOf(t.strike.target).toLowerCase()}${part ? `, ${partName(s.mission, t.strike.target, part.part)} −${part.was - part.now}` : ''}`
  }
  const { title, text } = staging.lost(fight.state.over as { won: false; why: 'count' })
  return <div className="rg-sheet"><div>
    <h2>{title}</h2>
    <p>{text} {left > 0 ? 'Take a turn back?' : 'Start again?'}</p>
    {hint && <p className="rg-hint">{hint}</p>}
    {left > 0 && <div className="rg-turns" ref={list}>{fight.turns.map((t, i) => <button key={i} type="button" className="rg-turn" data-best={i === best || undefined} onClick={() => onBack(i)}>
      <Face id={t.unit} /><b>{i + 1}. {nameOf(t.unit)} {did(t, i)}</b>{i === best && <small>This one mattered</small>}
    </button>)}</div>}
    <div className="rg-row"><button type="button" className="rg-act" onClick={onAgain}>Start again</button><button type="button" className="rg-act" onClick={onLeave}>Leave it there</button></div>
  </div></div>
}
