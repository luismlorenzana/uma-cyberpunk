// The cast pack's import, on an invented Ranker plan and an invented uma-quest pack.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { castFromPlan, picturesFrom, picturesFromRanker, profilesFrom } from './import-cast.mjs'

test('the Ranker’s own pictures fill in what a heroine lacks: face, art and splash, keeping uma-quest’s', () => {
  const cast = castFromPlan(planForRanker())
  picturesFrom({ characters: [{ role: 'boss', id: 'guest-two', images: { face: 'images/guest-two-face.png' } }] }, cast)
  const copies = picturesFromRanker([
    { id: 'guest-one', images: { face: 'assets/cast/guest-one-face.ab12.webp', art: 'assets/cast/guest-one-art.cd34.webp', splash: 'assets/cast/guest-one-splash.ef56.webp' } },
    { id: 'guest-two', images: { face: 'assets/cast/guest-two-face.0000.webp', art: 'assets/cast/guest-two-art.1111.webp' } },
    { id: 'guest-three', images: { face: '../outside/guest-three-face.webp', art: 'assets/cast/guest-three-art.gif' } },
  ], cast)
  assert.deepEqual(copies, [
    { from: 'assets/cast/guest-one-face.ab12.webp', to: 'images/guest-one-face.webp' },
    { from: 'assets/cast/guest-one-art.cd34.webp', to: 'images/guest-one-art.webp' },
    { from: 'assets/cast/guest-one-splash.ef56.webp', to: 'images/guest-one-splash.webp' },
    { from: 'assets/cast/guest-two-art.1111.webp', to: 'images/guest-two-art.webp' },
  ])
  assert.deepEqual(cast.heroines.map((x) => x.images ?? null), [
    { face: 'images/guest-one-face.webp', art: 'images/guest-one-art.webp', splash: 'images/guest-one-splash.webp' },
    { face: 'images/guest-two-face.png', art: 'images/guest-two-art.webp' },
    null,
  ])
  assert.deepEqual(picturesFromRanker(null, castFromPlan(planForRanker())), [])
})

test('profile facts: a sister’s own profile, uma-quest’s tags by identity with their names, a heroine’s details', () => {
  const cast = castFromPlan(plan)
  const found = profilesFrom({
    sisters: [{ outfitId: 900000102, relation: 'younger sister', age: 'an era', profile: 'Her own words.' }],
    tags: {
      vocabularies: { classes: [{ id: 'ranger', name: 'Ranger' }], personalities: [{ id: 'quiet', name: 'Quiet' }], storyTypes: [] },
      umas: { 9000001: { class: { id: 'ranger', why: 'A' }, personality: { id: 'quiet', why: 'B' } }, s900000102: { story: { id: 'fate', why: 'C' } } },
    },
    units: [{ id: 'guest-one', details: ['5★', 'Flame'] }, { id: 'guest-two', sourceTier: 'regular' }],
  }, cast)
  assert.equal(found, 4)
  assert.deepEqual(cast.umas[0].about, { tags: { class: { id: 'ranger', name: 'Ranger', why: 'A' }, personality: { id: 'quiet', name: 'Quiet', why: 'B' } } })
  assert.deepEqual(cast.umas[1].about, { sister: { relation: 'younger sister', era: 'an era', text: 'Her own words.' }, tags: { story: { id: 'fate', name: 'fate', why: 'C' } } })
  assert.equal(cast.umas[2].about, undefined)
  assert.deepEqual(cast.heroines.map((x) => x.details ?? null), [['5★', 'Flame'], ['regular'], null])
  assert.deepEqual([cast.umas[0].playstyle, cast.umas[1].identity], ['pace-late', 's900000102'])
})

function planForRanker() {
  return { kind: 'tier-plan', boards: [], rankerCanon: rankings }
}

const rankings = { franchiseRankings: [
  { id: 'gen', tiers: [{ tier: 'T1', slots: [
    { spot: 1, pick: { id: 'guest-one', name: 'Guest One', franchise: 'alpha' } },
    { spot: 2, pick: { id: 'guest-two', name: 'Guest Two', franchise: 'alpha' } }, { spot: 3, pick: null }] }] },
  { id: 'group-5', tiers: [{ tier: 'T5', slots: [{ spot: 1, pick: { id: 'guest-three', name: 'Guest Three', franchise: 'beta' } }] }] },
] }

