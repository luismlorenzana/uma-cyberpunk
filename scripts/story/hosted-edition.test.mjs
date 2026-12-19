import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { require as loadTs } from 'tsx/cjs/api'

const { verifyLocalEdition, stageHostedEdition, verifyHostedEdition, selectHostedEdition, readHostedEditionSelection } = loadTs('./hosted-edition.ts', import.meta.url)
const { GenerationConflict, CAMPAIGN_PREFIX } = loadTs('../art/storage.ts', import.meta.url)
const { EDITION_POINTER, editionArchive } = loadTs('../../packages/domain/src/story/edition.ts', import.meta.url)
const pin = (extension, dir, bytes) => {
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  return { path: `edition/${dir}/${sha256}.${extension}`, bytes: bytes.length, sha256 }
}

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'cyber-edition-hosted-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const release = 'edition-fixture'
  const data = Buffer.from('{}')
  const art = Buffer.alloc(40)
  const page = pin('json', 'files', data)
  page.path = page.path.replace('files/', 'files/pack.')
  const image = pin('png', 'art', art)
  const archive = editionArchive(release)
  const manifest = { schemaVersion: 1, campaign: 'edition', release, frame: false, pages: [page], art: [image] }
  const write = async (path, bytes) => {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), bytes)
  }
  await write(page.path, data)
  await write(image.path, art)
  await write(archive, JSON.stringify(manifest))
  const objects = new Map()
  const writes = []
  const remote = {
    read: async path => objects.get(path) ?? null,
    put: async (path, bytes, expected, immutable = false) => {
      assert(path.startsWith(CAMPAIGN_PREFIX + 'edition/'))
      if ((objects.get(path)?.generation ?? '0') !== expected) throw new GenerationConflict('stale fixture')
      objects.set(path, { bytes, generation: String(writes.length + 1) })
      writes.push({ path, immutable })
    },
  }
  return { root, release, archive, image, manifest, write, remote, objects, writes }
}

test('the publisher verifies exact payloads and cannot touch a ranked pointer or select on stage', async t => {
  const f = await fixture(t)
  const pointer = CAMPAIGN_PREFIX + EDITION_POINTER
  assert.equal((await verifyLocalEdition(f.root, f.release)).payloads, 2)
  assert.equal((await stageHostedEdition(f.root, f.remote, f.release)).selected, false)
  assert.equal(await f.remote.read(pointer), null)
  assert(f.writes.every(row => row.immutable))
  assert.equal((await verifyHostedEdition(f.remote, f.release)).payloads, 2)
  await assert.rejects(selectHostedEdition(f.remote, f.release, 'different-release'), /changed to empty/)
  const image = CAMPAIGN_PREFIX + f.image.path
  const approved = f.objects.get(image)
  f.objects.set(image, { ...approved, bytes: Buffer.alloc(f.image.bytes, 1) })
  await assert.rejects(selectHostedEdition(f.remote, f.release, null))
  assert.equal(await f.remote.read(pointer), null)
  f.objects.set(image, approved)
  assert.equal((await selectHostedEdition(f.remote, f.release, null)).selected, true)
  assert.equal(f.writes.at(-1).path, pointer)
  assert.equal(f.writes.at(-1).immutable, false)
  assert.equal((await selectHostedEdition(f.remote, f.release, null)).selected, false)
})

test('a placeholder frame or damaged local payload cannot stage its archive', async t => {
  const f = await fixture(t)
  await f.write(f.image.path, Buffer.alloc(f.image.bytes, 1))
  await assert.rejects(verifyLocalEdition(f.root, f.release))
  await assert.rejects(stageHostedEdition(f.root, f.remote, f.release))
  assert.equal(await f.remote.read(CAMPAIGN_PREFIX + f.archive), null)
  await f.write(f.archive, JSON.stringify({ ...f.manifest, frame: true }))
  await assert.rejects(stageHostedEdition(f.root, f.remote, f.release), /playable edition archive/)
})

