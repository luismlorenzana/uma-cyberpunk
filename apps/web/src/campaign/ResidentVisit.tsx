import {
  appointmentFor, cancelStationAppointment, type CampaignBook, type Save, type Speaker, type StationAppointment,
} from '@cyber/domain'
import { updateSave } from '../save/game'
import { nameOf } from '../story/runner'
import { appointmentStatus, appointmentTitle, appointmentVenue, reserveAppointment, watchLabel } from './appointments'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import { dateAvailable, dateEligible, dateMeetingPort, dateProgress } from './dates'
import { canBookNightContact, contactDay, lieutenantCanVisit, nightVisitsLeft, watchesUntilNight } from './night-economy'
import { questComplete } from './quests'
import { stationOf, voyageCrew } from './watch'

const statusLabels = {
  future: 'Reserved', missed: 'Missed', ready: 'Ready to visit', travel: 'Travel required', unavailable: 'Unavailable tonight', completed: 'Completed',
}

function locationLabel(book: CampaignBook, save: Save, venue: string) {
  return venue === stationOf(save, book).anchor ? 'Homestretch'
    : book.supply?.ports.find(row => row.id === venue)?.name ?? 'Meeting port'
}

function cancelVisit(save: Save, book: CampaignBook, actor: Speaker) {
  if (save.mission || save.expedition || save.campaignDay.pending || save.pairScene) return save
  const station = stationOf(save, book)
  const next = cancelStationAppointment(station, { actor })
  return next === station ? save : { ...save, station: next }
}

export function ResidentVisit({ book, save, actor, outfit, canVisit, visit, travel, calendar }: {
  book: CampaignBook; save: Save; actor: Speaker; outfit?: number; canVisit: boolean
  visit: (actor: Speaker) => void; travel: (port: string) => void; calendar: () => void
}) {
  if (!book.stationStory) return null
  const station = stationOf(save, book)
  const target = { actor: outfit ?? actor }
  const lieutenant = outfit === undefined && typeof actor === 'string'
  const date = outfit === undefined ? undefined : book.dates?.find(row => row.companion === outfit)
  const eligible = date ? dateEligible(save, book, date) : lieutenant && lieutenantCanVisit(save, book, actor)
  const booked = appointmentFor(station, target)
  const previewSave = eligible ? reserveAppointment(save, book, target) : save
  const preview = previewSave !== save ? appointmentFor(stationOf(previewSave, book), target) : undefined
  const destination = date && dateEligible(save, book, date) ? dateMeetingPort(save, book, date) ?? station.anchor : station.anchor
  const port = save.campaignSupply?.port ?? book.supply?.start
  const status = booked && appointmentStatus(book, save, booked)
  const last = contactDay(save, actor)
  const access = canVisit && eligible && canBookNightContact(save, book, [actor])
    && (date ? dateAvailable(save, book, date) : port === station.anchor)
  const direct = access && (!booked || booked.at <= station.absoluteWatch) && (!status || status.venue === port)
  const required = date && book.quests.find(row => row.id === date.after)
  const ally = date && book.allies?.find(row => row.member === date.companion)
  const quarters = ally && book.fourAct?.arcs.get(ally.partner)?.rehabilitation?.quarters
  const requiredQuarters = quarters && book.quests.find(row => row.id === quarters)
  let reason: string | undefined
  if (save.expedition || voyageCrew(save).has(actor)) reason = 'Visits open when the expedition returns.'
  else if (required && !questComplete(save, required, book)) reason = 'Complete ' + required.title + ' to unlock visits.'
  else if (requiredQuarters && !questComplete(save, requiredQuarters, book)) reason = 'Complete ' + requiredQuarters.title + ' to unlock visits.'
  else if (!eligible) reason = 'No personal visit is available yet.'
  else if ((!access && port !== destination) || status?.state === 'travel') reason = 'Meet at ' + locationLabel(book, save, status?.venue ?? destination) + '.'
  else if (!canBookNightContact(save, book, [actor])) reason = last === save.campaignDay.day ? 'Already visited this night.' : 'Both visits are used tonight.'
  else if (!canVisit) reason = 'Continue the campaign to open evening visits.'
  else if (!access) reason = 'Away on duty. Reserve a later Night.'
  else if (!preview && !booked) reason = 'The appointment calendar is full.'
  return <section className="management-note" aria-label="Visit booking">
    <div className="management-heading"><h3>{lieutenant ? 'Lieutenant check-in' : 'Captain’s visit'}</h3>
      {last > 0 && <span>{last === save.campaignDay.day ? 'Visited tonight' : 'Last visited ' + (save.campaignDay.day - last) + ' nights ago'}</span>}</div>
    {date && access && <p>{dateProgress(save, book, date).visit.title}</p>}
    {booked && status && <p>{statusLabels[status.state]} · {watchLabel(booked.at)} · {locationLabel(book, save, status.venue)}</p>}
    {preview && <p>{booked ? 'Next opening' : 'First opening'} · {watchLabel(preview.at)} · {locationLabel(book, save, appointmentVenue(book, save, preview))}</p>}
    {reason && <p className="management-block">{reason}</p>}
    <div className="management-actions">
      {direct && <button type="button" className={campaignPrimary} onClick={() => visit(target.actor)}>
        {booked && status?.state === 'ready' ? 'Open booked visit' : lieutenant ? 'Check in tonight' : 'Visit tonight'}
        {!booked && watchesUntilNight(save, book) > 0 ? ' · ' + watchesUntilNight(save, book) + ' watches' : ''}
      </button>}
      {preview && <button type="button" className={campaignControl}
        onClick={() => void updateSave(current => reserveAppointment(current, book, target))}>{booked ? 'Reschedule' : 'Book visit'}</button>}
      {booked && !save.expedition && <button type="button" className={campaignControl}
        onClick={() => void updateSave(current => cancelVisit(current, book, target.actor))}>Cancel booking</button>}
      {eligible && port !== (status?.venue ?? destination) && <button type="button" className={campaignControl}
        onClick={() => travel(status?.venue ?? destination)}>Plot course</button>}
      <button type="button" className={campaignControl} onClick={calendar}>View calendar</button>
    </div>
  </section>
}

