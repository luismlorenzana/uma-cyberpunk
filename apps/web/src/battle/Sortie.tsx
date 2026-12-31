// A sortie from the ship's bridge (docs/bridge.md): four of a pair at the stations, the bridge fight, and then the other party's five
// down to the board below it, fought as the sortie left it. Everything's in the save, so closing the game anywhere loses nothing.
// `Flight` is the sortie itself, wherever it's flown from: the deck's picket, or a capital's keel ship before its Herald.
import { PICKETS, readingsOf, sortieAt, STATION_FIT, type HabitReading, type StationHabits, STATION_STAT, STATIONS, type Aboard, type BackId, type Crewed, type Room, type RpgCommand, type RpgState, type Station, type StationStats } from '@cyber/rules/battle'
import type { PerkName } from '@luismlorenzana/uma-engine'
import type { Way } from '@cyber/rules/battle'
import { fill, partyPiece, type HeroineId, type StoryState } from '@luismlorenzana/uma-engine'
import { armed, roomsFor } from './rooms'
import { aboard, ledgerOf, readiness, type Economy, type LedgerRow } from '../ship/economy'
import type { PostRoom } from '../ship/watch'
import type { Ship } from '../ship/ship'
import { useGame, usePlayer } from '@luismlorenzana/uma-engine/react'
import type { LifeState } from '@luismlorenzana/uma-life'
import { useEffect, useMemo, useState } from 'react'
import { Bridge } from './Bridge'
import { needsTime } from './brief'
import { castFor, sheetsFor } from './going'
import { NO_VOICE, voiceOf, type Voice } from './radio'
import type { Cast } from './cast'
import { CastContext } from './cast'
import { fightSounds } from './sound'
import { CREWED, STATION } from './staging/picket'
import { CUES, WARSHIP_STAGE } from './staging/warship'
import StoryBattle from './StoryBattle'
import { Face } from './ui/parts'
import { PART } from './words'
import './ui/rpg.css'
import './ui/brief.css'

const PICKET = 'picket'
/** The deck's own sorties: the picket, and the patrols flown after it (docs/bridge.md, "Patrols"). */
const deckOwn = (id?: string) => id === PICKET || !!id?.startsWith('patrol-')
/** A Heroine's job is the seat she'd take in her party's fights: the first is the Launcher, then the Thruster, the Bulwark, the Deck
 * and the Med (`missions/five.ts`). */
