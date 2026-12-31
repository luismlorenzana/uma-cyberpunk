// The people aboard (docs/ship.md, "The people aboard"): the Steward and the residents, in the game's own words until the pack names them;
// residents posted like the crew and never away; and the Steward's welcome on a pair's first day aboard.
import type { Person, World } from '@luismlorenzana/uma-engine'
import { STRANGER, type LifeState } from '@luismlorenzana/uma-life'
import { describe, expect, it } from 'vitest'
import { roster } from '../roster'
import { economy, POSTED, type Economy } from './economy'
import { residentName, residentsOf, RESIDENT_POSTS, stewardName, welcomeFor } from './people'
import { empty, ship, type Ship } from './ship'

const nobody = (_: string): Person | undefined => undefined
const pack: Record<string, Person> = { steward: { name: 'Stand-in Steward' }, 'resident-1': { name: 'Stand-in One', work: 'medbay' }, 'resident-2': { name: 'Stand-in Two', work: 'workshop' } }
const fromPack = (id: string) => pack[id]
const worldOf = (more: Record<string, unknown>) => ({ read: (id: string) => more[id], game: 'cyberpunk' }) as unknown as World
function lifeOf(): LifeState {
  const cast = { 'crew-1': { party: 1 } }, bonds = { 'crew-1': { ...STRANGER, tier: 'friend' as const, aboard: true as const } }
  return { ...roster.start({ game: 'cyberpunk', random: () => () => 0.3 } as unknown as World), cast, bonds }
}

describe('the people aboard', () => {
  it('has a resident by each of the game’s posts until the pack names its own, and then the pack’s, where her work says', () => {
    expect(residentsOf(nobody).map((r) => [r.id, r.post, r.name])).toEqual(RESIDENT_POSTS.map((post, i) => [`resident-${i + 1}`, post, undefined]))
    expect(residentsOf(nobody).map(residentName)).toEqual(['The resident at the garden', 'The resident at the workshop', 'The resident at the med bay'])
    expect(residentsOf(fromPack).map((r) => [r.id, r.post, residentName(r)])).toEqual([['resident-1', 'med-bay', 'Stand-in One'], ['resident-2', 'workshop', 'Stand-in Two']])
    expect([stewardName(nobody), stewardName(fromPack)]).toEqual(['The Steward', 'Stand-in Steward'])
  })
  it('posts a resident like the crew, with no bond and never out on a cutter, and her room keeps working while the crew are away', () => {
    const life = lifeOf(), fitted: Ship = { ...empty, rooms: ['garden'] }
    const s = ship.apply(fitted, { type: 'ship/post', room: 'garden', id: 'resident-1' }, worldOf({ life })).state
    expect(s.posts).toEqual({ garden: { id: 'resident-1', since: life.day } })
    const at = (posts: Ship['posts'], st: Economy) => economy.hear!(st, { type: 'life/day', day: life.day + 1 } as never, worldOf({ ship: { posts } })) as Economy
    const out = { ...economy.start(worldOf({})), away: [{ run: 'cutter', who: ['crew-1'], days: 0, fights: 0 }] }
    const base = at({}, out).have.galley!
    expect(at({ garden: { id: 'resident-1', since: life.day } }, out).have.galley! - base).toBe(POSTED.garden.galley)
    // Somebody out on a cutter isn't at her post.
    expect(at({ garden: { id: 'crew-1', since: life.day } }, out).have.galley).toBe(base)
  })
  it('welcomes each pair once, three welcomes in turn, and a new game starts having welcomed nobody', () => {
    expect(empty.welcomed).toEqual([])
    const once = ship.apply(empty, { type: 'ship/welcome', pairs: [2] }, worldOf({})).state
    expect(ship.apply(once, { type: 'ship/welcome', pairs: [1, 2] }, worldOf({})).state.welcomed).toEqual([1, 2])
    expect([1, 2, 3, 4].map(welcomeFor)).toEqual(['ship/welcome/1', 'ship/welcome/2', 'ship/welcome/3', 'ship/welcome/1'])
  })
})
