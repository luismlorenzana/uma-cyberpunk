// docs/life.md. Life publishes the rotation. Only today's pair of exceptions belongs to the ship.
import { bondOf, calendarOf, dateOf, festivalOn, isOff, placeOf, portOn, SHIP, type LifeState } from '@luismlorenzana/uma-life'
import { hasPlayed, type StoryState } from '@luismlorenzana/uma-engine'

export interface Exchange { day: number; cover: string; relieved: string }
export function onDuty(life: LifeState, id: string, day = life.day, trade?: Exchange) {
  if (!bondOf(life, id).aboard) return false
  if (trade?.day === day && (trade.cover === id || trade.relieved === id)) return trade.cover === id
  return !isOff({ game: 'cyberpunk', seed: life.seed, cast: life.cast, bonds: life.bonds }, id, day)
}

export function exchangeAllowed(life: LifeState, order: Exchange, prior?: Exchange) {
  const { day, cover, relieved } = order
  const free = (id: string) => life.cast[id] && bondOf(life, id).aboard && !life.visited.includes(id)
  return day === life.day && life.part === 'first' && day !== prior?.day && !life.fair && !life.evening &&
    !!free(cover) && !!free(relieved) && !onDuty(life, cover) && onDuty(life, relieved)
}

export function location(life: LifeState, id: string, trade?: Exchange) {
  const where = placeOf(life, 'cyberpunk', id)
  if (life.part !== 'first' || trade?.day !== life.day) return where
  if (trade.cover === id) return { ...where, area: SHIP, spot: 'bridge', doing: 'work' as const }
  if (trade.relieved === id) return { ...where, area: SHIP, spot: 'mess', doing: 'free' as const }
  return where
}

/** A sample without parties has no two-part introduction. */
export function contact(life: LifeState, id: string, story?: StoryState) {
  return !!bondOf(life, id).aboard || !life.cast[id]?.party || hasPlayed(story, `heroine/${id}/opening-2`)
}

export function canSee(life: LifeState, id: string, trade?: Exchange) {
  return life.part !== 'first' || !onDuty(life, id, life.day, trade)
}

export function weekOf(life: LifeState) {
  const book = calendarOf('cyberpunk')
  return book.weekdays.map((_, ahead) => {
    const day = life.day + ahead
    const { season, weekday, day: n } = dateOf('cyberpunk', day)
    return { day, when: `${book.weekdays[weekday]} · ${book.seasons[season]} ${n}`,
      festival: festivalOn('cyberpunk', day, life.days)?.name, port: portOn('cyberpunk', day) }
  })
}

export function localDay(life: LifeState, id: string, name: string) {
  if (!name || life.days?.some(d => d.id === id) || festivalOn('cyberpunk', life.day, life.days)) return
  const { season, day } = dateOf('cyberpunk', life.day)
  return { id, name, season, day, small: true as const }
}
