// The bridge on screen: their ship ahead, yours along the bottom, and a round's orders given by touching what they're about.
// A part of hers to fire at it, a side of yours to raise it, a dead station to mend it. The rules are in @cyber/rules/battle.
import { approachOf, costOf, embark, FLANKS, launch, lookAhead, order, PICKET, raisedOf, refused, reroutedOf, resume, rewindsOf, SHIP, SHIP_PARTS, shotOf, spent, STATIONS, threats, type StationPerks, type Aboard, type Approach, type Command, type Flank, type Picket, type Ship, type ShipAim, type ShipCue, type ShipPart, type Site, type Sortie, type Station, type StationHabits, type StationStats, type Crewed } from '@cyber/rules/battle'
import type { TierName } from '@luismlorenzana/uma-stage/look'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { SkyView } from './board/sky'
import type { Pop } from './director'
import { SILENT, type Sounds } from './sound'
import type { Voice } from './radio'
import type { Line, Say } from './staging'
import { CREWED, FLANK, PICKET_STAGE, STATION } from './staging/picket'
import { CUES, goalOf, KEEL, partsOf, WARSHIP_STAGE } from './staging/warship'
import { Face, Goal, Radio } from './ui/parts'
import './ui/rpg.css'
import './ui/bridge.css'

export interface SavedSortie { rounds: readonly (readonly Command[])[]; rewinds: number }
/** Who's at the stations is in the cast, by the seat each station's face is drawn from (`CREWED`), and what she adds there is `crew`. */
type Stage = 'opening' | 'choose' | 'playing' | 'lost' | 'landed'
const NONE: readonly Command[] = []
const BACK: Readonly<Record<Flank, Station>> = { port: 'guns', bow: 'helm', starboard: 'shields' }
const key = (c: Command) => JSON.stringify(c)
const hpOf = (s: Ship, p: ShipAim) => (p === 'keel' ? s.keel : s.hp[p])
/** What there is to say about a round, by whom, the most telling first: landing, her name called, a Friend's save, a part of hers
 * broken, and a station knocked out. Each is one of her own fight lines from the pack (`radio.ts`), said about the ship. */
export function callsOf(cues: readonly ShipCue[], ship: Ship): [Station, string][] {
  return [
    ...(ship.over?.landed ? [['helm', 'win'] as [Station, string]] : []),
    ...cues.flatMap((c): [Station, string][] => (c.kind === 'command' && c.command.do === 'call' ? [[c.command.station, 'together/1']] : c.kind === 'held' ? [[c.station, 'cover']] : [])),
    ...cues.flatMap((c): [Station, string][] => (c.kind === 'broke' ? [['guns', 'break']] : c.kind === 'out' ? [[c.station, 'part-lost/1']] : [])),
  ]
}
/** Tapping a part of hers: one shot, two, and none again. A second shot is only offered while the first wouldn't break it, as hard as
 * whoever's at the guns hits from where you'll be (a second shot at something already broken goes wide). The orders it leaves, or why
 * not. */
export function aimAt(shown: Ship, given: readonly Command[], p: ShipAim): readonly Command[] | string {
  const c: Command = { do: 'fire', at: p }, n = given.filter((x) => key(x) === key(c)).length, rest = given.filter((x) => key(x) !== key(c))
  const reach = Math.min(2, shown.reach + (given.some((x) => x.do === 'close') ? 1 : 0)), why = refused(shown, [...given, c])
  if (n && (why || n * shotOf(shown, reach) >= hpOf(shown, p))) return rest
  return why ?? [...given, c]
}
/** What's still allowed of these, first come first served. */
const allowed = (s: Ship, all: readonly Command[]) => all.reduce<Command[]>((have, c) => (refused(s, [...have, c]) ? have : [...have, c]), [])

