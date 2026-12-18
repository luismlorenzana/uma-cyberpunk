import { editionRoster, EDITION_LABELS, stationDate, type EditionChapterPlan } from '@cyber/domain'
import { useState } from 'react'
import type { LoadedEdition } from './load'
import { editionReadyConversations } from './relationships'
import { editionBookingNights, editionNightUsage, editionRelationshipWatch, editionVisitBlock, editionVisitKind, type EditionProgress } from './progress'

export default function EditionCalendar({ loaded, progress, advance, cancel, book, open, converse, discard }: {
  loaded: LoadedEdition
  progress: EditionProgress
  advance: () => void
  cancel: (id: string) => void
  book: (plan: EditionChapterPlan, night?: number) => void
  open: (plan: EditionChapterPlan) => void
  converse: (seat: string, chapter: string) => void
  discard: (chapter: string) => void
}) {
  const [moving, setMoving] = useState<string>()
  const [newNight, setNewNight] = useState<number>()
  const [agendaPage, setAgendaPage] = useState(0)
  const watch = editionRelationshipWatch(progress)
  const separate = progress.socialWatch !== undefined
  const date = stationDate(watch)
  const entries = Object.entries(progress.appointments ?? {}).sort((a, b) => a[1] - b[1])
  const pending = progress.relationshipRun
  const ready = loaded.catalog.relationships ? editionReadyConversations(progress, loaded) : []
  const shown = Math.min(agendaPage, Math.max(0, Math.ceil(ready.length / 6) - 1))
  const booked = entries.filter(([, at]) => at === watch)
  const people = editionRoster(loaded.catalog, progress.completed, progress.flags)
  const uses = editionNightUsage(progress).used
  const paused = loaded.catalog.chapters.filter(plan => editionVisitKind(plan) && !!progress.runs[plan.id])
  const title = (plan: EditionChapterPlan) => {
    const member = people.find(row => row.seat.id === plan.member)
    return plan.duet ? plan.duet.members.map(id => people.find(row => row.seat.id === id)?.seat.name).filter(Boolean).join(' and ')
      : member?.seat.name ?? `Party ${plan.party ?? ''}`
  }
  return <section aria-label="Captain’s Calendar">
    <h2>Captain’s Calendar</h2>
    <p>{date.month} {date.day} · {date.phase} {date.hour}</p>
    {separate && <p>Schedule conversations and visits here. Engineering and missions run on their own watches.</p>}
    {date.phase === 'Night' && <p>{uses === 0 ? 'Two short contacts or one long visit available.'
      : uses === 1 ? 'One short contact left tonight.' : 'Tonight’s visit time is used.'}</p>}
    {!!booked.length && <p role="status">Advancing the watch will pass tonight’s booking. You can still schedule it again.</p>}
    <button disabled={!people.some(row => row.boarding === 'aboard')} onClick={advance}>{separate ? 'Advance calendar' : 'Advance watch'}</button>
    {pending && <section aria-label="Paused conversation"><h3>Paused conversation</h3>
      <button onClick={() => converse(pending.seat, pending.chapter)}>Resume conversation</button>
      <button onClick={() => discard(pending.chapter)}>End conversation</button>
    </section>}
    {loaded.catalog.relationships && <section aria-label="Conversation agenda">
      <h3>Conversations this watch</h3>
      {watch % 3 === 1 && <p>{2 - (progress.freeWatch?.watch === watch ? progress.freeWatch.used : 0)} short contacts left.</p>}
      {!ready.length && !pending && <p>No conversations available this watch.</p>}
      <ul className="edition-crew-list">{ready.slice(shown * 6, (shown + 1) * 6).map(({ seat, activity }) => <li key={activity.chapter}>
        <button onClick={() => converse(seat.id, activity.chapter)}><strong>{seat.name}</strong><span>{activity.title}</span></button>
      </li>)}</ul>
      {ready.length > 6 && <nav className="edition-paging" aria-label="Conversation pages">
        <button disabled={shown === 0} onClick={() => setAgendaPage(shown - 1)}>Previous page</button>
        <button disabled={(shown + 1) * 6 >= ready.length} onClick={() => setAgendaPage(shown + 1)}>Next page</button>
      </nav>}
    </section>}
    {!!paused.length && <section aria-label="Paused visits"><h3>Paused visits</h3>
      {paused.map(plan => <div key={plan.id} className="edition-operation-row">
        <p>{EDITION_LABELS[plan.kind]} · {title(plan)}</p>
        <button disabled={!!editionVisitBlock(progress, loaded.catalog, plan)} onClick={() => open(plan)}>Resume visit</button>
      </div>)}
    </section>}
    <h3>Booked visits</h3>
    {!entries.length && <p>No visits booked. Open a crew profile to see what is ready.</p>}
    <ul className="edition-crew-list">{entries.flatMap(([id, at]) => {
      const plan = loaded.catalog.chapters.find(row => row.id === id)
      if (!plan) return []
      const appointment = stationDate(at)
      const choices = separate && moving === id ? editionBookingNights(progress, id) : []
      const selected = newNight !== undefined && choices.includes(newNight) ? newNight : choices[0]
      return [<li key={id} className="edition-operation-row">
        <p>{EDITION_LABELS[plan.kind]} · {title(plan)} · {appointment.month} {appointment.day} {appointment.hour}{at < watch ? ' · Missed' : ''}</p>
        <div className="edition-nav">
          {at === watch && <button disabled={!!editionVisitBlock(progress, loaded.catalog, plan)} onClick={() => open(plan)}>Open visit</button>}
          {at < watch && <button disabled={!!editionVisitBlock(progress, loaded.catalog, plan, true)} onClick={() => book(plan)}>Book another night</button>}
          {separate && at >= watch && <button onClick={() => {
            setMoving(moving === id ? undefined : id)
            setNewNight(undefined)
          }}>{moving === id ? 'Keep booking' : 'Move booking'}</button>}
          <button onClick={() => { cancel(id); if (moving === id) setMoving(undefined) }}>Cancel booking</button>
        </div>
        {separate && moving === id && (selected === undefined ? <p>No other free night in the next week.</p> :
          <div className="edition-nav">
            <label className="edition-field">New night<select value={selected} onChange={event => setNewNight(Number(event.target.value))}>
              {choices.map(night => {
                const date = stationDate(night)
                return <option key={night} value={night}>{date.month} {date.day} · {date.hour}</option>
              })}
            </select></label>
            <button disabled={!!editionVisitBlock(progress, loaded.catalog, plan, true)} onClick={() => {
              book(plan, selected)
              setMoving(undefined)
            }}>Confirm move</button>
          </div>)}
      </li>]
    })}</ul>
  </section>
}
