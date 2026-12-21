import { useMemo, useState } from 'react'
import {
  appointmentFor, cancelStationAppointment, stationDate, stationRoom, STATION_MODULES, STATION_ROOMS, STATION_WORK, WATCHES_PER_DAY,
  type CampaignBook, type Save, type Speaker, type StationAppointmentTarget, type StationModule,
} from '@cyber/domain'
import { nameOf } from '../story/runner'
import { updateSave } from '../save/game'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import { stationOf, stationWorkers } from './watch'
import { dateEligible } from './dates'
import { appointmentTitle, reserveAppointment, watchLabel } from './appointments'
import { forecastStation } from './station-forecast'
import { agendaBookings, calendarObservances, provisionsLabel } from './watch-agenda'
import { WatchReview } from './WatchReview'

const ranges = ['Today', 'Next 7 days', 'Month'] as const
const bookingScopes = ['Today', 'Upcoming', 'Past'] as const
const statusText = {
  completed: 'Completed', future: 'Reserved', missed: 'Missed', travel: 'Travel required', ready: 'Ready now', unavailable: 'Unavailable',
}

export default function StationCalendar({ book, save, quarters, openVisit, openCare, travel, room, observance, dates }: {
  book: CampaignBook; save: Save; quarters: () => void; openVisit: (actor: Speaker) => void
  openCare: (quest: string, missed: boolean) => void
  dates: () => void
  travel: (port: string) => void
  room: (module: StationModule) => void
  observance: (scene: string, flag: string) => void
}) {
  const [range, setRange] = useState<typeof ranges[number]>('Today')
  const [scope, setScope] = useState<typeof bookingScopes[number]>('Today')
  const [displayMonth, setDisplayMonth] = useState<number>()
  const [selectedDay, setSelectedDay] = useState<number>()
  const [actor, setActor] = useState<Speaker>()
  const station = stationOf(save, book)
  const now = station.absoluteWatch
  const date = stationDate(now)
  const dayStart = now - now % WATCHES_PER_DAY
  const monthStart = dayStart - (date.day - 1) * WATCHES_PER_DAY
  const today = range === 'Today', week = range === 'Next 7 days'
  const shownMonth = displayMonth ?? monthStart
  const start = today || week ? dayStart : shownMonth
  const end = start + (today ? 1 : week ? 7 : 30) * WATCHES_PER_DAY
  const slots = Array.from({ length: (end - start) / WATCHES_PER_DAY }, (_, index) => start + index * WATCHES_PER_DAY)
  const focusDay = selectedDay !== undefined && selectedDay >= start && selectedDay < end ? selectedDay : start
  const forecast = useMemo(() => today || week
    ? forecastStation(save, book, Math.max(0, end - now)) : undefined, [today, week, save, book, end, now])
  const nextDawn = today ? forecast?.dawns.values().next().value : undefined
  const present = new Set(stationWorkers(save, book))
  const busy = !!(save.campaignDay.pending || save.pairScene || save.mission || save.expedition)
  const bookings = useMemo(() => agendaBookings(save, book), [save, book])
  const available: Speaker[] = [...book.dates?.filter(row => dateEligible(save, book, row)).map(row => row.companion) ?? [],
    ...station.lieutenantResidents ?? []]
  const booked = actor === undefined ? undefined : appointmentFor(station, { actor })
  const preview = actor === undefined ? save : reserveAppointment(save, book, { actor })
  const proposed = preview === save || actor === undefined ? undefined : appointmentFor(stationOf(preview, book), { actor })
  const port = save.campaignSupply?.port ?? book.supply?.start
  const years = new Set([date.year - 1, date.year, stationDate(start).year, stationDate(end - 1).year])
  const annual = calendarObservances(save, book, years)
  const byScope = {
    Today: bookings.filter(row => row.row.at >= dayStart && row.row.at < dayStart + WATCHES_PER_DAY),
    Upcoming: bookings.filter(row => row.row.at >= dayStart + WATCHES_PER_DAY && row.state === 'future'),
    Past: bookings.filter(row => row.row.at < dayStart || row.state === 'completed'),
  }

  function modify(target: StationAppointmentTarget, kind: 'book' | 'cancel') {
    void updateSave(current => {
      if (kind === 'book') return reserveAppointment(current, book, target)
      if (current.campaignDay.pending || current.pairScene || current.mission || current.expedition) return current
      const state = stationOf(current, book)
      const next = cancelStationAppointment(state, target)
      return next === state ? current : { ...current, station: next }
    })
  }

  function eventLines(day: number) {
    const before = day + WATCHES_PER_DAY
    const inDay = (at: number) => at >= day && at < before
    const projects = STATION_ROOMS.flatMap(key => {
      const left = station.rooms[key]
      return left && inDay(now + left) ? [STATION_MODULES[key].label] : []
    })
    const hulls = stationRoom(station, 'shipyard') === 'active' ? Object.values(save.fleet ?? {}).filter(hull =>
      hull.condition === 'commissioning' && hull.watches !== undefined && inDay(now + hull.watches)).length : 0
    const deliveries = station.deliveries?.filter(order => inDay(Math.max(order.at, now))) ?? []
    return [
      ...bookings.filter(row => inDay(row.row.at)).map(row => stationDate(row.row.at).phase + ' · ' + row.title + ' · ' + statusText[row.state]),
      ...projects.map(label => 'Ready · ' + label),
      ...(hulls ? ['Shipyard · ' + hulls + ' ready'] : []),
      ...deliveries.map(order => (order.at <= now ? 'Waiting for storage' : 'Delivery') + ' · ' + order.amount + ' ' + order.kind),
      ...(station.move && inDay(station.move.at) ? ['Homestretch arrives'] : []),
      ...annual.filter(row => row.due === day).map(row => row.label),
    ]
  }

  return <section className="management-console" aria-label="Captain’s Calendar">
    <header className="management-header">
      <button type="button" className={campaignControl} onClick={dates}>Dates</button>
      <div><h1 className="campaign-screen-title">Captain’s Calendar</h1>
        <p className="text-sm text-slate-300">{watchLabel(now)} · Charter Year {date.year}</p></div>
      <button type="button" className={campaignControl} onClick={quarters}>Quarters</button>
    </header>
    <nav aria-label="Calendar range" className="management-tabs">
      {ranges.map(item => <button type="button" key={item} className={campaignControl}
        aria-pressed={range === item} onClick={() => { setRange(item); setSelectedDay(undefined) }}>{item}</button>)}
    </nav>
    <div className="agenda-workspace">
      <div className="min-w-0 space-y-2">
        <WatchReview book={book} save={save} openVisit={openVisit} openCare={openCare} watchEvent={observance} travel={travel} quarters={quarters} />
        {today && <section className="management-detail" aria-label="Today’s watches">
          <div className="management-heading"><h2>Today’s watches</h2></div>
          <ol className="watch-timeline">
            {Array.from({ length: WATCHES_PER_DAY }, (_, index) => {
              const at = dayStart + index
              const phase = stationDate(at)
              const here = bookings.filter(row => row.row.at === at && row.state !== 'completed')
              return <li key={at} data-current={at === now}>
                <strong>{phase.phase} {phase.hour}</strong>
                <span>{at === now ? 'Current' : at < now ? 'Ended' : 'Later'}{here.length > 0 && ' · ' + here.length + ' booked'}</span>
              </li>
            })}
          </ol>
          {nextDawn && date.phase !== 'Night' && <p aria-label="Dawn supply forecast">Next dawn · Homestretch {nextDawn.short
            ? 'short ' + provisionsLabel(nextDawn.short) : provisionsLabel(nextDawn.reserves) + ' in reserve'}
            {nextDawn.cutterDue > 0 && (' · Cutter ' + (nextDawn.cutterShort ? 'short ' + provisionsLabel(nextDawn.cutterShort)
              : provisionsLabel(nextDawn.cutterStock) + ' left'))}</p>}
        </section>}
      </div>
      <section className="management-detail" aria-label="Personal appointments">
        <div className="management-heading"><h2>Personal appointments</h2></div>
        <nav aria-label="Booking range" className="management-tabs">
          {bookingScopes.map(item => <button type="button" key={item} className={campaignControl}
            aria-pressed={scope === item} onClick={() => setScope(item)}>{item} · {byScope[item].length}</button>)}
        </nav>
        {!byScope[scope].length && <p>No {scope === 'Today' ? 'bookings today' : scope === 'Upcoming' ? 'upcoming bookings' : 'past bookings'}.</p>}
        {byScope[scope].map(({ row, key, title, venue, where, state }) => <article key={key} className="management-row">
          <div className="management-heading"><h3>{title}</h3>
            <strong className="management-status" data-state={state === 'ready' ? 'ready' : state === 'missed' || state === 'travel' ? 'blocked' : 'neutral'}>
              {statusText[state]}
            </strong>
          </div>
          <p>{watchLabel(row.at)} · {where}</p>
          <div className="management-actions">
            {(state === 'ready' || (state === 'missed' && 'quest' in row)) && <button type="button" className={campaignPrimary} disabled={busy}
              onClick={() => 'actor' in row ? openVisit(row.actor) : openCare(row.quest, state === 'missed')}>
              {'quest' in row ? 'Open care appointment' : 'Open visit'}
            </button>}
            {port !== venue && state !== 'completed' && <button type="button" className={campaignControl} disabled={busy}
              onClick={() => travel(venue)}>Plot course</button>}
            {state !== 'completed' && <button type="button" className={campaignControl}
              disabled={busy || reserveAppointment(save, book, row) === save} onClick={() => modify(row, 'book')}>Reschedule</button>}
            <button type="button" className={campaignControl} disabled={busy}
              onClick={() => modify(row, 'cancel')}>{state === 'completed' ? 'Dismiss' : 'Cancel booking'}</button>
          </div>
        </article>)}
        <details>
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">Book a visit</summary>
          {available.length === 0 ? <p>Invite crew aboard to book a visit.</p> : <>
            <label className="management-filter">Resident
              <select aria-label="Crew member" value={actor ?? ''}
                onChange={event => setActor(available.find(key => String(key) === event.currentTarget.value))}>
                <option value="">Choose resident</option>
                {available.map(key => <option value={key} key={key}>{appointmentTitle(book, save, { at: 0, actor: key })}</option>)}
              </select>
            </label>
            {proposed && <p>{booked ? 'Next opening' : 'First opening'} · {watchLabel(proposed.at)}</p>}
            <button type="button" className={campaignControl} disabled={busy || !proposed}
              onClick={() => { if (actor !== undefined) modify({ actor }, 'book') }}>
              {booked ? 'Reschedule visit' : 'Reserve next Night'}
            </button>
          </>}
        </details>
      </section>
    </div>
    {today && <details className="management-detail" aria-label="Duty assignments">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">Shift coverage</summary>
      <div className="management-actions">{STATION_WORK.map(key => {
        const assigned = station.shifts[key]
        const status = stationRoom(station, key)
        if (status === 'empty') return null
        const coverage = status === 'building' ? 'Building' : status === 'off' ? 'Power paused'
          : assigned === undefined ? station.autoStaff ? 'Automatic cover' : 'Unassigned'
            : present.has(assigned) ? 'Ready' : 'Crew unavailable'
        return <button key={key} type="button" className={campaignControl} onClick={() => room(key)}>
          {STATION_MODULES[key].label} · {assigned === undefined ? '' : nameOf(book.story, assigned) + ' · '}{coverage}
        </button>
      })}</div>
      {station.report && <p>Last duty · {station.report.workers.length} crew · +{station.report.alloy} alloy · +{station.report.data} data
        {!!station.report.provisions && ' · +' + station.report.provisions + ' provisions'}
        {!!station.report.supported && ' · ' + station.report.supported + ' supported by last night’s visits'}</p>}
      {eventLines(dayStart).length > 0 && <ul>{eventLines(dayStart).map((line, index) => <li key={index}>{line}</li>)}</ul>}
    </details>}
    {!today && <section className="management-detail" aria-label={week ? 'Week schedule' : 'Month schedule'}>
      {!week && <div className="management-actions" aria-label="Month navigation">
        <button type="button" className={campaignControl} disabled={!shownMonth}
          onClick={() => { setSelectedDay(undefined); setDisplayMonth(shownMonth - 30 * WATCHES_PER_DAY) }}>Previous month</button>
        <strong>{stationDate(start).month} · Charter Year {stationDate(start).year}</strong>
        <button type="button" className={campaignControl}
          onClick={() => { setSelectedDay(undefined); setDisplayMonth(shownMonth + 30 * WATCHES_PER_DAY) }}>Next month</button>
        {shownMonth !== monthStart && <button type="button" className={campaignControl}
          onClick={() => { setSelectedDay(undefined); setDisplayMonth(undefined) }}>Current month</button>}
      </div>}
      <div className={week ? 'agenda-days agenda-week' : 'agenda-days'}>
        {slots.map(day => {
          const date = stationDate(day)
          const events = eventLines(day)
          const dawn = forecast?.dawns.get(day)
          return <button type="button" key={day} className="management-list-option" aria-pressed={day === focusDay}
            onClick={() => setSelectedDay(day)}><strong>{date.month} {date.day}</strong>
            <span>{events.length ? events.length + (events.length === 1 ? ' entry' : ' entries') : 'Open'}</span>
            {dawn && <span className={dawn.short || dawn.cutterShort ? 'management-block' : undefined}>
              {dawn.short || dawn.cutterShort ? 'Supply shortfall' : 'Rations covered'}
            </span>}
          </button>
        })}
      </div>
      <section className="management-note" aria-label="Selected day">
        <h3 className="font-semibold">{stationDate(focusDay).month} {stationDate(focusDay).day}</h3>
        {eventLines(focusDay).length > 0 ? <ul>{eventLines(focusDay).map((line, index) => <li key={index}>{line}</li>)}</ul>
          : <p>No scheduled entries.</p>}
        {forecast?.dawns.get(focusDay) && (() => {
          const dawn = forecast.dawns.get(focusDay)!
          return <p>Dawn · Homestretch {dawn.short ? 'short ' + dawn.short : dawn.reserves + ' provisions left'}
            {dawn.cutterDue > 0 && (' · Cutter ' + (dawn.cutterShort ? 'short ' + dawn.cutterShort : dawn.cutterStock + ' provisions left'))}</p>
        })()}
        {forecast?.duties.get(focusDay) && (() => {
          const duty = forecast.duties.get(focusDay)!
          return <p>Duty · {duty.workers.length} crew · +{duty.alloy} alloy · +{duty.data} data{!!duty.provisions && ' · +' + duty.provisions + ' provisions'}</p>
        })()}
      </section>
    </section>}
  </section>
}
