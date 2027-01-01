import { useGame } from '@luismlorenzana/uma-engine/react'
import { hasPlayed, type Party, type StoryState } from '@luismlorenzana/uma-engine'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { CONTINUES, intro, partiesOf, resume, routeFor, type Entry, type Route } from './chapters'
import './chapters.css'
import { canSee, contact, handFor, handSays } from './ship/watch'
import { bondOf, type LifeState } from '@luismlorenzana/uma-life'
import { systemsOf, type Ship } from './ship/ship'
import { showing } from './ship/whereabouts'
import type { Economy } from './ship/economy'
import { lineFor, type ShipLine } from './ship/lines'
import { ShipSays } from './ship/ShipSays'
import './ship/watches.css'
import { VisitDate } from './Dates'
import { logOf } from './homeLife'
import type { RpgCommand, RpgState } from '@cyber/rules/battle'

function useReading() {
  const { session, go, state } = useGame()
  const story = state<StoryState>('story')
  const active = useRef(false)
  const [problem, say] = useState('')
  async function play({ scene, heroine }: Entry) {
    if (active.current) return
    active.current = true
    try {
      const reply = await session.play(scene, heroine)
      if (reply.ok) go('scene')
      else say(reply.reason)
    } catch {
      say('Chapter unavailable. Try again.')
    } finally { active.current = false }
  }
  return { story, play, problem }
}

/** A scene comes back to the day. A half-finished chapter goes straight to its next piece, even after a reload. */
export function withChapters(Day: ComponentType) {
  return function Campaign() {
    const { library, path, person, go, state } = useGame()
    // Life's screens, all drawn inside this one, place the crew as the ship has them now (`whereabouts.ts`). It's read as this draws, so
    // what's inside sees this save, not the last.
    showing(state)
    const { story, play, problem } = useReading()
    const page = path.startsWith('life/her/') ? path.split('/')[2] : undefined
    const home = path === 'home' || path === 'life'
    const opening = page && story && intro(story, page)
    const last = story?.played.at(-1)
    const underway = home && !!last && !story?.run && (/^(story\/first-day\/|heroine\/[^/]+\/opening-1$)/.test(last.scene) || CONTINUES.test(last.scene))
    const [settled, settle] = useState<StoryState>()
    useEffect(() => {
      if (!story || !underway || settled === story) return
      let live = true
      void resume(library, story).then(next => {
        if (!live) return
        if (next) void play(next)
        else settle(story)
      }, () => { if (live) settle(story) })
      return () => { live = false }
    }, [library, story, underway, settled])
    // The ship's shore leave reads the systems, so they're read as the day opens, even straight into a visit after a reload.
    useEffect(() => { void systemsOf(library).catch(() => {}) }, [library])
    if (underway && settled !== story && !problem) return <div className="ue-wait" role="status"><i /></div>
    const caller = path.startsWith('life/visit/') ? path.split('/')[2] : undefined
    const life = state<LifeState>('life')
    if (caller && life?.cast[caller]) {
      const unseen = !contact(life, caller, story)
      if (unseen || !canSee(life, caller, state<Ship>('ship'))) return <OnWatch key={caller} id={caller} unseen={unseen} />
    }
    return <>
      <Day />
      {caller && life && <VisitDate key={caller} heroine={caller} life={life} />}
      {caller && life && <ShipSays key={`says-${caller}`} id={caller} kind={lineFor(caller, life, state<Ship>('ship'), state<Economy>('stores'))} />}
      {page && person(page)?.party && <div className="cp-open">
        <button className="ue-button" data-main data-chapter={opening ? 'solo' : 'party'}
          onClick={() => opening ? void play({ scene: opening, heroine: page }) : go(`chapters/${person(page)?.party}`)}>
          {opening ? 'Play chapter' : 'Party chapters'}
        </button>
        {life && story && logOf(life, story, page) && <button className="ue-button" data-home
          onClick={() => go(`quarters/${page}`)}>Shared quarters</button>}
      </div>}
      {problem && <p role="alert" className="cp-fault">{problem}</p>}
    </>
  }
}

/** Someone you can't sit down with: not yet reachable, so her page; or on watch, where the one visit is a hand at her post (docs/life.md,
 * "Watches and ports"). */
