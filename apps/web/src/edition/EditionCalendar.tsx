import { editionRoster, EDITION_LABELS, stationDate, type EditionChapterPlan } from '@cyber/domain'
import type { LoadedEdition } from './load'
import { editionNightUsage, editionVisitBlock, editionVisitKind, type EditionProgress } from './progress'

export default function EditionCalendar({ loaded, progress, advance, cancel, book, open }: {
  loaded: LoadedEdition
  progress: EditionProgress
  advance: () => void
  cancel: (id: string) => void
  book: (plan: EditionChapterPlan) => void
  open: (plan: EditionChapterPlan) => void
}) {
  const watch = progress.engineering.absoluteWatch
  const date = stationDate(watch)
  const entries = Object.entries(progress.appointments ?? {}).sort((a, b) => a[1] - b[1])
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
    {date.phase === 'Night' && <p>{uses === 0 ? 'Two short contacts or one long visit available.'
      : uses === 1 ? 'One short contact left tonight.' : 'Tonight’s visit time is used.'}</p>}
    {!!booked.length && <p role="status">Advancing the watch will pass tonight’s booking. You can still schedule it again.</p>}
    <button disabled={!people.some(row => row.boarding === 'aboard')} onClick={advance}>Advance watch</button>
    {!!paused.length && <section aria-label="Paused visits"><h3>Paused visits</h3>
      {paused.map(plan => <div key={plan.id} className="edition-operation-row">
        <p>{EDITION_LABELS[plan.kind]} · {title(plan)}</p>
        <button disabled={!!editionVisitBlock(progress, loaded.catalog, plan)} onClick={() => open(plan)}>Resume visit</button>
      </div>)}
    </section>}
    <h3>Booked visits</h3>
    {!entries.length && <p>No visits booked. Open a crew profile or Relations in Operations to see what is ready.</p>}
    <ul className="edition-crew-list">{entries.flatMap(([id, at]) => {
      const plan = loaded.catalog.chapters.find(row => row.id === id)
      if (!plan) return []
      const appointment = stationDate(at)
      return [<li key={id} className="edition-operation-row">
        <p>{EDITION_LABELS[plan.kind]} · {title(plan)} · {appointment.month} {appointment.day} {appointment.hour}{at < watch ? ' · Missed' : ''}</p>
        <div className="edition-nav">
          {at === watch && <button disabled={!!editionVisitBlock(progress, loaded.catalog, plan)} onClick={() => open(plan)}>Open visit</button>}
          {at < watch && <button disabled={!!editionVisitBlock(progress, loaded.catalog, plan, true)} onClick={() => book(plan)}>Book another night</button>}
          <button onClick={() => cancel(id)}>Cancel booking</button>
        </div>
      </li>]
    })}</ul>
  </section>
}
