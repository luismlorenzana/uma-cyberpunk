import { useGame } from '@luismlorenzana/uma-engine/react'
import { bondOf, calendarOf, CHANNEL, mayCallOn, PORT, type LifeState } from '@luismlorenzana/uma-life'
import { useEffect, useState } from 'react'
import type { Room } from '@cyber/rules/battle'
import type { StoryState } from '@luismlorenzana/uma-engine'
import { roomsFor } from '../battle/rooms'
import { handFor, handSays, location, onDuty, POST_ROOMS, postOf, resting, weekOf, working, type PostRoom } from './watch'
import { postable, shoreLeave, systemsOf, type Order, type Ship, type System } from './ship'
import { awayOf, POSTED, type Economy } from './economy'
import { residentName, residentsOf } from './people'
import { titles, roomOf } from './decks'
import { lineFor, type ShipLine } from './lines'
import { ShipSays } from './ShipSays'
import './watches.css'

/** What a working room gives a day with someone at her post, in the bill's own words (docs/ship.md, "Posting the crew"). */
const POST_SAYS: Readonly<Record<PostRoom, { title: string; gives: string }>> = {
  garden: { title: 'Garden', gives: `${POSTED.garden.galley} of the galley’s stores a day` },
  workshop: { title: 'Workshop', gives: `${POSTED.workshop.parts} part a day` },
  'med-bay': { title: 'Med bay', gives: `A point of wear mended a day` },
  observation: { title: 'Lookout', gives: 'A cutter out back a day sooner' },
}

