import {
  campaignSpeaker, stationDate, stationRoom, STATION_MODULES, STATION_ROOMS, WATCHES_PER_DAY,
  type CampaignBook, type Save, type StationAppointment,
} from '@cyber/domain'
import { appointmentStatus, appointmentTitle, watchLabel } from './appointments'
import { cabinAvailable } from './cabins'
import { dateAvailable } from './dates'
import { expeditionBerth, tendAtBerth } from './expedition'
import { cabinVisitors, canBookNightContact, lieutenantCanVisit, nightActive, nightVisitsLeft } from './night-economy'
import { questComplete } from './quests'
import { forecastStation } from './station-forecast'
import { advanceStationWatches, stationOf, stationWorkers } from './watch'

export function provisionsLabel(amount: number) {
  return amount + (amount === 1 ? ' provision' : ' provisions')
}

export function watchAdvanceBlock(save: Save, book: CampaignBook) {
  if (!book.fourAct) return 'The station calendar is unavailable here.'
  if (save.mission || save.pairScene || save.campaignDay.pending || nightActive(save)) return 'Finish the current activity first.'
  if (save.expedition && !expeditionBerth(save, book)?.run.berthed) return 'Return to the launch berth to advance a supply watch.'
}

export function advanceAgendaWatch(save: Save, book: CampaignBook) {
  if (watchAdvanceBlock(save, book)) return save
  return save.expedition ? tendAtBerth(save, book) : advanceStationWatches(save, book, 1)
}

export function calendarObservances(save: Save, book: CampaignBook, years: ReadonlySet<number>) {
  if (!book.stationStory?.observances.length) return []
  const station = stationOf(save, book)
  const now = station.absoluteWatch
  const port = save.campaignSupply?.port ?? book.supply?.start
  const workers = new Set(stationWorkers(save, book))
  const ashore = !save.expedition && !save.mission && !save.campaignDay.pending && !save.pairScene
  return [...years].flatMap(year => book.stationStory!.observances.filter(event => year >= event.earliestYear).map(event => {
    const due = ((year - 1) * 120 + event.month * 30 + event.day - 1) * WATCHES_PER_DAY
    const lastWindow = due + event.makeupDays * WATCHES_PER_DAY + 1
    const flag = 'calendar-' + event.id + '-' + year
    const ready = ashore && now >= due && now <= lastWindow && stationDate(now).phase === 'Free'
      && !(event.flag && !save.story.flags.includes(event.flag)) && !save.story.flags.includes(flag)
      && port === (event.port ?? station.anchor) && (event.actor === undefined || workers.has(event.actor))
    return { ...event, due, flag, ready, lastWindow }
  }))
}

export function agendaBooking(row: StationAppointment, book: CampaignBook, save: Save) {
  const { state, venue } = appointmentStatus(book, save, row)
  return {
    row, state, venue, key: 'actor' in row ? 'actor-' + row.actor : 'quest-' + row.quest,
    title: appointmentTitle(book, save, row),
    where: venue === stationOf(save, book).anchor ? 'Homestretch' : book.supply?.ports.find(port => port.id === venue)?.name ?? 'Meeting port',
  }
}

export function agendaBookings(save: Save, book: CampaignBook) {
  return (stationOf(save, book).appointments ?? []).map(row => agendaBooking(row, book, save)).sort((a, b) => a.row.at - b.row.at)
}

function unusedNightVisits(save: Save, book: CampaignBook) {
  const evening = book.evening && book.quests.find(quest => quest.id === book.evening!.after)
  if (!book.stationStory || !evening || !questComplete(save, evening, book) || save.expedition) return 0
  const dates = book.dates?.some(date => dateAvailable(save, book, date)
    && canBookNightContact(save, book, [campaignSpeaker(book.allies, date.companion)]))
  const station = stationOf(save, book)
  const port = save.campaignSupply?.port ?? book.supply?.start
  const checkIn = port === station.anchor && station.lieutenantResidents?.some(actor =>
    lieutenantCanVisit(save, book, actor) && canBookNightContact(save, book, [actor]))
  const shared = book.cabinEvenings?.some(cabin => !('companion' in cabin.source) && cabinAvailable(save, book, cabin)
    && canBookNightContact(save, book, cabinVisitors(book, cabin)))
  return dates || checkIn || shared ? nightVisitsLeft(save) : 0
}

export function reviewNextWatch(save: Save, book: CampaignBook) {
  const station = stationOf(save, book)
  const now = station.absoluteWatch
  const next = now + 1
  const year = stationDate(now).year
  const bookings = agendaBookings(save, book).filter(row => row.state !== 'completed')
  const due = bookings.filter(row => row.row.at === now)
  const coming = bookings.filter(row => row.row.at === next)
  const observances = calendarObservances(save, book, new Set([year - 1, year])).filter(row => row.ready)
  const visits = stationDate(now).phase === 'Night' ? unusedNightVisits(save, book) : 0
  const blocked = watchAdvanceBlock(save, book)
  const forecast = blocked ? undefined : forecastStation(save, book, 1)
  const projected = forecast && stationOf(forecast.final, book)
  const dawn = forecast?.dawns.get(next)
  const duty = forecast?.duties.get(now)
  const completions = projected ? STATION_ROOMS.flatMap(room => stationRoom(station, room) === 'building' && projected.rooms[room] === 0
    ? [STATION_MODULES[room].label + (stationRoom(projected, room) === 'off' ? ' completes with power paused' : ' opens')] : []) : []
  if (forecast && projected) {
    for (const hull of book.fourAct?.duos.values() ?? []) {
      if (save.fleet?.[hull.id]?.condition === 'commissioning' && forecast.final.fleet?.[hull.id]?.condition === 'commissioned') {
        completions.push((hull.expedition?.route?.name ?? 'An expedition cutter') + ' finishes commissioning')
      }
    }
    for (const kind of ['fuel', 'provisions'] as const) {
      const queued = (state: typeof station) => (state.deliveries ?? []).reduce((sum, order) => sum + (order.kind === kind ? order.amount : 0), 0)
      const arrived = queued(station) - queued(projected)
      if (arrived > 0) completions.push(arrived + ' ' + kind + ' delivered to Homestretch')
    }
    if (projected.anchor !== station.anchor) {
      const port = book.supply?.ports.find(row => row.id === projected.anchor)?.name
      completions.push(port ? 'Homestretch arrives at ' + port : 'Homestretch completes its relocation')
    }
    for (const project of book.projects ?? []) {
      if (save.campaignProjects[project.id] && forecast.final.campaignProjects[project.id] === 0) completions.push(project.title + ' opens')
    }
  }
  const notices = [
    ...due.map(item => item.title + ' · ' + item.where + (item.state === 'ready' ? '' : item.state === 'travel' ? ' · Travel required' : ' · Unavailable')),
    ...observances.map(row => row.label + (now + WATCHES_PER_DAY <= row.lastWindow
      ? ' · Next scheduled window ' + watchLabel(now + WATCHES_PER_DAY) : ' · Last window this year')),
    ...(visits > 0 ? ['Night ends with ' + visits + (visits === 1 ? ' visit slot left.' : ' visit slots left.')] : []),
  ]
  return { now, next, blocked, due, coming, observances, dawn, duty, completions, notices }
}
