// Posting the crew (docs/ship.md, "Posting the crew"): one of the crew a working room, on its Duty watch; three days at her post, a day's
// rest, then back; what each room gives at the day's end; and the pace with somebody posted, which still neither starves nor floods.
import type { StoryState, World } from '@luismlorenzana/uma-engine'
import { STRANGER, type LifeState } from '@luismlorenzana/uma-life'
import { describe, expect, it } from 'vitest'
import { roster } from '../roster'
import { economy, POSTED, STORES, type Economy } from './economy'
import { pace } from './pace'
import { empty, ship, type Ship } from './ship'
import { location, onDuty, resting, working, type Post } from './watch'

const crew = Array.from({ length: 10 }, (_, i) => `crew-${i}`)
function lifeOf(): LifeState {
  const cast = Object.fromEntries(crew.map((id) => [id, { party: 1 }]))
  const bonds = Object.fromEntries(crew.map((id) => [id, { ...STRANGER, tier: 'friend' as const, aboard: true as const }]))
  return { ...roster.start({ game: 'cyberpunk', random: () => () => 0.3 } as unknown as World), cast, bonds }
}
const worldOf = (more: Record<string, unknown>) => ({ read: (id: string) => more[id], game: 'cyberpunk' }) as unknown as World
const post = (s: Ship, room: 'garden' | 'workshop' | 'med-bay' | 'observation', id: string | null, more: Record<string, unknown>) =>
  ship.apply(s, { type: 'ship/post', room, id }, worldOf(more)).state

describe('posting the crew', () => {
  it('works her three days, rests her the fourth, and has her back the fifth, counted from the day she was posted', () => {
    const p: Post = { id: 'a', since: 10 }
    expect([9, 10, 11, 12, 13, 14, 17].map((d) => [working(p, d), resting(p, d)])).toEqual([[false, false], [true, false], [true, false], [true, false], [false, true], [true, false], [false, true]])
  })
  it('puts her at her post on Duty watch and on duty, and free in the mess on her day off', () => {
    const life = lifeOf(), id = crew[0]!
    const bill = { posts: { garden: { id, since: life.day } } }
    expect(onDuty(life, id, life.day, bill)).toBe(true)
    expect(location({ ...life, part: 'first' }, id, bill)).toMatchObject({ spot: 'garden', doing: 'work' })
    const off = { ...life, day: life.day + 3 }
    expect(onDuty(off, id, off.day, bill)).toBe(false)
    expect(location(off, id, bill)).toMatchObject({ spot: 'mess', doing: 'free' })
  })
  it('posts one of the crew aboard to a room that’s aboard, moves her if she’s posted elsewhere, and refuses what it can’t', () => {
    const life = lifeOf(), more = { life, story: { played: [] } as unknown as StoryState }
    expect(() => post(empty, 'garden', crew[0]!, more)).toThrow('isn’t aboard')
    expect(() => post(empty, 'med-bay', crew[0]!, more)).toThrow('isn’t aboard')
    expect(() => post(empty, 'workshop', 'stranger', more)).toThrow('crew aboard')
    const fitted: Ship = { ...empty, rooms: ['garden', 'observation'] }
    let s = post(fitted, 'workshop', crew[0]!, more)
    expect(s.posts).toEqual({ workshop: { id: crew[0], since: life.day } })
    s = post(s, 'garden', crew[0]!, more)
    expect(s.posts).toEqual({ garden: { id: crew[0], since: life.day } })
    expect(post(s, 'garden', null, more).posts).toEqual({})
    const away = { ...economy.start(worldOf({})), away: [{ run: 'cutter', who: [crew[1]!], days: 0, fights: 0 }] }
    expect(() => post(s, 'workshop', crew[1]!, { ...more, stores: away })).toThrow('cutter')
    const tired = { ...more, life: { ...life, day: life.day + 3 } }
    expect(() => post(s, 'workshop', crew[0]!, tired)).toThrow('resting')
    const freed = { ...more, story: { played: [{ scene: 'home/a/capital' }, { scene: 'home/b/capital' }] } as unknown as StoryState }
    expect(post(fitted, 'med-bay', crew[2]!, freed).posts?.['med-bay']?.id).toBe(crew[2])
  })
  it('gives what each room gives at the day’s end, on a day she worked, and nothing on her day off', () => {
    const at = (posts: Ship['posts'], s: Economy, day: number) => economy.hear!(s, { type: 'life/day', day } as never, worldOf({ ship: { posts } })) as Economy
    const start = economy.start(worldOf({}))
    const all = { garden: { id: 'a', since: 1 }, workshop: { id: 'b', since: 1 }, 'med-bay': { id: 'c', since: 1 }, observation: { id: 'd', since: 1 } }
    const s = { ...start, worn: 2, away: [{ run: 'cutter', who: ['e'], days: 0, fights: 0 }] }
    const worked = at(all, s, 2), none = at({}, s, 2)
    expect(worked.have.galley! - none.have.galley!).toBe(POSTED.garden.galley)
    // The workshop's part comes in before the day's end mends the wear with parts, and the med bay mends one more.
    expect([worked.have.parts! - none.have.parts!, (none.worn ?? 0) - (worked.worn ?? 0)].reduce((a, b) => a + b)).toBe(POSTED.workshop.parts + POSTED.mend)
    expect(worked.away[0]!.days - none.away[0]!.days).toBe(POSTED.sooner)
    // The day that ends as day 5 begins is day 4, her fourth at her post: she rested, and the garden gave nothing.
    expect(at(all, s, 5).have.galley).toBe(none.have.galley)
  })
})

describe('the pace with the crew posted (docs/ship.md, "The pace")', () => {
  it('still neither starves nor floods, with the gathering and without', () => {
    for (const gathering of [false, true]) {
      const { days, bought, short, lowest } = pace(90, { gathering, posted: true })
      expect([short, lowest >= 0, bought.length]).toEqual([0, true, 6])
      // The strongbox is never full, on any day (#386: the refits keep the credits working).
      for (const [i, d] of days.entries()) expect(d.credits, `day ${i + 1}`).toBeLessThan(STORES.stores.credits.cap)
    }
  })
  it('gives the numbers the docs give', () => {
    const plain = pace(90, { posted: true }), gathered = pace(90, { gathering: true, posted: true })
    expect([plain.bought, plain.refitted, plain.days[89]!.credits, gathered.bought, gathered.refitted]).toEqual([[1, 4, 16, 24, 36, 44], [58, 72, 90], 5, [1, 4, 12, 16, 26, 37], [44, 52, 61, 68, 76, 85]])
  })
})
