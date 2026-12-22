import type { Role } from '@cyber/battle'
import { cyberBaseActor, campaignLevel, CAMPAIGN_XP_THRESHOLDS, editionBoardedPairCount, editionBoardingStatus, EDITION_LABELS, editionRooms, editionRoster, editionStores, stationDate, GIFT_NAME, TOPIC_NAME, EDITION_HABITATS, POSTS, ROLE_NAME, ROLES, STATION_MODULES,
  type EditionChapterPlan, type EditionDuty, type EditionProject, type EditionParty, type EditionResident, type EditionRoom, type EditionServiceRoom, type EditionRecipe, type Rig } from '@cyber/domain'
import { useState, type FormEvent, type ReactNode } from 'react'
import { scenePlaceName } from '../story/ScenePlayer'
import type { LoadedEdition } from './load'
import EditionEngineering from './EditionEngineering'
import { editionCrewAtStation } from './fleet'
import EditionCalendar from './EditionCalendar'
import EditionEquipment from './EditionEquipment'
import EditionDecks from './EditionDecks'
import { SocialStage } from '../content/SocialStage'
import EditionWorkshop from './EditionWorkshop'
import { CyberBaseBust, CyberBaseWardrobe } from '../content/base-art'
import { EditionAvatar } from './looks'
import EditionNavigation from './EditionNavigation'
import EditionRelationshipBook from './EditionRelationshipBook'
import EditionPrismSign from './EditionPrismSign'
import { editionCanShortContact, editionChapterAvailable, editionChapterBlock, editionHasVisitBooking, editionNextRapport, editionNightOutcome, editionRapportRank, editionVisitBlock, editionVisitContacts, editionVisitKind, type EditionProgress } from './progress'

const PAGE_SIZE = 8
const roomLabel = (room: EditionRoom | undefined) => room?.label ?? 'Awaiting a room'
export const editionPartyTitle = (party: EditionParty) => party.name ?? `Party ${party.number}`
export const editionInitials = (name: string) => name.split(/\s+/).map(word => word[0]).join('').slice(0, 2)

interface ListedResident extends EditionResident { room?: EditionRoom }
export type EditionShipView = 'decks' | 'roster' | 'quarters' | 'engineering' | 'calendar' | 'navigation' | 'workshop' | 'crew-book'

