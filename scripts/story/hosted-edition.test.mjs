import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { require as loadTs } from 'tsx/cjs/api'

const { verifyLocalEdition, stageHostedEdition, verifyHostedEdition, selectHostedEdition, readHostedEditionSelection } = loadTs('./hosted-edition.ts', import.meta.url)
const { GenerationConflict, CAMPAIGN_PREFIX } = loadTs('../art/storage.ts', import.meta.url)
const { campaignPreviewIndex } = loadTs('../../packages/domain/src/story/campaign.ts', import.meta.url)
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
  const catalog = { parties: [{ number: 1, seats: [{ id: seat, speaker: seat }] }], chapters: [], relationships: { profiles: { [seat]: romances } } }
  const story = { worlds: { home: { locations: [{ id: 'dock' }] } } }
  const files = {}
  const pins = {}
  const bound = bindEditionDates(source, catalog, story, files, pins)
  assert.equal(bound.plans.length, 3)
  assert.equal(bound.plans[1].date.watch, 'shore')
  assert.deepEqual(Object.keys(bound.social.perks[seat]), tiers)
  assert.equal(bound.social.dailyDates, undefined)
  const daily = { ...source, dailyDates: rows.slice(0, 2).map(row => row.chapter) }
  assert.deepEqual(bindEditionDates(daily, catalog, story, {}, {}).social.dailyDates, daily.dailyDates)
  assert.throws(() => bindEditionDates({ ...daily, dailyDates: [rows[1].chapter] }, catalog, story, {}, {}), /Dating-stage route aboard/)
  assert.throws(() => bindEditionDates(daily, { ...catalog, parties: [{ ...catalog.parties[0], number: 3 }] }, story, {}, {}), /first-pair heroine/)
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

const { readEditionPresentation } = loadTs('./edition-presentation.ts', import.meta.url)
const { preflightEditionPresentation } = loadTs('./edition-presentation-preflight.ts', import.meta.url)
const { parsePack } = loadTs('../../packages/domain/src/story/parse.ts', import.meta.url)

