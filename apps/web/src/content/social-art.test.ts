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

  it('keeps authored positions with their exact speaker through location changes', () => {
    const port = 'fixture-port'
    const art = parseSocialArt({ ...fixture, locations: {
      ...fixture.locations,
      [port]: [{ id: 'arrival', actorId: 'officer-one', x: 20, y: 50, depth: 40, facing: 'S', lookId: names[4]! }],
    } }, scope)
    const crew = { id: '9900001', artActorId: 'officer-one', name: 'One' }
    const other = { id: '9900002', artActorId: 'other', name: 'Two' }
    expect(placeSocialCrew(port, [other], art)).toEqual([])
    const arrived = placeSocialCrew(port, [other, crew], art)
    expect(arrived).toMatchObject([{ personId: crew.id, actorId: crew.artActorId, sceneId: port, id: 'arrival' }])
    expect(walkingSet(art, arrived[0]!.actorId, arrived[0]!.lookId)?.atlas).toBe(art.walk[4]!.atlas)
    expect(placeSocialCrew('ship-deck', [crew], art)[0]?.lookId).toBe(names[0])
    expect(placeSocialCrew(port, [crew, other], art)).toEqual(arrived)
  })

  it('binds standard map art to Edition with its exact image and native anchors', () => {
    const edition = { ...scope, lane: 'edition' } as const
    const draft: SocialArt = { ...fixture, ...edition, walkLooks: [], walk: [], locations: {}, maps: {
      district: { party: 1, chapter: 'invented-home', scene: 'invented-arrival', place: 'harbor', art: atlas,
        anchors: ['workshop', 'stairs', 'street'].map((id, index) => ({ id, label: id, x: .25 + .2 * index, y: .5 })) },
    } }
    expect(parseSocialArt(draft, edition).maps?.district?.art).toBe(atlas)
    expect(() => parseSocialArt({ ...draft, lane: 'ranked' }, scope)).toThrow()
    expect(() => parseSocialArt({ ...draft, maps: undefined }, edition)).toThrow()
    const district = draft.maps!.district!
    expect(() => parseSocialArt({ ...draft, maps: { district: { ...district, anchors: district.anchors.slice(1) } } }, edition)).toThrow()
    expect(() => parseSocialArt({ ...draft, maps: { district: { ...district, art: { ...atlas, width: 0 } } } }, edition)).toThrow()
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