export default function EditionHomestretch({ loaded, progress, notice, storageUnavailable, opening, close, select, openParty, move, updateEngineering, resumeBoarding, operations, chooseRole, setDuty, setPower, setAutoStaff, bookVisit, cancelVisit, shortContact, travel, fitRig, fabricate, cancelFabrication, portWork, view, setView, advanceCalendar, converse, replay, discardConversation, navigation, deckMap }: {
  loaded: LoadedEdition
  navigation?: ReactNode
  deckMap?: ReactNode
  progress: EditionProgress
  notice: string
  storageUnavailable: boolean
  opening: boolean
  close: () => void
  select: (seat: string) => void
  openParty: (party: number, seat: string) => void
  move: (seat: string, room: string) => boolean
  updateEngineering: (room?: EditionProject) => void
  setDuty: (room: EditionDuty, actor?: string) => void
  setPower: (room: EditionServiceRoom) => void
  setAutoStaff: (value: boolean) => void
  resumeBoarding: (plan: EditionChapterPlan, today?: boolean) => void
  operations: (region?: string, fleet?: boolean, act?: 'II' | 'III' | 'IV') => void
  travel: (world: string) => void
  portWork: (world: string) => void
  fitRig: (seat: string, role: Role, rig?: Rig) => void
  fabricate: (part: EditionRecipe) => void
  cancelFabrication: () => void
  chooseRole: (seat: string, role: Role) => void
  bookVisit: (plan: EditionChapterPlan, night?: number) => void
  cancelVisit: (id: string) => void
  shortContact: (id: string) => void
  view: EditionShipView
  setView: (view: EditionShipView) => void
  advanceCalendar: () => void
  discardConversation: (chapter: string) => void
  converse: (seat: string, chapter: string) => void
  replay: (memory: string) => void
}) {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState<number>()
  const [rosterFocus, setRosterFocus] = useState<string>()
  const quarterView = view === 'quarters'
  const bookView = view === 'crew-book'
  const separate = progress.socialWatch !== undefined
  const { catalog } = loaded
  const date = stationDate(progress.engineering.absoluteWatch)
  const stores = editionStores(progress.engineering)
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
  const selection = quarterView || bookView ? progress.resident : rosterFocus ?? progress.resident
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

  function rememberProfile() {
    if (navigation && focus && progress.resident !== focus.seat.id) select(focus.seat.id)
  }

  return <main className="edition-panel">
    <header className="edition-header">
      <div><h1>Homestretch</h1><p><strong>{aboard.length} of {roster.length}</strong> aboard · {separate ? 'Operations watch ' + (progress.engineering.absoluteWatch + 1) : date.month + ' ' + date.day + ' ' + date.hour}
        {' '}· {stores.fuel} fuel · {stores.provisions} provisions</p></div>
      {navigation ?? <nav className="edition-nav"><button type="button" onClick={() => operations()}>Operations</button><button type="button" onClick={close}>Back to parties</button></nav>}
    </header>
    {notice && <p role="alert">{notice}</p>}
    {storageUnavailable && <p role="status">Device storage is unavailable. Progress stays in this session.</p>}
    {aboard.length === 0 && <p>Finish Act I with both sister parties, then board together to bring residents aboard.</p>}
    {repairs.length > 0 && <section className="edition-repairs" aria-label="Incomplete boarding">
      <h2>Incomplete boarding</h2>
      {repairs.map(pair => {
        const chapter = plans.get(pair.aboard)
        const block = chapter ? editionChapterBlock(loaded, progress, chapter) : 'Awaiting Story'
        return <div key={pair.id}><button type="button" disabled={!!block || opening}
          onClick={() => { if (chapter) resumeBoarding(chapter) }}>Resume boarding · Parties {pair.parties.join(' and ')}</button>
          {block && <span> · {block}</span>}
        </div>
      })}
    </section>}
    <nav className="edition-nav" aria-label="Homestretch rooms">
      {!navigation && <button type="button" aria-pressed={view === 'decks'} onClick={() => switchView('decks')}>Decks</button>}
      <button type="button" aria-pressed={view === 'roster'} onClick={() => switchView('roster')}>Roster</button>
      {separate && !navigation && <button type="button" aria-pressed={bookView} onClick={() => switchView('crew-book')}>Crew Book</button>}
      <button type="button" aria-pressed={quarterView} onClick={() => switchView('quarters')}>Quarters</button>
      <button type="button" aria-pressed={view === 'engineering'} onClick={() => switchView('engineering')}>Engineering</button>
      <button type="button" aria-pressed={view === 'workshop'} onClick={() => switchView('workshop')}>Workshop</button>
      {!navigation && <button type="button" aria-pressed={view === 'calendar'} onClick={() => switchView('calendar')}>Calendar</button>}
      <button type="button" aria-pressed={view === 'navigation'} onClick={() => switchView('navigation')}>Navigation</button>
    </nav>
    {view === 'decks' && deckMap}
    {(view === 'decks' || view === 'navigation') && <SocialStage
      title={view === 'decks' ? 'Deck crew' : 'Port entrance'}
      scene={view === 'decks' ? 'ship-deck' : progress.anchor ?? loaded.catalog.parties[0]!.world}
      scope={loaded.manifestSha256 ? { lane: 'edition', release: loaded.release.release, manifestSha256: loaded.manifestSha256 } : undefined}
      people={editionCrewAtStation(progress, loaded.catalog).filter(({ seat }) => !Object.values(progress.engineering.duties ?? {}).includes(seat.id))
        .map(({ seat }) => ({ id: seat.id, name: seat.name }))}
      choose={actor => { switchView('crew-book'); select(actor) }} />}
    {view === 'decks' ? <EditionDecks progress={progress} occupied={cabins.length - vacancies.length} capacity={cabins.length}
      reserve={reserveUsed} waiting={waiting} room={switchView} operations={fleet => operations(undefined, fleet)} />
    : view === 'engineering' ? <EditionEngineering separate={separate} engineering={progress.engineering} boardedPairs={editionBoardedPairCount(roster)}
      capacity={cabins.length} waiting={waiting} update={updateEngineering} setDuty={setDuty} setPower={setPower} setAutoStaff={setAutoStaff}
      crew={editionCrewAtStation(progress, catalog).map(({ seat }) => ({ id: seat.id, name: seat.name }))} />
      : view === 'workshop' ? <EditionWorkshop progress={progress} present={editionCrewAtStation(progress, catalog).map(row => row.seat.id)}
        fabricate={fabricate} cancel={cancelFabrication} advance={() => updateEngineering()} />
      : view === 'calendar' ? <EditionCalendar loaded={loaded} progress={progress} busy={opening} advance={advanceCalendar} cancel={cancelVisit} book={bookVisit} open={resumeBoarding} converse={converse} discard={discardConversation} />
      : view === 'navigation' ? <EditionNavigation loaded={loaded} progress={progress} travel={travel} operations={operations} portWork={portWork} /> : <>
    {quarterView && <EditionPrismSign loaded={loaded} progress={progress} side="heart" busy={opening} open={resumeBoarding} />}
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
      <section aria-label={bookView ? 'Crew Book directory' : quarterView ? 'Resident directory' : 'Roster directory'}>
        <h2>{bookView ? 'Crew Book' : quarterView ? 'Residents' : 'Crew roster'}</h2>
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
              if (!quarterView && !bookView) setRosterFocus(row.seat.id)
              if (bookView || row.boarding === 'aboard') select(row.seat.id)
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
        vacancies={vacancies} quarterView={quarterView} bookView={bookView} move={move} chooseRole={chooseRole} opening={opening}
        open={(...args) => { rememberProfile(); resumeBoarding(...args) }}
        book={bookVisit} contact={shortContact} fitRig={fitRig}
        converse={(...args) => { rememberProfile(); converse(...args) }} replay={id => { rememberProfile(); replay(id) }}
        openParty={openParty} openCalendar={() => switchView('calendar')} />}
    </div></>}
  </main>
}