async function presentationFixture(t) {
  const f = await fixture(t)
  const date = 'ne-date-invented-1', relationship = 'ne-social-invented-romance', operation = 'ne-capital-invented-op'
  const mission = 'invented-landing', sortie = 'invented-convoy'
  const revisions = { story: '1'.repeat(64), relationships: '2'.repeat(64), dates: '3'.repeat(64), acceptance: '4'.repeat(64) }
  const files = {
    'casting.json': { schemaVersion: 1, leads: [] },
    'worlds/invented.json': { schemaVersion: 1, id: 'invented', locations: [{ id: 'pier', danger: 1 }, { id: 'yard', danger: 2 }], factions: [] },
  }
  const charter = { schemaVersion: 1, world: 'invented', number: 1, danger: 1, leads: [101], layer: 'scripted' }
  const onDate = (id, steps) => ({ id, place: 'pier', trigger: { talk: 'pier' }, cast: [{ heroine: 'invented' }], steps })
  files['chapters/' + date + '.json'] = {
    ...charter, id: date, needs: [relationship],
    scenes: [
      onDate('meeting', [{ narrate: 'The pier lights flicker.' }, { emote: { actor: 'invented', emote: 'smile' } }]),
      onDate('invitation', [{ line: { speaker: 'invented', text: 'Will you stay?' } }, { captain: [
        { tone: 'warm', text: 'Yes', then: [{ flag: { flag: 'invented-ember', set: true } }, { narrate: 'Morning lights the pier.' }] },
        { tone: 'steady', text: 'Another time', then: [{ narrate: 'She closes the door.' }] },
      ] }]),
    ],
  }
  files['chapters/' + relationship + '.json'] = {
    ...charter, id: relationship, scenes: [onDate('romance', [{ captain: [
      { tone: 'warm', text: 'Stay', then: [{ flag: { flag: 'invented-romance', set: true } }] },
      { tone: 'steady', text: 'Leave' },
    ] }])],
  }
  files['chapters/' + operation + '.json'] = {
    ...charter, id: operation,
    scenes: [{ id: 'deploy', place: 'yard', trigger: { arrive: 'yard' }, cast: [], steps: [{ battle: mission }] }],
    missions: [{ id: mission, place: 'yard', objective: { kind: 'defeat-leader' }, brief: 'Hold the gate.', enemies: [] }],
  }
  const catalog = {
    schemaVersion: 1, parties: [{ seats: [{ id: 'invented', speaker: 'invented' }] }], placeholders: [],
    chapters: [{ id: date, kind: 'date', date: { seat: 'invented', watch: 'free', stage: 'romance', accept: 'invented-ember' } }],
    relationships: { profiles: { invented: [{ kind: 'romance', chapter: relationship, accept: 'invented-romance' }] } },
    scenarios: { [mission]: { objective: { kind: 'defeatLeader' }, regulars: 2 } },
    bridgeByChapter: { [operation]: sortie },
    sorties: { [sortie]: { encounter: { id: sortie }, placement: 'deployment', dialogue: { start: { id: 'convoy-start' }, won: { id: 'convoy-won' } } } },
  }
  const { pack, errors } = parsePack(files)
  assert.deepEqual(errors, [])
  const artwork = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZ0AAAAASUVORK5CYII=', 'base64')
  const { default: sharp } = await import('sharp')
  const oldArt = await sharp({ create: { width: 1, height: 1, channels: 3, background: '#e5a772' } }).png().toBuffer()
  await f.write('standard.png', artwork)
  await f.write('old.png', oldArt)
  const standard = pin('png', 'art', artwork), older = pin('png', 'art', oldArt)
  const asset = (id, file = standard, image = 'standard.png') =>
    ({ id, image, sha256: file.sha256, width: 1, height: 1, approval: { status: 'approved', sha256: file.sha256 } })
  const proof = (id, file = standard) => ({ id, sha256: file.sha256, bytes: file.bytes })
  const source = {
    schemaVersion: 1, storyRevision: revisions.story, relationshipRevision: revisions.relationships, datesRevision: revisions.dates,
    assets: ['berth', 'portrait', 'entry', 'secured', 'board', 'alternate', 'expression'].map(id => asset(id)).concat(asset('old-board', older, 'old.png')),
    backgrounds: [{ world: 'invented', place: 'pier', asset: 'berth' }],
    portraits: [{ speaker: 'invented', outfit: 'street', neutral: 'portrait' }],
    boards: [{ chapter: operation, mission, asset: 'board' }],
    bridge: [{ sortie, cue: 'entry', asset: 'entry' }, { sortie, cue: 'secured', asset: 'secured' }],
  }
  const placement = join(f.root, 'presentation.json')
  async function packRelease(release, sourceRows, previous, patch = () => {}) {
    await f.write('presentation.json', JSON.stringify(sourceRows))
    const compiled = readEditionPresentation(placement, revisions.story, pack, catalog, revisions.relationships, revisions.dates)
    const docs = { ...structuredClone(files), 'edition-catalog.json': { ...structuredClone(catalog), presentation: compiled.presentation },
      'source-pins.json': {
        'story/revision': revisions.story, 'registers/approved-relationships.json': revisions.relationships,
        'relationships/dates.json': revisions.dates, 'relationships/uc43-handback.json': revisions.acceptance,
        ['relationships/dates/' + date + '.json']: '5'.repeat(64), 'art/presentation.json': compiled.manifestSha256,
        ['relationships/chapters/' + relationship + '.json']: '6'.repeat(64),
      } }
    patch(docs)
    const data = Buffer.from(JSON.stringify(docs))
    const page = pin('json', 'files', data)
    page.path = page.path.replace('files/', 'files/pack.')
    const manifest = { schemaVersion: previous ? 2 : 1, campaign: 'edition', release, frame: false,
      pages: [page], art: [...new Map(compiled.assets.map(row => [row.file.path, row.file])).values()],
      ...(previous ? { continuity: { profile: { partyRevision: 1, canonRevision: 1 }, prior: { release: previous.release, sha256: previous.manifestSha256 } } } : {}) }
    await f.write(page.path, data)
    for (const image of manifest.art) await f.write(image.path, image.sha256 === older.sha256 ? oldArt : artwork)
    await f.write(editionArchive(release), JSON.stringify(manifest))
    return stageHostedEdition(f.root, f.remote, release)
  }
  const priorSource = { ...source, boards: [{ chapter: operation, mission, asset: 'old-board' }] }
  await packRelease('approved-edition', priorSource)
  await selectHostedEdition(f.remote, 'approved-edition', null)
  const previous = await readHostedEditionSelection(f.remote)
  const scope = {
    schemaVersion: 1, change: 'presentation-only', previous, revisions,
    date: { chapter: date, world: 'invented', place: 'pier', relationship: { chapter: relationship, scene: 'romance', step: 'steps[0].captain[0].then[0]', accept: 'invented-romance' },
      opening: { scene: 'meeting', step: 'steps[0]', art: { ...proof('berth'), placement: 'location' } },
      finale: { scene: 'invitation', invitation: 'steps[0]', decision: 'steps[1]',
        accept: 'steps[1].captain[0].then[0]', morning: 'steps[1].captain[0].then[1]',
        invitationArt: { ...proof('berth'), placement: 'location' }, morningArt: { ...proof('berth'), placement: 'location' } },
      portrait: { step: 'steps[1]', outfit: 'street', neutral: proof('portrait') } },
    ground: { chapter: operation, scene: 'deploy', step: 'steps[0]', mission, world: 'invented', place: 'yard', objective: 'defeat-leader', art: proof('board') },
    bridge: { sortie, entryDialogue: 'convoy-start', securedDialogue: 'convoy-won', entry: proof('entry'), secured: proof('secured') },
  }
  async function candidate(release, rows = source, patch) {
    const { manifestSha256 } = await packRelease(release, rows, previous, patch)
    return { ...structuredClone(scope), archive: { release, manifestSha256 } }
  }
  return { ...f, placement, source, previous, candidate, standard, older, proof, catalog, pack, revisions }
}

test('UC43 presentation preflight checks exact authored cues, optional fallbacks, and protected rollback', async t => {
  const f = await presentationFixture(t)
  const scope = await f.candidate('art-refresh')
  const ranked = CAMPAIGN_PREFIX + campaignPreviewIndex('current')
  f.objects.set(ranked, { bytes: Buffer.from('ranked fixture'), generation: '626' })
  const rankedBefore = await f.remote.read(ranked)
  const writes = f.writes.length
  const report = await preflightEditionPresentation(f.remote, scope, f.placement)
  assert.deepEqual(report.issues, [])
  assert(report.passed)
  assert.deepEqual(report.fingerprint, report.previousFingerprint)
  assert.deepEqual(Object.keys(report.placements), ['date opening', 'date invitation', 'morning', 'date portrait', 'ground board', 'bridge entry', 'bridge secured'])
  assert(report.fallbacks.some(row => row.consumer === 'date portrait' && row.reason.includes('Street')))
  assert(report.fallbacks.some(row => row.consumer === 'date expression'))
  assert(report.fallbacks.some(row => row.consumer === 'bridge lost' && row.reason === 'approved entry image'))
  assert.equal(f.writes.length, writes)
  assert.deepEqual(await readHostedEditionSelection(f.remote), scope.previous)
  const selected = await selectHostedEdition(f.remote, scope.archive.release, scope.previous.release, scope.previous.generation)
  assert.equal((await verifyHostedEdition(f.remote, scope.previous.release, scope.previous.manifestSha256)).manifestSha256, scope.previous.manifestSha256)
  const rollback = await selectHostedEdition(f.remote, scope.previous.release, scope.archive.release, selected.generation)
  assert.equal(rollback.manifestSha256, scope.previous.manifestSha256)
  assert.deepEqual(await f.remote.read(ranked), rankedBefore)
  assert.equal((await f.remote.read(CAMPAIGN_PREFIX + f.older.path)).bytes.length, f.older.bytes)
})