export function Bridge({ saved, crew, picket = PICKET, rooms, stats, perks, habits, voice, sounds = SILENT, tier = 'medium', still = false, invented = false, onRound, onDone, debug }: { saved?: SavedSortie | undefined; crew?: Crewed | undefined; /** Which ship of theirs: the picket, or a capital's keel ship. */ picket?: Picket; /** The ship's rooms, and what it brings: its fits, wear and rations. */ rooms?: readonly Aboard[] | undefined; /** Each Heroine's stats, by her station. */ stats?: StationStats | undefined; /** What's lit between you and whoever's at each station. */ perks?: StationPerks | undefined; /** Each one's habit, by her station. */ habits?: StationHabits | undefined; /** Her own lines, from the pack, by the seat her face is drawn from: the real game's crew speak these. */ voice?: Voice | undefined; /** The invented game: only there do they say the lines written here. A Heroine says nothing her pack hasn't got. */ invented?: boolean; /** Less movement: nothing goes on blinking. */ still?: boolean; sounds?: Sounds; tier?: TierName; onRound?: (s: SavedSortie) => void; onDone: (a: Approach) => void; debug?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), view = useRef<SkyView | null>(null), labels = useRef(new Map<ShipAim, HTMLElement>())
  // A keel ship's words are about her capital, and the keel's one more thing to aim at.
  const keeled = !!picket.keel, STAGE = keeled ? WARSHIP_STAGE : PICKET_STAGE, PARTS = partsOf(picket), AIMS: readonly ShipAim[] = keeled ? [...SHIP_PARTS, 'keel'] : SHIP_PARTS
  const nameOf = (p: ShipAim) => (p === 'keel' ? KEEL.name : PARTS[p].name), fullOf = (p: ShipAim) => (p === 'keel' ? picket.keel! : picket.hp[p])
  const [sortie, setSortie] = useState<Sortie>(() => ({ ...(saved ? resume(picket, saved.rounds, crew, rooms, stats, perks, habits) : embark(picket, crew, rooms, stats, perks, habits)), rewinds: saved?.rewinds ?? 0 })), latest = useRef(sortie)
  /** As far as it's been played out. */
  const [shown, setShown] = useState<Ship>(sortie.ship)
  const [stage, setStage] = useState<Stage>('opening'), [given, setGiven] = useState<readonly Command[]>([]), [site, setSite] = useState<Site>('gate')
  const [line, setLine] = useState<Line | null>(null), [toast, setToast] = useState<string | null>(null), [pops, setPops] = useState<Pop[]>([]), [em, setEm] = useState(14), [struck, setStruck] = useState<Flank | 'hull' | null>(null)
  const said = useRef(new Set<string>()), quiet = useRef(0), count = useRef(0)

  const say = useCallback((all: readonly Say[]) => {
    if (!invented) return
    const next = all.map((x) => (typeof x === 'string' ? x : x.line)).find((x) => !said.current.has(x))
    if (!next) return
    said.current.add(next); sounds.play('radio.open'); setLine(STAGE.lines[next]!)
    window.clearTimeout(quiet.current); quiet.current = window.setTimeout(() => setLine(null), 3800)
  }, [sounds, invented])
  useEffect(() => () => window.clearTimeout(quiet.current), [])
  /** In the real game, the crew say their own lines, from the pack, about what the round did (docs/bridge.md, "Who says what"). */
  const speak = useCallback((cues: readonly ShipCue[], ship: Ship) => {
    if (invented || !voice) return
    for (const [at, name] of callsOf(cues, ship)) {
      const says = voice(CREWED[at], name), key = `${at}|${name}`
      if (!says || said.current.has(key)) continue
      said.current.add(key); sounds.play('radio.open'); setLine({ who: CREWED[at], says })
      window.clearTimeout(quiet.current); quiet.current = window.setTimeout(() => setLine(null), 3800)
      return
    }
  }, [sounds, invented, voice])
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 1500); return () => window.clearTimeout(t) }, [toast])
  const pop = (at: { x: number; y: number }, text: string, tone: Pop['tone']) => { count.current += 1; const id = count.current; setPops((all) => [...all.slice(-6), { ...at, text, tone, id }]); window.setTimeout(() => setPops((all) => all.filter((x) => x.id !== id)), 900) }

  const settle = useCallback((f: Sortie) => { setShown(f.ship); setGiven([]); setStage(f.ship.over ? (f.ship.over.landed ? 'landed' : 'lost') : 'choose') }, [])
  useEffect(() => {
    const v = new SkyView(canvas.current!, tier)
    view.current = v
    v.onFrame = () => { for (const [p, el] of labels.current) { const at = v.point(p); el.style.transform = `translate(${at.x}px, ${at.y}px)` } }
    const size = () => { const c = canvas.current!; setEm(Math.max(11.5, Math.min(22, Math.min(c.clientHeight / 27.5, c.clientWidth / 58)))); v.resize() }
    size()
    const watch = new ResizeObserver(size); watch.observe(canvas.current!)
    v.sync(latest.current.ship); v.start()
    let live = true
    void (async () => { if (!latest.current.rounds.length) await v.reveal(latest.current.ship); if (!live) return; settle(latest.current); if (!latest.current.rounds.length) say(['start']) })()
    return () => { live = false; watch.disconnect(); v.dispose(); view.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the sky is built once
  }, [])

  const choosing = stage === 'choose'
  /** The round as it would go. Nothing here is a guess: it's the round itself, on a copy. */
  const ahead = useMemo(() => (choosing ? lookAhead(shown, given) : null), [choosing, shown, given])
  const left = shown.power - spent(given, shown), has = (c: Command) => given.some((x) => key(x) === key(c)), shots = (p: ShipAim) => given.filter((c) => c.do === 'fire' && c.at === p).length
  /** Gives an order, or takes it back. Whatever only made sense with it goes too. */
  function toggle(c: Command) {
    if (!choosing) return
    if (has(c)) { sounds.play('tile.pick'); setGiven((all) => allowed(shown, all.filter((x) => key(x) !== key(c)))); return }
    const why = refused(shown, [...given, c])
    if (why) { setToast(why); return }
    sounds.play('tile.pick'); setGiven([...given, c])
  }
  function aim(p: ShipAim) {
    if (!choosing || hpOf(shown, p) <= 0) return
    const next = aimAt(shown, given, p)
    if (typeof next === 'string') { setToast(next); return }
    sounds.play('tile.pick'); setGiven(next)
  }
  const turned = given.find((c) => c.do === 'turn')
  function turn() {
    const others = FLANKS.filter((f) => f !== shown.showing), next = turned?.do === 'turn' ? others[others.indexOf(turned.to) + 1] : others[0], rest = given.filter((c) => c.do !== 'turn')
    if (!next) { sounds.play('tile.pick'); setGiven(rest); return }
    const all = [...rest, { do: 'turn', to: next } as Command], why = refused(shown, all)
    if (why) setToast(why); else { sounds.play('tile.pick'); setGiven(all) }
  }

  async function go() {
    const v = view.current, before = latest.current
    if (!v || !choosing) return
    sounds.play('turn.confirm')
    const next = order(before, given), { cues } = lookAhead(before.ship, given)!
    latest.current = next; setSortie(next); onRound?.({ rounds: next.rounds, rewinds: next.rewinds })
    setStage('playing'); setLine(null)
    let now: Ship = { ...before.ship, hp: { ...before.ship.hp }, shield: { ...before.ship.shield }, out: [...before.ship.out] }
    const show = (more: Partial<Ship>) => { now = { ...now, ...more }; setShown(now) }
    for (const c of cues) { if (view.current !== v) return; await play(v, c, now, show) }
    if (view.current !== v) return
    if (next.ship.over) { if (next.ship.over.landed) sounds.play('ship.alongside'); await (next.ship.over.landed ? v.lands() : v.sinks()) } else v.sync(next.ship)
    if (view.current !== v) return
    settle(next); say(STAGE.onRound(next.ship, cues)); speak(cues, next.ship)
  }
  /** One thing that happens, and the page's own numbers as it does. */
  async function play(v: SkyView, c: ShipCue, now: Ship, show: (more: Partial<Ship>) => void) {
    const { clock } = v
    if (c.kind === 'command') {
      const k = c.command
      if (k.do === 'turn') { show({ showing: k.to }); await clock.wait(320) }
      if (k.do === 'raise') { sounds.play('ship.shield'); show({ shield: { ...now.shield, [k.side]: raisedOf(now, now.shield[k.side]) } }); await clock.wait(200) }
      if (k.do === 'mend') { show({ out: now.out.filter((x) => x !== k.station) }); await clock.wait(260) }
      if (k.do === 'reroute') await clock.wait(160)
    } else if (c.kind === 'reach') { show({ reach: c.now }); if (c.ran) pop(v.point('engines'), 'She runs', 'call'); await v.reach(c.now, !!c.ran) }
    else if (c.kind === 'shot') {
      sounds.play('ship.fire'); await v.shot(c.at, !c.now); if (!c.now) sounds.play('ship.break')
      pop(v.point(c.at), `${c.was - c.now}`, c.now ? 'hit' : 'break'); show(c.at === 'keel' ? { keel: c.now } : { hp: { ...now.hp, [c.at]: c.now } }); await clock.wait(240)
    } else if (c.kind === 'broke') { const at = v.point(c.part); pop({ x: at.x, y: at.y - em * 2.4 }, `${nameOf(c.part)} gone`, 'call'); await clock.wait(480) }
    else if (c.kind === 'flak') { sounds.play('ship.fire'); await v.flak(); show({ fighters: 0 }) }
    else if (c.kind === 'launch') { await v.launches(); show({ fighters: now.fighters + 1 }); await clock.wait(200) }
    else if (c.kind === 'taken') {
      await v.hit(c.from, c.side, c.through > 0); sounds.play(c.through ? 'ship.fire' : 'ship.shield')
      setStruck(c.side ?? 'hull'); window.setTimeout(() => setStruck(null), 420)
      const at = v.side(c.side)
      if (c.soaked) pop(at, `${c.soaked}`, 'dull')
      if (c.through) pop({ x: at.x + em * 2.4, y: at.y }, c.ward ? `−${c.through} ${CUES[picket.ward!.cue].name.toLowerCase().replace(/^the /, '')}` : `−${c.through}`, 'mine')
      show({ ...(c.ward ? { ward: Math.max(0, now.ward - c.through) } : { hull: Math.max(0, now.hull - c.through) }), ...(c.side && { shield: { ...now.shield, [c.side]: now.shield[c.side] - c.soaked } }) }); await clock.wait(320)
    } else if (c.kind === 'held') { sounds.play('ship.shield'); show({ hull: 1 }); pop({ x: v.side(null).x, y: v.side(null).y - em * 3 }, 'Got you', 'call'); await clock.wait(480) }
    // Her people's way (docs/bridge.md, "Their ways"), said where it happens.
    else if (c.kind === 'decoy') { sounds.play('ship.fire'); pop(v.point(c.at), 'Decoy', 'dull'); await clock.wait(360) }
    else if (c.kind === 'shrugged') { pop(v.point(c.at), 'Shrugs it off', 'call'); await clock.wait(420) }
    else if (c.kind === 'frozen') { pop({ x: v.side(null).x, y: v.side(null).y - em * 4.5 }, `${STATION[c.station]} frozen`, 'call'); await clock.wait(360) }
    else if (c.kind === 'out') { sounds.play('ship.break'); show({ out: [...now.out, c.station] }); pop({ x: v.side(null).x, y: v.side(null).y - em * 3 }, `${STATION[c.station]} out`, 'call'); await clock.wait(420) }
  }
  function takeBack(n = latest.current.rounds.length - 1) {
    const next = order(latest.current, { rewind: n })
    sounds.play('rewind'); latest.current = next; setSortie(next); onRound?.({ rounds: next.rounds, rewinds: next.rewinds }); view.current!.sync(next.ship); settle(next)
  }
  function again() { const next = embark(picket, crew, rooms, stats, perks, habits); latest.current = next; setSortie(next); onRound?.({ rounds: [], rewinds: 0 }); view.current!.sync(launch(picket, crew, rooms, stats, perks, habits)); settle(next) }

  useEffect(() => {
    if (!debug) return
    const run = async (ms: number) => { for (let k = ms; k > 0; k -= 16) { view.current?.step(16); await Promise.resolve(); await Promise.resolve(); if (k % 160 < 16) await new Promise((r) => setTimeout(r, 0)) } }
    Object.assign(window, { __sky: { run, get view() { return view.current }, get sortie() { return latest.current } } })
  }, [debug])

  // --- What this round would do, in the places it would happen
  const dealt = (from: 'guns' | 'tail' | 'fighters') => ahead?.cues.find((c): c is Extract<ShipCue, { kind: 'taken' }> => c.kind === 'taken' && c.from === from)
  const plan = threats(shown), runs = ahead?.cues.some((c) => c.kind === 'reach' && c.ran), sends = ahead?.cues.some((c) => c.kind === 'launch')
  // Only what you did stops something. A gun that never fires because you've already gone down isn't good news.
  const sunk = !!ahead?.ship.over && !ahead.ship.over.landed && ahead.ship.over.why === 'hull', broke = (p: ShipPart) => !!ahead && ahead.ship.hp[p] <= 0
  const chips: { id: string; name: string; what: string; off: boolean }[] = []
  for (const from of ['guns', 'tail'] as const) if (shown.hp[from] > 0) { const c = dealt(from), was = plan.find((t) => t.kind === 'gun' && t.part === from); chips.push({ id: from, name: PARTS[from].name, what: c ? `${c.soaked + c.through} at ${FLANK[c.side!].toLowerCase()}` : was?.kind === 'gun' ? `${was.power}` : '', off: sunk ? broke(from) : !c }) }
  if (shown.fighters) chips.push({ id: 'fighters', name: 'Fighters', what: `${shown.fighters * SHIP.strafe} past shields`, off: has({ do: 'flak' }) })
  if (plan.some((t) => t.kind === 'launch')) chips.push({ id: 'launch', name: 'Hangar', what: 'sends fighters', off: sunk ? broke('hangar') : !sends })
  if (runs || plan.some((t) => t.kind === 'run')) chips.push({ id: 'run', name: 'Engines', what: 'she runs', off: sunk ? broke('engines') : !runs })
  const after = ahead?.ship, ends = after?.over && !after.over.landed ? after.over.why : null, rewinds = rewindsOf(picket, perks, habits) - sortie.rewinds
  const approach = stage === 'landed' ? approachOf(sortie.ship) : null

  return <div className="rg" style={{ fontSize: em }} data-stage={stage} data-still={still || undefined}>
    <canvas ref={canvas} aria-label="Their ship" />
    {stage !== 'opening' && !shown.over && AIMS.map((p) => {
      const hp = hpOf(shown, p), n = shots(p), then = after ? hpOf(after, p) : hp
      return <div key={p} className="rg-over rg-part-at" ref={(el) => { if (el) labels.current.set(p, el); else labels.current.delete(p) }}>
        <button type="button" className="rg-part" data-part={p} data-shots={n || undefined} data-gone={hp <= 0 || undefined} disabled={!choosing || hp <= 0} aria-label={`${nameOf(p)}: ${hp <= 0 ? 'gone' : `${hp} left${n ? `, ${n} ${n > 1 ? 'shots' : 'shot'}` : ''}`}`} onClick={() => aim(p)}>
          <span>{nameOf(p)}{n > 0 && <em>{'◎'.repeat(n)}</em>}</span>
          {hp > 0 && <i><u style={{ width: `${(then / fullOf(p)) * 100}%` }} /><s style={{ width: `${((hp - then) / fullOf(p)) * 100}%` }} /></i>}
          <small>{hp <= 0 ? 'gone' : n && then <= 0 ? 'breaks' : n ? `${hp} → ${then}` : hp}</small>
        </button>
      </div>
    })}
    {pops.map((p) => <div key={p.id} style={{ position: 'absolute', left: p.x, top: p.y, pointerEvents: 'none' }}><b className="rg-pop" data-tone={p.tone}>{p.text}</b></div>)}
    {stage !== 'opening' && !shown.over && <div className="rg-hud" data-quiet={!choosing || undefined}>
      <div className="rg-top">
        <Goal {...goalOf(shown, STAGE.goal(shown))} close={shown.round >= picket.rounds - 1 && (picket.ward ? picket.ward.rule === 'guns' : keeled ? shown.keel > 0 : !shown.reach)} />
        <ol className="rg-plan" aria-label="What they’ll do this round">{choosing && chips.map((c) => <li key={c.id} data-off={c.off || undefined}>{c.id === 'fighters'
          ? <button type="button" aria-pressed={has({ do: 'flak' })} onClick={() => toggle({ do: 'flak' })}><small>{c.name}</small><b>{has({ do: 'flak' }) ? 'Flak' : c.what}</b></button>
          : <><small>{c.name}</small><b>{c.what}</b></>}</li>)}</ol>
      </div>
      <div className="rg-said"><Radio line={line} /></div>
      <Mine shown={shown} after={after} given={choosing ? given : NONE} struck={struck} plan={dealt} choosing={choosing} onRaise={(side) => toggle({ do: 'raise', side })} onMend={(station) => toggle({ do: 'mend', station })} onReroute={() => toggle({ do: 'reroute' })} />
      {choosing && <aside className="rg-preview rg-below" aria-label="What’s waiting below">
        <header>Waiting below</header>
        <ul>{SHIP_PARTS.map((p) => { const gone = shown.hp[p] <= 0, soon = !gone && !!after && after.hp[p] <= 0; return <li key={p} data-gone={gone || undefined} data-soon={soon || undefined}>{PARTS[p].below}</li> })}</ul>
      </aside>}
      {choosing && <div className="rg-actions">
        <Power left={left} of={shown.power} />
        {shown.round === 1 && !given.length && <p className="rg-tip">Tap a part of hers to fire at it, or a side of yours to raise its shield.</p>}
        {sortie.rounds.length > 0 && rewinds > 0 && <button type="button" className="rg-act" data-quiet onClick={() => takeBack()}>Take back<small>{rewinds} left</small></button>}
        <button type="button" className="rg-act" data-order aria-pressed={!!turned} onClick={turn}>{turned?.do === 'turn' ? `Show ${FLANK[turned.to].toLowerCase()}` : 'Turn'}<small>1 Power</small></button>
        <button type="button" className="rg-act" data-order aria-pressed={has({ do: 'close' })} onClick={() => toggle({ do: 'close' })}>Close in<small>2 Power</small></button>
        {STATIONS.filter((at) => shown.lit[at]?.trueLove && !shown.spentPerks.includes('call')).map((at) => <button key={at} type="button" className="rg-act" data-order aria-pressed={has({ do: 'call', station: at })} onClick={() => toggle({ do: 'call', station: at })}>Call her name<small>{STATION[at]}, free this round</small></button>)}
        <button type="button" className="rg-act" data-main data-wins={(after?.over?.landed && !after.over.hard) || undefined} data-doom={!!ends || undefined} onClick={() => void go()}>{after?.over?.landed ? (after.over.sunk ? 'Break her keel' : after.over.hard ? 'Jump for it' : 'Go under her') : 'Go'}<small>{ends ? (ends === 'hull' ? 'your hull won’t take it' : keeled ? 'she’d hold you off' : 'she’d get away') : left ? `${left} Power spare` : 'all of it spent'}</small></button>
      </div>}
      {toast && <div className="rg-toast" role="status">{toast}</div>}
    </div>}
    {approach && <div className="rg-sheet"><div>
      <h2>{STAGE.landed(approach).title}</h2>
      <p>{STAGE.landed(approach).text}{approach.low && ' Your own ship’s badly hit, so you’ll have one Order and not two.'}</p>
      <ul className="rg-waits">{SHIP_PARTS.map((p) => <li key={p} data-gone={approach.broken.includes(p) || undefined}>{approach.broken.includes(p) ? PARTS[p].gone : PARTS[p].below}</li>)}</ul>
      {approach.quick && <div className="rg-sites">{(keeled ? [['gate', 'Through the middle', 'All five together'], ['ledge', 'From the left', 'Down the side of the yard']] as const : [['gate', 'By the gate', 'All five together'], ['ledge', 'On the ledge', 'Three of them over their lane']] as const).map(([id, name, does]) => <button key={id} type="button" className="rg-act" data-order aria-pressed={site === id} onClick={() => { sounds.play('tile.pick'); setSite(id) }}>{name}<small>{does}</small></button>)}</div>}
      <button type="button" className="rg-act" data-main onClick={() => onDone({ ...approach, ...(approach.quick && { site }) })}>Take them down</button>
    </div></div>}
    {stage === 'lost' && sortie.ship.over && !sortie.ship.over.landed && <div className="rg-sheet"><div>
      <h2>{STAGE.lost(sortie.ship.over).title}</h2>
      <p>{STAGE.lost(sortie.ship.over).text}{rewinds > 0 && ` Go back to a round? You can ${rewinds > 1 ? `${rewinds} more times` : 'once more'}.`}</p>
      {rewinds > 0 && <div className="rg-sites">{sortie.rounds.map((_, i) => <button key={i} type="button" className="rg-act" data-order onClick={() => takeBack(i)}>{i + 1}<small>hull {resume(picket, sortie.rounds.slice(0, i), crew, rooms, stats, perks, habits).ship.hull}</small></button>)}</div>}
      <button type="button" className="rg-act" onClick={again}>Start again</button>
      <button type="button" className="rg-act" onClick={() => onDone({ broken: [], low: true, quick: false, hard: true })}>Go down anyway<small>{STAGE.anyway}</small></button>
    </div></div>}
  </div>
}

