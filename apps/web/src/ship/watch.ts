// docs/life.md. Life publishes the rotation. Only today's pair of exceptions belongs to the ship.
import { bondOf, calendarOf, calendarYearLabel, dateOf, festivalOn, isOff, placeOf, PORT, portOn, SHIP, skyOf, waysFor, type LifeState } from '@luismlorenzana/uma-life'
import { hasPlayed, type StoryState } from '@luismlorenzana/uma-engine'

export interface Exchange { day: number; cover: string; relieved: string }

// Posting the crew (docs/ship.md, "Posting the crew"): the Captain posts one of the crew to each working room for its Duty watch. A post
// stands until it's changed; whoever holds it works three days, rests the fourth (off the bill, free in the mess), and is back on the
// fifth, all of it counted from the day she was posted, so nothing has to be kept but who and since when.
export const POST_ROOMS = ['garden', 'workshop', 'med-bay', 'observation'] as const
export type PostRoom = typeof POST_ROOMS[number]
export interface Post { id: string; since: number }
export type Posts = Partial<Record<PostRoom, Post>>
/** Today's swap and the standing posts: what the ship keeps of the watch bill. */
export interface Bill { exchange?: Exchange; posts?: Posts }
export const SHIFT = 3, REST = 1
/** Life's ship spot for each post: where she's found on Duty watch. */
export const POST_SPOT: Readonly<Record<PostRoom, string>> = { garden: 'garden', workshop: 'workshop', 'med-bay': 'medbay', observation: 'observation' }
export const working = (post: Post, day: number) => day >= post.since && (day - post.since) % (SHIFT + REST) < SHIFT
export const resting = (post: Post, day: number) => day >= post.since && !working(post, day)
/** Her post, if she has one. */
export function postOf(bill: Bill | undefined, id: string): [PostRoom, Post] | undefined {
  return (Object.entries(bill?.posts ?? {}) as [PostRoom, Post][]).find(([, p]) => p.id === id)
}

export function onDuty(life: LifeState, id: string, day = life.day, bill?: Bill) {
  if (!bondOf(life, id).aboard) return false
  const trade = bill?.exchange
  if (trade?.day === day && (trade.cover === id || trade.relieved === id)) return trade.cover === id
  const post = postOf(bill, id)?.[1]
  if (post && day >= post.since) return working(post, day)
  return !isOff({ game: 'cyberpunk', seed: life.seed, cast: life.cast, bonds: life.bonds }, id, day)
}

/** Two crew on opposite shifts, as the watch bill stands with its posts, so the bill never offers a swap this refuses. */
export function exchangeAllowed(life: LifeState, order: Exchange, prior?: Exchange, posts?: Posts) {
  const { day, cover, relieved } = order, bill = { ...(posts && { posts }) }
  const free = (id: string) => life.cast[id] && bondOf(life, id).aboard && !life.visited.includes(id)
  return day === life.day && life.part === 'first' && day !== prior?.day && !life.fair && !life.evening &&
    !!free(cover) && !!free(relieved) && !onDuty(life, cover, day, bill) && onDuty(life, relieved, day, bill)
}

let own = 0
/** Life's own placement, under what the ship keeps over it (`keepPlaces`, in `whereabouts.ts`): where the ship's rules start from. */
function lifePlace(life: LifeState, id: string) {
  own += 1
  try { return placeOf(life, 'cyberpunk', id) } finally { own -= 1 }
}
/** Whether `location` is asking Life for its own placement, so the ship's keeper stands aside. */
export const askingLife = () => own > 0

/**
 * Where she is, as the ship has it: Life's place, with today's swap and the posts over it, and nobody ashore unless there's shore leave
 * today (`shore`, from `shoreLeave` in `ship.ts`): shore leave is in a freed capital, so until one's free, a port day's crew stay aboard.
 * Life's own Visit, visits, dates and who's where follow it too (`whereabouts.ts`).
 */
export function location(life: LifeState, id: string, bill?: Bill, shore = false) {
  const placed = lifePlace(life, id), trade = bill?.exchange
  const where = placed.area === PORT && !shore ? { ...placed, area: SHIP, spot: 'mess', doing: 'free' as const } : placed
  if (life.part === 'first' && trade?.day === life.day) {
    if (trade.cover === id) return { ...where, area: SHIP, spot: 'bridge', doing: 'work' as const }
    if (trade.relieved === id) return { ...where, area: SHIP, spot: 'mess', doing: 'free' as const }
  }
  // At her post on Duty watch; resting, she's free in the mess all day.
  const posted = bondOf(life, id).aboard ? postOf(bill, id) : undefined
  if (posted && resting(posted[1], life.day)) return { ...where, area: SHIP, spot: 'mess', doing: 'free' as const }
  if (posted && life.part === 'first' && working(posted[1], life.day)) return { ...where, area: SHIP, spot: POST_SPOT[posted[0]], doing: 'work' as const }
  return where
}

/** A hand at her post (docs/life.md, "Watches and ports"): standing part of her watch with her, the way she'd take today, as Life's own
 * hand goes. The on-watch door and the watch bill both send it; the roster checks she's at work. */
export function handFor(life: LifeState, id: string) {
  const ways = waysFor(skyOf(life, 'cyberpunk'), id, life.day), way = ways.find((w) => w === 'hand') ?? ways[0]
  return { type: 'life/visit' as const, with: [id], as: 'hand' as const, ...(way && { way }) }
}
/** What a hand gave, in the ship's words. */
export const handSays = (name: string, gained: number) => `You stood part of her watch with ${name}. Morale +${gained}.`

/** Open Channel (docs/life.md, "The Captain's own days"): every channel stays open that day. Its day is the pack's: the calendar's
 * `open-channel` festival, or the year's second festival when the pack names none so. */
export const OPEN_CHANNEL = 'open-channel'
export function openChannel(day: number) {
  const { festivals } = calendarOf('cyberpunk'), it = festivals.find((f) => f.id === OPEN_CHANNEL) ?? festivals[1], at = dateOf('cyberpunk', day)
  return !!it && at.season === it.season && at.day === it.day
}
/** A day as the ship's log writes it, on the pack's calendar: the season's name, the day, and the year as the pack labels it. */
export const logDate = (day: number) => { const at = dateOf('cyberpunk', day); return `${calendarOf('cyberpunk').seasons[at.season]} ${at.day} · ${calendarYearLabel('cyberpunk', day)}` }

/** A sample without parties has no two-part introduction. On Open Channel, anyone you've met can be called, her own channel open or not. */
export function contact(life: LifeState, id: string, story?: StoryState) {
  return !!bondOf(life, id).aboard || !life.cast[id]?.party || hasPlayed(story, `heroine/${id}/opening-2`) || (openChannel(life.day) && !!bondOf(life, id).tier)
}

export function canSee(life: LifeState, id: string, bill?: Bill) {
  return life.part !== 'first' || !onDuty(life, id, life.day, bill)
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

/** A freed capital's Free Day (docs/life.md, "The Captain's own days"): kept the day its chapter ends, under the system's name, or, when
 * that day's a festival already or another kept day holds it, the next day that isn't. Never lost. Nothing when it's kept already. */
export function localDay(life: LifeState, id: string, name: string) {
  if (!name || life.days?.some(d => d.id === id)) return
  let day = life.day
  while (festivalOn('cyberpunk', day, life.days)) day += 1
  const { season, day: n } = dateOf('cyberpunk', day)
  return { id, name, season, day: n, small: true as const }
}