test('UC43 preflight refuses missing, stale, misrouted and tampered presentation bindings', async t => {
  const f = await presentationFixture(t)
  const check = (scope) => preflightEditionPresentation(f.remote, scope, f.placement)
  const scope = await f.candidate('proposed')
  const retry = async (patch, consumer, reason) => {
    const copy = structuredClone(scope)
    patch(copy)
    const report = await check(copy)
    assert.equal(report.passed, false)
    assert(report.issues.some(row => row.consumer === consumer && reason.test(row.reason)), JSON.stringify(report.issues))
  }
  await retry(s => { s.date.finale.morning = 'steps[1].captain[1].then[0]' }, 'morning', /affirmative option/)
  await retry(s => { s.date.relationship.accept = 'invented-alternate' }, 'date', /relationship milestone/)
  await retry(s => { s.date.finale.morningArt.placement = 'before' }, 'morning', /wrong presentation layer/)
  await retry(s => { s.bridge.entry.id = 'alternate' }, 'bridge entry', /identity/)
  await retry(s => { s.bridge.secured.sha256 = '0'.repeat(64) }, 'bridge secured', /digest/)
  await retry(s => { s.ground.step = 'steps[1]' }, 'ground board', /deployment step/)
  await retry(s => { s.ground.art.bytes++ }, 'ground board', /byte count/)
  await retry(s => { s.bridge.securedDialogue = 'wrong-dialogue' }, 'bridge sortie', /secured dialogue/)
  await assert.rejects(check({ ...scope, previous: { ...scope.previous, generation: '99' } }), /generation/)
  await assert.rejects(check({ ...scope, archive: { ...scope.archive, manifestSha256: 'a'.repeat(64) } }), /hash differs/)
  const picture = CAMPAIGN_PREFIX + f.standard.path
  const intact = f.objects.get(picture)
  f.objects.set(picture, { ...intact, bytes: Buffer.alloc(f.standard.bytes) })
  await assert.rejects(check(scope), /integrity check/)
  f.objects.set(picture, intact)

  const rows = structuredClone(f.source)
  rows.bridge.pop()
  rows.boards = []
  const missing = await check(await f.candidate('missing-art', rows))
  assert(missing.issues.some(row => row.consumer === 'bridge secured' && /missing/.test(row.reason)))
  assert(missing.issues.some(row => row.consumer === 'ground board' && /missing/.test(row.reason)))
  assert(!missing.fallbacks.some(row => row.consumer === 'bridge secured'))

  const draft = await check(await f.candidate('unaccepted', f.source, docs => {
    delete docs['source-pins.json']['relationships/uc43-handback.json']
    docs['source-pins.json']['relationships/dates.json'] = '6'.repeat(64)
    docs['source-pins.json']['registers/approved-relationships.json'] = '7'.repeat(64)
  }))
  assert.deepEqual(draft.issues.map(row => row.consumer),
    ['registers/approved-relationships.json', 'relationships/dates.json', 'relationships/uc43-handback.json'])

  const changed = await check(await f.candidate('changed-gameplay', f.source, docs => {
    docs['edition-catalog.json'].scenarios[scope.ground.mission].regulars++
    docs['chapters/' + scope.date.chapter + '.json'].scenes[0].steps[0].narrate = 'The pier lights dim.'
  }))
  assert.deepEqual(changed.issues.map(row => row.reason),
    ['presentation-only refresh changed the Story fingerprint', 'presentation-only refresh changed the gameplay fingerprint'])
  assert.deepEqual(await readHostedEditionSelection(f.remote), scope.previous)
})

test('UC43 preflight pins an optional authored expression and a morning cut to their actual cues', async t => {
  const f = await presentationFixture(t)
  const rows = structuredClone(f.source)
  rows.portraits[0].expressions = [{ emote: 'smile', asset: 'expression' }]
  rows.scenes = [{ chapter: 'ne-date-invented-1', scene: 'invitation',
    cuts: [{ step: 'steps[1].captain[0].then[1]', timing: 'before', asset: 'alternate' }] }]
  const scope = await f.candidate('dated-cuts', rows)
  scope.date.finale.morningArt = { ...f.proof('alternate'), placement: 'before' }
  scope.date.portrait.expression = f.proof('expression')
  assert.deepEqual((await preflightEditionPresentation(f.remote, scope, f.placement)).issues, [])
  rows.scenes[0].cuts[0].step = 'steps[1].captain[0].then[0]'
  scope.archive = (await f.candidate('wrong-cut-address', rows)).archive
  const report = await preflightEditionPresentation(f.remote, scope, f.placement)
  assert(report.issues.some(row => row.consumer === 'morning' && row.reason.includes('cut address')))
})

