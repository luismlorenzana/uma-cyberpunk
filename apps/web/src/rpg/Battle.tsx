// The fight on screen: tap an enemy or a tile, see what would happen, strike. Two or three taps a turn (RG23). The rules
// live in @cyber/rpg, the board and its camera in ./board and ./view, and what a turn looks like in ./director.
import { at, CHARGE_MAX, forecast, isCrewTurn, nearestStrike, playTurn, prepare, reachable, replay, result, same, setupOf, shielded, sideOf, standing, step, strikes, toward, unitOf, worthOf, type Fight, type Forecast, type Option, type Part, type Report, type State, type Tile, type Turn } from '@cyber/rpg'
import type { TierName } from '@luismlorenzana/uma-stage/look'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BoardView, type Marked } from './board/scene'
import { Director, type Pop } from './director'
import { helpFor, onLook, onPlayed, turnThatMattered, wasPoor, type Help } from './lesson'
import { SILENT, type Sounds } from './sound'
import { Doll } from './ui/doll'
import { Card, Face, Goal, Preview, Radio, Strip } from './ui/parts'
import { FOUND, LINES, nameOf, partName, type Line, type Moment } from './words'
import './ui/rpg.css'

export interface BattleProps {
  encounter: string
  seed?: number
  /** A fight already under way: the player's turns so far, and how many they've taken back. */
  saved?: { turns: readonly Turn[]; rewinds: number }
  /** The mission's seats and whose they are; a seat with no Heroine isn't in the report. */
  who: Readonly<Record<string, string>>
  sounds?: Sounds
  tier?: TierName
  /** After every turn, so a phone that closes the app opens it at the same one. */
  onTurn?: (saved: { turns: readonly Turn[]; rewinds: number }) => void
  onDone: (report: Report) => void
  debug?: boolean
}
interface Plan { to: Tile; option: Option | null; part?: Part; hold: readonly string[] }
type Stage = 'opening' | 'choose' | 'playing' | 'lost' | 'won' | 'asked'

const turnOf = (s: State, p: Plan): Turn => ({ unit: s.acting!, to: p.to, ...(p.option && { strike: { target: p.option.target, arm: p.option.arm, ...(p.part && { part: p.part }), ...(p.hold.length && { hold: p.hold }) } }) })
const castOf = (s: State, p: Plan | null): Forecast | null => (p?.option ? forecast(s, turnOf(s, p) as Turn & { strike: NonNullable<Turn['strike']> }) : null)

