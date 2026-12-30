// A sortie from the ship's bridge (docs/bridge.md): four of a pair at the stations, the bridge fight, and then the other party's five
// down to the board below it, fought as the sortie left it. Everything's in the save, so closing the game anywhere loses nothing.
import { PICKETS, STATION_FIT, STATIONS, type BackId, type Crewed, type Room, type RpgCommand, type RpgState, type Station } from '@cyber/rules/battle'
import { partyPiece, type HeroineId, type StoryState } from '@luismlorenzana/uma-engine'
import { roomsFor } from './rooms'
import { useGame } from '@luismlorenzana/uma-engine/react'
import type { LifeState } from '@luismlorenzana/uma-life'
import { useEffect, useMemo, useState } from 'react'
import { Bridge } from './Bridge'
import { needsTime } from './brief'
import { castFor } from './going'
import type { Cast } from './cast'
import { CastContext } from './cast'
import { fightSounds } from './sound'
import { CREWED, STATION } from './staging/picket'
import StoryBattle from './StoryBattle'
import { Face } from './ui/parts'
import { PART } from './words'
import './ui/rpg.css'
import './ui/brief.css'

const PICKET = 'picket'
/** A Heroine's job is the seat she'd take in her party's fights: the first is the Launcher, then the Thruster, the Bulwark, the Deck
 * and the Med (`missions/five.ts`). */
const JOBS: readonly BackId[] = ['launcher', 'thruster', 'bulwark', 'deck', 'med']
const KNACK: Readonly<Record<string, string>> = { 'quick-helm': 'Turns for nothing', 'steady-guns': 'Every shot hits harder', 'thick-shields': 'Raises them higher', 'free-mend': 'Mends for nothing', 'more-power': 'Finds a Power more' }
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

