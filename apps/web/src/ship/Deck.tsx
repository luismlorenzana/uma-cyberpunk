import { useGame } from '@luismlorenzana/uma-engine/react'
import type { StoryState } from '@luismlorenzana/uma-engine'
import { PORT, SHIP, type LifeState } from '@luismlorenzana/uma-life'
import type { DayPlaceProps } from '@luismlorenzana/uma-life/react'
import { drawnKit, PlaceView } from '@luismlorenzana/uma-stage/place'
import { use, useEffect, useMemo, useState } from 'react'
import { deckFigures } from './figures'
import { layout, roomOf, shore, titles } from './decks'
import { FREED_ROOMS, roomOf as shipRoom } from './rooms'
import { arrivals, bridgeFits, canLand, destinationOf, empty, fittings, freed, passengers, systemsOf, type Order, type Ship } from './ship'
import { activeRooms, affords, awayOf, BUY, CUTTERS, EXTRACTOR, hotspotsOf, powerOf, PRICE, staffed, STORES, type Economy, type EconomyCommand, type Hotspot } from './economy'
import { ready } from '@luismlorenzana/uma-life'
import type { RpgCommand } from '@cyber/rules/battle'
import { FOUND } from '../battle/words'
import './ship.css'
import { canSee, localDay, location, POST_ROOMS, POST_SPOT, resting, working, type PostRoom } from './watch'
import { residentName, residentsOf, stewardName, welcomeFor, WELCOME_SAYS } from './people'

const kit = () => drawnKit('ship')
/** A freed world's hotspots, in the deck's own words (docs/ship.md, "Gathering"). */
const HOTSPOT_SAYS: Readonly<Record<Hotspot, string>> = { salvage: 'salvage', crops: 'crops', trade: 'trade' }
const STORE_SAYS: Readonly<Record<string, string>> = { parts: 'parts', credits: 'credits', galley: 'galley stores', power: 'Power' }
const amountsSay = (a: Readonly<Record<string, number>>) => Object.entries(a).map(([id, n]) => `${n} ${STORE_SAYS[id] ?? id}`).join(', ')
/** The bridge's fits, in the deck's own words (docs/ship.md, "The ship's stores"). */
const FIT_SAYS: Readonly<Record<string, string>> = { plating: 'Plating: every shield 2 higher to start', armour: 'Armour: the hull 6 more', condenser: 'A condenser: a reroute finds a Power more' }


