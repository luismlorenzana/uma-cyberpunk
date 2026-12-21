import { editionRoster, EDITION_LABELS, stationDate, type EditionChapterPlan } from '@cyber/domain'
import { useState } from 'react'
import EditionDateActions, { editionDateTime } from './EditionDateActions'
import type { LoadedEdition } from './load'
import { editionReadyConversations } from './relationships'
import { editionNightUsage, editionRelationshipWatch, editionReservedWatch, editionRunDateInstance, editionRunDateNight, editionVisitBlock, editionVisitContacts, editionVisitKind, editionVisitSlots, type EditionProgress } from './progress'

export default function EditionCalendar({ loaded, progress, advance, cancel, book, open, converse, discard, busy }: {
  loaded: LoadedEdition
  progress: EditionProgress
  advance: () => void
  cancel: (id: string) => void
  book: (plan: EditionChapterPlan, night?: number) => void
  open: (plan: EditionChapterPlan, today?: boolean) => void
  converse: (seat: string, chapter: string) => void
  discard: (chapter: string) => void
  busy?: boolean
}) {
  const [moving, setMoving] = useState<string>()
  const [newNight, setNewNight] = useState<number>()
  const [agendaPage, setAgendaPage] = useState(0)
  const [datePage, setDatePage] = useState(0)
  const [datePartner, setDatePartner] = useState('')
  const watch = editionRelationshipWatch(progress)
  const separate = progress.socialWatch !== undefined
  const date = stationDate(watch)
  const entries = Object.entries(progress.appointments ?? {}).sort((a, b) => a[1] - b[1])
  const pending = progress.relationshipRun
  const ready = loaded.catalog.relationships ? editionReadyConversations(progress, loaded) : []
  const shown = Math.min(agendaPage, Math.max(0, Math.ceil(ready.length / 6) - 1))
  const booked = entries.filter(([, at]) => at === watch)
  const people = editionRoster(loaded.catalog, progress.completed, progress.flags)
  const names = new Map(people.map(row => [row.seat.id, row.seat.name]))
  const contacts = editionVisitContacts(progress, loaded.catalog)
  const aboard = new Set(people.filter(row => row.boarding === 'aboard').map(row => row.seat.id))
  const catalogue = loaded.catalog.chapters.filter(plan => plan.date && loaded.story.chapters[plan.id] &&
    (!progress.captain || aboard.has(plan.date.seat)))
  const partners = new Set(catalogue.flatMap(plan => plan.date ? [plan.date.seat] : []))
  const partner = partners.has(datePartner) ? datePartner : ''
  const dates = catalogue.filter(plan => !progress.runs[plan.id] && (!partner || plan.date?.seat === partner))
  const shownDates = Math.min(datePage, Math.max(0, Math.ceil(dates.length / 6) - 1))
  const uses = editionNightUsage(progress).used
  const paused = loaded.catalog.chapters.filter(plan => editionVisitKind(plan) && !!progress.runs[plan.id])
  const heldByDate = paused.some(plan => {
    const run = progress.runs[plan.id]
    const at = run?.dateWatch
    if (!plan.date || !run || at === undefined || run.pickedDate && !progress.captain) return false
    if (watch === at) return run.shoreDate ? progress.shoreWatch === at : progress.freeWatch?.watch === at && progress.freeWatch.used === 2
    const night = progress.night
    return watch === editionRunDateNight(run) && night?.watch === watch && night.used === 2 &&
      night.dateInstance === editionRunDateInstance(run)
  })
  const title = (plan: EditionChapterPlan) => {
    const member = people.find(row => row.seat.id === plan.member)
    return plan.date?.title ?? (plan.duet ? plan.duet.members.map(id => people.find(row => row.seat.id === id)?.seat.name).filter(Boolean).join(' and ')
      : member?.seat.name ?? 'Party ' + (plan.party ?? ''))
  }
  return <section aria-label="Captain’s Calendar">
    <h2>Captain’s Calendar</h2>
    <p>{date.month} {date.day} · {date.phase} {date.hour}</p>
    {separate && <p>Schedule conversations and visits here. Engineering and missions run on their own watches.</p>}
    {heldByDate && <p role="status">{date.phase === 'Night' ? 'Tonight is held by a paused date.'
      : date.phase === 'Duty' ? 'This shore release is held by a paused date.' : 'This Free watch is held by a paused date.'}</p>}
    {!heldByDate && date.phase === 'Night' && <p>{uses === 0 && editionReservedWatch(progress, watch) ? 'Tonight has a booked visit.'
      : uses === 0 ? 'Two short contacts or one long visit available.'
      : uses === 1 ? 'One short contact left tonight.' : 'Tonight’s visit time is used.'}</p>}
    {!!booked.length && <p role="status">This watch has a booking. Advancing will pass it.</p>}
    <button disabled={busy || !people.some(row => row.boarding === 'aboard')} onClick={advance}>{separate ? 'Advance calendar' : 'Advance watch'}</button>
    {pending && <section aria-label="Paused conversation"><h3>Paused conversation</h3>
      <button disabled={busy} onClick={() => converse(pending.seat, pending.chapter)}>Resume conversation</button>
      <button disabled={busy} onClick={() => discard(pending.chapter)}>End conversation</button>
    </section>}
    {!!paused.length && <section aria-label="Paused visits"><h3>Paused visits</h3>
      {paused.map(plan => <div key={plan.id} className="edition-operation-row">
        <p>{EDITION_LABELS[plan.kind]} · {title(plan)}</p>
        <button disabled={busy} onClick={() => open(plan)}>{plan.date ? 'Resume date' : 'Resume visit'}</button>
      </div>)}
    </section>}
    {loaded.catalog.relationships && <section aria-label="Conversation agenda">
      <h3>Conversations this watch</h3>
      {watch % 3 === 1 && <p>{editionReservedWatch(progress, watch) ? 0 : 2 - (progress.freeWatch?.watch === watch ? progress.freeWatch.used : 0)} short contacts left.</p>}
      {!ready.length && !pending && <p>No conversations available this watch.</p>}
      <ul className="edition-crew-list">{ready.slice(shown * 6, (shown + 1) * 6).map(({ seat, activity }) => <li key={activity.chapter}>
        <button disabled={busy} onClick={() => converse(seat.id, activity.chapter)}><strong>{seat.name}</strong><span>{activity.title}</span></button>
      </li>)}</ul>
      {ready.length > 6 && <nav className="edition-paging" aria-label="Conversation pages">
        <button disabled={shown === 0} onClick={() => setAgendaPage(shown - 1)}>Previous page</button>
        <button disabled={(shown + 1) * 6 >= ready.length} onClick={() => setAgendaPage(shown + 1)}>Next page</button>
      </nav>}
    </section>}
    {loaded.catalog.social && <section aria-label="Dates">
      <h3>Dates</h3>
      {progress.captain && partners.size > 1 && <label className="edition-field">Date partner
        <select value={partner} onChange={event => { setDatePartner(event.target.value); setDatePage(0) }}>
          <option value="">All crew aboard</option>
          {people.filter(row => partners.has(row.seat.id)).map(({ seat }) => <option key={seat.id} value={seat.id}>{seat.name}</option>)}
        </select>
      </label>}
      {!dates.length && <p>{catalogue.length ? 'No other dates to start.' : progress.captain ? 'No dates for crew aboard yet.' : 'No authored dates are available in this book.'}</p>}
      <ul className="edition-crew-list">{dates.slice(shownDates * 6, (shownDates + 1) * 6).map(plan => <li key={plan.id}>
        <p>{names.get(plan.date!.seat)}</p>
        <EditionDateActions loaded={loaded} progress={progress} plan={plan} open={open} book={book} busy={busy} />
      </li>)}</ul>
      {dates.length > 6 && <nav className="edition-paging" aria-label="Date pages">
        <button disabled={shownDates === 0} onClick={() => setDatePage(shownDates - 1)}>Previous page</button>
        <button disabled={(shownDates + 1) * 6 >= dates.length} onClick={() => setDatePage(shownDates + 1)}>Next page</button>
      </nav>}
    </section>}
    <h3>Booked visits</h3>
    {!entries.length && <p>No visits booked. Open a crew profile to see what is ready.</p>}
    <ul className="edition-crew-list">{entries.flatMap(([id, at]) => {
      const plan = loaded.catalog.chapters.find(row => row.id === id)
      if (!plan) return []
      const appointment = stationDate(at)
      const choices = separate && moving === id ? editionVisitSlots(progress, loaded.catalog, plan, contacts) : []
      const launchBlock = at === watch ? editionVisitBlock(progress, loaded.catalog, plan, false, contacts) : ''
      const selected = newNight !== undefined && choices.includes(newNight) ? newNight : choices[0]
      return [<li key={id} className="edition-operation-row">
        <p>{EDITION_LABELS[plan.kind]} · {title(plan)} · {plan.date?.watch === 'shore' && at % 3 === 0 ? editionDateTime(at, true)
          : appointment.month + ' ' + appointment.day + ' ' + appointment.hour}{at < watch ? ' · Missed' : ''}{launchBlock ? ' · ' + launchBlock : ''}</p>
        <div className="edition-nav">
          {at === watch && <button disabled={busy || !!launchBlock} onClick={() => open(plan)}>{plan.date ? 'Open date' : 'Open visit'}</button>}
          {at < watch && <button disabled={busy || !!editionVisitBlock(progress, loaded.catalog, plan, true, contacts)} onClick={() => book(plan)}>{plan.date ? 'Book another date' : 'Book another night'}</button>}
          {separate && at >= watch && <button onClick={() => {
            setMoving(moving === id ? undefined : id)
            setNewNight(undefined)
          }}>{moving === id ? 'Keep booking' : 'Move booking'}</button>}
          <button disabled={busy} onClick={() => { cancel(id); if (moving === id) setMoving(undefined) }}>Cancel booking</button>
        </div>
        {separate && moving === id && (selected === undefined ? <p>No other booking time in the next week.</p> :
          <div className="edition-nav">
            <label className="edition-field">{plan.date ? 'New date time' : 'New night'}<select value={selected} onChange={event => setNewNight(Number(event.target.value))}>
              {choices.map(at => <option key={at} value={at}>{editionDateTime(at, plan.date?.watch === 'shore')}</option>)}
            </select></label>
            <button disabled={busy || !!editionVisitBlock(progress, loaded.catalog, plan, true)} onClick={() => {
              book(plan, selected)
              setMoving(undefined)
            }}>Confirm move</button>
          </div>)}
      </li>]
    })}</ul>
  </section>
}
