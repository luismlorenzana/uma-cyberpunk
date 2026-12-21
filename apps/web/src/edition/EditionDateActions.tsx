import { editionChapterScenes, stationDate, type EditionChapterPlan } from '@cyber/domain'
import { useState } from 'react'
import { scenePlaceName } from '../story/ScenePlayer'
import type { LoadedEdition } from './load'
import { editionChapterAvailable, editionHasVisitBooking, editionPickedDateBlock, editionRelationshipWatch, editionVisitBlock, editionVisitSlots, type EditionProgress } from './progress'

export function editionDateTime(watch: number, shore = false) {
  const date = stationDate(watch)
  return date.month + ' ' + date.day + ' · ' + (shore && watch % 3 === 0 ? 'Shore leave' : date.phase)
}

export default function EditionDateActions({ loaded, progress, plan, busy, open, book }: {
  loaded: LoadedEdition
  progress: EditionProgress
  plan: EditionChapterPlan
  busy?: boolean
  open: (plan: EditionChapterPlan, today?: boolean) => void
  book: (plan: EditionChapterPlan, watch: number) => void
}) {
  const [requested, setRequested] = useState<number>()
  if (!plan.date || !editionChapterAvailable(loaded, progress, plan)) return null
  const chapter = loaded.story.chapters[plan.id]
  const place = chapter && editionChapterScenes(chapter)[0]?.place
  const venue = scenePlaceName(place || plan.world)
  const booking = progress.appointments?.[plan.id]
  const booked = editionHasVisitBooking(progress, plan.id)
  const paused = !!progress.runs[plan.id]
  const choosing = !booked && !paused
  const slots = choosing ? editionVisitSlots(progress, loaded.catalog, plan) : []
  const watch = requested !== undefined && slots.includes(requested) ? requested : slots[0]
  const reason = editionVisitBlock(progress, loaded.catalog, plan, choosing)
  const today = booking === editionRelationshipWatch(progress)
  const pickBlock = editionPickedDateBlock(loaded, progress, plan.id, plan.world)
  return <div className="edition-operation-row">
    <div><strong>{plan.date.title}</strong>
      <p>{venue}{place && place !== plan.world ? ' · ' + scenePlaceName(plan.world) : ''}</p>
      <p>{plan.date.watch === 'shore' ? 'Shore leave' : plan.date.watch === 'free' ? 'Aboard' : 'Port date'}
        {booked && booking !== undefined ? ' · ' + editionDateTime(booking, plan.date.watch === 'shore') : ''}{!paused && pickBlock ? ' · ' + pickBlock : ''}</p>
      {choosing && watch === undefined && reason && reason !== pickBlock && <p>{reason}</p>}
    </div>
    <div className="edition-nav">
      {!paused && <button disabled={busy || !!pickBlock} onClick={() => open(plan, true)}>Start date</button>}
      {(paused || booked && today) && <button disabled={busy || !!reason} onClick={() => open(plan)}>{paused ? 'Resume date' : 'Open date'}</button>}
      {choosing && watch !== undefined && <>
        <label className="edition-field">{watch % 3 === 0 ? 'Book shore leave' : 'Book a Free watch'}<select value={watch} onChange={event => setRequested(Number(event.target.value))}>
          {slots.map(at => <option key={at} value={at}>{editionDateTime(at, plan.date?.watch === 'shore')}</option>)}
        </select></label>
        <button disabled={busy} onClick={() => book(plan, watch)}>Book date</button>
      </>}
    </div>
  </div>
}