export function QuartersBookings({ book, save, canVisit, visit, travel }: {
  book: CampaignBook; save: Save; canVisit: boolean; visit: (actor: Speaker) => void; travel: (port: string) => void
}) {
  const station = stationOf(save, book)
  const port = save.campaignSupply?.port ?? book.supply?.start
  const reservations = (station.appointments ?? []).filter((row): row is StationAppointment & { actor: Speaker } => 'actor' in row)
  const busy = !!(save.mission || save.expedition || save.campaignDay.pending || save.pairScene)
  return <section className="management-detail" aria-label="Booked visits">
    <div className="management-heading"><h2>Booked visits</h2><span>{nightVisitsLeft(save)} visits left tonight</span></div>
    {!reservations.length && <p>Choose a resident to book a visit.</p>}
    {reservations.map(row => {
      const { state, venue } = appointmentStatus(book, save, row)
      return <article key={row.actor} className="management-row">
        <h3>{appointmentTitle(book, save, row)}</h3>
        <p>{watchLabel(row.at)} · {locationLabel(book, save, venue)} · {statusLabels[state]}</p>
        <div className="management-actions">
          {state === 'ready' && canVisit && !busy && <button type="button" className={campaignPrimary} onClick={() => visit(row.actor)}>Open visit</button>}
          {port !== venue && !busy && <button type="button" className={campaignControl} onClick={() => travel(venue)}>Plot course</button>}
          <button type="button" className={campaignControl} disabled={busy || reserveAppointment(save, book, row) === save}
            onClick={() => void updateSave(current => reserveAppointment(current, book, row))}>Reschedule</button>
          <button type="button" className={campaignControl} disabled={busy}
            onClick={() => void updateSave(current => cancelVisit(current, book, row.actor))}>Cancel booking</button>
        </div>
      </article>
    })}
  </section>
}
