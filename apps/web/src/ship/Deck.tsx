import { useGame } from '@luismlorenzana/uma-engine/react'
import type { Library, StoryState } from '@luismlorenzana/uma-engine'
import { PORT, SHIP, type LifeState } from '@luismlorenzana/uma-life'
import type { DayPlaceProps } from '@luismlorenzana/uma-life/react'
import { drawnKit, PlaceView } from '@luismlorenzana/uma-stage/place'
import { use, useEffect, useMemo, useState } from 'react'
import { deckFigures } from './figures'
import { layout, roomOf, shore, titles } from './decks'
import { FREED_ROOMS, roomOf as shipRoom } from './rooms'
import { arrivals, canLand, chart, destinationOf, empty, fittings, freed, passengers, type Order, type Ship } from './ship'
import './ship.css'
import { canSee, localDay, location } from './watch'

const charts = new WeakMap<Library, ReturnType<typeof chart>>()
function systemsOf(library: Library) {
  if (!charts.has(library)) charts.set(library, chart(library))
  return charts.get(library)!
}

const kit = () => drawnKit('ship')


export default function Deck({ area, people, busy, onArea, onVisit }: DayPlaceProps) {
  const { state, library, art, files, person, go, send, settings } = useGame()
  const life = state<LifeState>('life')!
  const figure = useMemo(() => deckFigures(art, files, life.cast, life.day), [art, files, life.cast, life.day])
  const ship = state<Ship>('ship') ?? empty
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
  const local = people.filter(p => crew.includes(p.heroine) && canSee(life, p.heroine, ship.exchange))
    .map(p => ({ ...p, ...location(life, p.heroine, ship.exchange) }))
    .filter(p => p.area === (ashore ? PORT : SHIP))
  const hereNow = local.filter(p => roomOf(p, ship.rooms, sent) === here)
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
    if (!canSee(life, id, ship.exchange)) return 'On watch'
    return titles[roomOf({ ...p, ...location(life, id, ship.exchange) }, ship.rooms, sent)]
  }
  return <section className="cp-ship" data-deck={here} inert={busy}>
    <PlaceView place={place} title={titles[here]!} walker="captain" kits={kit} figures={figure}
      part={life.part === 'first' ? 'morning' : 'day'} still={settings.still} busy={busy || panel}
      people={hereNow.slice(0, place.spots.length).map(p => ({ id: p.heroine, name: p.known ? name(p.heroine) : 'Someone new', mark: p.may ? '!' : '…' }))}
      doorName={door => titles[door.id]!} onDoor={door => move(door.id)} onTalk={visit} />
    <aside className="cp-console">
      <button aria-expanded={panel} onClick={() => open(!panel)}>{titles[here]} · {panel ? 'Close' : 'Deck plan'}</button>
      {panel && <div className="cp-plan">
        <button data-bill onClick={() => go('watches')}>Watches</button>
        <nav>{place.doors.map(({ id }) => <button key={id} onClick={() => move(id)}>{titles[id]} {count(id) || ''}</button>)}</nav>
        {here === 'bridge' && <>
          <h2>Star map</h2>
          <ol className="cp-chart">{Array.from({ length: 5 }, (_, i) => {
            const s = systems[i]
            const aboard = s?.parties.filter(p => boarded.has(p.pair)).length ?? 0
            return <li key={i}><b>{s?.name || `System ${i + 1}`}</b><small>{s && freed(s, story) ? 'Free' : 'Closed'} · {aboard} parties aboard</small></li>
          })}</ol>
          {sent.length > 0 && <p data-rooms>From the freed places: {sent.map(r => titles[r]).join(' · ')}, on the lower deck</p>}
          <button onClick={() => go('life/book')}>Crew pages</button>
          {boarded.size > 0 && <button data-sortie onClick={() => go('sortie')}>Fly a sortie</button>}
          {boarded.size > 0 && <button data-contracts onClick={() => go('contracts')}>Take a contract</button>}
        </>}
        {here === 'mess' && <>
          <h2>Steward · {Math.max(0, Math.min(fittings.length, boarded.size) - ship.rooms.length)} rooms to fit</h2>
          {fittings.map(room => ship.rooms.includes(room)
            ? <button key={room} onClick={() => move(room)}>{titles[room]}</button>
            : <button key={room} disabled={ship.rooms.length >= boarded.size} onClick={() => order({ type: 'ship/fit', room })}>Fit {titles[room]}</button>)}
        </>}
        {here === 'bay' && <>
          <h2>{ship.ready ? 'Boat ready' : 'Boat on standby'}</h2>
          {!ship.ready && <button onClick={() => order({ type: 'ship/ready' })}>Ready boat</button>}
          {landing ? <button onClick={() => move('port')}>Go ashore · {destination?.name}</button>
            : <p>{life.part === 'second' ? 'No landing today' : 'Twice a week · Free watch'}</p>}
        </>}
        {shipRoom(here)?.does && here !== 'bridge' && <p data-does>{shipRoom(here)!.does}</p>}
        {here === 'port' && <button onClick={() => move('bay')}>Return aboard</button>}
        {here === 'office' && <button onClick={() => go('quarters')}>Shared quarters</button>}
        {hereNow.map(p => <button key={p.heroine} onClick={() => visit(p.heroine)}>{p.known ? name(p.heroine) : 'Someone new'} · {p.may ? 'Visit' : 'Page'}</button>)}
        {here === 'cabins' && <>
          <h2>Residents · {crew.length}</h2>
          {crew.map(id => <button key={id} onClick={() => go(`life/her/${id}`)}>{name(id)} · {present(id)}</button>)}
        </>}
      </div>}
    </aside>
  </section>
}