const JOBS: readonly BackId[] = ['launcher', 'thruster', 'bulwark', 'deck', 'med']
const KNACK: Readonly<Record<string, string>> = { 'quick-helm': 'Turns for nothing', 'steady-guns': 'Every shot hits harder', 'thick-shields': 'Raises them higher', 'free-mend': 'Mends for nothing', 'more-power': 'Finds a Power more' }
/** What her stat at a station does, in words, when it's anything but ordinary. */
const STAT_SAYS: Readonly<Record<Station, (n: number) => string | null>> = {
  helm: (n) => (n >= 4 ? 'Holds the helm under fire' : null),
  guns: (n) => (n > 3 ? `Shots hit ${n - 3} harder` : n < 3 ? `Shots hit ${3 - n} softer` : null),
  shields: (n) => (n > 3 ? `Raises ${n - 3} higher` : n < 3 ? `Raises ${3 - n} lower` : null),
  engineering: (n) => (n >= 5 ? 'Finds a Power more' : null),
}
/** Her people's way, up here (docs/bridge.md, "Their ways"): what she'll do that no other ship does. */
const SHIP_WAY: Readonly<Partial<Record<Way, string>>> = {
  seal: 'She jams the side she’s looking at: no raising it while her bow guns are there.',
  decoy: 'Her relay throws decoys: the first shot at each part of her hits nothing until it’s broken.',
  shrug: 'The first part of hers you break holds on at 1.',
  freeze: 'A station she knocks out is frozen: no mending it the round after.',
  unlit: 'Her bow guns come in on the side before the one you show.',
  unseen: 'You can’t see her from far: close in to fire.',
}
/** Her habit at her station, in the briefing's words (docs/bridge.md, "Her habit at her station"): once a sortie. */
const HABIT_SAYS: Readonly<Record<HabitReading, string>> = { turn: 'One turn for nothing', shot: 'One shot 2 harder', raise: 'One raise 2 higher', mend: 'One round’s mending for nothing', rewind: 'A round more to take back' }
/** The ledger's rows in the briefing's words (docs/ship.md, "The ledger"): what missing means, and how to keep it up. */
const LEDGER: Readonly<Record<LedgerRow['store'], { name: string; missing: string; way: string }>> = {
  parts: { name: 'Parts', missing: 'wear after, the hull 4 lower next time for each point not mended', way: 'The market, the cutters, the extractors and the workshop bring them.' },
  galley: { name: 'The galley', missing: 'half rations, a Power less in the first round', way: 'The market, a crops extractor and the garden stock it.' },
  wear: { name: 'Wear', missing: 'the hull starts 4 lower a point', way: 'Parts mend it at the day’s end, and so does the med bay.' },
  power: { name: 'Power', missing: 'a dark room gives nothing, its Order gone', way: 'Post fewer, staff the Reactor, or buy Power at the market.' },
}
/** The posted rooms, by the deck's own names. */
const ROOM_TITLE: Readonly<Record<PostRoom, string>> = { garden: 'Garden', workshop: 'Workshop', 'med-bay': 'Med bay', observation: 'Lookout', battery: 'Battery', 'flight-deck': 'Flight deck', reactor: 'Reactor' }
/** What's lit between you and her does at her station (docs/bridge.md, "Her perks at her station"). */
const PERK_SAYS: Readonly<Record<PerkName, (at: Station) => string>> = {
  friend: () => 'Saves the ship once',
  trusted: () => 'A round more to take back',
  dating: (at) => ({ helm: 'Turns for nothing', guns: 'Shots 1 harder', shields: 'Raises 1 higher', engineering: 'Reroutes a Power more' })[at],
  trueLove: () => 'You can call her name',
}
/** Four of them, one a station, each at the one she's made for where she can be. The fifth stays below. */
export function stationsFor(up: readonly HeroineId[]): HeroineId[] {
  const jobOf = (id: HeroineId) => JOBS[up.indexOf(id)]!, left = [...up], out: HeroineId[] = []
  for (const at of STATIONS) {
    const fit = left.find((id) => (STATION_FIT[at] as Readonly<Partial<Record<BackId, string>>>)[jobOf(id)])
    const her = fit ?? left[0]!
    out.push(her); left.splice(left.indexOf(her), 1)
  }
  return [...out, ...left]
}

/** A pair aboard: her party goes down, and its sister party flies. */
export interface Pair { down: HeroineId[]; up: HeroineId[] }
/** Which of these pairs is already on: the one the save says went down, or whose five are fighting below, or whose four are flying
 * (a save from before the pair was kept). -1 when none is. */
export function pairOn(pairs: readonly Pair[], rpg: RpgState, below: string): number {
  const lead = deckOwn(rpg.sortie?.picket) ? rpg.sortie!.down : rpg.approach?.below === below ? rpg.approach.down : undefined
  if (lead) return pairs.findIndex((p) => p.down.includes(lead))
  const fighting = rpg.fight?.encounter === below ? Object.values(rpg.fight.who) : [], flying = deckOwn(rpg.sortie?.picket) ? Object.values(rpg.sortie!.who) : []
  return pairs.findIndex((p) => p.down.some((id) => fighting.includes(id)) || p.up.some((id) => flying.includes(id)))
}

/** The deck's sortie, over the dry lock: a pair aboard, chosen when there's more than one. Whoever's aboard, her party goes down and its
 * sister party flies, so two of a pair aboard is a choice of which way round (docs/bridge.md). */