function ResidentProfile({ row, loaded, progress, vacancies, quarterView, bookView, move, chooseRole, open, opening, book, contact, fitRig, converse, replay, openParty, openCalendar }: {
  row: ListedResident
  loaded: LoadedEdition
  navigation?: ReactNode
  deckMap?: ReactNode
  progress: EditionProgress
  vacancies: readonly EditionRoom[]
  quarterView: boolean
  bookView: boolean
  move: (seat: string, room: string) => boolean
  chooseRole: (seat: string, role: Role) => void
  open: (plan: EditionChapterPlan, today?: boolean) => void
  openParty: (party: number, seat: string) => void
  openCalendar: () => void
  opening: boolean
  book: (plan: EditionChapterPlan, watch?: number) => void
  contact: (id: string) => void
  converse: (seat: string, chapter: string) => void
  replay: (memory: string) => void
  fitRig: (seat: string, role: Role, rig?: Rig) => void
}) {
  const [destination, setDestination] = useState('')
  const [message, setMessage] = useState('')
  const { seat, party } = row
  const base = cyberBaseActor(loaded.baseArt, 'edition', seat.id)
  const standard = base?.board === seat.board ? base : undefined
  const role = progress.roles?.[seat.id] ?? seat.role
  const ship = loaded.catalog.chapters.find(chapter => chapter.kind === 'ship' && chapter.party === party.number)
  const bond = loaded.catalog.chapters.find(chapter => chapter.kind === 'bond' && chapter.party === party.number && chapter.member === seat.id)
  const night = loaded.catalog.chapters.find(chapter => chapter.kind === 'night' && chapter.member === seat.id)
  const nightOutcome = night && editionNightOutcome(progress, night)
  const shared = bookView ? loaded.catalog.chapters.find(chapter => chapter.kind === 'shared' && chapter.party === party.number) : undefined
  const duets = loaded.catalog.chapters.filter(plan => plan.duet?.members.includes(seat.id) && !!loaded.story.chapters[plan.id])
  const names = new Map(loaded.catalog.parties.flatMap(party => party.seats.map(seat => [seat.id, seat.name] as const)))
  const xp = progress.xp?.[seat.id] ?? 0
  const level = campaignLevel(xp, 1)
  const rapport = progress.rapport?.[seat.id] ?? 0
  const nextRapport = editionNextRapport(rapport)
  const canMove = vacancies.some(room => room.id === destination)
  const visitContacts = editionVisitContacts(progress, loaded.catalog)
  const checkIn = editionCanShortContact(progress, loaded.catalog, seat.id, visitContacts)
  const chapterStatus = (plan: EditionChapterPlan) => {
    const block = editionChapterBlock(loaded, progress, plan)
    return block || (editionVisitKind(plan) ? editionVisitBlock(progress, loaded.catalog, plan, false, visitContacts) : '')
  }
  const nightBlock = night ? chapterStatus(night) : ''
  const eveningBlock = shared ? chapterStatus(shared) : ''
  const canBook = (plan: EditionChapterPlan) => !progress.runs[plan.id] && !editionChapterBlock(loaded, progress, plan) &&
    !editionVisitBlock(progress, loaded.catalog, plan, true, visitContacts)
  const nightBooking = night && editionHasVisitBooking(progress, night.id) ? stationDate(progress.appointments![night.id]!) : undefined
  const status = (chapter: EditionChapterPlan) => chapterStatus(chapter) || (progress.runs[chapter.id] ? 'Paused · Ready to resume' : 'Ready')
  const presence = visitContacts(seat.id)
  const readyActions = [ship, bond, night].filter(plan => plan && (progress.runs[plan.id] || editionChapterAvailable(loaded, progress, plan)) &&
    !progress.completed.includes(plan.id))

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!canMove) return
    const room = vacancies.find(option => option.id === destination)
    setMessage(move(seat.id, destination) ? `Assigned ${room?.label}.` : 'That cabin is no longer available.')
    setDestination('')
  }

  return <section className="edition-resident" aria-label={bookView ? 'Relationship profile' : quarterView ? 'Resident profile' : 'Crew profile'}>
    <CyberBaseBust file={standard?.outfits.spring} className="size-16 rounded-md"
      fallback={<EditionAvatar file={loaded.catalog.looks?.[seat.id]?.street} initials={editionInitials(seat.name)} />} />
    <h2 data-canon-id={seat.canonId}>{seat.name}</h2>{seat.keywords && <p>{seat.keywords.join(' · ')}</p>}
    <p>{editionPartyTitle(party)} · {scenePlaceName(party.system)}{seat.id === party.leader ? ' · Leader star' : ''}</p>
    <dl>
      {!bookView && <><div><dt>Combat class</dt><dd><label className="sr-only" htmlFor="edition-resident-class">Combat class for {seat.name}</label>
        <select id="edition-resident-class" value={progress.roles?.[seat.id] ?? seat.role} onChange={event => chooseRole(seat.id, event.target.value as Role)}>
          {ROLES.map(value => <option key={value} value={value}>{ROLE_NAME[value]}</option>)}
        </select></dd></div>
      <div><dt>Ground progression</dt><dd>Level {level} · {xp} XP{CAMPAIGN_XP_THRESHOLDS[level] !== undefined ? ` · next ${CAMPAIGN_XP_THRESHOLDS[level]} XP` : ''}</dd></div></>}
      <div><dt>Captain rapport</dt><dd>Rank {editionRapportRank(rapport)} · {rapport} rapport</dd></div>
      {seat.romance === 'friend-only' && <div><dt>Relationship</dt><dd>Friendship</dd></div>}
      {(quarterView || bookView) && seat.tastes && <div><dt>Favourites</dt><dd>{GIFT_NAME[seat.tastes.gift]} · {seat.tastes.topics.map(topic => TOPIC_NAME[topic]).join(' and ')}</dd></div>}
      {bookView && nextRapport !== undefined && <div><dt>Next rank</dt><dd>{nextRapport - rapport} rapport to go</dd></div>}
      {!bookView && <div><dt>Ship job</dt><dd>{POSTS[seat.job].name} · {progress.bridgeDrills?.[seat.id] ?? 0} bridge drills</dd></div>}
      <div><dt>Presence</dt><dd>{row.boarding !== 'aboard' ? row.boarding === 'partial' ? 'Boarding incomplete' : 'Ashore'
        : presence === 'This crew member is deployed.' ? 'Deployed' : 'Aboard'}</dd></div>
      {row.boarding === 'aboard' && <div><dt>Quarters</dt><dd>{roomLabel(row.room)}</dd></div>}
      {ship && <div><dt>First Days Aboard</dt><dd>{status(ship)}</dd></div>}
      {bond && <div><dt>Meet the Captain</dt><dd>{status(bond)}</dd></div>}
      {nightBooking && <div><dt>Booked Night</dt><dd>{nightBooking.month} {nightBooking.day} · {nightBooking.hour}</dd></div>}
      {nightOutcome && <div><dt>Night visit</dt><dd>{{ heart: 'Romance', friend: 'Friendship', declined: 'Said goodnight' }[nightOutcome]}</dd></div>}
    </dl>
    {night && !nightOutcome && <p>Night Visit · {nightBlock || (progress.runs[night.id] ? 'Paused · Ready to resume' : 'Ready')}</p>}
    <div className="edition-nav">
      {(row.boarding !== 'aboard' || bookView && progress.captain) && <button type="button" onClick={() => openParty(party.number, seat.id)}>
        {progress.captain ? 'Open Chapters' : 'Open party route'}
      </button>}
      {readyActions.flatMap(plan => plan ? [<button key={plan.id} type="button" disabled={opening || !!chapterStatus(plan)}
        onClick={() => open(plan)}>{progress.runs[plan.id] ? 'Resume ' : ''}{EDITION_LABELS[plan.kind]}</button>] : [])}
      {checkIn && <button type="button" onClick={() => contact(seat.id)}>Short check-in</button>}
      {night && canBook(night) && !nightBooking && <button type="button" onClick={() => book(night)}>Book night</button>}
      {bookView && nightBooking && <button type="button" onClick={openCalendar}>Open Calendar</button>}
    </div>
    {standard && <details className="edition-housing"><summary>Wardrobe</summary><CyberBaseWardrobe actor={standard} /></details>}
    {bookView && <EditionRelationshipBook loaded={loaded} progress={progress} seat={seat.id} aboard={row.boarding === 'aboard'} busy={opening} converse={converse} replay={replay} open={open} book={book} />}
    {shared && <section className="edition-housing" aria-label="Party evening">
      <h3>Party evening</h3>
      {progress.completed.includes(shared.id) ? <p>Complete</p> : <>
        {eveningBlock && <p>{eveningBlock}</p>}
        <div className="edition-nav">
          <button disabled={!!eveningBlock || opening} onClick={() => open(shared)}>{progress.runs[shared.id] ? 'Resume evening' : 'Open party evening'}</button>
          {canBook(shared) && <button disabled={editionHasVisitBooking(progress, shared.id)} onClick={() => book(shared)}>
            {editionHasVisitBooking(progress, shared.id) ? 'Night booked' : 'Book party evening'}
          </button>}
        </div>
      </>}
    </section>}
    {duets.length > 0 && <section className="edition-housing" aria-label="Two-Uma visits">
      <h3>Two-Uma visits</h3>
      {duets.map(plan => {
        const other = plan.duet?.members.find(id => id !== seat.id)
        const finished = progress.completed.includes(plan.id)
        const block = chapterStatus(plan)
        return <div key={plan.id} className="edition-operation-row">
          <p>{names.get(other ?? '')} · {finished ? 'Complete' : block || 'Ready'}</p>
          {!finished && <div className="edition-nav">
            <button disabled={!!block || opening} onClick={() => open(plan)}>Open two-Uma visit</button>
            {canBook(plan) && <button disabled={editionHasVisitBooking(progress, plan.id)} onClick={() => book(plan)}>
              {editionHasVisitBooking(progress, plan.id) ? 'Night booked' : 'Book night'}
            </button>}
          </div>}
        </div>
      })}
    </section>}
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
    {!quarterView && !bookView && <details className="edition-housing">
      <summary>Equipment and effective stats</summary>
      <EditionEquipment key={role} role={role} equipped={progress.rigs?.[seat.id]} xp={xp} recovery={progress.recovery?.[seat.id]} workshop={progress.workshop} save={rig => fitRig(seat.id, role, rig)} />
    </details>}
  </section>
}
