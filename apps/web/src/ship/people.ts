// The people aboard besides the crew (docs/ship.md, "The people aboard"): the Steward, who keeps the ship running, and the residents, each
// at her own work (the canon's `games/cyberpunk/hub.md`, "The ship"). The pack names them: `person/steward`, and `person/resident-<n>`
// with her `work`, a Life ship spot. Until it does, the game shows them in its own words: the Steward, and a resident by her post.
import type { Person } from '@luismlorenzana/uma-engine'
import { POST_ROOMS, POST_SPOT, type PostRoom } from './watch'

export const STEWARD = 'steward'
export const residentId = (n: number) => `resident-${n}`
export const isResident = (id: string) => /^resident-\d+$/.test(id)
/** The residents the ship has by her post, until the pack names its own: the garden's, the workshop's and the med bay's. */
export const RESIDENT_POSTS: readonly PostRoom[] = ['garden', 'workshop', 'med-bay']
/** The most residents read from the pack. */
const MOST = 12

export interface Resident {
  id: string
  /** Her name, once the pack has her. */
  name?: string
  /** The working room she keeps, from her `work` spot. */
  post: PostRoom
}
/** The working room a Life ship spot belongs to, if it's one. */
const postOfSpot = (spot: string | undefined): PostRoom | undefined => POST_ROOMS.find((r) => POST_SPOT[r] === spot)

/** The residents: the pack's, in order, each where her `work` says; or, while it has none, one by each of the game's posts. */
export function residentsOf(person: (id: string) => Person | undefined): Resident[] {
  const found: Resident[] = []
  for (let n = 1; n <= MOST; n += 1) {
    const her = person(residentId(n))
    if (!her) break
    found.push({ id: residentId(n), name: her.name, post: postOfSpot(her.work) ?? RESIDENT_POSTS[(n - 1) % RESIDENT_POSTS.length]! })
  }
  return found.length ? found : RESIDENT_POSTS.map((post, i) => ({ id: residentId(i + 1), post }))
}

/** The game's own words for a room's resident, while she has no name. */
export const POST_SAYS: Readonly<Record<PostRoom, string>> = { garden: 'the garden', workshop: 'the workshop', 'med-bay': 'the med bay', observation: 'the lookout', battery: 'the battery', 'flight-deck': 'the flight deck', reactor: 'the reactor' }
/** What to call her: her name, or a resident by her post. */
export const residentName = (r: Resident) => r.name ?? `The resident at ${POST_SAYS[r.post]}`
/** What to call the Steward: her name, or the Steward. */
export const stewardName = (person: (id: string) => Person | undefined) => person(STEWARD)?.name ?? 'The Steward'

/** Which of the three welcomes a pair hears on its first day aboard (`ship/welcome/<n>`). */
export const welcomeFor = (pair: number) => `ship/welcome/${1 + ((pair - 1) % 3)}`
/** The game's own words for it, until the pack has the Steward's. */
export const WELCOME_SAYS = 'Welcome aboard. Your cabins are ready, and the mess is this way.'