export default function Sortie() {
  const { state, library, person, go } = useGame()
  const rpg = state<RpgState>('rpg')!, life = state<LifeState>('life'), below = PICKETS[PICKET]!.below
  const [pairs, setPairs] = useState<Pair[] | null>(), [chosen, choose] = useState<number | null>(null)
  useEffect(() => {
    let live = true
    const aboard = Object.keys(life?.bonds ?? {}).filter((id) => life?.bonds[id]?.aboard && person(id)?.party)
    void (async () => {
      const found: Pair[] = [], seen = new Set<number>()
      for (const id of aboard) {
        const n = person(id)!.party!
        if (seen.has(n)) continue
        seen.add(n)
        const mine = (await library.find(partyPiece(n), 'party').catch(() => undefined))?.data
        const theirs = mine?.sister === undefined ? undefined : (await library.find(partyPiece(mine.sister), 'party').catch(() => undefined))?.data
        if (mine && theirs && mine.members.length >= 5 && theirs.members.length >= 5) found.push({ down: mine.members.slice(0, 5), up: theirs.members.slice(0, 5) })
      }
      if (live) setPairs(found.length ? found : null)
    })()
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once a visit
  if (pairs === null) return <div className="rg rg-title"><div><h1>The bridge</h1><p>A pair has to be aboard to fly her.</p><div><button type="button" className="rg-act" onClick={() => go('home')}>Back</button></div></div></div>
  if (!pairs) return <div className="ue-soon" role="status" aria-label="Nearly there"><i /></div>
  const on = pairOn(pairs, rpg, below), at = on >= 0 ? on : pairs.length === 1 ? 0 : chosen
  const name = (id: HeroineId | undefined) => (id && (person(id)?.short ?? person(id)?.name)) || ''
  if (at === null) return <div className="rg rg-title"><div className="rg-brief">
    <header><small>The bridge</small><h2>{rpg.patrols ? 'A patrol' : 'The picket'}</h2><p>{rpg.patrols ? 'Which pair’s party flies her? Four of them, and nobody goes down.' : 'Which pair takes her? Four of one party fly, and the other’s five go down.'}</p></header>
    <div className="rg-sites" aria-label="Which pair">{pairs.map((p, i) => <button key={p.down[0]} type="button" className="rg-act" data-order onClick={() => choose(i)}>{name(p.down[0])}’s five go down<small>{name(p.up[0])}’s party flies</small></button>)}</div>
    <footer><button type="button" className="rg-act" onClick={() => go('home')}>Back</button></footer>
  </div></div>
  const pair = pairs[at]!
  // Down below: the board the sortie flew over, as it left it.
  if (rpg.approach?.below === below || rpg.fight?.encounter === below) return <StoryBattle encounter={below} heroine={pair.down[0]} onDone={() => go('home')} />
  // Once the picket's been flown, the deck's sortie is a patrol, the next in turn, once a day (docs/bridge.md, "Patrols").
  const flying = deckOwn(rpg.sortie?.picket) ? rpg.sortie!.picket : undefined, patrols = rpg.patrols
  if (!flying && patrols && patrols.day !== undefined && patrols.day === life?.day) return <div className="rg rg-title"><div><h1>The bridge</h1><p>She’s flown her patrol today. The next goes out tomorrow.</p><div><button type="button" className="rg-act" onClick={() => go('home')}>Back</button></div></div></div>
  const id = flying ?? (patrols ? `patrol-${patrols.flown + 1}` : PICKET)
  return <Flight id={id} up={pair.up} down={pair.down[0]!} onBack={() => (on < 0 && pairs.length > 1 ? choose(null) : go('home'))} />
}

/** One sortie: who's at which station, then the bridge fight, then down. Once it's landed, the save has how, for the board below. */
export function Flight({ id, up, down, onBack }: { id: string; up: readonly HeroineId[]; /** Who leads the five who go down. */ down: HeroineId; onBack: () => void }) {
  const { state, send, library, person, hasSound, settings, sample, bond, config } = useGame(), player = usePlayer(), sounds = useMemo(() => fightSounds(hasSound), [hasSound])
  useEffect(() => () => sounds.close(), [sounds])
  const rpg = state<RpgState>('rpg')!, life = state<LifeState>('life'), ship = sortieAt(id)!, keeled = !!ship.picket.keel, ward = ship.picket.ward, patrolling = id.startsWith('patrol-')
  // The rooms the freed places gave the ship: the Reactor's Power is the bridge's.
  const [rooms, setRooms] = useState<Room[]>([])
  // What the ship brings besides (docs/ship.md, "The ship's stores"): the fits bought for the bridge, wear not yet mended, half rations.
  // A freed room counts only while it's active, with a hand at her post and the Power to run it (docs/ship.md, "Rooms that need a hand").
  const shipNow = state<Ship>('ship'), stock = state<Economy>('stores'), lit = armed(rooms, shipNow, stock, life?.day ?? 0), brings: Aboard[] = [...lit, ...aboard(shipNow?.fits ?? [], stock)]
  useEffect(() => { void roomsFor(library, state<StoryState>('story')).then(setRooms, () => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once a visit
  // Each of them as the pack has her: her stats count at her station (docs/bridge.md).
  const [sheets, setSheets] = useState<Awaited<ReturnType<typeof sheetsFor>>>({})
  useEffect(() => { void sheetsFor(library, up, person).then(setSheets, () => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once a visit
  const [order, setOrder] = useState<HeroineId[]>(() => stationsFor(up)), [picked, pick] = useState<number | null>(null), [cast, setCast] = useState<Cast>(), [trouble, setTrouble] = useState<string>(), [voice, setVoice] = useState<Voice>(() => NO_VOICE)
  const tell = (command: RpgCommand) => { const said = send(command); if (!said.ok) setTrouble(said.reason) }
  const mine = rpg.sortie?.picket === id ? rpg.sortie : undefined
  // Whoever's at each station, drawn from the seat whose face that station shows.
  const who = mine?.who ?? (Object.fromEntries(STATIONS.map((at, i) => [at, order[i]!])) as Partial<Record<Station, HeroineId>>)
  useEffect(() => {
    let live = true
    const seats = Object.fromEntries(STATIONS.map((at) => [CREWED[at], who[at]!]))
    void castFor(library, { encounter: ship.below ?? PICKETS[PICKET]!.below, who: seats }, person, () => undefined).then((c) => { if (live) setCast(() => c) })
    // Their own lines, from the pack: up here, what they say in a fight they say about the ship.
    void voiceOf(library, seats, (line, her) => fill(line, player, { title: config.words.office, her: person(her)?.short ?? person(her)?.name ?? '' })).then((v) => { if (live) setVoice(() => v) }, () => {})
    return () => { live = false }
  }, [JSON.stringify(who)]) // eslint-disable-line react-hooks/exhaustive-deps -- when who's where changes

  const crewOf = (o: readonly HeroineId[]): Crewed => Object.fromEntries(STATIONS.map((at, i) => [at, JOBS[up.indexOf(o[i]!)]!]))
  const statsOf = (o: readonly HeroineId[]): StationStats => Object.fromEntries(STATIONS.flatMap((at, i) => { const s = sheets[o[i]!]?.stats; return s ? [[at, s]] : [] }))
  // Her habit, by her station (docs/bridge.md, "Her habit at her station").
  const habitsOf = (o: readonly HeroineId[]): StationHabits => Object.fromEntries(STATIONS.flatMap((at, i) => { const h = sheets[o[i]!]?.habit; return h ? [[at, h]] : [] }))
  if (trouble) return <div className="rg rg-title"><div role="alert"><p>{trouble}</p><div><button type="button" className="rg-act" onClick={() => setTrouble(undefined)}>Back</button></div></div></div>
  if (!cast) return <div className="ue-soon" role="status" aria-label="Nearly there"><i /></div>
  if (mine) {
    return <CastContext.Provider value={cast}><Bridge saved={mine} crew={mine.crew} picket={ship.picket} rooms={mine.rooms} stats={mine.stats} perks={mine.perks} habits={mine.habits} voice={voice} sounds={sounds} still={settings.still} invented={sample} debug={navigator.webdriver}
      onRound={(next) => {
        if (!next.rounds.length && !next.rewinds) tell({ type: 'rpg/embark', picket: id, who: mine.who, crew: mine.crew, ...(mine.rooms && { rooms: mine.rooms }), ...(mine.stats && { stats: mine.stats }), ...(mine.habits && { habits: mine.habits }), ...(mine.down && { down: mine.down }) })
        else if (next.rewinds > mine.rewinds) tell({ type: 'rpg/sail-back', to: next.rounds.length })
        else tell({ type: 'rpg/sail', orders: next.rounds.at(-1)! })
      }}
      onDone={(a) => tell(a.hard && !a.broken.length && a.low && !a.quick ? { type: 'rpg/land', anyway: true } : { type: 'rpg/land', ...(a.site && { site: a.site }) })} /></CastContext.Provider>
  }
  // Who's at which station: tap two to swap them, the one below too.
  const tap = (i: number) => { if (picked === null) pick(i); else { if (picked !== i) setOrder(order.map((h, k) => (k === picked ? order[i]! : k === i ? order[picked]! : h))); pick(null) } }
  const lead = person(down)?.short ?? person(down)?.name
  return <CastContext.Provider value={cast}><div className="rg rg-title"><div className="rg-brief">
    <header><small>The bridge</small>{keeled
      ? <><h2>{WARSHIP_STAGE.title}</h2><p>{WARSHIP_STAGE.intro}</p></>
      : patrolling ? <><h2>A patrol</h2><p>The picket again, out on the lanes, and flown her own way this time. Nobody goes down after it.</p></>
      : ward ? <><h2>The crossing</h2><p>A picket over the gate, and the first of you going through it. She’s looking for them.</p></>
        : <><h2>The picket</h2><p>One patrol ship over the dry lock. Whatever you break up there won’t be waiting when the five go down.</p></>}
      {ward && <p>{CUES[ward.cue].name} is out there with you, alongside your starboard side. Whatever gets through that shield, and every fighter, goes for it.</p>}
      {ship.picket.way && <p className="rg-want">{SHIP_WAY[ship.picket.way]}</p>}
      {brings.some((b) => !rooms.includes(b as Room)) && <p data-ship>{readiness(brings)}</p>}
      {(keeled || id === 'crossing') && <ul data-ledger aria-label="The ledger">{ledgerOf(stock, shipNow?.posts, life?.day ?? 0).rows.map((r) => <li key={r.store} data-ok={r.ok || undefined}>
        <b>{LEDGER[r.store].name} · {r.store === 'wear' ? (r.have ? `${r.have} unmended` : 'none') : r.store === 'power' ? `${r.have} of ${r.need} rooms lit` : `${r.have} of ${r.need}`}</b>
        <small>{r.ok ? 'Kept up' : `Missing: ${r.dark ? `${r.dark.map((d) => ROOM_TITLE[d]).join(', ')} dark, ` : ''}${LEDGER[r.store].missing}. ${LEDGER[r.store].way}`}</small>
      </li>)}</ul>}
      <p className="rg-want"><b>{ward ? CUES[ward.cue][ward.rule] : keeled ? 'Break her keel' : 'Get under her'}</b> · {patrolling ? 'four at the stations, and nobody goes down' : `four at the stations, then ${lead}’s five go down`}</p></header>
    <div className="rg-seats" aria-label={picked === null ? 'Who’s at which station. Tap two to swap them' : 'Tap who she swaps with'}>{order.map((h, i) => {
      const at = STATIONS[i], job = JOBS[up.indexOf(h)]!, knack = at && (STATION_FIT[at] as Readonly<Partial<Record<BackId, string>>>)[job], bar = life?.bonds?.[h]?.bar ?? 0
      const stat = at && sheets[h] ? STAT_SAYS[at](sheets[h]!.stats[STATION_STAT[at]]) : null, habit = at && sheets[h] ? readingsOf({ [at]: sheets[h]!.habit })[at] : undefined, lit = at ? (Object.entries(bond(h).perks) as [PerkName, boolean][]).filter(([, on]) => on).map(([p]) => PERK_SAYS[p](at)) : []
      return <button key={h} type="button" className="rg-seat" aria-pressed={picked === i} onClick={() => tap(i)}>
        {at ? <Face id={CREWED[at]} /> : <i />}<b>{person(h)?.short ?? person(h)?.name ?? h}</b><small>{at ? STATION[at] : 'Stays below'} · {PART[job]!.name}</small>
        <span data-tired={needsTime(bar) || undefined}>{[knack ? KNACK[knack] : at ? 'As it is' : `Morale ${bar}`, stat, habit && HABIT_SAYS[habit]].filter(Boolean).join(' · ')}</span>
        {lit.length > 0 && <span data-lit>{lit.join(' · ')}</span>}
      </button>
    })}</div>
    <footer><button type="button" className="rg-act" onClick={onBack}>Back</button><button type="button" className="rg-act" data-main onClick={() => { const stats = statsOf(order), habits = habitsOf(order); tell({ type: 'rpg/embark', picket: id, who, crew: crewOf(order), down, ...(brings.length && { rooms: brings }), ...(Object.keys(stats).length && { stats }), ...(Object.keys(habits).length && { habits }) }) }}>Fly</button></footer>
  </div></div></CastContext.Provider>
}
