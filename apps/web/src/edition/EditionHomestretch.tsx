import { editionBoardedPairCount, editionBoardingStatus, editionReady, editionRooms, editionRoster, EDITION_HABITATS, POSTS, ROLE_NAME, STATION_MODULES,
  type EditionChapterPlan, type EditionHabitat, type EditionParty, type EditionResident, type EditionRoom } from '@cyber/domain'
import { useState, type FormEvent } from 'react'
import { scenePlaceName } from '../story/ScenePlayer'
import type { LoadedEdition } from './load'
import EditionEngineering from './EditionEngineering'
import { editionChapterAvailable, type EditionProgress } from './progress'

const PAGE_SIZE = 8
const roomLabel = (room: EditionRoom | undefined) => room?.label ?? 'Awaiting a room'
export const editionPartyTitle = (party: EditionParty) => party.name ?? `Party ${party.number}`
export const editionInitials = (name: string) => name.split(/\s+/).map(word => word[0]).join('').slice(0, 2)

interface ListedResident extends EditionResident { room?: EditionRoom }

export default function EditionHomestretch({ loaded, progress, notice, storageUnavailable, opening, close, select, move, updateEngineering, resumeBoarding }: {
  loaded: LoadedEdition
  progress: EditionProgress
  notice: string
  storageUnavailable: boolean
  opening: boolean
  close: () => void
  select: (seat: string) => void
  move: (seat: string, room: string) => boolean
  updateEngineering: (room?: EditionHabitat) => void
  resumeBoarding: (plan: EditionChapterPlan) => void
}) {
  const [view, setView] = useState<'roster' | 'quarters' | 'engineering'>('roster')
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState<number>()
  const [rosterFocus, setRosterFocus] = useState<string>()
  const quarterView = view === 'quarters'
  const { catalog } = loaded
  const rooms = editionRooms(progress.housing)
  const byRoom = new Map(rooms.map(room => [room.id, room]))
  const roster = editionRoster(catalog, progress.completed, progress.flags).map(row => ({
    ...row, room: byRoom.get(progress.housing.assignments[row.seat.id] ?? ''),
  }))
  const aboard = roster.filter(row => row.boarding === 'aboard')
  const occupied = new Set(aboard.flatMap(row => row.room?.id ?? []))
  const cabins = rooms.filter(room => room.module !== 'reserve')
  const vacancies = cabins.filter(room => !occupied.has(room.id))
  const reserveUsed = aboard.filter(row => row.room?.module === 'reserve').length
  const reserveTotal = rooms.length - cabins.length
  const waiting = aboard.filter(row => !row.room).length
  const expansion = EDITION_HABITATS.find(module => !progress.housing.installed.includes(module))
  const nextHabitat = expansion ? STATION_MODULES[expansion] : undefined
  const query = search.trim().toLocaleLowerCase()
  const visible = (quarterView ? aboard : roster).filter(row => {
    if (filter === 'aboard' && row.boarding !== 'aboard') return false
    if (filter === 'ashore' && row.boarding === 'aboard') return false
    return [row.seat.name, editionPartyTitle(row.party), `Party ${row.party.number}`, scenePlaceName(row.party.system),
      row.boarding === 'aboard' ? roomLabel(row.room) : 'Not yet aboard'].some(value => value.toLocaleLowerCase().includes(query))
  })
  const selection = quarterView ? progress.resident : rosterFocus ?? progress.resident
  const focusedIndex = visible.findIndex(row => row.seat.id === selection)
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const currentPage = Math.min(pageCount - 1, page ?? Math.floor(Math.max(0, focusedIndex) / PAGE_SIZE))
  const displayed = visible.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)
  const focus = displayed.find(row => row.seat.id === selection) ?? displayed[0]
  const repairs = catalog.pairs.filter(pair => editionBoardingStatus(pair, progress.completed, progress.flags) === 'partial')
  const plans = new Map(catalog.chapters.map(plan => [plan.id, plan]))

  function switchView(next: typeof view) {
    setView(next)
    setFilter('all')
    setSearch('')
    setPage(undefined)
  }

  return <main className="edition-panel">
    <header className="edition-header">
      <div><h1>Homestretch</h1><p><strong>{aboard.length} of {roster.length}</strong> aboard</p></div>
      <button type="button" onClick={close}>Back to parties</button>
    </header>
    {notice && <p role="alert">{notice}</p>}
    {storageUnavailable && <p role="status">Device storage is unavailable. Progress stays in this session.</p>}
    {aboard.length === 0 && <p>Finish Act I with both sister parties, then board together to bring residents aboard.</p>}
    {repairs.length > 0 && <section className="edition-repairs" aria-label="Incomplete boarding">
      <h2>Incomplete boarding</h2>
      {repairs.map(pair => {
        const chapter = plans.get(pair.aboard)
        const ready = chapter && editionChapterAvailable(loaded, progress, chapter) &&
          editionReady(chapter, catalog, progress.completed, progress.flags)
        return <div key={pair.id}><button type="button" disabled={!ready || opening}
          onClick={() => { if (chapter) resumeBoarding(chapter) }}>Resume boarding · Parties {pair.parties.join(' and ')}</button>
          {!ready && <span>{chapter && !editionChapterAvailable(loaded, progress, chapter) ? ' · Awaiting Story' : ' · Finish both Act I routes'}</span>}
        </div>
      })}
    </section>}
    <nav className="edition-nav" aria-label="Homestretch rooms">
      <button type="button" aria-pressed={view === 'roster'} onClick={() => switchView('roster')}>Roster</button>
      <button type="button" aria-pressed={quarterView} onClick={() => switchView('quarters')}>Quarters</button>
      <button type="button" aria-pressed={view === 'engineering'} onClick={() => switchView('engineering')}>Engineering</button>
    </nav>
    {view === 'engineering' ? <EditionEngineering engineering={progress.engineering} boardedPairs={editionBoardedPairCount(roster)}
      capacity={cabins.length} waiting={waiting} update={updateEngineering} /> : <>
    {quarterView && <section className="edition-housing" aria-label="Housing capacity">
      <dl>
        <div><dt>Private cabins</dt><dd>{cabins.length - vacancies.length} / {cabins.length} occupied · {vacancies.length} vacant</dd></div>
        <div><dt>Reserve berths</dt><dd>{reserveUsed} / {reserveTotal} occupied</dd></div>
        <div><dt>Awaiting a room</dt><dd>{waiting}</dd></div>
      </dl>
      {vacancies.length === 0 && nextHabitat && <div className="edition-housing-expansion">
        <p>{nextHabitat.label} adds {nextHabitat.berths} private cabins.</p>
        <button type="button" onClick={() => switchView('engineering')}>Open Engineering</button>
      </div>}
    </section>}
    <div className="edition-station-grid">
      <section aria-label={quarterView ? 'Resident directory' : 'Roster directory'}>
        <h2>{quarterView ? 'Residents' : 'Crew roster'}</h2>
        <div className="edition-search">
          <label className="edition-field">{quarterView ? 'Find a resident' : 'Find a crew member'}
            <input type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(0) }} />
          </label>
          {!quarterView && <label className="edition-field"><span>Roster status</span>
            <select aria-label="Roster status" value={filter} onChange={event => { setFilter(event.target.value); setPage(0) }}>
              <option value="all">All crew</option><option value="aboard">Aboard</option><option value="ashore">Not yet aboard</option>
            </select>
          </label>}
        </div>
        {displayed.length === 0 && <p>{quarterView && aboard.length === 0 ? 'No residents aboard yet.' : 'No matches.'}</p>}
        <ul className="edition-crew-list">
          {displayed.map(row => <li key={row.seat.id}>
            <button type="button" aria-pressed={focus?.seat.id === row.seat.id} onClick={() => {
              if (!quarterView) setRosterFocus(row.seat.id)
              if (row.boarding === 'aboard') select(row.seat.id)
            }}>
              <strong>{row.seat.name}</strong>
              <span>{editionPartyTitle(row.party)} · {quarterView ? roomLabel(row.room) : row.boarding === 'aboard' ? 'Aboard' : 'Not yet aboard'}</span>
            </button>
          </li>)}
        </ul>
        {visible.length > PAGE_SIZE && <nav className="edition-paging" aria-label="Roster pages">
          <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous page</button>
          <span aria-live="polite">{currentPage + 1} of {pageCount}</span>
          <button type="button" disabled={currentPage + 1 === pageCount} onClick={() => setPage(currentPage + 1)}>Next page</button>
        </nav>}
      </section>
      {focus && <ResidentProfile key={focus.seat.id} row={focus} loaded={loaded} progress={progress}
        vacancies={vacancies} quarterView={quarterView} move={move} />}
    </div></>}
  </main>
}