export function Battle({ encounter, seed = 1, saved, who, sounds = SILENT, tier = 'medium', onTurn, onDone, debug }: BattleProps) {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<BoardView | null>(null), director = useRef<Director | null>(null)
  const [fight, setFight] = useState<Fight>(() => { const f = saved ? replay(encounter, seed, saved.turns) : prepare(encounter, seed); return { ...f, rewinds: saved?.rewinds ?? 0 } })
  const latest = useRef(fight)
  /** What the page shows: the fight as far as it's been played out. */
  const [shown, setShown] = useState<State>(fight.state)
  const [stage, setStage] = useState<Stage>('opening')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [help, setHelp] = useState<Help | null>(null)
  const [line, setLine] = useState<Line | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [pops, setPops] = useState<Pop[]>([])
  const [em, setEm] = useState(14)
  const [cancelled, setCancelled] = useState(false)
  const said = useRef(new Set<Moment>()), heads = useRef(new Map<string, HTMLDivElement>()), quiet = useRef(0), count = useRef(0)

  const say = useCallback((moments: readonly Moment[]) => {
    const next = moments.find((m) => !said.current.has(m))
    if (!next) return
    said.current.add(next)
    sounds.play('radio.open')
    setLine(LINES[next])
    window.clearTimeout(quiet.current)
    quiet.current = window.setTimeout(() => setLine(null), 3800)
  }, [sounds])
  useEffect(() => () => window.clearTimeout(quiet.current), [])
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 1500); return () => window.clearTimeout(t) }, [toast])

  // --- The board, for as long as the screen is up
  useEffect(() => {
    const v = new BoardView(canvas.current!, latest.current.state.mission, latest.current.state, tier)
    view.current = v
    director.current = new Director(v, sounds, {
      pop: (p) => { count.current += 1; const id = count.current; setPops((all) => [...all.slice(-6), { ...p, id }]); window.setTimeout(() => setPops((all) => all.filter((x) => x.id !== id)), 900) },
      cancelled: () => setCancelled(true),
      clear: () => setPops([]),
    })
    v.onFrame = () => { for (const [id, el] of heads.current) { const p = v.point(id); el.style.transform = `translate(${p.x}px, ${p.y}px)` } }
    const size = () => { const box = canvas.current!; setEm(Math.max(11.5, Math.min(22, Math.min(box.clientHeight / 27.5, box.clientWidth / 58)))); v.resize() }
    size()
    const watch = new ResizeObserver(size)
    watch.observe(canvas.current!)
    v.start()
    let live = true
    const open = async () => {
      director.current!.heat(latest.current.state)
      if (!latest.current.turns.length) await v.cameraReveal()
      if (!live) return
      settle(latest.current)
      if (!latest.current.turns.length) say(['start'])
    }
    void open()
    return () => { live = false; watch.disconnect(); v.dispose(); view.current = null; sounds.hum(0); sounds.music(0) }
    // The board is built once. Another fight is another <Battle>.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Everything's been shown: over to the player, or to how it ended. */
  function settle(f: Fight) {
    setShown(f.state); setPlan(null); setTarget(null)
    setStage(!f.state.over ? 'choose' : f.state.over.won ? 'won' : 'lost')
  }

  const choosing = stage === 'choose' && isCrewTurn(shown)
  const acting = shown.acting
  const paths = useMemo(() => (choosing && acting ? reachable(shown, acting) : []), [choosing, acting, shown])
  const cast = useMemo(() => (choosing ? castOf(shown, plan) : null), [choosing, shown, plan])

  const good = choosing ? help?.tile ?? null : null

  // --- What's lit on the ground
  useEffect(() => {
    const v = view.current
    if (!v) return
    if (!choosing || !acting) { v.overlay([]); return }
    const from = target ? strikes(shown, acting, target) : [], marks: Marked[] = []
    for (const p of paths) {
      const o = from.find((k) => same(k.to, p.to))
      if (!target) marks.push({ tile: p.to, kind: 'reach' })
      else if (o) marks.push({ tile: p.to, kind: shielded(shown, unitOf(shown, target), o.from) ? 'front' : o.from === 'back' ? 'back' : 'side' })
    }
    if (shown.counts[0]) for (const tile of shown.mission.counts.find((c) => c.id === shown.counts[0]!.id)!.tiles) marks.push({ tile, kind: 'danger' })
    if (good && !(plan && same(plan.to, good))) marks.push({ tile: good, kind: 'hint' })
    if (plan) marks.push({ tile: plan.to, kind: 'here' })
    v.overlay(marks)
  }, [choosing, acting, shown, paths, plan, target, good])
  // --- Where she'd be standing
  useEffect(() => {
    const v = view.current
    if (!v || !choosing || !acting) return
    const u = unitOf(shown, acting), to = plan?.to ?? null
    const look = plan?.option ? toward(plan.to, at(unitOf(shown, plan.option.target))) : u.face
    v.sync(shown)
    v.showGhost(shown, acting, to, look, !!plan?.option)
    // A machine you're about to hit goes thin, so the tiles behind it can be seen and tapped.
    v.clear(shown.units.filter((k) => setupOf(shown.mission, k.id).fixed).map((k) => k.id), !!good || (!!target && !!setupOf(shown.mission, target).fixed))
  }, [choosing, acting, shown, plan, target, good])
  useEffect(() => { if (plan?.option && cast) say(onLook(plan.option.target, cast)) }, [plan, cast, say])

  // --- Taps
  function tap(x: number, y: number) {
    const v = view.current
    if (!v) return
    if (stage === 'playing' || stage === 'opening') { director.current?.hurry(); return }
    if (!choosing || !acting) return
    const foes = standing(shown).filter((u) => sideOf(shown, u.id) === 'foe').map((u) => u.id)
    const hit = v.pick(x, y, foes)
    // Once she has a target, a lit tile beats the body in front of it: the best one is often behind the thing you're hitting.
    const lit = !!target && !!hit.tile && strikes(shown, acting, target).some((o) => same(o.to, hit.tile!))
    if (hit.unit && (hit.unit !== target || !lit)) { aimAt(hit.unit); return }
    if (hit.tile) stand(hit.tile)
  }
  function aimAt(id: string) {
    const all = strikes(shown, acting!, id), here = plan && all.find((o) => same(o.to, plan.to)), option = here ?? nearestStrike(shown, acting!, id)
    if (!option) { setTarget(null); setPlan(null); setToast('Too far this turn'); sounds.play('hit.dull'); return }
    sounds.play('tile.pick')
    setTarget(id); setPlan({ to: option.to, option, hold: [], ...bestPart(option) })
  }
  /** She aims where it does the most from there. Where to stand is the player's to find; the part can be tapped to change. */
  function bestPart(o: Option): { part?: Part } {
    const worth = (part: Part) => worthOf(shown, { unit: acting!, to: o.to, strike: { target: o.target, arm: o.arm, part } })
    return o.parts.length ? { part: o.parts.reduce((a, b) => (worth(b) > worth(a) ? b : a)) } : {}
  }
  function stand(tile: Tile) {
    const path = paths.find((p) => same(p.to, tile))
    if (!path) { if (plan) { setPlan(null); setTarget(null) } return }
    sounds.play('tile.pick')
    const option = target ? strikes(shown, acting!, target).find((o) => same(o.to, tile)) ?? null : null
    if (option) { setPlan((p) => ({ to: tile, option, hold: p?.hold ?? [], ...(p?.part && option.parts.includes(p.part) ? { part: p.part } : bestPart(option)) })); return }
    setTarget(null); setPlan({ to: tile, option: null, hold: [] })
  }
  const aimPart = (part: Part) => { sounds.play('tile.pick'); setPlan((p) => p && { ...p, part }) }
  const holdBack = (id: string) => { sounds.play('tile.pick'); setPlan((p) => p && { ...p, hold: p.hold.includes(id) ? p.hold.filter((x) => x !== id) : [...p.hold, id] }) }

  async function go(turn: Turn) {
    const v = view.current, d = director.current
    if (!v || !d || stage !== 'choose') return
    sounds.play('turn.confirm')
    const before = latest.current, poor = wasPoor(before.state, turn)
    const { fight: next, played } = playTurn(before, turn)
    latest.current = next
    setFight(next); onTurn?.({ turns: next.turns, rewinds: next.rewinds })
    setStage('playing'); v.overlay([]); v.showGhost(before.state, turn.unit, null, 'N', false); v.sync(before.state)
    for (const p of played) {
      if (view.current !== v) return
      await d.perform(p.before, p.cues, p.state)
      setShown(p.state)
    }
    if (view.current !== v) return
    // Looking to the end of the fight takes a moment, so it's done here, while nothing's moving.
    const aid = next.state.over ? null : helpFor(next.state, poor)
    setHelp(aid)
    settle(next)
    if (next.state.over) setLine(null)
    if (next.state.over) sounds.play(next.state.over.won ? 'music.won' : 'music.lost')
    else say([...(aid?.late ? ['late' as const] : []), ...onPlayed(played)])
  }
  function takeBack(n: number) {
    const v = view.current
    if (!v) return
    sounds.play('rewind')
    const next = step(latest.current, { rewind: n })
    latest.current = next
    setFight(next); onTurn?.({ turns: next.turns, rewinds: next.rewinds })
    v.sync(next.state); director.current!.heat(next.state)
    setHelp(helpFor(next.state, true)); settle(next)
  }
  function again() {
    const next = prepare(encounter, seed)
    latest.current = next
    setFight(next); onTurn?.({ turns: [], rewinds: 0 }); view.current!.sync(next.state); director.current!.heat(next.state); setHelp(null); settle(next)
  }

  useEffect(() => {
    if (!debug) return
    /** Steps the board by hand: a hidden page draws no frames of its own. */
    const run = async (ms: number) => { for (let left = ms; left > 0; left -= 16) { view.current?.step(16); await Promise.resolve(); await Promise.resolve(); if (left % 160 < 16) await new Promise((r) => setTimeout(r, 0)) } }
    Object.assign(window, { __rpg: { run, get view() { return view.current }, get fight() { return latest.current }, tile: (x: number, z: number) => view.current!.tilePoint([x, z]), unit: (id: string) => view.current!.point(id, 'core') } })
  }, [debug])

  const report = stage === 'won' || stage === 'asked' ? result(fight, who) : null
  const back = fight.state.mission.rewinds - fight.rewinds
  const hurt = shown.units.filter((u) => !u.kneels && (Object.keys(u.hp) as Part[]).some((p) => u.hp[p] < setupOf(shown.mission, u.id).hp[p]))
  return <div className="rg" ref={root} style={{ fontSize: em }} data-stage={stage}>
    <canvas ref={canvas} aria-label="The port, with everyone on it" onClick={(e) => tap(e.nativeEvent.offsetX, e.nativeEvent.offsetY)} />
    {hurt.map((u) => <div key={u.id} className="rg-over" ref={(el) => { if (el) heads.current.set(u.id, el); else heads.current.delete(u.id) }}><Doll mission={shown.mission} id={u.id} hp={u.hp} small /></div>)}
    {pops.map((p) => <div key={p.id} style={{ position: 'absolute', left: p.x, top: p.y, pointerEvents: 'none' }}><b className="rg-pop" data-tone={p.tone}>{p.text}</b></div>)}
    {stage !== 'opening' && <div className="rg-hud" data-quiet={!choosing || undefined}>
      <div className="rg-top"><Goal state={shown} cancelled={cancelled} />{!shown.over && <Strip state={shown} length={em * 58 < 760 ? 7 : 8} cancelled={cancelled} />}</div>
      {choosing && acting && <Card state={shown} id={acting} holding={!!plan && !plan.option} />}
      {choosing && cast && plan?.option && <Preview state={shown} option={plan.option} cast={cast} held={plan.hold} onAim={aimPart} onHold={holdBack} />}
      <Radio line={line} />
      {choosing && acting && <div className="rg-actions">
        {(help || fight.rewinds > 0) && fight.turns.length > 0 && back > 0 && <button type="button" className="rg-act" data-quiet data-lit={help?.late || undefined} onClick={() => takeBack(fight.turns.length - 1)}>Take back<small>{back} left</small></button>}
        <button type="button" className="rg-act" data-main={(plan && !plan.option) || undefined} onClick={() => void go({ unit: acting, to: plan?.to ?? at(unitOf(shown, acting)) })}>Hold<small>{unitOf(shown, acting).charge >= CHARGE_MAX ? 'Charge is full' : plan ? 'here, one more Charge' : 'one more Charge'}</small></button>
        {plan?.option && <button type="button" className="rg-act" data-main data-wins={cast?.wins || undefined} onClick={() => void go(turnOf(shown, plan))}>Strike</button>}
      </div>}
      {toast && <div className="rg-toast" role="status">{toast}</div>}
    </div>}
    {stage === 'lost' && <Lost fight={fight} left={back} onBack={takeBack} onAgain={again} />}
    {stage === 'won' && report && <Won report={report} onKeep={() => { sounds.play('salvage'); setLine(null); setStage('asked') }} />}
    {stage === 'asked' && report && <div className="rg-sheet"><div>
      <div className="rg-found" style={{ borderColor: 'var(--good)' }}><Face id="her" /><h2>“{LINES.won.says}”</h2></div>
      <button type="button" className="rg-act" data-main onClick={() => onDone(report)}>Answer her</button>
    </div></div>}
  </div>
}

function Won({ report, onKeep }: { report: Report; onKeep: () => void }) {
  const found = report.found.flatMap((f) => (FOUND[f.id] ? [{ ...f, ...FOUND[f.id]! }] : []))
  return <div className="rg-sheet"><div>
    <h2>The lift’s moving.</h2>
    <p>Four people get to go home. Nobody on the channel says anything for a second.</p>
    {found.map((f) => <div key={f.id} className="rg-found"><i /><div><b>{f.name}</b><p>{f.line}</p></div></div>)}
    <button type="button" className="rg-act" data-main onClick={onKeep}>{found.length ? 'Keep it' : 'Go on'}</button>
  </div></div>
}

/** Losing is where Rewind is learned: the turn that mattered is offered first (§5). */
function Lost({ fight, left, onBack, onAgain }: { fight: Fight; left: number; onBack: (n: number) => void; onAgain: () => void }) {
  const best = useMemo(() => turnThatMattered(fight), [fight])
  const did = (t: Turn, i: number) => {
    if (!t.strike) return 'held'
    const s = replay(fight.mission, fight.seed, fight.turns.slice(0, i)).state, part = forecast(s, t as Turn & { strike: NonNullable<Turn['strike']> }).parts[0]
    return `struck the ${nameOf(t.strike.target).toLowerCase()}${part ? `, ${partName(s.mission, t.strike.target, part.part)} −${part.was - part.now}` : ''}`
  }
  return <div className="rg-sheet"><div>
    <h2>The lift drops a floor, and holds.</h2>
    <p>{left > 0 ? 'Nobody’s hurt. Take a turn back?' : 'Nobody’s hurt. Start again?'}</p>
    {left > 0 && <div className="rg-turns">{fight.turns.map((t, i) => <button key={i} type="button" className="rg-turn" data-best={i === best || undefined} onClick={() => onBack(i)}>
      <Face id={t.unit} /><b>{i + 1}. {nameOf(t.unit)} {did(t, i)}</b>{i === best && <small>This one mattered</small>}
    </button>)}</div>}
    <button type="button" className="rg-act" onClick={onAgain}>Start again</button>
  </div></div>
}
