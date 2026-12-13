import { editionEligiblePairs, editionReady, editionStores, EDITION_LABELS, EDITION_SHARED_CUTTER, stationDate, type EditionChapterPlan } from '@cyber/domain'
import { useState } from 'react'
import { scenePlaceName } from '../story/ScenePlayer'
import { editionCommissionReady, editionCutter } from './fleet'
import type { LoadedEdition } from './load'
import { editionChapterAvailable, editionVisitBlock, editionVisitKind, type EditionProgress } from './progress'

const acts = ['II', 'III', 'IV'] as const
const PAGE = 12
const scopeLabel = { II: 'Homestretch and capitals', III: 'Expeditions', IV: 'Finale' }

export default function EditionOperations({ loaded, progress, busy, notice, open, goHome, commission, advance, transfer, bookVisit, region, changeRegion, act, changeAct, fleet, changeFleet }: {
  loaded: LoadedEdition
  progress: EditionProgress
  busy: boolean
  notice: string
  open: (plan: EditionChapterPlan, pair?: string) => void
  goHome: () => void
  commission: (pair: string) => void
  advance: () => void
  transfer: (id: string, item: 'fuel' | 'provisions', direction: 1 | -1) => void
  bookVisit: (plan: EditionChapterPlan) => void
  region: string
  changeRegion: (value: string) => void
  act: (typeof acts)[number]
  changeAct: (value: (typeof acts)[number]) => void
  fleet: boolean
  changeFleet: (value: boolean) => void
}) {
  const { catalog } = loaded
  const [filter, setFilter] = useState('ready')
  const [lane, setLane] = useState('campaign')
  const [page, setPage] = useState(0)
  const [cargo, setCargo] = useState(EDITION_SHARED_CUTTER)
  const [choices, setChoices] = useState<Record<string, string>>({})
  const systems = [...new Set(catalog.parties.map(party => party.system))]
  const date = stationDate(progress.engineering.absoluteWatch)
  const finished = new Set(progress.completed)
  const stores = editionStores(progress.engineering)
  const hold = editionCutter(progress, cargo)
  const loading = hold && hold.commissioned <= progress.engineering.absoluteWatch &&
    !Object.values(progress.runs).some(run => run.bridge?.input && run.bridge.vessel === cargo)
  const chapterById = new Map(catalog.chapters.map(plan => [plan.id, plan]))
  const titleOf = (plan: EditionChapterPlan) => {
    const title = EDITION_LABELS[plan.kind]
    const ownParty = catalog.parties.find(party => party.number === plan.party)
    const member = ownParty?.seats.find(seat => seat.id === plan.member)
    if (member) return title + ' · ' + member.name
    if (ownParty) return title + ' · Party ' + ownParty.number
    const pair = catalog.pairs.find(row => row.id === plan.pair)
    return title + (pair ? ' · Parties ' + pair.parties.join(' and ') :
      plan.kind === 'capital-op' || plan.kind === 'capital-settle' || plan.kind === 'node' ? ' · ' + scenePlaceName(plan.world) : '')
  }
  const rows = catalog.chapters.filter(plan => plan.act === act && (region === 'all' || catalog.parties.some(party => party.system === region &&
    (party.number === plan.party || party.pair === plan.pair || (!plan.pair && !plan.party && party.world === plan.world)))))
    .map(plan => {
      const exists = editionChapterAvailable(loaded, progress, plan)
      const missing = plan.needs.filter(id => !finished.has(id))
      const pair = (plan.cast === 'any' && plan.battles > 0) || plan.kind === 'crossing'
      const candidates = pair ? editionEligiblePairs(catalog, plan, progress.completed, progress.flags) : []
      const travel = plan.kind === 'reach' && plan.pair ? editionCutter(progress, plan.pair) : undefined
      const needsCutter = plan.kind === 'reach' && (!travel || travel.commissioned > progress.engineering.absoluteWatch)
      const visit = editionVisitKind(plan)
      const visitBlock = visit && exists ? editionVisitBlock(progress, catalog, plan) : ''
      const bookable = visit && exists && editionReady(plan, catalog, progress.completed, progress.flags)
        && !progress.runs[plan.id] && !editionVisitBlock(progress, catalog, plan, true)
      const done = finished.has(plan.id)
      const ready = !done && exists && !visitBlock && !needsCutter && (!pair || candidates.length > 0) &&
        editionReady(plan, catalog, progress.completed, progress.flags)
      const reason = done ? 'Complete' : ready ? progress.runs[plan.id] ? 'Resume' : 'Ready' : !exists ? 'Awaiting Story' :
        missing.length ? `${missing.length} remaining · ${chapterById.has(missing[0]!) ? titleOf(chapterById.get(missing[0]!)!) : 'Previous chapter'}` :
        visitBlock || (needsCutter ? 'Commission the sister pair’s cutter in Fleet' :
        pair && !candidates.length ? 'Finish both ship chapters for a boarded sister pair' : 'Finish boarding both parties')
      return { plan, ready, candidates, reason, done, bookable }
    })
  const visible = rows.filter(row => {
    const crew = ['ship', 'bond', 'night', 'shared'].includes(row.plan.kind)
    return (act !== 'II' || lane === 'all' || crew === (lane === 'crew')) &&
      (filter === 'all' || (filter === 'complete' ? row.done : row.ready || row.bookable))
  })
  const last = Math.max(0, Math.ceil(visible.length / PAGE) - 1)
  const current = Math.min(page, last)
  const settlements = catalog.chapters.filter(plan => plan.kind === 'capital-settle' && finished.has(plan.id)).length
  const returns = catalog.chapters.filter(plan => plan.kind === 'homecoming' && finished.has(plan.id)).length

  return <main className="edition-panel">
    <header className="edition-header">
      <div><h1>Operations</h1><p>{date.month} {date.day} · {date.phase} {date.hour} · {settlements}/5 capitals · {returns}/25 homecomings</p></div>
      <nav className="edition-nav"><button onClick={goHome}>Homestretch</button><button aria-pressed={fleet} onClick={() => changeFleet(!fleet)}>Fleet</button></nav>
    </header>
    {notice && <p role="alert">{notice}</p>}
    {fleet ? <section aria-label="Cutter fleet">
      <h2>Cutter fleet</h2><p>Two commissioning berths. The yard takes one watch when powered and two at the baseline.</p>
      <button onClick={advance} disabled={!catalog.pairs.some(pair => finished.has(pair.aboard))}>Advance watch</button>
      <section className="edition-housing" aria-label="Cargo transfers">
        <h3>Load a cutter</h3>
        <label className="edition-field">Cargo vessel
          <select value={cargo} onChange={event => setCargo(event.target.value)}>
            <option value={EDITION_SHARED_CUTTER}>Shared cutter</option>
            {catalog.pairs.filter(pair => editionCutter(progress, pair.id)).map(pair => <option value={pair.id} key={pair.id}>
              Parties {pair.parties.join(' and ')} · {scenePlaceName(pair.system)}
            </option>)}
          </select>
        </label>
        {!loading && <p>Cargo transfer is available at the berth after commissioning or return.</p>}
        <div className="edition-nav">{(['fuel', 'provisions'] as const).map(item => <section key={item}>
          <p>{stores[item]} {item} at Homestretch · {hold?.[item] ?? 0} / 12 aboard</p>
          <button disabled={!loading || stores[item] === 0 || hold![item] >= 12} onClick={() => transfer(cargo, item, 1)}>Load 1 {item}</button>{' '}
          <button disabled={!loading || hold![item] === 0 || stores[item] >= 99} onClick={() => transfer(cargo, item, -1)}>Unload 1 {item}</button>
        </section>)}</div>
      </section>
      <div className="edition-construction-projects">{catalog.pairs.filter(pair => region === 'all' || pair.system === region).map(pair => {
        const cutter = editionCutter(progress, pair.id)
        const remaining = cutter ? Math.max(0, cutter.commissioned - progress.engineering.absoluteWatch) : undefined
        const available = editionCommissionReady(progress, catalog, pair.id)
        return <section key={pair.id}><h3>Parties {pair.parties.join(' and ')} · {scenePlaceName(pair.system)}</h3>
          {cutter ? <p>{remaining ? `Ready in ${remaining} watches` : `Ready · hull ${cutter.integrity} · fuel ${cutter.fuel} · provisions ${cutter.provisions}`}</p> :
            <button disabled={!available} onClick={() => commission(pair.id)}>Commission cutter</button>}
          {!cutter && !available && <p>Finish the reveal and both ship chapters, then check for a free yard berth.</p>}
        </section>
      })}</div>
    </section> : <>
      <nav className="edition-nav" aria-label="Campaign act">{acts.map(value => <button key={value} aria-pressed={act === value}
        onClick={() => { changeAct(value); setPage(0) }}>Act {value}</button>)}</nav>
      <h2>{scopeLabel[act]}</h2>
      <div className="edition-picker">
        <div className="edition-field"><label htmlFor="edition-operations-region">System</label>
          <select id="edition-operations-region" value={region} onChange={event => { changeRegion(event.target.value); setPage(0) }}>
            <option value="all">All systems</option>{systems.map(system => <option key={system} value={system}>{scenePlaceName(system)}</option>)}
          </select>
        </div>
        {act === 'II' && <div className="edition-field"><label htmlFor="edition-operation-lane">Route</label>
          <select id="edition-operation-lane" value={lane} onChange={event => { setLane(event.target.value); setPage(0) }}>
            <option value="campaign">Capital campaign</option><option value="crew">Aboard and relationships</option><option value="all">All routes</option>
          </select>
        </div>}
        <div className="edition-field"><label htmlFor="edition-operation-status">Status</label>
          <select id="edition-operation-status" value={filter} onChange={event => { setFilter(event.target.value); setPage(0) }}>
            <option value="ready">Ready or in progress</option><option value="all">All chapters</option><option value="complete">Complete</option>
          </select>
        </div>
      </div>
      <section className="edition-crew-list" aria-label="Chapters">{visible.slice(current * PAGE, (current + 1) * PAGE).map(({ plan, ready, candidates, reason, bookable }) => {
        const selected = progress.runs[plan.id]?.pair ?? choices[plan.id] ?? candidates[0]?.id
        return <div key={plan.id} className="edition-operation-row">
          <button type="button" className="edition-chapter" disabled={!ready || busy} onClick={() => open(plan, selected)}>
            <strong>{titleOf(plan)}</strong><span>{reason}</span>
          </button>
          {bookable && <button type="button" disabled={progress.appointments?.[plan.id] !== undefined} onClick={() => bookVisit(plan)}>
            {progress.appointments?.[plan.id] !== undefined ? 'Night booked' : 'Book night'}
          </button>}
          {ready && candidates.length > 0 && !progress.runs[plan.id] && <label className="edition-field" htmlFor={`${plan.id}-crew`}>Deploy sister pair
            <select id={`${plan.id}-crew`} value={selected} onChange={event => setChoices({ ...choices, [plan.id]: event.target.value })}>
              {candidates.map(pair => <option key={pair.id} value={pair.id}>Parties {pair.parties.join(' and ')} · {scenePlaceName(pair.system)}</option>)}
            </select>
          </label>}
        </div>
      })}</section>
      {!visible.length && <p>No chapters match this view. Use All chapters to see the requirements.</p>}
      {last > 0 && <nav className="edition-paging"><button disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
        <span>Page {current + 1} of {last + 1}</span><button disabled={current === last} onClick={() => setPage(current + 1)}>Next</button></nav>}
    </>}
  </main>
}