export default function Watches() {
  const { state, go, person, send, library } = useGame()
  // The rooms the freed capitals have sent: whoever works in one is there (docs/ship.md, "The rooms").
  const [sent, setSent] = useState<Room[]>([])
  useEffect(() => { void roomsFor(library, state<StoryState>('story')).then(setSent, () => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once a visit
  // Shore leave is in a freed capital: until there's one to put in at, a port day's crew stay aboard (docs/life.md, "Watches and ports").
  const [systems, setSystems] = useState<readonly System[]>()
  useEffect(() => { void systemsOf(library).then(setSystems, () => {}) }, [library])
  const [lent, setLent] = useState(''), [why, say] = useState(''), [told, setTold] = useState<{ id: string; kind: ShipLine }>()
  const life = state<LifeState>('life')!
  const ship = state<Ship>('ship')!
  const { parts } = calendarOf('cyberpunk')
  const week = weekOf(life)
  const [day, select] = useState(life.day)
  const [relieve, pick] = useState('')
  const today = day === life.day
  const canTrade = today && life.part === 'first' && ship.exchange?.day !== life.day && !life.fair
  const party = Object.keys(life.cast).filter(id => life.bonds[id]?.aboard)
  const duty = party.filter(id => onDuty(life, id, day, ship))
  const free = party.filter(id => !onDuty(life, id, day, ship))
  const story = state<StoryState>('story'), away = awayOf(state<Economy>('stores')), shore = shoreLeave(life, story, systems)
  const friends = Object.keys(life.bonds).filter(id => life.bonds[id]?.tier && !life.bonds[id]?.aboard)
  const name = (id: string) => person(id)?.name ?? 'Crew member'
  // The residents on the bill's day (docs/life.md, "Watches and ports"): at her post, resting from it, or at her own room's work.
  const residents = residentsOf(person)
  const residentOn = (r: { id: string; post: PostRoom }, on: number) => {
    const held = postOf(ship, r.id)
    if (held && on >= held[1].since) return working(held[1], on) ? POST_SAYS[held[0]].title : 'Resting'
    return POST_SAYS[r.post].title
  }
  function postTo(room: PostRoom, id: string | null) {
    const order: Order = { type: 'ship/post', room, id }
    send(order)
  }
  function exchange(cover: string) {
    const order: Order = { type: 'ship/exchange', exchange: { cover, relieved: relieve, day } }
    if (send(order).ok) pick('')
  }
  // On watch she can be lent a hand at her post: the one visit there, offered on her row (docs/life.md, "Watches and ports").
  function hand(id: string) {
    const before = bondOf(life, id).bar, line = lineFor(id, life, ship, state<Economy>('stores')), reply = send(handFor(life, id))
    if (!reply.ok) { say(reply.reason); setLent(''); return }
    say(''); setLent(handSays(name(id), bondOf(state<LifeState>('life')!, id).bar - before)); setTold(line && { id, kind: line })
  }
  function row(id: string) {
    const on = duty.includes(id)
    const where = location(life, id, ship, shore)
    const remote = where.area === CHANNEL
    const watching = on && today && life.part === 'first'
    const available = today && !watching && mayCallOn(life, 'cyberpunk', id)
    const lend = watching && !relieve && !remote && life.visitsLeft > 0 && !life.visited.includes(id) && !away.includes(id)
    const label = remote ? 'Call' : where.area === PORT ? 'Ashore' : titles[roomOf({ ...where, known: true, may: available }, ship.rooms, sent)]
    return <li key={id}>
      <button onClick={() => go(`life/her/${id}`)}>{name(id)}</button>
      {canTrade && !remote && !life.visited.includes(id) && (on || relieve) &&
        <button aria-pressed={id === relieve} onClick={() => on ? pick(relieve === id ? '' : id) : exchange(id)}>{on ? 'Relieve' : 'Cover'}</button>}
      {lend ? <button data-hand onClick={() => hand(id)}>Lend a hand</button>
        : canTrade && !remote && !life.visited.includes(id) && (on || relieve) ? null
        : available ? <button data-see onClick={() => go(`life/visit/${id}`)}>{label}</button>
        : today && <small>{watching ? parts.first : label}</small>}
    </li>
  }
  return <section className="cp-bill">
    <header><button onClick={() => go('home')}>Back</button>
      <h1>Watch bill</h1>
      <button onClick={() => go('life/calendar')}>Plans</button>
    </header>
    <nav aria-label="This week">{week.map(d => <button key={d.day} aria-pressed={d.day === day}
      onClick={() => { select(d.day); pick('') }}>
      {d.when}{d.port && <small>{d.port}</small>}{d.festival && <strong>{d.festival}</strong>}
    </button>)}</nav>
    <p role="status">{relieve ? `Who can cover ${name(relieve)}?` : lent || (today ? parts[life.part] : week.find(w => w.day === day)?.when)}</p>
    {why && <p role="alert">{why}</p>}
    {told && <ShipSays id={told.id} kind={told.kind} />}
    <section className="cp-rota">
      <div><h2>{parts.first} · {duty.length}</h2><ul>{duty.map(row)}</ul></div>
      <div><h2>{parts.second} · {free.length}</h2><ul>{free.map(row)}</ul></div>
      <div><h2>Channel · {friends.length}</h2><ul>{friends.map(row)}</ul></div>
      <div><h2>Residents · {residents.length}</h2><ul>{residents.map(r => <li key={r.id}><span>{residentName(r)}</span><small>{residentOn(r, day)}</small></li>)}</ul></div>
    </section>
    <section className="cp-posts" aria-label="Posts">
      <h2>Posts</h2>
      <p>One of the crew or a resident a room, on {parts.first}: three days at her post, then a day’s rest. A resident never goes out on a cutter.</p>
      <ul>{POST_ROOMS.filter(room => postable(ship, story, room)).map(room => {
        const post = ship.posts?.[room], off = post && resting(post, life.day)
        return <li key={room}>
          <label>{POST_SAYS[room].title}<small>{POST_SAYS[room].gives}</small>
            <select value={post?.id ?? ''} onChange={e => postTo(room, e.target.value || null)}>
              <option value="">Nobody</option>
              {party.filter(id => !away.includes(id)).map(id => <option key={id} value={id}>{name(id)}</option>)}
              {residentsOf(person).map(r => <option key={r.id} value={r.id}>{residentName(r)}</option>)}
            </select>
          </label>
          {post && <small>{off ? 'Resting today' : 'At her post'}</small>}
        </li>
      })}</ul>
    </section>
  </section>
}