test('UC43 acceptance binds the recorded reviewer to the pinned relationship approval', async t => {
  const f = await fixture(t)
  const accepted = '2026-12-19'
  const packet = 'packets/UC43'
  const digest = body => createHash('sha256').update(body).digest('hex')
  const courtshipRoutes = [{ seat: 'invented-seat', night: 'ne-night-invented-seat' }]
  const sync = JSON.stringify({ schemaVersion: 2, pins: { storyRevision: '1'.repeat(64) }, dates: [], courtshipRoutes })
  const duets = JSON.stringify({})
  const dates = JSON.stringify({})
  const perks = JSON.stringify({})
  await f.write('sync.json', sync)
  await f.write('approved-duets.json', duets)
  await f.write('dates.json', dates)
  await f.write('perks.json', perks)
  const read = () => readEditionUc43(join(f.root, 'receipt.json'), join(f.root, 'register.json'), f.root, join(f.root, 'approved-duets.json'))
  for (const reviewer of ['First Story reviewer', 'Independent Story reviewer']) {
    const register = JSON.stringify({ approval: { status: 'accepted', by: reviewer, uc43: accepted } })
    const receipt = {
      packet, accepted, by: reviewer, sync: 'registers/sync.json', syncSha256: digest(sync),
      relationships: { register: 'relationships/register.json', sha256: digest(register),
        dates: 'relationships/dates.json', datesSha256: digest(dates), perks: 'relationships/perks.json', perksSha256: digest(perks) },
      visits: { register: 'registers/approved-duets.json', sha256: digest(duets), total: 480 },
      nights: { courtship: courtshipRoutes.map(row => row.night) },
    }
    await f.write('register.json', register)
    await f.write('receipt.json', JSON.stringify(receipt))
    const handbackSha = digest(JSON.stringify(receipt))
    assert.equal(read().pins['relationships/uc43-handback.json'], handbackSha)
    assert.deepEqual(read().expanded, courtshipRoutes)
    await f.write('receipt.json', JSON.stringify({ ...receipt, nights: { courtship: ['unrelated-night'] } }))
    assert.throws(read, /does not match the frozen date and route plan/)
    await f.write('receipt.json', JSON.stringify(receipt))
    const daily = { schemaVersion: 1, accepted, by: reviewer, uc43Sha256: handbackSha, datesSha256: digest(dates), dates: ['ne-date-invented-1'] }
    await f.write('daily-dates.json', JSON.stringify(daily))
    assert.deepEqual(read().dailyDates, daily.dates)
    assert.equal(read().pins['relationships/daily-dates.json'], digest(JSON.stringify(daily)))
    await f.write('daily-dates.json', JSON.stringify({ ...daily, datesSha256: '0'.repeat(64) }))
    assert.throws(read, /approved daily dates pinned/)
    await rm(join(f.root, 'daily-dates.json'))
    await f.write('receipt.json', JSON.stringify({ ...receipt, by: 'Unmatched reviewer' }))
    assert.throws(read, /differs from the pinned relationship approval/)
  }
})

test('all five Prism chapters bind to exact Story pins outside the legacy plan', () => {
  const { bindEditionPrism } = loadTs('./edition-prism.ts', import.meta.url)
  const { parseChapter } = loadTs('../../packages/domain/src/story/parse.ts', import.meta.url)
  const slots = [
    ['ne-prism-heart-1', 'heart', 'glimmer'], ['ne-prism-heart-2', 'heart', 'lit'],
    ['ne-prism-deed-1', 'deed', 'glimmer'], ['ne-prism-deed-2', 'deed', 'lit'],
    ['ne-prism-true-ending', 'whole', 'true-ending'],
  ]
  const plans = [], approvals = [], chapters = {}, pins = {}
  for (const [id, side, beat] of slots) {
    const final = side === 'whole'
    const raw = { schemaVersion: 1, layer: 'scripted', id, world: 'fixture-port', number: 3, danger: 1, leads: [101],
      needs: final ? ['ne-fixture-lark'] : [], scenes: [{ id: 'arrival', place: 'fixture-dock', trigger: { talk: 'fixture-dock' },
        cast: [{ minor: 'steward' }], steps: [{ narrate: 'The lamp flickers.' }] }] }
    const sha256 = createHash('sha256').update(JSON.stringify(raw)).digest('hex')
    pins[`stories/chapters/${id}.json`] = sha256
    chapters[id] = parseChapter(raw)
    plans.push({ id, side, beat, kind: final ? 'true-ending' : 'prism', cast: final ? 'any' : [], act: 'IV', stage: 'uc43',
      world: raw.world, number: raw.number, danger: raw.danger, leads: raw.leads, needs: raw.needs, battles: 0,
      ...(final ? { places: ['fixture-dock'] } : { place: 'fixture-dock' }) })
    approvals.push({ chapter: id, sha256, side, beat })
  }
  const source = { plan: plans, receipt: approvals }
  const catalog = { chapters: [{ kind: 'lark', id: 'ne-fixture-lark' }] }
  const story = { chapters, worlds: { 'fixture-port': { locations: [{ id: 'fixture-dock' }] } } }
  assert.deepEqual(bindEditionPrism(source, catalog, story, pins).map(row => row.prism),
    ['heart-glimmer', 'heart-lit', 'deed-glimmer', 'deed-lit', 'whole'])
  assert.throws(() => bindEditionPrism({ ...source, receipt: approvals.slice(1) }, catalog, story, pins), /all five/)
  const forged = structuredClone(source)
  forged.receipt[0].sha256 = '0'.repeat(64)
  assert.throws(() => bindEditionPrism(forged, catalog, story, pins), /approval pin/)
  const drift = structuredClone(source)
  drift.plan[0].place = 'other-dock'
  assert.throws(() => bindEditionPrism(drift, catalog, story, pins), /cast or trigger/)
  const misplacedEnding = structuredClone(source)
  misplacedEnding.plan[4].places = []
  assert.throws(() => bindEditionPrism(misplacedEnding, catalog, story, pins), /cast or trigger/)
})