test('a versioned candidate can carry the selected profile and roll back only with verified archive bytes', async t => {
  const f = await fixture(t)
  const prior = await stageHostedEdition(f.root, f.remote, f.release)
  await selectHostedEdition(f.remote, f.release, null)
  const before = await readHostedEditionSelection(f.remote)
  const id = 'fixture-successor'
  const successor = {
    ...f.manifest, schemaVersion: 2, release: id,
    continuity: { profile: { partyRevision: 575, canonRevision: 1664 }, prior: { release: f.release, sha256: prior.manifestSha256 } },
  }
  await f.write(editionArchive(id), JSON.stringify(successor))
  const candidate = await stageHostedEdition(f.root, f.remote, id)
  assert.equal((await readHostedEditionSelection(f.remote)).release, f.release)
  await assert.rejects(verifyHostedEdition(f.remote, id, '0'.repeat(64)), /hash differs/)
  await assert.rejects(selectHostedEdition(f.remote, id, 'incorrect', before.generation), /changed to/)
  await assert.rejects(selectHostedEdition(f.remote, id, f.release, '0'), /generation changed/)
  await assert.rejects(selectHostedEdition(f.remote, id, f.release), /recorded pointer generation/)
  const archivePath = CAMPAIGN_PREFIX + f.archive
  const archived = f.objects.get(archivePath)
  f.objects.delete(archivePath)
  await assert.rejects(selectHostedEdition(f.remote, id, f.release, before.generation), /predecessor archive/)
  f.objects.set(archivePath, archived)
  assert.equal((await verifyHostedEdition(f.remote, id, candidate.manifestSha256)).release, id)
  const promoted = await selectHostedEdition(f.remote, id, f.release, before.generation)
  assert.equal(promoted.manifestSha256, candidate.manifestSha256)
  const rolledBack = await selectHostedEdition(f.remote, f.release, id, promoted.generation)
  assert.equal(rolledBack.manifestSha256, prior.manifestSha256)
  assert.equal((await verifyHostedEdition(f.remote, id)).release, id)
})

const { readEditionInput } = loadTs('./edition-source.ts', import.meta.url)
const { proveEditionCompatibility } = loadTs('./edition-compatibility.ts', import.meta.url)

test('BOOK schema 1 composes the declared source roles and reports missing roles', async t => {
  const f = await fixture(t)
  const book = { schema: 1, game: 'cyberpunk', roles: {
    text: ['one/chapters', 'two/worlds', 'three/relationships'], registers: ['four/registers', 'five/casting.json'],
  } }
  await f.write('game/BOOK.json', JSON.stringify(book))
  await assert.rejects(async () => readEditionInput({ book: join(f.root, 'game/BOOK.json') }), /chapters, worlds, relationships, registers, casting/)
  for (const file of ['one/chapters/ne-invented.json', 'two/worlds/invented.json', 'three/relationships/register.json',
    'four/registers/approved-duets.json', 'four/registers/bridge-cues.json', 'five/casting.json']) await f.write(file, '{}')
  const resolved = readEditionInput({ book: join(f.root, 'game/BOOK.json') })
  assert.deepEqual(Object.keys(resolved.input.files), ['casting.json', 'chapters/ne-invented.json', 'worlds/invented.json'])
  assert.deepEqual(resolved.receipt.roles, { chapters: 'one/chapters', worlds: 'two/worlds', relationships: 'three/relationships',
    registers: 'four/registers', casting: 'five/casting.json' })
  assert.equal(resolved.supplements.relationships, join(f.root, 'three/relationships/register.json'))
  assert.match(resolved.receipt.bookSha256, /^[a-f0-9]{64}$/)
})

test('profile compatibility accepts new revisions and labels and refuses re-keyed seats or chapters', () => {
  const id = 'ne-invented'
  const chapter = { id, world: 'haven', scenes: [], needs: [], leads: [], missions: [] }
  const catalog = { partyRevision: 575, canonRevision: 1664, placeholders: [], pairs: [], enemies: [], chapters: [{ id, flags: [] }],
    parties: Array.from({ length: 40 }, (_, i) => ({ number: i + 1, seats: [{ id: 'seat-' + i, speaker: 'actor-' + i, name: 'Crew' }] })) }
  const prior = { catalog, story: { chapters: { [id]: chapter } } }
  const next = structuredClone(prior)
  next.catalog.partyRevision++
  next.catalog.canonRevision++
  next.catalog.parties[0].seats[0].name = 'Officer'
  assert.deepEqual(proveEditionCompatibility(prior, next), { priorChapters: 1, successorChapters: 1 })
  const changed = structuredClone(next)
  changed.catalog.parties[0].seats[0].speaker = 'other-actor'
  assert.throws(() => proveEditionCompatibility(prior, changed), /continuity differs: parties/)
  next.catalog.chapters[0].id = 'ne-rekeyed'
  next.story.chapters = { 'ne-rekeyed': { ...chapter, id: 'ne-rekeyed' } }
  assert.throws(() => proveEditionCompatibility(prior, next), /continuity differs: ne-invented/)
})