const Power = ({ left, of }: { left: number; of: number }) => <span className="rg-power" role="img" aria-label={`${left} of ${of} Power left`}>Power {Array.from({ length: of }, (_, i) => <i key={i} data-on={i < left || undefined} />)}</span>

/** Your own ship from above: three sides, who's behind each, and what's about to hit them. */
export function Mine({ shown, after, given, struck, plan, choosing, onRaise, onMend, onReroute }: { shown: Ship; after: Ship | undefined; given: readonly Command[]; struck: Flank | 'hull' | null; plan: (from: 'guns' | 'tail' | 'fighters') => Extract<ShipCue, { kind: 'taken' }> | undefined; choosing: boolean; onRaise: (f: Flank) => void; onMend: (s: Station) => void; onReroute: () => void }) {
  const mending = (s: Station) => given.some((c) => c.do === 'mend' && c.station === s), hits = [plan('guns'), plan('tail')]
  const cell = (id: string, more: Record<string, unknown>, inside: ReactNode) => <button key={id} type="button" className="rg-side" data-at={id} disabled={!choosing} {...more}>{inside}</button>
  return <section className="rg-mine" aria-label="Your ship">
    {FLANKS.map((f) => {
      const st = BACK[f], out = shown.out.includes(st), raised = given.some((c) => c.do === 'raise' && c.side === f), hit = hits.find((h) => h?.side === f), have = shown.shield[f], will = raised ? raisedOf(shown, have) : have, dies = after?.out.includes(st) && (!out || mending(st))
      return <div key={f} className="rg-flank" data-at={f} data-showing={(after ?? shown).showing === f || undefined} data-struck={struck === f || undefined}>
        {cell(f, { 'aria-pressed': raised, onClick: () => onRaise(f), 'aria-label': `${FLANK[f]}: shield ${have}${hit ? `, ${hit.soaked + hit.through} coming` : ''}. Raise it` }, <>
          <small>{FLANK[f]}{choosing && !raised && !out && <em>▲1</em>}</small><b>{will}{raised && <em>+{will - have}</em>}</b>{hit && <u data-through={hit.through > 0 || undefined}>−{hit.soaked + hit.through}</u>}
        </>)}
        <button type="button" className="rg-post" data-out={(out && !mending(st)) || undefined} data-dies={dies || undefined} disabled={!choosing || !out} aria-pressed={mending(st)} aria-label={`${STATION[st]}${out ? ': out. Mend it' : ''}`} onClick={() => onMend(st)}><Face id={CREWED[st]} /><small>{out ? (mending(st) ? 'Mended' : `Mend ${costOf({ do: 'mend', station: st }, shown)}`) : STATION[st]}</small></button>
      </div>
    })}
    <div className="rg-flank" data-at="middle" data-struck={struck === 'hull' || undefined}>
      <span className="rg-hull"><small>Hull</small><b>{shown.hull}{after && after.hull < shown.hull && <em> → {after.hull}</em>}</b></span>
      <button type="button" className="rg-post" disabled={!choosing} aria-pressed={given.some((c) => c.do === 'reroute')} aria-label={`Reroute: ${reroutedOf(shown)} more Power next round`} onClick={onReroute}><Face id={CREWED.engineering} /><small>{given.some((c) => c.do === 'reroute') ? `+${reroutedOf(shown)} next` : `Reroute ${costOf({ do: 'reroute' }, shown)}`}</small></button>
    </div>
  </section>
}