test('UC43 can carry exact predecessor-approved bridge cues only while every consumer still verifies', async t => {
  const { bindEditionBridgeDialogue } = loadTs('./edition-bridge-dialogue.ts', import.meta.url)
  const { parseChapter } = loadTs('../../packages/domain/src/story/parse.ts', import.meta.url)
  const f = await fixture(t)
  const id = 'ne-invented-convoy'
  const sortie = 'invented-convoy'
  const raw = JSON.stringify({ schemaVersion: 1, layer: 'scripted', id, world: 'invented-port', number: 1, danger: 1,
    leads: [101], scenes: [{ id: 'briefing', place: 'dock', trigger: { talk: 'dock' }, cast: [],
      steps: [{ narrate: 'The convoy is ready.' }] }] })
  const chapterSha256 = createHash('sha256').update(raw).digest('hex')
  const currentStory = '2'.repeat(64)
  const cue = { schemaVersion: 1, storyRevision: '1'.repeat(64), approval: { status: 'accepted' },
    sorties: [{ sortie, placement: 'entry', consumers: [{ chapter: id, scene: 'briefing', step: 'steps[0]', chapterSha256 }],
      cues: [{ id: 'invented-start', phase: 'start', lines: [{ text: 'Take formation.', fallback: 'Take formation.' }] },
        { id: 'invented-won', phase: 'won', lines: [{ text: 'Confirmed.', fallback: 'Confirmed.' }] }] }] }
  const bytes = JSON.stringify(cue)
  const approved = createHash('sha256').update(bytes).digest('hex')
  await f.write('bridge.json', bytes)
  const file = join(f.root, 'bridge.json')
  const story = { chapters: { [id]: parseChapter(JSON.parse(raw)) } }
  const pins = { [`stories/chapters/${id}.json`]: chapterSha256 }
  const catalog = () => ({ parties: [], sorties: { [sortie]: { scope: 'ship', placement: 'entry' } }, bridgeByChapter: { [id]: sortie } })
  assert.throws(() => bindEditionBridgeDialogue(file, catalog(), story, pins, currentStory), /Story-accepted register/)
  const acceptedCatalog = catalog()
  assert.equal(bindEditionBridgeDialogue(file, acceptedCatalog, story, pins, currentStory, approved), approved)
  assert.equal(acceptedCatalog.sorties[sortie].dialogue.won.id, 'invented-won')
  assert.throws(() => bindEditionBridgeDialogue(file, catalog(), story, { ...pins, [`stories/chapters/${id}.json`]: '0'.repeat(64) },
    currentStory, approved), /marker or Story hash differs/)
  cue.sorties[0].cues[0].lines[0].text = 'Different cue.'
  await f.write('bridge.json', JSON.stringify(cue))
  assert.throws(() => bindEditionBridgeDialogue(file, catalog(), story, pins, currentStory, approved), /Story-accepted register/)
})

test('a UC43 relationship amendment can only shorten overlength Captain option text', async t => {
  const { readEditionRelationshipAmendment } = loadTs('./edition-relationship-amendment.ts', import.meta.url)
  const f = await fixture(t)
  const digest = body => createHash('sha256').update(body).digest('hex')
  const root = 'kit/snapshots/uc43-accepted/relationships'
  const handback = 'kit/handback/uc43.json'
  const amendment = 'kit/handback/uc43-relationship-options.json'
  const activeRegister = 'relationships/register.json'
  const chapter = 'ne-social-invented-romance'
  const storyPath = `chapters/${chapter}.json`
  const original = { scenes: [{ id: 'conversation', steps: [{ captain: [
    { tone: 'warm', text: 'Long approved placeholder. '.repeat(4).trim(), then: [{ flag: 'invented-accepted' }] },
    { tone: 'steady', text: 'Maybe later.', then: [{ narrate: 'The visit ends.' }] },
  ] }] }] }
  const corrected = structuredClone(original)
  corrected.scenes[0].steps[0].captain[0].text = 'I would like to stay.'
  const originalBytes = JSON.stringify(original)
  const originalRegister = JSON.stringify({ approval: { status: 'accepted', by: 'First reviewer', uc43: '2026-12-19' },
    profiles: [{ seat: 'invented-crew', activities: [{ chapter, sha256: digest(originalBytes), accept: 'invented-accepted' }] }] })
  const receipt = JSON.stringify({ accepted: '2026-12-19', relationships: { sha256: digest(originalRegister) } })
  await f.write(handback, receipt)
  await f.write(root + '/register.json', originalRegister)
  await f.write(root + '/' + storyPath, originalBytes)
  const verify = (pin = digest(receipt)) => readEditionRelationshipAmendment(join(f.root, handback), pin,
    join(f.root, activeRegister), digest(originalRegister))
  const apply = async (candidate, edit = () => {}) => {
    const chapterBytes = JSON.stringify(candidate)
    const active = JSON.parse(originalRegister)
    active.profiles[0].activities[0].sha256 = digest(chapterBytes)
    edit(active)
    const registerBytes = JSON.stringify(active)
    await f.write('relationships/' + storyPath, chapterBytes)
    await f.write(activeRegister, registerBytes)
    const receiptBytes = JSON.stringify({ schemaVersion: 1, kind: 'uc43-relationship-option-amendment',
      by: 'Amendment reviewer', accepted: '2026-12-19', uc43Sha256: digest(receipt),
      previousRelationshipSha256: digest(originalRegister), relationshipSha256: digest(registerBytes),
      chapters: [{ chapter, previousSha256: digest(originalBytes), sha256: digest(chapterBytes) }] })
    await f.write(amendment, receiptBytes)
    return digest(receiptBytes)
  }

  assert.equal(verify(), undefined)
  const pin = await apply(corrected)
  assert.equal(verify().sha256, pin)
  assert.throws(() => verify('0'.repeat(64)), /exact accepted UC43 receipt/)
  const changedOutcome = structuredClone(corrected)
  changedOutcome.scenes[0].steps[0].captain[0].then[0].flag = 'different-outcome'
  await apply(changedOutcome)
  assert.throws(() => verify(), /only shortening an overlength Captain response/)
  await apply(corrected, register => { register.profiles[0].activities[0].accept = 'different-outcome' })
  assert.throws(() => verify(), /only reviewed chapter pins may change/)
})