export default function Sortie() {
  const { state, send, library, person, go, hasSound, settings, sample } = useGame(), sounds = useMemo(() => fightSounds(hasSound), [hasSound])
  useEffect(() => () => sounds.close(), [sounds])
  const rpg = state<RpgState>('rpg')!, life = state<LifeState>('life'), below = PICKETS[PICKET]!.below
  /** The first pair aboard: her party goes down, and its sister party flies. */
  const [pair, setPair] = useState<{ down: HeroineId[]; up: HeroineId[] } | null>()
  // The rooms the freed places gave the ship: the Reactor's Power is the bridge's.
  const [rooms, setRooms] = useState<Room[]>([])
  useEffect(() => { void roomsFor(library, state<StoryState>('story')).then(setRooms, () => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once a visit
  const [order, setOrder] = useState<HeroineId[]>(), [picked, pick] = useState<number | null>(null), [cast, setCast] = useState<Cast>(), [trouble, setTrouble] = useState<string>()
  const tell = (command: RpgCommand) => { const said = send(command); if (!said.ok) setTrouble(said.reason) }
  useEffect(() => {
    let live = true
    const aboard = Object.keys(life?.bonds ?? {}).find((id) => life?.bonds[id]?.aboard && person(id)?.party)
    void (async () => {
      const mine = aboard ? (await library.find(partyPiece(person(aboard)!.party!), 'party').catch(() => undefined))?.data : undefined
      const theirs = mine?.sister === undefined ? undefined : (await library.find(partyPiece(mine.sister), 'party').catch(() => undefined))?.data
      if (live) setPair(mine && theirs && mine.members.length >= 5 && theirs.members.length >= 5 ? { down: mine.members.slice(0, 5), up: theirs.members.slice(0, 5) } : null)
    })()
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once a visit
  useEffect(() => { if (pair && !order) setOrder(stationsFor(pair.up)) }, [pair, order])
  // Whoever's at each station, drawn from the seat whose face that station shows.
  const who = rpg.sortie?.who ?? (order && Object.fromEntries(STATIONS.map((at, i) => [at, order[i]!])) as Partial<Record<Station, HeroineId>>)
  useEffect(() => {
    if (!who) return
    let live = true
    void castFor(library, { encounter: below, who: Object.fromEntries(STATIONS.map((at) => [CREWED[at], who[at]!])) }, person, () => undefined).then((c) => { if (live) setCast(() => c) })
    return () => { live = false }
  }, [JSON.stringify(who)]) // eslint-disable-line react-hooks/exhaustive-deps -- when who's where changes

  const crewOf = (o: readonly HeroineId[]): Crewed => Object.fromEntries(STATIONS.map((at, i) => [at, JOBS[pair!.up.indexOf(o[i]!)]!]))
  if (pair === null) return <div className="rg rg-title"><div><h1>The bridge</h1><p>A pair has to be aboard to fly her.</p><div><button type="button" className="rg-act" onClick={() => go('home')}>Back</button></div></div></div>
  if (trouble) return <div className="rg rg-title"><div role="alert"><p>{trouble}</p><div><button type="button" className="rg-act" onClick={() => setTrouble(undefined)}>Back</button></div></div></div>
  // Down below: the board the sortie flew over, as it left it.
  if (pair && (rpg.approach?.below === below || rpg.fight?.encounter === below)) return <StoryBattle encounter={below} heroine={pair.down[0]} onDone={() => go('home')} />
  if (!pair || !order || !cast) return <div className="ue-soon" role="status" aria-label="Nearly there"><i /></div>
  if (rpg.sortie) {
    const saved = rpg.sortie
    return <CastContext.Provider value={cast}><Bridge saved={saved} crew={saved.crew} sounds={sounds} still={settings.still} invented={sample} debug={navigator.webdriver}
      onRound={(next) => {
        if (!next.rounds.length && !next.rewinds) tell({ type: 'rpg/embark', picket: saved.picket, who: saved.who, crew: saved.crew })
        else if (next.rewinds > saved.rewinds) tell({ type: 'rpg/sail-back', to: next.rounds.length })
        else tell({ type: 'rpg/sail', orders: next.rounds.at(-1)! })
      }}
      onDone={(a) => tell(a.hard && !a.broken.length && a.low && !a.quick ? { type: 'rpg/land', anyway: true } : { type: 'rpg/land', ...(a.site && { site: a.site }) })} /></CastContext.Provider>
  }
  // Who's at which station: tap two to swap them, the one below too.
  const tap = (i: number) => { if (picked === null) pick(i); else { if (picked !== i) setOrder(order.map((id, k) => (k === picked ? order[i]! : k === i ? order[picked]! : id))); pick(null) } }
  return <CastContext.Provider value={cast}><div className="rg rg-title"><div className="rg-brief">
    <header><small>The bridge</small><h2>The picket</h2><p>One patrol ship over the dry lock. Whatever you break up there won’t be waiting when the five go down.</p>
      <p className="rg-want"><b>Get under her</b> · four at the stations, then {person(pair.down[0]!)?.short ?? person(pair.down[0]!)?.name}’s five go down</p></header>
    <div className="rg-seats" aria-label={picked === null ? 'Who’s at which station. Tap two to swap them' : 'Tap who she swaps with'}>{order.map((id, i) => {
      const at = STATIONS[i], job = JOBS[pair.up.indexOf(id)]!, knack = at && (STATION_FIT[at] as Readonly<Partial<Record<BackId, string>>>)[job], bar = life?.bonds?.[id]?.bar ?? 0
      return <button key={id} type="button" className="rg-seat" aria-pressed={picked === i} onClick={() => tap(i)}>
        {at ? <Face id={CREWED[at]} /> : <i />}<b>{person(id)?.short ?? person(id)?.name ?? id}</b><small>{at ? STATION[at] : 'Stays below'} · {PART[job]!.name}</small>
        <span data-tired={needsTime(bar) || undefined}>{knack ? KNACK[knack] : at ? 'As it is' : `Morale ${bar}`}</span>
      </button>
    })}</div>
    <footer><button type="button" className="rg-act" onClick={() => go('home')}>Back</button><button type="button" className="rg-act" data-main onClick={() => tell({ type: 'rpg/embark', picket: PICKET, who: who!, crew: crewOf(order), ...(rooms.length && { rooms }) })}>Fly</button></footer>
  </div></div></CastContext.Provider>
}
