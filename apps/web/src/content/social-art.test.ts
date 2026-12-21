import { describe, expect, it, vi } from 'vitest'
import { facings, parseSocialArt, placeSocialCrew, socialSplash, walkingSet, type SocialArt, type WalkSet } from './social-art'
vi.mock('./client', () => ({ CONTENT: {} }))

const names = ['dock-first', 'dock-second', 'dress-one', 'dress-two', 'outdoors']
const digest = 'a'.repeat(64)
const atlas = { path: 'campaign/files/pack.' + digest + '.png', sha256: digest, bytes: 300, width: 32, height: 32 }
const standing = Object.fromEntries(facings.map(facing => [facing, { x: 0, y: 0 }])) as WalkSet['standing']
const walking = Object.fromEntries(facings.map(facing => [facing, [{ x: 16, y: 0, ms: 100 }]])) as WalkSet['walking']
const scope = { lane: 'ranked', release: 'invented-book', manifestSha256: 'd'.repeat(64) } as const
const fixture: SocialArt = { ...scope, schemaVersion: 1, revision: 'invented-v1', walkLooks: names,
  walk: names.map(lookId => ({ actorId: 'officer-one', lookId, atlas, cell: [16, 16], foot: [8, 15], standing, walking })),
  locations: { 'ship-deck': [{ id: 'walk', x: 23, y: 48, depth: 41, facing: 'W', lookId: names[0]!, end: [64, 48] },
    { id: 'idle', x: 38, y: 67, depth: 63, facing: 'E', lookId: names[1]! }] },
  splashes: [{ dateId: 'shore-visit', venueId: 'dock', sceneId: 'begins', cueId: 'steps[0]', participantIds: ['officer-one'], image: atlas }] }

describe('signed social art inputs', () => {
  it('validates five exact authored IDs, facing bounds, timing and native placement', () => {
    const art = parseSocialArt(fixture, scope)
    for (const look of names) expect(walkingSet(art, 'officer-one', look)?.walking.W[0]?.ms).toBe(100)
    expect(walkingSet(art, 'another-officer', names[0]!)).toBeUndefined()
    const people = [{ id: 'officer-one', name: 'One' }, { id: 'officer-two', name: 'Two' }, { id: 'officer-three', name: 'Three' }]
    const stage = placeSocialCrew('ship-deck', people, art)
    expect(stage.map(row => row.id)).toEqual(['walk', 'idle'])
    expect(stage[0]?.end).toEqual([64, 48])
    expect(stage[1]?.end).toBeUndefined()
    expect(placeSocialCrew('unmapped-port', people, art).map(row => row.lookId)).toEqual(['', '', ''])
    expect(() => parseSocialArt(fixture, { ...scope, lane: 'edition' })).toThrow()
    expect(() => parseSocialArt({ ...fixture, walk: [{ ...fixture.walk[0], walking: { ...walking, E: [{ x: 31, y: 0, ms: 1 }] } }] }, scope)).toThrow()
  })

  it('uses approved event images only at the same venue, cue and participants', () => {
    const art = parseSocialArt(fixture, scope)
    const cue = fixture.splashes![0]!
    expect(socialSplash(art, cue)).toEqual(atlas)
    expect(socialSplash(art, { ...cue, venueId: 'elsewhere' })).toBeUndefined()
    expect(socialSplash(art, { ...cue, participantIds: ['officer-two'] })).toBeUndefined()
    expect(socialSplash(art, { ...cue, cueId: 'steps[1]' })).toBeUndefined()
  })
})