test('first UC43 adoption accepts a morning cue move inside an unchanged night branch', () => {
  const id = 'ne-night-invented'
  const seat = 'invented-seat'
  const flag = 'ne-night-invented-seat-heart'
  const plan = { id, kind: 'night', member: seat }
  const rest = step => ({ seat, flag, morning: { scene: 'invitation', step } })
  const chapter = { id, world: 'invented-port', needs: [], leads: [], missions: [], debrief: { steps: [] },
    scenes: [{ id: 'invitation', place: 'invented-cabin', trigger: { talk: 'invented-cabin' }, cast: [],
      steps: [{ kind: 'captain', options: [
        { tone: 'warm', rapport: 0, then: [{ kind: 'flag', flag, set: true },
          { kind: 'narrate', text: 'Early light.' }, { kind: 'line', speaker: seat, text: 'Good morning.' }] },
        { tone: 'steady', rapport: 0, then: [{ kind: 'narrate', text: 'The visit ends.' }] },
      ] }] }],
  }
  const prior = { catalog: { placeholders: [], pairs: [], enemies: [], chapters: [plan],
    parties: Array.from({ length: 40 }, (_, i) => ({ number: i + 1, seats: [{ id: seat + '-' + i }] })),
    relationships: { profiles: {}, rest: { [id]: rest('steps[0].captain[0].then[1]') } } },
    story: { chapters: { [id]: chapter } } }
  const next = structuredClone(prior)
  next.catalog.social = { expandedSeats: [] }
  next.catalog.relationships.rest[id] = rest('steps[0].captain[0].then[2]')
  assert.deepEqual(proveEditionCompatibility(prior, next), { priorChapters: 1, successorChapters: 1 })
  assert.equal(prior.catalog.relationships.rest[id].morning.step, 'steps[0].captain[0].then[1]')

  const later = structuredClone(prior)
  later.catalog.social = { expandedSeats: [] }
  assert.throws(() => proveEditionCompatibility(later, next), /chapter identity continuity differs/)
  const otherBranch = structuredClone(next)
  otherBranch.catalog.relationships.rest[id] = rest('steps[0].captain[1].then[0]')
  assert.throws(() => proveEditionCompatibility(prior, otherBranch), /chapter identity continuity differs/)
  const shiftedChoices = structuredClone(next)
  shiftedChoices.story.chapters[id].scenes[0].steps[0].options.push({ tone: 'wry', rapport: 0, then: [] })
  assert.throws(() => proveEditionCompatibility(prior, shiftedChoices), /chapter identity continuity differs/)
})

test('UC43 accepts declared native scenery while an older pinned book retains its approved images', async t => {
  const f = await presentationFixture(t)
  const rows = structuredClone(f.source)
  rows.backgrounds = []
  rows.boards = []
  rows.bridge.pop()
  rows.nativeScenery = {
    locations: [{ world: 'invented', place: 'pier' }],
    scenes: [{ chapter: 'ne-capital-invented-op', scene: 'deploy' }],
    boards: [{ chapter: 'ne-capital-invented-op', mission: 'invented-landing' }],
    bridge: [{ sortie: 'invented-convoy', cue: 'secured' }],
  }
  const scope = await f.candidate('native-edition', rows)
  const native = { native: true }
  scope.date.opening.art = native
  scope.date.finale.invitationArt = native
  scope.date.finale.morningArt = native
  scope.ground.art = native
  scope.bridge.secured = native
  const report = await preflightEditionPresentation(f.remote, scope, f.placement)
  assert(report.passed, JSON.stringify(report.issues))
  assert.deepEqual(report.fingerprint, report.previousFingerprint)
  assert.deepEqual(report.nativeScenery, rows.nativeScenery)
  assert.deepEqual(Object.keys(report.placements), ['date portrait', 'bridge entry'])
  for (const name of ['date opening', 'morning', 'ground board', 'bridge secured']) {
    assert(report.fallbacks.some(row => row.consumer === name), name)
  }

  const absentDeclaration = structuredClone(rows)
  absentDeclaration.nativeScenery.bridge = []
  const absentScope = { ...scope, archive: (await f.candidate('undeclared-scenery', absentDeclaration)).archive }
  const absent = await preflightEditionPresentation(f.remote, absentScope, f.placement)
  assert(absent.issues.some(row => row.consumer === 'bridge secured' && /native scenery/.test(row.reason)))

  const conflict = structuredClone(rows)
  conflict.bridge.push(f.source.bridge[1])
  await assert.rejects(f.candidate('conflicting-scenery', conflict), /conflicting native scenery/)

  const tampered = await f.candidate('tampered-native', rows, docs => {
    docs['edition-catalog.json'].presentation.nativeScenery.boards = []
  })
  const readback = await preflightEditionPresentation(f.remote, { ...scope, archive: tampered.archive }, f.placement)
  assert(readback.issues.some(row => row.consumer === 'native scenery'))
  await assert.rejects(preflightEditionPresentation(f.remote, {
    ...scope, date: { ...scope.date, portrait: { ...scope.date.portrait, neutral: native } },
  }, f.placement), /Invalid v1 UC43 presentation scope/)
  assert.deepEqual(await readHostedEditionSelection(f.remote), scope.previous)
})

test('native bridge cues use built-in presentation when the entry image exists', async t => {
  const f = await presentationFixture(t)
  const { editionBridgeArt } = loadTs('../../packages/domain/src/story/edition.ts', import.meta.url)
  const bridge = { 'invented-convoy': { entry: f.standard } }
  const art = { bridge, nativeScenery: { bridge: [{ sortie: 'invented-convoy', cue: 'secured' }] } }
  assert.equal(editionBridgeArt(art, 'invented-convoy', 'secured'), undefined)
  assert.equal(editionBridgeArt(art, 'invented-convoy', 'lost'), f.standard)
})

test('a neutral carried from its predecessor must match the exact archive, seat and bytes', async t => {
  const f = await presentationFixture(t)
  const rows = structuredClone(f.source)
  rows.portraits[0].neutral = 'carried-neutral'
  rows.portraits[0].priorLook = { release: f.previous.release, manifestSha256: f.previous.manifestSha256,
    seat: 'invented', sha256: f.standard.sha256, bytes: f.standard.bytes }
  const prior = {
    manifest: { release: f.previous.release, art: [f.standard] },
    manifestSha256: f.previous.manifestSha256,
    entries: { 'edition-catalog.json': { ...f.catalog, looks: { invented: { street: f.standard } } } },
  }
  const read = () => readEditionPresentation(f.placement, f.revisions.story, f.pack, f.catalog,
    f.revisions.relationships, f.revisions.dates, prior)
  await f.write('presentation.json', JSON.stringify(rows))
  const compiled = read()
  assert.deepEqual(compiled.presentation.portraits.invented.street.neutral, f.standard)
  assert.equal(compiled.assetsById.get('carried-neutral').file, f.standard)
  assert.throws(() => readEditionPresentation(f.placement, f.revisions.story, f.pack, f.catalog,
    f.revisions.relationships, f.revisions.dates, { ...prior, detachedArt: new Set([f.standard.path]) }), /exact approved predecessor/)
  rows.portraits[0].priorLook.bytes++
  await f.write('presentation.json', JSON.stringify(rows))
  assert.throws(read, /exact approved predecessor/)
})