export default function Deck({ area, people, busy, onArea, onVisit }: DayPlaceProps) {
  const { state, library, art, files, person, go, send, settings } = useGame()
  const life = state<LifeState>('life')!
  const figure = useMemo(() => deckFigures(art, files, life.cast, life.day), [art, files, life.cast, life.day])
  const ship = state<Ship>('ship') ?? empty
  // The ship's stores (docs/ship.md, "The ship's stores"), and the parts kept from fights, on the launch bay's shelves.
  const stock = state<Economy>('stores'), bag = state<{ bag: Readonly<Record<string, number>> }>('rpg')?.bag ?? {}, kept = Object.entries(bag).filter(([, n]) => n > 0)
  // Commands for the stores and the bag, passed as values so the deck's `send` takes them.
  const store = (c: EconomyCommand) => send(c), letGo = (id: string, how: 'sell' | 'scrap') => { const c: RpgCommand = { type: 'rpg/part-out', id, how }; send(c) }
  const have = (id: string) => stock?.have[id] ?? 0, cost = (c: Readonly<Record<string, number>>) => Object.entries(c).map(([id, n]) => `${n} ${id}`).join(', ')
  const story = state<StoryState>('story')
  const systems = use(systemsOf(library))
  useEffect(() => {
    const last = story?.played.at(-1)?.scene
    const system = last && systems.find(s => s.last === last)
    if (!system) return
    const festival = localDay(life, system.id, system.name)
    if (festival) {
      const order = { type: 'life/keep-day', festival } as const
      send(order)
    }
  }, [life, story, systems, send])
  const boarded = arrivals(story)
  const crew = passengers(life, boarded, systems)
  const destination = destinationOf(systems, life, story)
  const landing = !!crew.length && canLand(life, ship, !!destination)
  const ashore = area === PORT && landing
  const [room, setRoom] = useState('bridge')
  const [panel, open] = useState(false)
  // The rooms the freed capitals have sent, in the rules' order (docs/ship.md, "The rooms"): walkable, off the lower deck.
  const sent = useMemo(() => FREED_ROOMS.slice(0, systems.filter(s => freed(s, story)).length), [systems, story])
  const decks = useMemo(() => layout(ship.rooms, sent), [ship.rooms, sent])
  const here = shore.includes(room) === ashore ? room : ashore ? 'port' : 'bay'
  const place = decks.get(here)!
  const name = (id: string) => person(id)?.name ?? 'Crew member'
  // On watch, she's at her post, where a hand is the one visit (docs/life.md, "Watches and ports").
  const local = people.filter(p => crew.includes(p.heroine))
    .map(p => ({ ...p, ...location(life, p.heroine, ship, !!destination) }))
    .filter(p => p.area === (ashore ? PORT : SHIP))
  const hereNow = local.filter(p => roomOf(p, ship.rooms, sent) === here)
  // The residents (docs/ship.md, "The people aboard"): at her post when she's posted and working, otherwise at her own room's work; never
  // ashore. The pack names them; until it does, a resident by her post.
  const residents = residentsOf(person).map(r => {
    const held = Object.entries(ship.posts ?? {}).find(([, p]) => p?.id === r.id), at = held && working(held[1]!, life.day) ? held[0] as keyof typeof POST_SPOT : r.post
    return { ...r, off: !!held && resting(held[1]!, life.day), room: roomOf({ heroine: r.id, area: SHIP, spot: POST_SPOT[at], doing: 'work', known: true, may: false } as Parameters<typeof roomOf>[0], ship.rooms, sent) }
  })
  const residentsHere = ashore ? [] : residents.filter(r => (r.off ? 'mess' : r.room) === here)
  // The Steward's welcome, on a pair's first day aboard; a save from before the Steward heard nobody, and hears nobody late.
  const pairsAboard = [...arrivals(story)], toWelcome = ship.welcomed ? pairsAboard.find(n => !ship.welcomed!.includes(n)) : undefined
  const [welcome, setWelcome] = useState<string>()
  useEffect(() => {
    if (!ship.welcomed && pairsAboard.length) { const order: Order = { type: 'ship/welcome', pairs: pairsAboard }; send(order); return }
    if (toWelcome === undefined) return
    let live = true
    void library.find(welcomeFor(toWelcome), 'scene').then((s) => {
      const said = s?.data.steps.find((step) => 'narrate' in step || 'line' in step) as { narrate?: string; line?: string } | undefined
      if (live) setWelcome(said?.narrate ?? said?.line ?? WELCOME_SAYS)
    }, () => { if (live) setWelcome(WELCOME_SAYS) })
    return () => { live = false }
  }, [toWelcome, ship.welcomed === undefined]) // eslint-disable-line react-hooks/exhaustive-deps -- once a pair
  const welcomed = () => { if (toWelcome === undefined) return; const order: Order = { type: 'ship/welcome', pairs: [toWelcome] }; send(order); setWelcome(undefined) }
  const visit = (id: string) => {
    if (hereNow.some(p => p.heroine === id && p.may)) onVisit(id)
    else if (crew.includes(id)) go(`life/her/${id}`)
  }
  function move(to: string) {
    if (shore.includes(to) !== ashore) onArea(ashore ? SHIP : PORT)
    setRoom(to)
    open(false)
  }
  function order(command: Order) { send(command) }
  const count = (id: string) => local.filter(p => roomOf(p, ship.rooms, sent) === id).length
  const present = (id: string) => {
    const p = people.find(p => p.heroine === id)
    if (!p) return 'Away'
    if (!canSee(life, id, ship)) return 'On watch'
    return titles[roomOf({ ...p, ...location(life, id, ship, !!destination) }, ship.rooms, sent)]
  }
  return <section className="cp-ship" data-deck={here} inert={busy}>
    <PlaceView place={place} title={titles[here]!} walker="captain" kits={kit} figures={figure}
      part={life.part === 'first' ? 'morning' : 'day'} still={settings.still} busy={busy || panel}
      people={hereNow.slice(0, place.spots.length).map(p => ({ id: p.heroine, name: p.known ? name(p.heroine) : 'Someone new', mark: p.may ? '!' : '…' }))}
      doorName={door => titles[door.id]!} onDoor={door => move(door.id)} onTalk={visit} />
    {welcome && toWelcome !== undefined && <div className="cp-welcome" role="dialog" aria-label={stewardName(person)}>
      <b>{stewardName(person)}</b><p>{welcome}</p><button data-main onClick={welcomed}>Thank her</button>
    </div>}
    <aside className="cp-console">
      <button aria-expanded={panel} onClick={() => open(!panel)}>{titles[here]} · {panel ? 'Close' : 'Deck plan'}</button>
      {panel && <div className="cp-plan">
        {stock && <p data-stores>Credits {have('credits')}{have('credits') >= STORES.stores.credits.cap ? ' (the strongbox is full)' : ''} · Parts {have('parts')} · Galley {Math.floor(have('galley') / 2)} days · Power {powerOf(stock)}{stock.worn ? ` · Wear ${stock.worn}` : ''}</p>}
        <button data-bill onClick={() => go('watches')}>Watches</button>
        <nav>{place.doors.map(({ id }) => <button key={id} onClick={() => move(id)}>{titles[id]} {count(id) || ''}</button>)}</nav>
        {here === 'bridge' && <>
          <h2>Star map</h2>
          <ol className="cp-chart">{Array.from({ length: 5 }, (_, i) => {
            const s = systems[i]
            const aboard = s?.parties.filter(p => boarded.has(p.pair)).length ?? 0
            const extractor = s && Object.keys(stock?.open ?? {}).find(id => id.startsWith(`${s.id}:`))?.split(':')[1]
            return <li key={i}><b>{s?.name || `System ${i + 1}`}</b><small>{s && freed(s, story) ? 'Free' : 'Closed'} · {aboard} parties aboard</small>
              {s && freed(s, story) && stock && (extractor ? <small>Extractor: {HOTSPOT_SAYS[extractor as Hotspot]} · {amountsSay(stock.open[`${s.id}:${extractor}`] ?? {}) || 'nothing'} built up</small>
                : !stock.surveyed?.includes(s.id) ? <button onClick={() => store({ type: 'economy/survey', world: s.id })}>Survey it</button>
                : hotspotsOf(s.id).map(h => <button key={h.kind} disabled={have('parts') < EXTRACTOR.parts} onClick={() => store({ type: 'economy/extract', world: s.id, kind: h.kind })}>Extract {HOTSPOT_SAYS[h.kind]}<small>{amountsSay(h.daily)} a day · {EXTRACTOR.parts} parts</small></button>))}
            </li>
          })}</ol>
          {sent.length > 0 && <p data-rooms>From the freed places: {sent.map(r => titles[r]).join(' · ')}, on the lower deck</p>}
          <button onClick={() => go('life/book')}>Crew pages</button>
          <button data-crewbook onClick={() => go('crewbook')}>Crew Book</button>
          {boarded.size > 0 && <button data-sortie onClick={() => go('sortie')}>Fly a sortie</button>}
          {boarded.size > 0 && <button data-contracts onClick={() => go('contracts')}>Take a contract</button>}
          <h2>Fits for the bridge</h2>
          {bridgeFits.map(fit => ship.fits?.includes(fit) ? <p key={fit}>{FIT_SAYS[fit]} · Fitted</p>
            : <button key={fit} disabled={!affords(stock, BUY[fit])} onClick={() => order({ type: 'ship/upgrade', fit })}>{FIT_SAYS[fit]}<small>{cost(BUY[fit])}</small></button>)}
        </>}
        {here === 'mess' && <>
          <h2>Steward · {Math.max(0, Math.min(fittings.length, boarded.size) - ship.rooms.length)} rooms to fit</h2>
          {fittings.map(room => ship.rooms.includes(room)
            ? <button key={room} onClick={() => move(room)}>{titles[room]}</button>
            : <button key={room} disabled={ship.rooms.length >= boarded.size || !affords(stock, BUY.room)} onClick={() => order({ type: 'ship/fit', room })}>Fit {titles[room]}<small>{cost(BUY.room)}</small></button>)}
          <h2>Galley</h2>
          {Object.keys(STORES.orders).map(o => <button key={o} aria-pressed={stock?.order === o} onClick={() => store({ type: 'stores/order', order: o })}>{o === 'lean' ? 'Half rations' : 'Full rations'}<small>{o === 'lean' ? 'A day’s stores last two, and a sortie starts a Power less' : 'Two of the stores a day'}</small></button>)}
        </>}
        {here === 'bay' && <>
          {kept.length > 0 && <><h2>Kept parts</h2>{kept.map(([id, n]) => <button key={id} onClick={() => letGo(id, 'scrap')}>{FOUND[id] ?? id} · {n}<small>Break down for {PRICE.scrap} parts</small></button>)}</>}
          <h2>Cutters · {stock?.away.length ?? 0} of {CUTTERS} out</h2>
          {stock && ready(stock, STORES).back.length > 0 && <button data-gather onClick={() => store({ type: 'stores/gather' })}>Bring them home<small>{ready(stock, STORES).back.length} back with what they found</small></button>}
          {(stock?.away.length ?? 0) < CUTTERS && crew.filter(id => !awayOf(stock).includes(id)).slice(0, 6).map(id => <button key={id} onClick={() => store({ type: 'stores/send', run: Object.keys(stock?.open ?? {}).length && !stock?.away.some(a => a.run === 'haul') ? 'haul' : 'cutter', who: [id] })}>Send {name(id)}<small>{Object.keys(stock?.open ?? {}).length && !stock?.away.some(a => a.run === 'haul') ? 'For the haul: two days, or the next Operation' : 'To salvage: three days, or the next fight'}</small></button>)}
          <h2>{ship.ready ? 'Boat ready' : 'Boat on standby'}</h2>
          {!ship.ready && <button onClick={() => order({ type: 'ship/ready' })}>Ready boat</button>}
          {landing ? <button onClick={() => move('port')}>Go ashore · {destination?.name}</button>
            : <p>{life.part === 'second' ? 'No landing today' : 'Twice a week · Free watch'}</p>}
        </>}
        {shipRoom(here)?.does && here !== 'bridge' && <p data-does>{shipRoom(here)!.does}</p>}
        {sent.includes(here as never) && POST_ROOMS.includes(here as PostRoom) && <p data-active>{activeRooms(ship.posts, stock, life.day).includes(here as PostRoom) ? 'Active' : staffed(ship.posts, here as PostRoom, life.day, awayOf(stock)) ? 'Dark: short of Power' : 'Nobody at her post: post a hand on the watch bill'}</p>}
        {here === 'port' && <button onClick={() => move('bay')}>Return aboard</button>}
        {here === 'market' && <>
          <button disabled={have('galley') >= STORES.stores.galley.cap || have('credits') < PRICE.galley} onClick={() => store({ type: 'economy/stock', amount: STORES.stores.galley.cap - have('galley') })}>Stock the galley<small>{PRICE.galley} credits a day’s half</small></button>
          <button disabled={have('parts') >= STORES.stores.parts.cap || have('credits') < PRICE.part} onClick={() => store({ type: 'economy/parts', amount: 10 })}>Buy parts<small>{PRICE.part} credits each, up to 10</small></button>
          <button disabled={powerOf(stock) >= STORES.stores.power.cap || have('credits') < PRICE.power} onClick={() => store({ type: 'economy/power', amount: STORES.stores.power.cap - powerOf(stock) })}>Buy Power<small>{PRICE.power} credits a cell, to fill the Reactor</small></button>
          {kept.map(([id, n]) => <button key={id} onClick={() => letGo(id, 'sell')}>Sell {FOUND[id] ?? id} · {n}<small>{PRICE.sell} credits</small></button>)}
        </>}
        {here === 'office' && <button onClick={() => go('quarters')}>Shared quarters</button>}
        {hereNow.map(p => <button key={p.heroine} onClick={() => visit(p.heroine)}>{p.known ? name(p.heroine) : 'Someone new'} · {p.may ? 'Visit' : 'Page'}</button>)}
        {residentsHere.map(r => <p key={r.id} data-resident>{residentName(r)}{r.off ? ' · resting' : ' · at work'}</p>)}
        {here === 'cabins' && <>
          <h2>Residents · {crew.length}</h2>
          {crew.map(id => <button key={id} onClick={() => go(`life/her/${id}`)}>{name(id)} · {present(id)}</button>)}
        </>}
      </div>}
    </aside>
  </section>
}