const plan = {
  kind: 'tier-plan', generatedAt: '2026-11-12T00:00:00.000Z', profilesRevision: 6,
  boards: [
    { id: 'umas', revision: 337, order: [
      { order: 1, id: '900000101', tier: 'T1', batch: 1, name: 'Runner One', title: 'Look', outfitId: 900000101, characterId: 9000001, identity: '9000001', sister: false, playstyle: 'pace-late' },
      { order: 2, id: '900000102', tier: 'T2', batch: 2, name: 'Runner One’s sister', outfitId: 900000102, characterId: 9000001, identity: 's900000102', sister: true },
      { order: 150, id: '900000201', tier: 'F', name: 'Runner Two', outfitId: 900000201, characterId: 9000002, sister: false },
    ] },
    { id: 'npcs', order: [
      { order: 1, id: '9000003', tier: 'SS', name: 'Rival Three', characterId: 9000003, defaultOutfit: 900000301 },
      { order: 2, id: '9000001', tier: 'S', name: 'Runner One', characterId: 9000001, defaultOutfit: 900000101 },
    ] },
  ],
  rankerCanon: rankings,
}

test('the five boards order the characters, and a name the earlier pack held stays', () => {
  const first = { id: 'invented-a', name: 'Guest A' }
  const second = { id: 'invented-b', name: 'Guest B' }
  const plan = { kind: 'tier-plan', boards: [], rankerCanon: {
    franchiseRankings: [
      { id: 'uma', tiers: [{ tier: 'T1', slots: [{ spot: 7, pick: { ...second, outfitId: null } }] }] },
      { id: 'gen', tiers: [{ tier: 'T7', slots: [{ spot: 2, pick: second }] }] },
    ],
  } }
  const { heroines } = castFromPlan(plan, [first, { ...second, name: 'An older name', board: 'an older board' }])
  assert.deepEqual(heroines.map(({ id, name, board, tier }) => [id, name, board, tier]), [[second.id, 'Guest B', 'uma', 'T1'], [first.id, 'Guest A', 'none', '']])
  assert.deepEqual(heroines[0].franchiseRank, { board: 'uma', tier: 'T1', spot: 7 })
})

test('the cast comes from the Ranker: its batches and the NPCs by outfit, everyone on the five boards once', () => {
  const cast = castFromPlan(plan)
  assert.deepEqual(cast.umas.map((u) => [u.outfit, u.name, u.batch, u.sister, u.board]), [
    [900000101, 'Runner One', 1, false, 'umas'],
    [900000102, 'Runner One’s sister', 2, true, 'umas'],
    [900000301, 'Rival Three', null, false, 'npcs'],
  ])
  assert.deepEqual(cast.heroines.map((x) => [x.id, x.board]), [['guest-one', 'gen'], ['guest-two', 'gen'], ['guest-three', 'group-5']])
  assert.deepEqual([cast.ranker.boardRevision, cast.ranker.profilesRevision, cast.ranker.franchiseRankings.map((b) => b.id)], [337, 6, ['gen', 'group-5']])
  assert.throws(() => castFromPlan({ kind: 'tier-board' }), /Ranker’s plan/)
})

test('pictures come from uma-quest’s pack only for the very outfit, and for the same board id', () => {
  const cast = castFromPlan(plan)
  const questPack = { characters: [
    { role: 'hero', id: '9000001', outfit: { id: 900000101 }, images: { face: 'images/9000001-face.png', art: 'images/9000001-art.png' } },
    { role: 'hero', id: '9000003', outfit: { id: 900000399 }, images: { face: 'images/9000003-face.png' } },
    { role: 'boss', id: 'guest-two', images: { face: 'images/guest-two-face.png' } },
  ] }
  assert.equal(picturesFrom(questPack, cast), 2)
  assert.deepEqual(cast.umas.map((u) => u.images?.face ?? null), ['images/9000001-face.png', null, null])
  assert.deepEqual(cast.heroines.map((x) => x.images?.face ?? null), [null, 'images/guest-two-face.png', null])
  assert.equal(picturesFrom(null, castFromPlan(plan)), 0)
})