test('predecessor read keeps its manifest while omitting only exact detached media', async t => {
  const { readEditionPredecessor } = loadTs('./edition-compatibility.ts', import.meta.url)
  const f = await fixture(t)
  const original = readEditionPredecessor(f.root, f.release)
  await rm(join(f.root, f.image.path))
  assert.throws(() => readEditionPredecessor(f.root, f.release, new Set(['edition/art/other.png'])), /ENOENT/)
  const detached = new Set([f.image.path])
  const next = readEditionPredecessor(f.root, f.release, detached)
  assert.deepEqual(next.manifest, original.manifest)
  assert.equal(next.manifestSha256, original.manifestSha256)
  assert.deepEqual(next.entries, original.entries)
  assert.equal(next.detachedArt, detached)
})

test('an archived Edition can reopen after its legacy neutral is absent with exact approved same-seat media', async t => {
  const f = await fixture(t)
  const { selectCyberArchiveMedia, verifyCyberArchiveMedia } = loadTs('../art/archive-media.ts', import.meta.url)
  const { applyEditionArchiveMedia, createCyberArchiveMediaResolver } = loadTs('../../packages/domain/src/cyber-archive-media.ts', import.meta.url)
  const bytes = value => Buffer.from(JSON.stringify(value))
  const gameFile = (bytes, ext) => {
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    return { path: 'campaign/files/pack.' + sha256 + '.' + ext, sha256, bytes: bytes.length }
  }
  const replacementBytes = Buffer.from('invented approved current base art')
  const replacement = gameFile(replacementBytes, 'png')
  const catalog = { parties: [{ seats: [{ id: 'fixture-seat', speaker: 'fixture-speaker', board: 'uma' }] }],
    looks: { 'fixture-seat': { street: f.image } },
    presentation: { backgrounds: {}, scenes: {}, bridge: {}, portraits: {
      'fixture-speaker': { street: { neutral: f.image, expressions: [] } },
    } } }
  const pageBytes = bytes({ 'edition-catalog.json': catalog })
  const page = pin('json', 'files', pageBytes)
  page.path = page.path.replace('files/', 'files/pack.')
  await f.write(page.path, pageBytes)
  await f.write(f.archive, bytes({ ...f.manifest, pages: [page] }))
  const staged = await stageHostedEdition(f.root, f.remote, f.release)
  const baseArt = { schemaVersion: 1, rankerRevision: 3, actors: [
    { actorId: 'approved-actor', board: 'uma', edition: 'fixture-seat', outfits: { spring: { ...replacement, width: 7, height: 8 } } },
    { actorId: 'other-actor', board: 'uma', edition: 'other-seat', outfits: { spring: { ...replacement, width: 7, height: 8 } } },
  ] }
  const baseFile = gameFile(bytes(baseArt), 'json')
  const base = { schemaVersion: 1, release: 'base-' + baseFile.sha256.slice(0, 24), ...baseFile }
  f.objects.set(CAMPAIGN_PREFIX + 'campaign/base-art.json', { generation: '1', bytes: bytes(base) })
  f.objects.set(CAMPAIGN_PREFIX + base.path, { generation: '2', bytes: bytes(baseArt) })
  f.objects.set(CAMPAIGN_PREFIX + replacement.path, { generation: '3', bytes: replacementBytes })
  const archive = { path: f.archive, sha256: staged.manifestSha256 }
  const scope = { schemaVersion: 1, archive, base, images: [
    { original: f.image, replacement: { kind: 'current', actorId: 'approved-actor', slot: 'spring' } },
  ] }
  const remote = { read: f.remote.read, put: async (key, data, expected) => {
    assert.equal(f.objects.get(key)?.generation ?? '0', expected)
    f.objects.set(key, { generation: '4', bytes: data })
  } }
  for (const change of [{ actorId: 'other-actor' }, { slot: 'pilot' }]) {
    const wrong = structuredClone(scope)
    Object.assign(wrong.images[0].replacement, change)
    await assert.rejects(verifyCyberArchiveMedia(remote, bytes(wrong)), /portrait, actor or outfit|approved Standard Base Art/)
  }
  const wrongScope = { ...scope, archive: { ...archive, sha256: 'a'.repeat(64) } }
  await assert.rejects(verifyCyberArchiveMedia(remote, bytes(wrongScope)), /source manifest differs/)
  await assert.rejects(selectCyberArchiveMedia(remote, bytes(scope), '1'), /generation changed/)
  assert.equal((await selectCyberArchiveMedia(remote, bytes(scope), '0')).images, 1)
  const rules = createCyberArchiveMediaResolver(scope, f.archive, archive.sha256,
    { ...f.manifest, pages: [page] }, baseArt)
  const effective = applyEditionArchiveMedia(catalog, rules)
  assert.equal(effective.presentation.portraits['fixture-speaker'].street.neutral.path, replacement.path)
  assert.equal(catalog.looks['fixture-seat'].street.path, f.image.path)
  f.objects.delete(CAMPAIGN_PREFIX + f.image.path)
  await verifyHostedEdition(f.remote, f.release, archive.sha256)
  await selectHostedEdition(f.remote, f.release, null)
  assert.equal((await readHostedEditionSelection(f.remote)).manifestSha256, archive.sha256)
  f.objects.delete(CAMPAIGN_PREFIX + replacement.path)
  await assert.rejects(verifyHostedEdition(f.remote, f.release, archive.sha256), /media payload differs/)
})

