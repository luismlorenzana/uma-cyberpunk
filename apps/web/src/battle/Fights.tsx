// Every fight there is, for whoever's building the game: it opens at `/rpg` after `?dev=1`, and a player who finds the address is
// sent back to the day. Nothing here touches the save or the bonds, so a fight can be tried as often as you like.
import { extraTiles, landingBoard, MISSIONS, paceOf, PICKETS, PLAIN_STATS, reopen, rpg, salvage, seatsOf, type Crew, type Crewed, type Kit, type RpgCommand, type RpgState, type Signature, type Drop } from '@cyber/rules/battle'
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { combatPortrait } from './combatPortrait'
import { useGame } from '@luismlorenzana/uma-engine/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Battle, type Keep } from './Battle'
import { castOf, CastContext, type Cast } from './cast'
import { STAGINGS } from './staging'
import { Bench } from './ui/bench'
import { Brief } from './ui/brief'
import { Bridge } from './Bridge'
import { Hangar } from './ui/hangar'
import './ui/rpg.css'

/** The world as the rules see it, for a fight that belongs to nobody: every bond's new, and it's the same fight each time. */
const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
const START = rpg.start(world)
/** The five who hold the seats, each at the station she's made for. */
const CREW_AT_HOME: Crewed = { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'deck' }
const SIGNS: Readonly<Record<string, Signature>> = { her: { shape: 'cone', twist: 'burn' }, blade: { shape: 'throw', twist: 'later' }, gun: { shape: 'ring', twist: 'shelter' }, net: { shape: 'pull', twist: 'bare' }, med: { shape: 'push', twist: 'soak' } }
/** Five who've learned everything there is, trust you with all of it, and are each other's partners. */
const LEARNED: Crew = Object.fromEntries(Object.entries(SIGNS).map(([seat, signature], i, all) => [seat, { level: 12, ranks: { bulwark: 5, thruster: 5, launcher: 5, deck: 5, med: 5 }, perks: { friend: true, trusted: true, dating: true, trueLove: true }, partners: { [all[(i + 1) % all.length]![0]]: 3 as const }, sheet: { id: seat, role: 'med' as const, stats: PLAIN_STATS, habit: 'patient' as const, signature, party: 'x' } }]))