function OnWatch({ id, unseen }: { id: string; unseen: boolean }) {
  const { person, go, send, state } = useGame()
  const [done, setDone] = useState(''), [why, say] = useState(''), [kind, setKind] = useState<ShipLine>()
  const name = person(id)?.name ?? 'Crew member'
  function hand() {
    const life = state<LifeState>('life')!, before = bondOf(life, id).bar
    // The Workshop's hand, on a day the parts mend the wear: her line about the ship (docs/ship.md, "The ship's stores").
    const line = lineFor(id, life, state<Ship>('ship'), state<Economy>('stores'))
    const reply = send(handFor(life, id))
    if (!reply.ok) { say(reply.reason); return }
    setDone(handSays(name, bondOf(state<LifeState>('life')!, id).bar - before))
    setKind(line)
  }
  return <div className="cp-call-door">
    <h1>{name}</h1>
    {unseen ? <button className="ue-button" data-main onClick={() => go(`life/her/${id}`)}>Her page</button>
      : done ? <><p role="status" data-hand>{done}</p><ShipSays id={id} kind={kind} /></>
      : <><p>On watch</p><button className="ue-button" data-main data-hand onClick={hand}>Lend a hand</button></>}
    <button className="ue-button" onClick={() => go('home')}>{done ? 'Go on' : 'Back'}</button>
    {why && <p role="alert">{why}</p>}
  </div>
}

export default function Chapters() {
  const { library, person, path, go, state, send } = useGame()
  // The first fight's lesson never plays twice; asked for here, the next opening teaches again (docs/rpg/definition.md §5).
  const rpg = state<RpgState>('rpg'), lesson = (on: boolean) => { const c: RpgCommand = { type: 'rpg/lesson', on }; send(c) }
  const { story, play, problem } = useReading()
  const [parties, setParties] = useState<Party[]>()
  const [routes, setRoutes] = useState<Route[]>()
  const [failed, fail] = useState(false)
  const n = Number(path.split('/')[1])
  const party = parties?.find(p => p.number === n)
  const first = story?.played.find(p => p.heroine)?.heroine
  const current = first && person(first)?.party
  useEffect(() => {
    let live = true
    void partiesOf(library).then(rows => { if (live) setParties(rows) }, () => { if (live) fail(true) })
    return () => { live = false }
  }, [library])
  useEffect(() => {
    let live = true
    setRoutes(undefined)
    if (party && story) void routeFor(library, story, party).then(rows => { if (live) setRoutes(rows) }, () => { if (live) fail(true) })
    return () => { live = false }
  }, [library, party, story])
  if (!story) return null
  const title = (p: Party) => p.name ?? `Party ${p.number}`
  const order = (p: Party) => p.number === current ? 0 : p.number
  const other = parties?.find(p => p.number === party?.sister)
  return <section className="cp-chapters">
    <header>
      <button className="ue-button" onClick={() => go(party ? 'chapters' : 'home')}>Back</button>
      <h1>{party ? title(party) : 'Chapters'}</h1>
      {other && <button className="ue-button" onClick={() => go(`chapters/${other.number}`)}>{title(other)}</button>}
    </header>
    {(problem || failed) && <p role="alert">{problem || 'Couldn’t load the chapters. Try again.'}</p>}
    {!parties && !failed && <div className="ue-wait"><i /></div>}
    {parties?.length === 0 && <p>No parties yet.</p>}
    {!party && !!rpg?.won['last-lift'] && <button className="ue-button" data-lesson aria-pressed={!!rpg.lesson} onClick={() => lesson(!rpg.lesson)}>Show the first fight’s lesson<small>{rpg.lesson ? 'On: the next opening teaches' : 'Off'}</small></button>}
    {!party ? <div className="cp-parties">{parties?.slice().sort((a, b) => order(a) - order(b)).map(p =>
      <button key={p.number} data-party={p.number} onClick={() => go(`chapters/${p.number}`)}>{title(p)}
        <small>{p.members.filter(id => !intro(story, id)).length} / {p.members.length}</small>
      </button>)}</div> :
      <div className="cp-route">
        <div>{party.members.map(id => {
          const next = intro(story, id)
          return <button key={id} data-solo={!!next} data-page={`life/her/${id}`} onClick={() => next ? void play({ scene: next, heroine: id }) : go(`life/her/${id}`)}>
            {person(id)?.name}<small>{next ? hasPlayed(story, `heroine/${id}/opening-1`) ? 'Continue' : 'Start' : 'Her page'}</small>
          </button>
        })}</div>
        <div>{routes?.map((r, i) => <button key={i} data-step={i} disabled={!r.next} onClick={() => r.next && void play(r.next)}>
          {r.title}<small>{r.done ? 'Done' : r.next ? 'Play' : r.needs}</small>
        </button>)}</div>
      </div>}
  </section>
}