test('a personal ending binds an exact reviewed chapter and only its seat, Act IV prerequisite and completion flag', async t => {
  const { readEditionPersonalEndings } = loadTs('./edition-endings.ts', import.meta.url)
  const f = await fixture(t)
  const digest = body => createHash('sha256').update(body).digest('hex')
  const id = 'ne-personal-invented'
  const seat = 'invented'
  const after = 'ne-fixture-lark'
  const flag = 'ne-personal-invented-complete'
  const defer = 'ne-personal-invented-defer'
  const milestone = 'ne-invented-milestone'
  const milestoneFlag = 'invented-milestone'
  const parent = 'a'.repeat(64)
  const raw = { schemaVersion: 1, layer: 'scripted', id, world: 'fixture-port', number: 8, danger: 1, leads: [101], needs: [after],
    scenes: [{ id: 'last-dock', place: 'dock', trigger: { talk: 'dock' }, cast: [{ heroine: seat }],
      steps: [{ narrate: 'They watch the cutters leave.' }, { choice: [
        { text: 'Speak now', then: [{ flag }, { narrate: 'The harbor lamps turn on.' }] },
        { text: 'Wait', then: [{ flag: defer }] },
      ] }] }] }
  const rawBytes = JSON.stringify(raw)
  const catalog = { chapters: [{ id: after, kind: 'lark', act: 'IV' }], parties: [{ seats: [{ id: seat, speaker: seat, romance: 'yes' }] }],
    relationships: { profiles: { [seat]: [{ kind: 'true-love', chapter: milestone, accept: milestoneFlag }] } } }
  const story = { chapters: { [after]: { scenes: [], debrief: { steps: [] } } }, worlds: { 'fixture-port': { locations: [{ id: 'dock' }] } } }
  const row = { seat, chapter: id, sha256: digest(rawBytes), title: 'The Last Dock', standing: 'true-love', after, milestone,
    milestoneFlag, scene: 'last-dock', resolved: { flag, path: 'steps[1].choice[0].then[0]', epilogue: 'steps[1].choice[0].then[1]' },
    deferred: { flag: defer, path: 'steps[1].choice[1].then[0]' } }
  const receipt = { schemaVersion: 1, accepted: '2026-12-19', by: 'Fixture Story reviewer', uc43Sha256: parent, endings: [row] }
  const read = (files = {}, pins = { 'relationships/uc43-handback.json': parent }) =>
    readEditionPersonalEndings(join(f.root, 'kit', 'uc43.json'), join(f.root, 'relationships', 'register.json'), catalog, story, files, pins)
  const writeReceipt = value => f.write('kit/personal-endings.json', JSON.stringify(value))
  const writeChapter = text => f.write('relationships/endings/' + id + '.json', text)
  assert.deepEqual(read(), [])
  await writeReceipt({ ...receipt, endings: [{ ...row, standing: 'trusted' }] })
  const retiredFiles = {}
  assert.deepEqual(read(retiredFiles), [])
  assert.deepEqual(retiredFiles, {})
  await writeReceipt(receipt)
  await writeChapter(rawBytes)
  const files = {}, pins = { 'relationships/uc43-handback.json': parent }
  const [plan] = read(files, pins)
  assert.equal(plan.kind, 'personal-ending')
  assert.equal(plan.member, seat)
  assert.deepEqual(plan.needs, [after])
  assert.deepEqual(plan.flags, [flag])
  assert.equal(plan.ending.defer, defer)
  assert.deepEqual(files['chapters/' + id + '.json'], raw)
  assert.equal(pins['relationships/personal-endings.json'], digest(JSON.stringify(receipt)))
  assert.throws(() => read({}, { 'relationships/uc43-handback.json': 'b'.repeat(64) }), /accepted UC43 handback/)
  await writeReceipt({ ...receipt, endings: [{ ...row, seat: 'wrong-seat' }] })
  assert.throws(() => read(), /invalid seat/)
  await writeReceipt({ ...receipt, endings: [{ ...row, after: 'ne-prism-true-ending' }] })
  assert.throws(() => read(), /Act IV prerequisite/)
  await writeReceipt(receipt)
  await writeChapter(rawBytes + ' ')
  assert.throws(() => read(), /pin differs/)
  const wrongFlag = JSON.stringify({ ...raw, scenes: [{ ...raw.scenes[0], steps: [{ flag: 'ne-unrelated-complete' }] }] })
  await writeReceipt({ ...receipt, endings: [{ ...row, sha256: digest(wrongFlag) }] })
  await writeChapter(wrongFlag)
  assert.throws(() => read(), /distinct resolve and defer/)
  await writeChapter(rawBytes)
  await writeReceipt({ ...receipt, endings: [{ ...row, resolved: { ...row.resolved, epilogue: 'steps[0]' } }] })
  assert.throws(() => read(), /epilogue after resolution/)
  await writeReceipt({ ...receipt, endings: [{ ...row, milestoneFlag: 'other-seat-receipt' }] })
  assert.throws(() => read(), /relationship milestone/)
})

test('the current UC43 archive can carry bridge approval through an additive ending release', () => {
  const { editionPredecessorBridgeApproval } = loadTs('./edition-bridge-dialogue.ts', import.meta.url)
  const register = 'a'.repeat(64)
  const bridge = 'b'.repeat(64)
  const rl1Register = 'c'.repeat(64)
  const uc43 = { priorRelationshipSha256: rl1Register, pins: {
    'relationships/uc43-handback.json': 'd'.repeat(64),
    'relationships/uc43-relationship-options.json': 'e'.repeat(64),
  } }
  const previous = { ...uc43.pins, 'registers/approved-relationships.json': register, 'story/approved-bridge-cues.json': bridge }
  assert.equal(editionPredecessorBridgeApproval(previous, uc43, register), bridge)
  assert.equal(editionPredecessorBridgeApproval({ 'registers/approved-relationships.json': rl1Register,
    'story/approved-bridge-cues.json': bridge }, uc43, register), bridge)
  assert.equal(editionPredecessorBridgeApproval(previous, uc43, 'f'.repeat(64)), undefined)
  assert.equal(editionPredecessorBridgeApproval({ ...previous, 'relationships/uc43-relationship-options.json': 'f'.repeat(64) }, uc43, register), undefined)
  assert.equal(editionPredecessorBridgeApproval({ ...previous, 'relationships/uc43-handback.json': undefined }, uc43, register), undefined)
  assert.equal(editionPredecessorBridgeApproval(previous, undefined, register), undefined)
})