export default function Fights() {
  const { dev, go, settings } = useGame()
  useEffect(() => { if (!dev) go('home') }, [dev, go])
  const [now, setNow] = useState<RpgState>(START), [learned, setLearned] = useState(false), [open, setOpen] = useState<string | null>(null), [said, setSaid] = useState(''), latest = useRef(now)
  const [landing, setLanding] = useState(0), [drop, setDrop] = useState<Drop>({}), [kit, setKit] = useState<Kit>(), [hangar, setHangar] = useState(false), [flying, setFlying] = useState<string | false>(false)
  const tell = (command: RpgCommand) => { try { latest.current = rpg.apply(latest.current, command, world).state; setNow(latest.current) } catch (error) { setSaid(error instanceof Error ? error.message : String(error)) } }
  const keep = useMemo((): Keep => ({ turn: (turn) => tell({ type: 'rpg/turn', turn }), back: (to) => tell({ type: 'rpg/back', to }), again: () => tell({ type: 'rpg/again' }), pace: (pace) => tell({ type: 'rpg/pace', pace }) }), [])
  const cast = useMemo((): Cast | null => (open ? castOf(MISSIONS[open]!, STAGINGS[open]!.names) : null), [open])
  if (!dev) return null
  const start = (encounter: string, kit?: Kit, landing = 0, drop: Drop = {}) => {
    const terms = encounter === 'last-lift' ? { opening: 'short' } as const : { ...(learned && { rooms: ['battery', 'flight-deck', 'med-bay'] as const }), ...(landing && { landing }), ...(Object.keys(drop).length && { drop }) }
    tell({ type: 'rpg/begin', encounter, party: seatsOf(encounter).map((seat) => `nobody-${seat}`), ...(kit && { kit }), ...(Object.keys(terms).length && { terms }) })
    const { fight } = latest.current
    if (learned && fight) { latest.current = { ...latest.current, fight: { ...fight, crew: LEARNED } }; setNow(latest.current) }
  }
  if (open && cast && now.fight?.encounter === open) return <Battle key={now.fight.seed} fight={now.fight} cast={cast} invented system={new URLSearchParams(location.search).get('system') ?? undefined} keep={keep} pace={paceOf(now)} still={settings.still} debug portrait={combatPortrait}
    onLeave={() => { tell({ type: 'rpg/leave' }); setOpen(null) }} onDone={(report) => { const on = latest.current.fight, offered = on ? salvage(reopen(on).state) : []; tell({ type: 'rpg/finish', ...(report.won && { keep: (report.found ?? []).map((f) => f.id).filter((id) => offered.includes(id)) }) }); setSaid(`${STAGINGS[open]!.title} ${report.won ? 'won' : 'lost'}`); setOpen(null) }} />
  // A board with somewhere else to come down is briefed first, as a chapter's is (docs/operations.md).
  // The picket, with the five who hold the seats at the stations they're made for (docs/bridge.md). Nothing's kept.
  if (flying) return <CastContext.Provider value={castOf(MISSIONS['dry-lock']!)}><Bridge crew={CREW_AT_HOME} picket={PICKETS[flying]!.picket} still={settings.still} invented debug onDone={(a) => { setFlying(false); setSaid(`${flying}: ${a.broken.length} broken`) }} /></CastContext.Provider>
  if (open && cast && MISSIONS[open]!.landings) return <CastContext.Provider value={cast}><div className="rg rg-title">{hangar
    ? <Hangar encounter={open} kept={Object.keys(now.bag)} last={kit} onTry={() => {}} onReady={(worn) => { setKit(worn); setHangar(false) }} />
    : <Brief encounter={open} bars={seatsOf(open).map((_, i) => (i === 1 ? 20 : 80))} landing={landing} board={landingBoard(MISSIONS[open]!)} extra={extraTiles(1, learned)} drop={drop} onDrop={setDrop} onSwap={() => {}} onLanding={(n) => { setLanding(n); setDrop({}) }} onHangar={MISSIONS[open]!.hangar ? () => setHangar(true) : undefined} onGo={() => start(open, kit, landing, drop)} />}</div></CastContext.Provider>
  if (open && cast) return <CastContext.Provider value={cast}><div className="rg rg-title"><Bench encounter={open} kept={!!now.bag[`arm/${MISSIONS[open]!.bench!.arm}`]} onTry={() => {}} onReady={(kit) => start(open, kit)} /></div></CastContext.Provider>
  return <div className="rg rg-title"><div>
    <h1>Every fight</h1>
    <p role="status">{said || 'Nothing here is kept.'}</p>
    <nav aria-label="Every fight">{Object.entries(STAGINGS).map(([id, s]) => <button key={id} type="button" className="rg-act" onClick={() => { setSaid(''); setOpen(id); setLanding(0); setDrop({}); setKit(undefined); if (!MISSIONS[id]!.bench && !MISSIONS[id]!.landings) start(id) }}>{s.title}<small>{now.won[id] ? 'won' : 'not yet'}</small></button>)}<button type="button" className="rg-act" onClick={() => { setSaid(''); setFlying('picket') }}>The picket<small>from the bridge</small></button><button type="button" className="rg-act" onClick={() => { setSaid(''); setFlying(`warship-${new URLSearchParams(location.search).get('system') ?? 'arclight'}`) }}>The keel ship<small>from the bridge</small></button></nav>
    <div><button type="button" className="rg-act" data-quiet data-charge aria-pressed={learned} onClick={() => setLearned(!learned)}>Everything learned</button><button type="button" className="rg-act" data-quiet onClick={() => go('home')}>Back to the day</button></div>
  </div></div>
}
