import { editionEligiblePairs, editionStores, EDITION_LABELS, EDITION_SHARED_CUTTER, stationDate, type EditionChapterPlan } from '@cyber/domain'
import { useState, type ReactNode } from 'react'
import { scenePlaceName } from '../story/ScenePlayer'
import { editionCommissionReady, editionCutter } from './fleet'
import { editionPassageChapterBlock, editionVoyageAway } from './expeditions'
import EditionVoyage from './EditionVoyage'
import EditionPrismSign from './EditionPrismSign'
import { editionRepairQuote, repairEditionCutter } from './ports'
import type { LoadedEdition } from './load'
import { editionChapterBlock, editionHasVisitBooking, editionVisitBlock, editionVisitContacts, editionVisitKind, type EditionProgress } from './progress'

const acts = ['II', 'III', 'IV'] as const
const PAGE = 12
const scopeLabel = { II: 'Homestretch and capitals', III: 'Expeditions', IV: 'Finale' }

export default function EditionOperations({ loaded, progress, busy, notice, open, goHome, commission, advance, transfer, bookVisit, region, changeRegion, act, changeAct, fleet, changeFleet, update, navigation }: {
  loaded: LoadedEdition
  navigation?: ReactNode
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
  update: (change: (value: EditionProgress) => EditionProgress) => void
}) {
  const { catalog } = loaded
  const [filter, setFilter] = useState('ready')
  const [lane, setLane] = useState('campaign')
  const [page, setPage] = useState(0)
  const [cargo, setCargo] = useState(EDITION_SHARED_CUTTER)
  const [itinerary, setItinerary] = useState<string>()
  const [choices, setChoices] = useState<Record<string, string>>({})
  const systems = [...new Set(catalog.parties.map(party => party.system))]
  const date = stationDate(progress.engineering.absoluteWatch)
  const finished = new Set(progress.completed)
  const stores = editionStores(progress.engineering)
  const hold = editionCutter(progress, cargo)
  const repair = editionRepairQuote(progress, catalog, cargo)
  const loading = hold && hold.commissioned <= progress.engineering.absoluteWatch && !editionVoyageAway(progress, cargo) &&
    !Object.values(progress.runs).some(run => run.bridge?.input && run.bridge.vessel === cargo)
  const titleOf = (plan: EditionChapterPlan) => {
    const title = EDITION_LABELS[plan.kind]
    const ownParty = catalog.parties.find(party => party.number === plan.party)
    if (plan.duet) {
      const names = plan.duet.members.map(id => catalog.parties.flatMap(party => party.seats).find(seat => seat.id === id)?.name)
      return title + ' · ' + names.filter(Boolean).join(' and ')
    }
    const member = ownParty?.seats.find(seat => seat.id === plan.member)
    if (member) return title + ' · ' + member.name
    if (ownParty) return title + ' · Party ' + ownParty.number
    const pair = catalog.pairs.find(row => row.id === plan.pair)
    return title + (pair ? ' · Parties ' + pair.parties.join(' and ') :
      plan.kind === 'capital-op' || plan.kind === 'capital-settle' || plan.kind === 'node' ? ' · ' + scenePlaceName(plan.world) : '')
  }
  const visitContacts = act === 'II' ? editionVisitContacts(progress, catalog) : undefined
  const rows = catalog.chapters.filter(plan => plan.kind !== 'date' && plan.kind !== 'personal-ending' && plan.kind !== 'prism' && plan.act === act &&
    (plan.kind !== 'true-ending' || progress.runs[plan.id] || plan.needs.every(id => finished.has(id))) && (region === 'all' || catalog.parties.some(party => party.system === region &&
    (party.number === plan.party || party.pair === plan.pair ||
      plan.duet?.members.some(id => party.seats.some(seat => seat.id === id)) || (!plan.pair && !plan.party && !plan.duet && party.world === plan.world)))))
    .map(plan => {
      const storyBlock = editionChapterBlock(loaded, progress, plan)
      const pair = (plan.cast === 'any' && plan.battles > 0) || plan.kind === 'crossing'
      const candidates = pair ? editionEligiblePairs(catalog, plan, progress.completed, progress.flags).filter(entry => !editionVoyageAway(progress, entry.id)) : []
      const routeBlock = editionPassageChapterBlock(progress, catalog, plan)
      const visit = editionVisitKind(plan)
      const done = finished.has(plan.id)
      const storyReady = !storyBlock
      const visitBlock = visit && storyReady ? editionVisitBlock(progress, catalog, plan, false, visitContacts) : ''
      const bookable = visit && storyReady && !progress.runs[plan.id]
        && !editionVisitBlock(progress, catalog, plan, true, visitContacts)
      const travelReady = !done && storyReady && !!plan.pair && plan.act === 'III'
      const ready = !!progress.runs[plan.id] || !done && storyReady && !visitBlock && !routeBlock && (!pair || candidates.length > 0)
      const reason = ready ? progress.runs[plan.id] ? 'Resume' : 'Ready' :
        storyBlock || visitBlock || routeBlock || 'Choose a present sister pair with both ship chapters complete'
      return { plan, ready, candidates, reason, done, bookable, travelReady }
    })
  const paused = catalog.chapters.filter(plan => {
    const run = progress.runs[plan.id]
    return !!(run && (run.battle || run.bridge) && (plan.act === 'II' || plan.act === 'III' || plan.act === 'IV'))
  })
  const visible = rows.filter(row => {
    const crew = ['ship', 'bond', 'night', 'shared', 'duet'].includes(row.plan.kind)
    return (act !== 'II' || lane === 'all' || crew === (lane === 'crew')) &&
      (filter === 'all' || (filter === 'complete' ? row.done : row.ready || row.bookable || row.travelReady))
  })
  const last = Math.max(0, Math.ceil(visible.length / PAGE) - 1)
  const current = Math.min(page, last)
  const settlements = catalog.chapters.filter(plan => plan.kind === 'capital-settle' && finished.has(plan.id)).length
  const returns = catalog.chapters.filter(plan => plan.kind === 'homecoming' && finished.has(plan.id)).length

  return <main className="edition-panel">
    <header className="edition-header">
      <div><h1>Operations</h1><p>{progress.socialWatch === undefined ? date.month + ' ' + date.day + ' · ' + date.phase + ' ' + date.hour : 'Operations watch ' + (progress.engineering.absoluteWatch + 1)} · {settlements}/5 capitals · {returns}/{catalog.pairs.length} homecomings</p></div>
      <div className="edition-nav">{navigation && <button onClick={goHome}>Back</button>}
        {navigation ?? <button onClick={goHome}>Homestretch</button>}
        <button aria-pressed={fleet && !itinerary} onClick={() => { changeFleet(itinerary ? true : !fleet); setItinerary(undefined) }}>Fleet</button>
      </div>
    </header>
    {notice && <p role="alert">{notice}</p>}
    {!fleet && !itinerary && <EditionPrismSign loaded={loaded} progress={progress} side="deed" busy={busy} open={open} />}
    {paused.length > 0 && <section aria-label="Paused operations" className="edition-housing">
      <h2>Paused operations</h2>
      <div className="edition-nav">{paused.map(plan => <button key={plan.id} disabled={busy} onClick={() => open(plan)}>
        Resume {titleOf(plan)} · {progress.runs[plan.id]?.bridge ? 'Bridge' : 'Ground'}
      </button>)}</div>
    </section>}
    {itinerary ? <EditionVoyage key={itinerary} loaded={loaded} progress={progress} pair={itinerary} busy={busy} open={open} update={update}
      back={() => setItinerary(undefined)} /> : fleet ? <section aria-label="Cutter fleet">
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
      {repair && repair.gains > 0 && <div className="edition-nav">
        <button disabled={!!repair.block || repair.away} onClick={() => update(state => repairEditionCutter(state, catalog, cargo))}>Repair hull · +{repair.gains} · 1 provision and 1 watch</button>
        {repair.away ? <p>Use the expedition berth’s repair service from the itinerary.</p> : repair.block && <p>{repair.block}</p>}
      </div>}
      <div className="edition-construction-projects">{catalog.pairs.filter(pair => region === 'all' || pair.system === region).map(pair => {
        const cutter = editionCutter(progress, pair.id)
        const remaining = cutter ? Math.max(0, cutter.commissioned - progress.engineering.absoluteWatch) : undefined
        const available = editionCommissionReady(progress, catalog, pair.id)
        return <section key={pair.id}><h3>Parties {pair.parties.join(' and ')} · {scenePlaceName(pair.system)}</h3>
          {cutter ? <p>{remaining ? `Ready in ${remaining} watches` : `Ready · hull ${cutter.integrity} · fuel ${cutter.fuel} · provisions ${cutter.provisions}`}</p> :
            <button disabled={!available} onClick={() => commission(pair.id)}>Commission cutter</button>}
          {!cutter && !available && <p>Finish the reveal and both ship chapters, then check for a free yard berth.</p>}
          {cutter && <button onClick={() => setItinerary(pair.id)}>Open itinerary</button>}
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
      <section className="edition-crew-list" aria-label="Chapters">{visible.slice(current * PAGE, (current + 1) * PAGE).map(({ plan, ready, candidates, reason, bookable, travelReady }) => {
        const selected = progress.runs[plan.id]?.pair ?? choices[plan.id] ?? candidates[0]?.id
        return <div key={plan.id} className="edition-operation-row">
          <button type="button" className="edition-chapter" disabled={!ready || busy} onClick={() => open(plan, selected)}>
            <strong>{titleOf(plan)}</strong><span>{reason}</span>
          </button>
          {travelReady && <button onClick={() => setItinerary(plan.pair)}>Open itinerary</button>}
          {bookable && <button type="button" disabled={editionHasVisitBooking(progress, plan.id)} onClick={() => bookVisit(plan)}>
            {editionHasVisitBooking(progress, plan.id) ? 'Night booked' : 'Book night'}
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