const { bindEditionDates, readEditionUc43 } = loadTs('./edition-dates.ts', import.meta.url)

test('accepted date intake binds exactly three scenesets, their invitation outcome and the perk tiers', async t => {
  const f = await fixture(t)
  const seat = 'invented-heroine'
  const tiers = ['early', 'middle', 'romance', 'top']
  const romances = ['romance', 'true-love'].map(kind => ({
    chapter: 'ne-social-' + kind, kind, accept: 'ne-social-' + kind + '-accepted',
  }))
  const rows = []
  const placement = []
  for (const n of [1, 2, 3]) {
    const id = 'ne-date-' + seat + '-' + n
    const romance = romances[n === 3 ? 1 : 0]
    const flag = id + '-ember'
    const raw = {
      schemaVersion: 1, id, world: 'home', layer: 'scripted', number: n, danger: 1, leads: [101], needs: [romance.chapter],
      scenes: [{
        id: 'invitation', place: 'dock', trigger: { talk: 'dock' }, cast: [{ heroine: seat }],
        steps: [{ line: { speaker: seat, text: 'I would like you to stay here with me.' } }, { choice: [
          { text: 'Stay', then: [{ flag: { flag, set: true } }, { narrate: 'Morning light reaches the dock.' }] },
          { text: 'Another night', then: [{ line: { speaker: seat, text: 'Of course. I am glad you came tonight.' } }] },
        ] }],
      }],
    }
    const bytes = Buffer.from(JSON.stringify(raw))
    await f.write('dates/' + id + '.json', bytes)
    const watch = n === 1 ? 'free' : n === 2 ? 'shore' : 'either'
    placement.push({ id, seat, n, stage: romance.kind, watch, worlds: ['home'], places: { home: ['dock'] },
      requires: romance.accept, accept: flag, number: n, danger: 1, leads: [101], needs: raw.needs })
    rows.push({ chapter: id, seat, n, stage: romance.kind, watch, world: 'home', places: ['dock'],
      requires: romance.accept, accept: flag, title: 'Invented date ' + n, sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  const source = { root: f.root, dates: { schemaVersion: 1, dates: rows }, placement, expanded: [],
    perks: { schemaVersion: 1, slots: tiers, seats: { [seat]: Object.fromEntries(tiers.map(tier => [tier, 'I can cover this position.'])) } } }
  const catalog = { parties: [{ seats: [{ id: seat, speaker: seat }] }], chapters: [], relationships: { profiles: { [seat]: romances } } }
  const story = { worlds: { home: { locations: [{ id: 'dock' }] } } }
  const files = {}
  const pins = {}
  const bound = bindEditionDates(source, catalog, story, files, pins)
  assert.equal(bound.plans.length, 3)
  assert.equal(bound.plans[1].date.watch, 'shore')
  assert.deepEqual(Object.keys(bound.social.perks[seat]), tiers)
  assert.equal(pins['relationships/dates/' + rows[2].chapter + '.json'], rows[2].sha256)
  const wrong = structuredClone(source)
  wrong.dates.dates[0].sha256 = '0'.repeat(64)
  assert.throws(() => bindEditionDates(wrong, catalog, story, {}, {}), /receipt pin differs/)
  const unsupported = structuredClone(source)
  unsupported.dates.dates[0].requires = romances[1].accept
  assert.throws(() => bindEditionDates(unsupported, catalog, story, {}, {}), /approved seat, stage, milestone/)
  await f.write('dates.json', '{}')
  assert.throws(() => readEditionUc43(undefined, join(f.root, 'register.json'), f.root, undefined), /accepted Story handback/)
})