function ResidentProfile({ row, loaded, progress, vacancies, quarterView, move }: {
  row: ListedResident
  loaded: LoadedEdition
  progress: EditionProgress
  vacancies: readonly EditionRoom[]
  quarterView: boolean
  move: (seat: string, room: string) => boolean
}) {
  const [destination, setDestination] = useState('')
  const [message, setMessage] = useState('')
  const { seat, party } = row
  const ship = loaded.catalog.chapters.find(chapter => chapter.kind === 'ship' && chapter.party === party.number)
  const bond = loaded.catalog.chapters.find(chapter => chapter.kind === 'bond' && chapter.party === party.number && chapter.member === seat.id)
  const canMove = vacancies.some(room => room.id === destination)
  const status = (chapter: EditionChapterPlan) => progress.completed.includes(chapter.id) ? 'Complete'
    : !loaded.story.chapters[chapter.id] ? 'Awaiting Story' : 'Part of Act II'

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!canMove) return
    const room = vacancies.find(option => option.id === destination)
    setMessage(move(seat.id, destination) ? `Assigned ${room?.label}.` : 'That cabin is no longer available.')
    setDestination('')
  }

  return <section className="edition-resident" aria-label={quarterView ? 'Resident profile' : 'Crew profile'}>
    <span className="edition-portrait" aria-hidden="true">{editionInitials(seat.name)}</span>
    <h2>{seat.name}</h2>
    <p>{editionPartyTitle(party)} · {scenePlaceName(party.system)}{seat.id === party.leader ? ' · Leader star' : ''}</p>
    <dl>
      <div><dt>Combat role</dt><dd>{ROLE_NAME[seat.role]}</dd></div>
      <div><dt>Ship job</dt><dd>{POSTS[seat.job].name}</dd></div>
      <div><dt>Quarters</dt><dd>{row.boarding === 'aboard' ? roomLabel(row.room) : 'Not yet aboard'}</dd></div>
      {ship && <div><dt>First Days Aboard</dt><dd>{status(ship)}</dd></div>}
      {bond && <div><dt>Meet the Captain</dt><dd>{status(bond)}</dd></div>}
    </dl>
    {quarterView && vacancies.length > 0 && <form onSubmit={submit} className="edition-cabin-move">
      <label className="edition-field">Vacant private cabin<select aria-label="Vacant private cabin" value={canMove ? destination : ''}
        onChange={event => { setDestination(event.target.value); setMessage('') }}>
        <option value="">Choose a cabin</option>
        {vacancies.map(room => <option key={room.id} value={room.id}>{room.label}</option>)}
      </select></label>
      <button type="submit" className="edition-primary" disabled={!canMove}>Confirm cabin move</button>
    </form>}
    {quarterView && vacancies.length === 0 && <p>No private cabins vacant.</p>}
    {message && <p role="status">{message}</p>}
  </section>
}
