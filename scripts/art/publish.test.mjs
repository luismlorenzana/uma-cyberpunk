import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { test } from 'node:test'
import sharp from 'sharp'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { require as loadTs } from 'tsx/cjs/api'

const { sha, parsePublishConfig } = loadTs('./model.ts', import.meta.url)
const { gameplayFingerprint, loadSelected, publishArtCandidate, rollbackArt } = loadTs('./publish.ts', import.meta.url)
const { resolveArt } = loadTs('./sources.ts', import.meta.url)
const { selectSocialArt } = loadTs('./social-media.ts', import.meta.url)
const { syncWardrobes } = loadTs('./sync.ts', import.meta.url)
const { CAMPAIGN_PREFIX: PREFIX, COMBAT_SPRITE_PREFIX: SPRITES, ORIGINAL_ART_PREFIX: ORIGINALS,
  GenerationConflict, GcsArtStorage } = loadTs('./storage.ts', import.meta.url)
const { readSpriteApprovalIndex, publishCombatSprites } = loadTs('./combat-sprite-release.ts', import.meta.url)
const { P, parseCombatSpriteLoadouts } = loadTs('../../packages/domain/src/story/index.ts', import.meta.url)
const { main: publishCommand } = loadTs('./cli.ts', import.meta.url)
const { resolveSplashBindings } = loadTs('./splash-bindings.ts', import.meta.url)
const { publishOriginalImages, readOriginalAlbum, readOriginalBindings } = loadTs('./originals.ts', import.meta.url)
const { STAND_IN_FILES } = loadTs('../../packages/domain/src/story/stand-in.ts', import.meta.url)
const encode = value => Buffer.from(JSON.stringify(value))
const runFile = promisify(execFile)

test('reads moved wardrobe sources through the pinned Cyberpunk source layout', async () => {
  const image = Buffer.from('approved fixture')
  const hash = sha(image)
  const name = `look.${hash.slice(0, 16)}.png`
  const from = 'enemy-art/cyberpunk/images/' + name
  const to = 'character-art/uma-cyberpunk/human/base-art/images/' + name
  const key = 'character-art/uma-cyberpunk/source-layout.json'
  const entry = { from, to, sha256: hash, bytes: image.length }
  const layout = value => encode({ schemaVersion: 1, kind: 'uma-art-source-layout', world: 'uma-cyberpunk', moves: [value] })
  const calls = []
  const client = objects => new GcsArtStorage(async url => {
    const path = decodeURIComponent(new URL(url).pathname.split('/').at(-1))
    calls.push(path)
    return objects.has(path)
      ? new Response(objects.get(path), { headers: { 'x-goog-generation': '5' } })
      : new Response(null, { status: 404 })
  }, async () => 'synthetic-token')

  assert.deepEqual(await client(new Map([[key, layout(entry)], [to, image]])).read(from), { bytes: image, generation: '5' })
  assert.deepEqual(calls.splice(0), [key, to])
  assert.deepEqual((await client(new Map([[key, layout(entry)], [from, image]])).read(from)).bytes, image)
  assert.deepEqual(calls.splice(0), [key, to, from])
  const invalid = { ...entry, to: to.replace('/human/', '/owner-private/') }
  await assert.rejects(client(new Map([[key, layout(invalid)]])).read(from), /Invalid Cyberpunk art relocation/)
  assert.deepEqual(calls.splice(0), [key])
  await assert.rejects(client(new Map([[key, layout(entry)], [to, Buffer.alloc(image.length)]])).read(from), /failed its approved hash or size/)
  const scene = { ...entry, from: 'art/universes/cyberpunk/scene-splashes/images/' + hash + '.png',
    to: 'character-art/uma-cyberpunk/elf/splash-art/images/' + hash + '.png' }
  assert.deepEqual((await client(new Map([[key, layout(scene)], [scene.to, image]])).read(scene.from)).bytes, image)
  // Published art is filed by the five groups; the older folder names above stay readable until those copies go.
  for (const group of ['uma', 'gen', 'group-4', 'group-3', 'group-5']) for (const [move, folder] of [[entry, 'human'], [scene, 'elf']]) {
    const filed = { ...move, to: move.to.replace('/' + folder + '/', '/' + group + '/') }
    assert.deepEqual((await client(new Map([[key, layout(filed)], [filed.to, image]])).read(filed.from)).bytes, image)
  }
})

class MemoryStorage {
  objects = new Map()
  writes = []
  seq = 1
  constructor(prefix = PREFIX) { this.prefix = prefix }
  add(path, bytes) { this.objects.set(path, { bytes: Buffer.from(bytes), generation: String(this.seq++) }) }
  async read(path) { return this.objects.get(path) ?? null }
  async put(path, bytes, generation) {
    assert(path.startsWith(this.prefix), 'only the selected Cyberpunk prefix can be written')
    if ((this.objects.get(path)?.generation ?? '0') !== generation) throw new GenerationConflict('stale generation')
    this.writes.push(path)
    this.add(path, bytes)
  }
}

async function spriteFixture(t) {
  const f = await fixture()
  const folder = await mkdtemp(join(tmpdir(), 'cyberpunk-sprite-publish-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const platform = new MemoryStorage(SPRITES)
  const facings = ['S', 'W', 'N', 'E']
  const layer = { page: 'body', rect: [0, 0, 8, 8], at: [0, 0] }
  const clip = { frames: [{ frame: 'base', ms: 100 }], loop: false }
  const track = { frames: { base: { layers: [layer] } }, clips: { idle: clip, walk: clip, settle: clip, attack: clip } }
  const effect = { frames: [layer], ms: [100] }
  const assets = encode({ schemaVersion: 1, unit: 'native pixels', origin: [4, 7],
    barrier: Object.fromEntries(facings.map(facing => [facing, { ...effect, ms: [null] }])),
    recipientEffects: { mend: effect, 'med-reboot': effect, 'order-reboot': effect } })
  const page = { file: 'pages/body.png', sha256: sha(f.original), bytes: f.original.length, width: 40, height: 60 }
  const writeBundle = async (character, outfit, version, override = {}) => {
    const directory = join(folder, character, version)
    await mkdir(join(directory, 'pages'), { recursive: true })
    const manifest = encode({ schemaVersion: 1, kind: 'combat-sprite-bundle', universe: 'cyberpunk', look: 'armor-helmet',
      character, outfit, version, status: 'approved', cell: [8, 8], foot: [4, 7], figureHeight: 7, reviewHeight: 100,
      sources: [{ label: 'Synthetic source', sha256: page.sha256 }], pages: { body: page },
      motions: { body: Object.fromEntries(facings.map(facing => [facing, track])) }, fittings: [{ id: 'base', label: 'Base',
        motion: 'body', rig: { core: 'core-light', leftArm: 'arm-light', rightArm: 'arm-light', legs: 'legs-standard', visor: 'visor-aim',
          leftHand: null, rightHand: null, back: null, coat: null } }], ...override })
    await writeFile(join(directory, 'bundle.json'), manifest)
    await writeFile(join(directory, 'asset-placements.json'), assets)
    await writeFile(join(directory, page.file), f.original)
    return { character, outfit, version, directory, manifestSha256: sha(manifest), placementsSha256: sha(assets),
      pages: [{ file: page.file, sha256: page.sha256 }], approval: { by: 'owner', status: 'approved' } }
  }
  const path = join(folder, 'sources.json')
  const index = async (bundles, selectors = []) => {
    await writeFile(path, encode({ schemaVersion: 1, universe: 'cyberpunk', campaign: 'cyberpunk', revision: 'art-fixture-1', bundles }))
    return readSpriteApprovalIndex(path, selectors)
  }
  const publish = (sources, options, selected) => publishCombatSprites(f.storage, platform, selected ?? f.selected, sources, options)
  return { ...f, platform, writeBundle, index, publish, path }
}

test('local sprite review selects both verified receipts together and rejects a bad batch', async t => {
  const f = await spriteFixture(t)
  const local = join(dirname(f.path), 'local'), campaign = join(local, 'campaign')
  const preview = join(campaign, 'pilot.json'), original = encode(f.release)
  await mkdir(campaign, { recursive: true })
  await writeFile(preview, original)
  const one = await f.writeBundle('officer-one', 9000001, 'v001', { status: 'draft' })
  const two = await f.writeBundle('officer-two', 9000002, 'v001', { status: 'draft' })
  const receipt = async (bundle, file, outfit = bundle.outfit) => {
    const path = join(local, file)
    await writeFile(path, encode({ stagedRoot: bundle.directory, selectedManifestSha256: bundle.manifestSha256,
      placementSha256: bundle.placementsSha256, binding: { authoredOutfit: bundle.outfit, campaignOutfit: outfit } }))
    return path
  }
  const first = await receipt(one, 'one.json'), second = await receipt(two, 'two.json')
  const invalid = await receipt(two, 'invalid.json', one.outfit)
  const batch = (...args) => runFile(process.execPath, ['--import', 'tsx', 'scripts/art/combat-sprites.ts', ...args, '--local', local, '--pilot', '--select'])
  await assert.rejects(batch(first, invalid), /Combat sprite outfit disagrees with intake/)
  await assert.rejects(batch(first, first), /Duplicate outfit/)
  assert.deepEqual(await readFile(preview), original)
  const { stdout } = await batch(first, second)
  assert.deepEqual(JSON.parse(stdout).bundles.map(row => row.outfit), [one.outfit, two.outfit])
  const selected = JSON.parse(await readFile(preview))
  assert.deepEqual(selected.combatSprites.map(row => row.outfit), [one.outfit, two.outfit])
  assert.deepEqual(selected.files, f.release.files)
  assert.deepEqual(selected.assets, f.release.assets)
})

test('approved sprite events scope actors, stage both destinations, preserve gameplay, and rollback', async t => {
  const f = await spriteFixture(t)
  const one = await f.writeBundle('officer-one', 9000001, 'v001')
  const two = await f.writeBundle('officer-two', 9000002, 'v001')
  const first = await f.index([one, two], ['officer-one'])
  await assert.rejects(readSpriteApprovalIndex(f.path, ['missing']), /Unregistered combat sprite identity/)
  const planned = await f.publish(first, { dryRun: true })
  assert.equal(planned.status, 'planned')
  assert.equal(f.platform.writes.length + f.storage.writes.length, 0)
  const stages = []
  assert.equal((await f.publish(first, { stageOnly: true, report: async stage => { stages.push(stage) } })).status, 'staged')
  assert.deepEqual(stages, ['platform-staged', 'campaign-staged'])
  assert.equal(await f.platform.read(SPRITES + '9000001/index.json'), null)
  assert.equal((await loadSelected(f.storage)).release.release, 'baseline')
  await assert.rejects(f.publish(first, { stagedRelease: 'previous-review' }), /no longer produces the reviewed campaign release/)
  const page = PREFIX + 'campaign/files/pack.' + one.pages[0].sha256 + '.png'
  const stagedPage = await f.storage.read(page)
  assert(stagedPage)
  f.storage.add(page, Buffer.from('incorrect staged atlas'))
  await assert.rejects(f.publish(first, { stagedRelease: planned.release }), /Staged sprite publication does not match/)
  assert.equal(await f.platform.read(SPRITES + '9000001/index.json'), null)
  f.storage.add(page, stagedPage.bytes)
  const stagedWrites = f.platform.writes.length + f.storage.writes.length
  const selected = await f.publish(first, { stagedRelease: planned.release })
  assert.equal(f.platform.writes.length + f.storage.writes.length, stagedWrites + 2)
  assert(selected.promoted)
  assert.equal(selected.release, planned.release)
  assert.equal(await f.platform.read(SPRITES + '9000002/index.json'), null)
  const firstGame = await loadSelected(f.storage)
  assert.deepEqual(firstGame.files, f.selected.files)
  assert.deepEqual(firstGame.release.files, f.release.files)
  assert.deepEqual(firstGame.release.assets, f.release.assets)
  const writes = f.platform.writes.length + f.storage.writes.length
  assert.equal((await f.publish(first, {}, firstGame)).status, 'unchanged')
  assert.equal(f.platform.writes.length + f.storage.writes.length, writes)
  const second = await f.index([one, two], ['9000002'])
  assert((await f.publish(second, {}, firstGame)).promoted)
  const secondGame = await loadSelected(f.storage)
  assert.deepEqual(secondGame.release.combatSprites.map(row => row.outfit), [9000001, 9000002])
  assert.deepEqual(secondGame.release.combatSprites[0], firstGame.release.combatSprites[0])
  assert.deepEqual(secondGame.files, f.selected.files)
  const ordinaryArt = await publishArtCandidate(f.storage, secondGame, f.resolved)
  assert(ordinaryArt.promoted)
  assert.deepEqual(ordinaryArt.release.combatSprites, secondGame.release.combatSprites)
  await rollbackArt(f.storage, firstGame.release.release)
  assert.deepEqual((await loadSelected(f.storage)).release, firstGame.release)
})

test('sprite preflight refuses draft payloads, mismatched approvals and broken pages before writing either store', async t => {
  const f = await spriteFixture(t)
  const one = await f.writeBundle('officer-one', 9000001, 'v001')
  const draft = await f.writeBundle('officer-two', 9000002, 'v001', { status: 'draft' })
  const badCases = [
    [draft, /requires an approved bundle/],
    [{ ...one, manifestSha256: 'a'.repeat(64) }, /approval pins do not match/],
    [{ ...one, placementsSha256: 'a'.repeat(64) }, /approval pins do not match/],
    [{ ...one, pages: [{ ...one.pages[0], sha256: 'a'.repeat(64) }] }, /page pins disagree/],
    [{ ...one, character: 'wrong-officer' }, /identity disagrees/],
    [{ ...one, outfit: 9000099 }, /outside the selected campaign/],
  ]
  for (const [row, error] of badCases) await assert.rejects(f.publish(await f.index([row])), error)
  const sources = await f.index([one])
  await writeFile(join(one.directory, one.pages[0].file), Buffer.alloc(f.original.length))
  await assert.rejects(f.publish(sources), /Invalid combat sprite page/)
  await rm(join(one.directory, one.pages[0].file))
  await assert.rejects(f.publish(sources), /ENOENT/)
  assert.equal(f.platform.writes.length + f.storage.writes.length, 0)
})

test('one heroine form serves both boss roles and retains crew pins in a guarded pilot release', async t => {
  const f = await spriteFixture(t)
  const crew = await f.writeBundle('officer-one', 9000001, 'v001')
  await f.publish(await f.index([crew]))
  const live = await loadSelected(f.storage)
  const pilotPath = PREFIX + 'campaign/pilot.json'
  f.storage.add(pilotPath, live.pointer.bytes)
  const pilot = await loadSelected(f.storage, 'pilot')
  const heroine = pilot.book.story.casting.heroines[0].board
  const selected = { ...pilot, book: { ...pilot.book, ground: new Map([['board', {
    rescue: { unit: 'base', heroine }, formation: { ally: { heroine }, opponents: [] },
  }]]) } }
  const draft = await f.writeBundle('board-actor', heroine, 'v001')
  const row = { ...draft, form: 'standard', roles: ['boss-enemy', 'boss-ally'] }
  const forbidden = await f.index([{ ...row, roles: ['sub-boss'] }])
  await assert.rejects(f.publish(forbidden, { campaign: 'pilot' }, selected), /role\/form has no authored encounter/)
  const invalidFit = { ...selected, book: { ...selected.book,
    ground: new Map([['board', { rescue: { unit: 'incorrect', heroine }, formation: { ally: { heroine }, opponents: [] } }]]) } }
  const sources = await f.index([row])
  await assert.rejects(f.publish(sources, { campaign: 'pilot' }, invalidFit), /Missing fixed encounter fitting/)
  const staged = await f.publish(sources, { campaign: 'pilot', stageOnly: true }, selected)
  const platform = SPRITES + 'heroine/' + heroine + '/standard/index.json'
  assert.equal(await f.platform.read(platform), null)
  assert.equal((await loadSelected(f.storage, 'pilot')).release.release, live.release.release)
  assert((await f.publish(sources, { campaign: 'pilot', stagedRelease: staged.release }, selected)).promoted)
  const result = await loadSelected(f.storage, 'pilot')
  assert.deepEqual(result.release.combatSprites[0], live.release.combatSprites[0])
  assert.deepEqual(result.release.combatSprites[1].roles, row.roles)
  assert.deepEqual(JSON.parse((await f.platform.read(platform)).bytes).roles, row.roles)
  assert.equal((await loadSelected(f.storage)).release.release, live.release.release)
})

test('an approved complete album can wait for its first compatible game fitting', async t => {
  const f = await spriteFixture(t)
  const source = { ...await f.writeBundle('officer-one', 9000001, 'v001'), loadouts: [] }
  await assert.rejects(f.index([source]), /expected complete loadouts/)
  await writeFile(f.path, encode({ schemaVersion: 1, universe: 'cyberpunk', campaign: 'cyberpunk',
    revision: 'album-first', compatibleOnly: true, bundles: [source] }))
  assert.deepEqual((await readSpriteApprovalIndex(f.path, [])).bundles[0].loadouts, [])
  assert.throws(() => parseCombatSpriteLoadouts(new P('game'), [], 'loadouts'), /expected complete loadouts/)
})

test('the normal producer CLI journals draft refusal before opening cloud storage', async t => {
  const f = await spriteFixture(t)
  const receipt = f.path + '.receipt'
  await writeFile(f.path, encode({ schemaVersion: 1, universe: 'cyberpunk', campaign: 'cyberpunk', revision: 'draft', bundles: [
    { character: 'officer-one', outfit: 9000001, version: 'v001', manifestSha256: 'a'.repeat(64), approval: { by: 'owner', status: 'draft' } },
  ] }))
  await assert.rejects(publishCommand(['--event', 'combat-sprites', '--only', 'officer-one', '--sprite-sources', f.path, '--receipt', receipt, '--dry-run']),
    /sprite payload approval is pending/)
  const journal = JSON.parse(await readFile(receipt, 'utf8'))
  assert.equal(journal.event, 'combat-sprites')
  assert.equal(journal.status, 'failed')
  assert.deepEqual(journal.only, ['officer-one'])
  assert.deepEqual(journal.stages, [])
})

test('sprite selection survives stale approval, campaign and Platform generations and repairs an interrupted dual delivery', async t => {
  const f = await spriteFixture(t)
  const one = await f.writeBundle('officer-one', 9000001, 'v001')
  const path = SPRITES + '9000001/index.json'
  const pointer = PREFIX + 'campaign/preview.json'
  let sources = await f.index([one])
  await assert.rejects(f.publish(sources, { report: async stage => {
    if (stage === 'platform-staged') await writeFile(f.path, '{}')
  } }), /approval index changed/)
  assert.equal(await f.platform.read(path), null)
  assert.equal((await loadSelected(f.storage)).release.release, 'baseline')
  sources = await f.index([one])
  await assert.rejects(f.publish(sources, { report: async stage => {
    if (stage === 'campaign-staged') f.storage.add(pointer, f.selected.pointer.bytes)
  } }), /Selection changed/)
  assert.equal(await f.platform.read(path), null)
  const current = await loadSelected(f.storage)
  await assert.rejects(f.publish(sources, { report: async stage => {
    if (stage === 'campaign-staged') f.platform.add(path, Buffer.from('different Platform selection'))
  } }, current), /Selection changed/)
  assert.equal((await loadSelected(f.storage)).release.release, 'baseline')
  f.platform.objects.delete(path)
  await assert.rejects(f.publish(sources, { report: async stage => {
    if (stage === 'platform-staged') {
      const payload = f.platform.writes.find(key => key.endsWith('.png'))
      f.platform.add(payload, Buffer.from('corrupt'))
    }
  } }, current), /Platform combat sprite payload changed/)
  assert.equal(await f.platform.read(path), null)
  const payload = f.platform.writes.find(key => key.endsWith('.png'))
  f.platform.add(payload, f.original)
  await assert.rejects(f.publish(sources, { report: async stage => {
    if (stage.startsWith('platform-selected:')) throw new Error('interrupted')
  } }, current), /interrupted/)
  assert.equal((await loadSelected(f.storage)).release.release, 'baseline')
  assert(await f.platform.read(path))
  assert((await f.publish(sources, {}, current)).promoted)
  assert.equal(f.platform.writes.filter(key => key === path).length, 1)
  assert.deepEqual((await loadSelected(f.storage)).files, f.selected.files)
})

test('an exact sprite withdrawal only removes the requested selection and keeps versioned payloads', async t => {
  const f = await spriteFixture(t)
  const one = await f.writeBundle('officer-one', 9000001, 'v001')
  const two = await f.writeBundle('officer-two', 9000002, 'v001')
  await f.publish(await f.index([one, two]))
  const current = await loadSelected(f.storage)
  const withdraw = { character: one.character, outfit: one.outfit, version: one.version,
    manifestSha256: one.manifestSha256, approval: { by: 'owner', status: 'withdrawn' } }
  await assert.rejects(f.publish(await f.index([{ ...withdraw, manifestSha256: 'b'.repeat(64) }]), {}, current), /no longer matches/)
  const sources = await f.index([withdraw])
  assert((await f.publish(sources, {}, current)).promoted)
  const selected = await loadSelected(f.storage)
  assert.deepEqual(selected.release.combatSprites, [current.release.combatSprites[1]])
  assert.equal(JSON.parse((await f.platform.read(SPRITES + '9000001/index.json')).bytes).status, 'withdrawn')
  assert(await f.storage.read(PREFIX + current.release.combatSprites[0].manifest.path))
  assert.equal((await f.publish(sources, {}, selected)).status, 'unchanged')
  await assert.rejects(f.publish(await f.index([one]), {}, selected), /already has this version or newer/)
})

test('scene splash intake verifies its album and Story pins and preserves backdrop and dialogue', async t => {
  const f = await fixture()
  const folder = await mkdtemp(join(tmpdir(), 'cyberpunk-splash-publish-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const ref = f.release.files.find(file => f.selected.files[file.source]?.scenes?.some(scene => scene.id === 'sw1-ch1-s1'))
  const digest = sha(f.newer), imageName = 'meeting.png'
  const local = { id: 'officer-one-meeting-v001', character: 'Officer One', outfitId: 9000001, outfit: 'street',
    scene: 'street-meeting', image: imageName, sha256: digest, width: 40, height: 60,
    approval: { status: 'approved', by: 'owner', imageSha256: digest } }
  const binding = { scene: 'sw1-ch1-s1', chapter: ref.source, chapterSha256: ref.sha256, place: 'sw1-docks', review: 'approved',
    from: { id: local.id, manifest: 'catalog.json', platformId: 'officer-one-splash-meeting-v001', actor: 9000001,
      role: 'crew', outfit: 'street', variant: 'street-meeting', sha256: digest } }
  const path = join(folder, 'bindings.json')
  await writeFile(join(folder, imageName), f.newer)
  await writeFile(join(folder, 'catalog.json'), encode({ assets: [local] }))
  const configure = async rows => writeFile(path, encode({ schemaVersion: 1, campaign: 'cyberpunk', bindings: rows }))
  const options = { localAssets: true, dryRun: true, only: ['9000001'] }
  await configure([binding])
  const localReview = await resolveSplashBindings(path, f.selected, f.storage, options)
  const preview = await publishArtCandidate(f.storage, f.selected, localReview, { dryRun: true })
  assert(preview.changes.includes('campaign:presentation'))
  assert.equal(f.storage.writes.length, 0)
  const prefix = 'art/universes/cyberpunk/'
  const remotePath = `images/meeting.${digest.slice(0, 16)}.png`
  f.storage.add(prefix + 'index.json', encode({ universe: 'cyberpunk', looks: [{ id: binding.from.platformId, kind: 'splash',
    character: local.character, outfit: local.outfit, path: remotePath, sha256: digest, bytes: f.newer.length }] }))
  f.storage.add(prefix + remotePath, f.newer)
  const cloud = { ...options, dryRun: false, localAssets: false }
  const ready = await resolveSplashBindings(path, f.selected, f.storage, cloud)
  const published = await publishArtCandidate(f.storage, f.selected, ready)
  assert.equal(published.release.release, preview.release.release)
  const after = await loadSelected(f.storage)
  const art = after.book.art.find(row => row.scene === binding.scene)
  assert.equal(art.backdrop, 'other')
  assert.deepEqual(art.portraits, f.selected.book.art[0].portraits)
  assert.equal(art.composition.layers[0].asset, localReview.sceneSplashes[0].asset)
  assert.deepEqual(after.files[ref.source], f.selected.files[ref.source])
  const repeated = await resolveSplashBindings(path, after, f.storage, cloud)
  assert.equal((await publishArtCandidate(f.storage, after, repeated)).changes.length, 0)
  await configure([{ ...binding, chapterSha256: 'f'.repeat(64) }])
  await assert.rejects(resolveSplashBindings(path, f.selected, f.storage, options), /Story source or setting/)
  await configure([{ ...binding, from: { ...binding.from, actor: 9000002 } }])
  await assert.rejects(resolveSplashBindings(path, f.selected, f.storage, { ...options, only: [] }), /actor is not in this Story scene/)
  await configure([{ ...binding, at: 'steps[999]' }])
  await assert.rejects(resolveSplashBindings(path, f.selected, f.storage, options), /requires a valid step/)
  const second = { ...local, id: 'officer-one-second-frame', image: 'second.png', sha256: sha(f.original),
    approval: { ...local.approval, imageSha256: sha(f.original) } }
  await writeFile(join(folder, second.image), f.original)
  await writeFile(join(folder, 'catalog.json'), encode({ assets: [local, second] }))
  const secondBinding = { ...binding, from: { ...binding.from, id: second.id, sha256: second.sha256 } }
  await configure([{ ...binding, at: 'steps[0]', portraits: 'hide' },
    { ...secondBinding, at: 'steps[1]', returnAt: 'steps[2]' }])
  const cuts = await resolveSplashBindings(path, f.selected, f.storage, options)
  assert.deepEqual(cuts.sceneSplashes.map(row => row.at), ['steps[0]', 'steps[1]'])
  const candidate = await publishArtCandidate(f.storage, f.selected, cuts, { dryRun: true })
  assert(candidate.changes.includes('campaign:presentation'))
  const composed = { ...binding, at: 'steps[0]', portraits: 'hide' }
  await configure([composed])
  await assert.rejects(resolveSplashBindings(path, after, f.storage, options), /exact existing layout hash/)
  await configure([{ ...composed, replacesCompositionSha256: sha(encode(art.composition)) }])
  assert.equal((await resolveSplashBindings(path, after, f.storage, options)).sceneSplashes.length, 1)
  await configure([{ ...secondBinding, at: 'steps[1]', returnAt: 'steps[0]' }])
  await assert.rejects(resolveSplashBindings(path, f.selected, f.storage, options), /return must be later/)
  await configure([{ ...binding, review: 'review' }])
  await assert.rejects(resolveSplashBindings(path, f.selected, f.storage, cloud), /destination approval is pending/)
})
async function fixture(configure = () => {}) {
  const storage = new MemoryStorage()
  const original = await sharp({ create: { width: 40, height: 60, channels: 4, background: '#203040' } }).png().toBuffer()
  const newer = await sharp({ create: { width: 40, height: 60, channels: 4, background: '#805090' } }).png().toBuffer()
  const face = await sharp({ create: { width: 8, height: 10, channels: 4, background: '#df8050' } }).png().toBuffer()
  const files = { ...structuredClone(STAND_IN_FILES), 'campaign.json': { schemaVersion: 1, draft: true, opening: 'opening',
    quests: [{ id: 'opening', scene: 'sw1-ch1-s1', title: 'Opening' }],
    assets: [{ id: 'pilot', file: 'pilot.png' }, { id: 'other', file: 'other.png' }],
    art: [{ scene: 'sw1-ch1-s1', backdrop: 'other', portraits: [{ speaker: 9000001, asset: 'pilot' }] }] } }
  await configure(files['campaign.json'])
  const ref = (bytes, extension) => ({ path: `campaign/files/pack.${sha(bytes)}.${extension}`, sha256: sha(bytes), bytes: bytes.length })
  const release = { schemaVersion: 1, release: 'baseline', files: Object.entries(files).map(([source, data]) => {
    const bytes = encode(data), file = { source, ...ref(bytes, 'json') }; storage.add(PREFIX + file.path, bytes); return file
  }), assets: files['campaign.json'].assets.map(({ id }) => {
    const file = { id, ...ref(original, 'png') }; storage.add(PREFIX + file.path, original); return file
  }) }
  storage.add(PREFIX + 'campaign/preview.json', encode(release))
  storage.add(PREFIX + 'campaign/releases/baseline.json', encode(release))
  const selected = await loadSelected(storage)
  const images = [{ asset: 'pilot', bytes: newer, extension: '.png', width: 40, height: 60 }]
  const resolved = { images, portraits: [], skipped: [], sourceChecks: [] }
  return { storage, original, newer, face, release, selected, resolved }
}

test('stages and selects social media against one exact Story archive with verified bytes and cues', async () => {
  const { storage, original } = await fixture()
  const release = 'fixture-calendar'
  const actorId = 'fixture-seat'
  const venueId = 'sw1'
  const dateId = 'sw1-ch1'
  const image = { path: 'campaign/files/pack.' + sha(original) + '.png', sha256: sha(original),
    bytes: original.length, width: 40, height: 60 }
  const page = encode({ ...STAND_IN_FILES, 'edition-catalog.json': {
    schemaVersion: 1, parties: [{ world: venueId, seats: [{ id: actorId }] }],
    chapters: [{ id: dateId, world: venueId, date: { seat: actorId } }],
  } })
  const pageRef = { path: 'edition/files/pack.' + sha(page) + '.json', sha256: sha(page), bytes: page.length }
  const manifest = encode({ schemaVersion: 1, campaign: 'edition', release, frame: false, pages: [pageRef] })
  storage.add(PREFIX + pageRef.path, page)
  storage.add(PREFIX + 'edition/releases/' + release + '.json', manifest)
  const walkLooks = ['walk-a', 'walk-b', 'walk-c', 'walk-d', 'walk-e']
  const face = ['S', 'W', 'N', 'E']
  const standing = Object.fromEntries(face.map(facing => [facing, { x: 0, y: 0 }]))
  const walking = Object.fromEntries(face.map(facing => [facing, [{ x: 16, y: 0, ms: 160 }]]))
  const cue = { dateId, venueId, sceneId: 'sw1-ch1-s1', cueId: 'steps[0]', participantIds: [actorId], image }
  const art = { schemaVersion: 1, lane: 'edition', release, manifestSha256: sha(manifest), revision: 'fixture-v1',
    walkLooks, walk: walkLooks.map(lookId => ({ actorId, lookId, atlas: image, cell: [16, 16], foot: [8, 14], standing, walking })),
    locations: { [venueId]: [{ actorId, id: 'arrival', x: 26, y: 55, depth: 50, facing: 'S', lookId: walkLooks[0] }] },
    portraits: [{ actorId, outfitId: 'pilot', neutral: image, expressions: {} }], splashes: [cue] }
  for (const bad of [{ venueId: 'sw2' }, { sceneId: 'wrong-scene' }, { cueId: 'steps[999]' }, { participantIds: ['other-seat'] }]) {
    await assert.rejects(selectSocialArt(storage, encode({ ...art, splashes: [{ ...cue, ...bad }] }), '0', true), /does not match an authored date/)
  }
  await assert.rejects(selectSocialArt(storage, encode({ ...art, portraits: [{ ...art.portraits[0], actorId: 'other-seat' }] }), '0', true),
    /actor is absent/)
  await assert.rejects(selectSocialArt(storage, encode({ ...art, manifestSha256: 'a'.repeat(64) }), '0', true), /exact hosted Story archive/)
  await assert.rejects(selectSocialArt(storage, encode({ ...art, splashes: [{ ...cue, image: { ...image, width: 39 } }] }), '0', true),
    /inconsistent descriptors/)
  assert.deepEqual(storage.writes, [])
  const staged = await selectSocialArt(storage, encode(art), '0', true)
  assert.equal(staged.stagedImages, 1)
  assert.equal(await storage.read(PREFIX + 'campaign/social-art.json'), null)
  const selected = await selectSocialArt(storage, encode(art), '0')
  assert.notEqual(selected.generation, '0')
  assert.equal(selected.sha256, staged.sha256)
  await assert.rejects(selectSocialArt(storage, encode(art), '0'), /selection moved/)
  const refresh = await selectSocialArt(storage, encode({ ...art, revision: 'fixture-v2' }), selected.generation)
  assert.notEqual(refresh.sha256, selected.sha256)
  const old = await storage.read(PREFIX + selected.path)
  assert.equal(sha(old.bytes), selected.sha256)
  const selector = await storage.read(PREFIX + 'campaign/social-art.json')
  assert.deepEqual(JSON.parse(selector.bytes).catalogs.map(row => row.sha256), [refresh.sha256])
  assert.equal((await storage.read(PREFIX + 'edition/releases/' + release + '.json')).bytes.compare(manifest), 0)
})

test('publishes an art-only candidate, preserves every story/rule and unselected image, and is idempotent', async () => {
  const f = await fixture()
  const result = await publishArtCandidate(f.storage, f.selected, f.resolved)
  assert(result.promoted)
  assert.deepEqual(result.release.files, f.release.files)
  assert.deepEqual(result.release.assets.find(a => a.id === 'other'), f.release.assets.find(a => a.id === 'other'))
  assert.equal(f.storage.writes.at(-1), PREFIX + 'campaign/preview.json')
  const selected = await loadSelected(f.storage)
  assert.deepEqual(selected.files, f.selected.files)
  const writes = f.storage.writes.length
  assert.equal((await publishArtCandidate(f.storage, selected, f.resolved)).promoted, false)
  assert.equal(f.storage.writes.length, writes)
  await rollbackArt(f.storage, 'baseline')
  assert.equal((await loadSelected(f.storage)).release.release, 'baseline')
})

test('dry run writes nothing; staging verifies immutable payloads without selecting them', async () => {
  const f = await fixture()
  await publishArtCandidate(f.storage, f.selected, f.resolved, { dryRun: true })
  assert.equal(f.storage.writes.length, 0)
  const staged = await publishArtCandidate(f.storage, f.selected, f.resolved, { stageOnly: true })
  assert.equal(staged.promoted, false)
  assert.equal((await loadSelected(f.storage)).release.release, 'baseline')
  await publishArtCandidate(f.storage, f.selected, f.resolved)
  assert.equal((await loadSelected(f.storage)).release.release, staged.release.release)
})

test('a changed campaign or changed approval source prevents promotion; corrupt readback never replaces selection', async () => {
  for (const mode of ['selection', 'source', 'corrupt']) {
    const f = await fixture()
    if (mode === 'selection') f.storage.add(PREFIX + 'campaign/preview.json', encode(f.release))
    if (mode === 'source') f.resolved.sourceChecks.push(async () => { throw Error('source changed') })
    if (mode === 'corrupt') {
      const put = f.storage.put.bind(f.storage)
      f.storage.put = async (path, bytes, generation) => put(path, Buffer.from('corrupt'), generation)
    }
    await assert.rejects(publishArtCandidate(f.storage, f.selected, f.resolved))
    assert.equal(f.storage.writes.includes(PREFIX + 'campaign/preview.json'), false)
  }
})

test('published Cyberpunk selectors are scoped, verified and isolated from Farm', async () => {
  const f = await fixture()
  const path = `images/officer-pilot.${sha(f.newer).slice(0, 16)}.png`
  const row = { id: 'officer-pilot-v2', character: 'Officer One', outfit: 'pilot', path,
    sha256: sha(f.newer), bytes: f.newer.length, width: 40, height: 60, approvedOn: '2026-11-18' }
  f.storage.add('art/universes/cyberpunk/index.json', encode({ universe: 'cyberpunk', looks: [row, { ...row, id: 'officer-scene', kind: 'splash' }] }))
  f.storage.add('art/universes/cyberpunk/' + path, f.newer)
  const config = parsePublishConfig({ schemaVersion: 1, bindings: [
    { asset: 'pilot', from: { collection: 'looks', character: 'Officer One', outfit: 'pilot' } },
    { asset: 'other', from: { collection: 'looks', character: 'Not Published', outfit: 'pilot' } },
  ] })
  const result = await resolveArt(f.storage, config, { event: 'looks', only: ['officer-one'], contentRoot: '/unused' })
  assert.equal(result.images.length, 1)
  await publishArtCandidate(f.storage, f.selected, result)
  assert(f.storage.writes.every(path => path.startsWith(PREFIX)))
  f.storage.add('art/universes/cyberpunk/index.json', encode({ universe: 'farm-life', looks: [row] }))
  await assert.rejects(resolveArt(f.storage, config, { event: 'looks', only: ['officer-one'], contentRoot: '/unused' }), /wrong universe/)
})

test('signed retirement refuses the old normal source and accepts the distinct approved replacement', async () => {
  const { CYBER_SOURCE_RETIREMENT } = loadTs('../../packages/domain/src/index.ts', import.meta.url)
  const { selectCyberSourceRetirement } = loadTs('./archive-media.ts', import.meta.url)
  const f = await fixture()
  const root = 'art/universes/cyberpunk/'
  const row = (id, bytes) => ({ id, character: 'Officer One', outfit: 'pilot',
    path: 'images/' + id + '.' + sha(bytes).slice(0, 16) + '.png', sha256: sha(bytes), bytes: bytes.length, approvedOn: '2026-11-18' })
  const old = row('old-pilot', Buffer.from('old media absent'))
  const current = row('new-pilot', f.newer)
  f.storage.add(root + 'index.json', encode({ universe: 'cyberpunk', looks: [old, current] }))
  f.storage.add(root + current.path, f.newer)
  const plan = { schemaVersion: 1, sources: [{ path: root + old.path, sha256: old.sha256, bytes: old.bytes }] }
  const result = await selectCyberSourceRetirement(f.storage, encode(plan), '0')
  assert.equal(result.sources, 1)
  assert(f.storage.writes.includes(PREFIX + CYBER_SOURCE_RETIREMENT))
  await assert.rejects(selectCyberSourceRetirement(f.storage, encode(plan), '0'), /generation changed/)
  const config = parsePublishConfig({ schemaVersion: 1, bindings: [
    { asset: 'pilot', from: { collection: 'looks', character: 'Officer One', outfit: 'pilot' } },
  ] })
  const approved = await resolveArt(f.storage, config, { event: 'looks', only: [], contentRoot: '/unused' })
  assert.equal(approved.images.length, 1)
  assert.deepEqual(approved.images[0].bytes, f.newer)
})

test('portrait bases, approved expression placements and reviewed 192px profiles publish together', async () => {
  const f = await fixture()
  const basePath = `bases/officer-pilot.${sha(f.newer).slice(0, 16)}.png`
  const facePath = `faces/officer-happy.${sha(f.face).slice(0, 16)}.png`
  const piece = (id, path, bytes, dimensions) => ({ id, character: 'officer', path, bytes: bytes.length, sha256: sha(bytes), ...dimensions })
  const recipe = { universe: 'cyberpunk', approvedOn: '2026-11-18', characters: [{ id: 'officer', name: 'Officer' }],
    bases: [{ ...piece('base', basePath, f.newer, { width: 40, height: 60 }), outfit: 'pilot' }],
    faces: [{ ...piece('face', facePath, f.face, { width: 8, height: 10 }), expression: 'happy' }],
    states: [{ character: 'officer', outfit: 'pilot', expression: 'neutral', base: 'base', face: null, at: null },
      { character: 'officer', outfit: 'pilot', expression: 'happy', base: 'base', face: 'face', at: { x: 8, y: 10 }, approvedSha256: 'a'.repeat(64) }] }
  const root = 'art/universes/cyberpunk/portraits/'
  f.storage.add(root + 'index.json', encode(recipe)); f.storage.add(root + basePath, f.newer); f.storage.add(root + facePath, f.face)
  const config = parsePublishConfig({ schemaVersion: 1, bindings: [], portraits: [{ base: 'pilot', speaker: 9000001,
    character: 'officer', outfit: 'pilot', profile: { asset: 'pilot-profile', baseSha256: sha(f.newer), crop: { left: 0, top: 0, size: 40 } } }] })
  const result = await resolveArt(f.storage, config, { event: 'portraits', only: [], contentRoot: '/unused' })
  const profile = result.images.find(image => image.asset === 'pilot-profile')
  assert.equal((await sharp(profile.bytes).metadata()).width, 192)
  await publishArtCandidate(f.storage, f.selected, result)
  const selected = await loadSelected(f.storage)
  assert.equal(selected.book.art[0].portraits[0].profile, 'pilot-profile')
  assert.deepEqual(selected.book.portraitFaces[0].at, { x: 8, y: 10 })
  const changed = { ...f.resolved, images: [{ ...f.resolved.images[0], bytes: f.original }] }
  await assert.rejects(publishArtCandidate(f.storage, selected, changed), /recipe together/)
  recipe.states[1].at.x = 39
  f.storage.add(root + 'index.json', encode(recipe))
  await assert.rejects(resolveArt(f.storage, config, { event: 'portraits', only: [], contentRoot: '/unused' }), /exceeds/)
})

test('registered ally wardrobes discover approved outfits and sparse faces, preserve native framing, and refresh without a rebuild', async () => {
  const f = await fixture()
  const portrait = await sharp(f.newer).resize(20, 30).png().toBuffer()
  const nativeRow = { id: 'commander-watch', unitId: 'stand-in-1', character: 'Previous Name', look: 'watch-suit',
    path: `images/commander.${sha(f.newer).slice(0, 16)}.png`, sha256: sha(f.newer), bytes: f.newer.length, approvedOn: '2026-11-21' }
  const armorRow = { ...nativeRow, id: 'commander-armor', look: 'controlled-armor' }
  f.storage.add('enemy-art/cyberpunk/index.json', encode({ universe: 'cyberpunk', looks: [nativeRow, armorRow] }))
  f.storage.add('enemy-art/cyberpunk/' + nativeRow.path, f.newer)
  const base = { id: 'commander-watch-suit', character: 'commander', outfit: 'watch-suit',
    path: `bases/commander.${sha(portrait).slice(0, 16)}.png`, sha256: sha(portrait), bytes: portrait.length, width: 20, height: 30 }
  const face = { id: 'commander-relieved', character: 'commander', expression: 'relieved',
    path: `faces/commander.${sha(f.face).slice(0, 16)}.png`, sha256: sha(f.face), bytes: f.face.length, width: 8, height: 10 }
  const index = { universe: 'cyberpunk', approvedOn: '2026-11-21', characters: [{ id: 'commander', name: 'Commander' }], bases: [base], faces: [face], states: [
    { character: 'commander', outfit: 'watch-suit', expression: 'neutral', base: base.id, face: null, at: null },
    { character: 'commander', outfit: 'watch-suit', expression: 'relieved', base: base.id, face: face.id, at: { x: 4, y: 5 }, approvedSha256: sha(f.face) },
  ] }
  const root = 'art/universes/cyberpunk/portraits/'
  f.storage.add(root + 'index.json', encode(index)); f.storage.add(root + base.path, portrait); f.storage.add(root + face.path, f.face)
  const config = parsePublishConfig({ schemaVersion: 1, bindings: [], wardrobes: [{ speaker: 'stand-in-1', character: 'commander',
    from: { collection: 'enemies', unitId: 'stand-in-1' }, default: 'watch-suit', labels: { 'watch-suit': 'Watch Suit' },
    visibleLooks: ['watch-suit'], routes: [{ scene: 'sw1-ch1-s1', outfit: 'watch-suit' },
      { scene: 'sw1-ch1-s2', outfit: 'controlled-armor' }] }] })
  const options = selected => ({ event: 'enemies', only: ['commander'], contentRoot: '/unused', wardrobe: selected.book.wardrobe,
    currentImages: new Map(selected.release.assets.map(row => [row.id, row.sha256])) })
  const resolved = await resolveArt(f.storage, config, options(f.selected))
  await publishArtCandidate(f.storage, f.selected, resolved)
  const selected = await loadSelected(f.storage), look = selected.book.wardrobe.members[0].looks['watch-suit']
  assert.deepEqual(selected.book.wardrobe.members[0].visibleLooks, ['watch-suit'])
  assert(selected.book.wardrobe.members[0].looks['controlled-armor'])
  assert.equal(selected.book.wardrobe.scenes.find(row => row.scene === 'sw1-ch1-s2').outfits[0].look, 'controlled-armor')
  assert.notEqual(look.asset, look.portrait)
  assert.equal(look.label, 'Watch Suit')
  assert.equal(selected.release.assets.find(row => row.id === look.asset).sha256, sha(f.newer))
  assert.equal(selected.release.assets.find(row => row.id === look.portrait).sha256, sha(portrait))
  assert.deepEqual(selected.book.portraitFaces.map(row => row.emote), ['relieved'])
  assert.deepEqual(selected.files['casting.json'], f.selected.files['casting.json'])
  assert.deepEqual(selected.files['chapters/sw1-ch1.json'], f.selected.files['chapters/sw1-ch1.json'])
  assert.equal((await publishArtCandidate(f.storage, selected, await resolveArt(f.storage, config, options(selected)))).changes.length, 0)
  index.states.pop() // Withdrawing a state removes its placement; no unapproved missing expression is fabricated.
  f.storage.add(root + 'index.json', encode(index))
  await publishArtCandidate(f.storage, selected, await resolveArt(f.storage, config, options(selected)))
  assert.equal((await loadSelected(f.storage)).book.portraitFaces.length, 0)
  const wrong = structuredClone(config); wrong.wardrobes[0].speaker = 'not-cast'
  await assert.rejects(publishArtCandidate(f.storage, selected, await resolveArt(f.storage, wrong, options(selected))), /unknown cast identity/)
  index.states[0].at = { x: 0, y: 0 }
  f.storage.add(root + 'index.json', encode(index))
  await assert.rejects(resolveArt(f.storage, config, options(selected)), /invalid neutral/)
  index.bases = []; index.faces = []; index.states = []
  f.storage.add(root + 'index.json', encode(index))
  const current = await loadSelected(f.storage)
  await publishArtCandidate(f.storage, current, await resolveArt(f.storage, config, options(current)))
  const withdrawn = await loadSelected(f.storage)
  assert.equal(withdrawn.book.wardrobe.members[0].looks['watch-suit'].portrait, undefined)
  assert.equal(withdrawn.book.portraitFaces.length, 0)
  assert.equal(withdrawn.release.assets.find(row => row.id === look.asset).sha256, sha(f.newer))
})

test('a wardrobe can arrive before its expressions; malformed registries never infer a different cast identity', async () => {
  assert.throws(() => parsePublishConfig({ schemaVersion: 1, bindings: [], wardrobes: [
    { speaker: 'stand-in-1', character: 'commander', from: { collection: 'enemies', character: 'Commander' } },
  ] }), /wrong source identity key/)
  const f = await fixture()
  f.storage.add('enemy-art/cyberpunk/index.json', encode({ universe: 'cyberpunk', looks: [] }))
  const config = parsePublishConfig({ schemaVersion: 1, bindings: [], wardrobes: [{ speaker: 'stand-in-1', character: 'commander',
    from: { collection: 'enemies', unitId: 'stand-in-1' }, default: 'watch-suit' }] })
  const art = await resolveArt(f.storage, config, { event: 'enemies', only: [], contentRoot: '/unused' })
  assert.equal(art.wardrobe.members.length, 0)
  assert(art.skipped.some(row => row.includes('not yet published')))
})

test('wardrobe sync scopes all three producer stages and moves game selection only after they succeed', async t => {
  const root = await mkdtemp(join(tmpdir(), 'wardrobe sync '))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'src')); await writeFile(join(root, 'src/push.ts'), '// synthetic producer')
  const config = parsePublishConfig({ schemaVersion: 1, bindings: [], wardrobes: [
    { speaker: 9000001, character: 'officer', from: { collection: 'looks', character: 'Officer' } },
    { speaker: 'stand-in-1', character: 'commander', from: { collection: 'enemies', unitId: 'stand-in-1' }, default: 'watch-suit' },
  ] })
  const calls = []
  const portraitCharacters = new Set(['officer', 'commander'])
  await syncWardrobes(config, { root, only: ['stand-in-1'], dryRun: true, portraitCharacters }, async args => { calls.push(args) }, async keys => { calls.push(keys) })
  assert.equal(calls.length, 3)
  assert.deepEqual(calls[2], ['commander'])
  assert(calls[0].includes('--enemies')); assert(calls[1].includes('--portraits'))
  for (const args of calls.slice(0, 2)) {
    assert(args.includes('cyberpunk')); assert(args.includes('--no-release')); assert(args.includes('--dry-run'))
    assert.equal(args[args.indexOf('--only') + 1], args.includes('--enemies') ? 'stand-in-1' : 'commander')
    assert(!args.includes('farm-life'))
  }
  let promoted = false, stages = 0
  await assert.rejects(syncWardrobes(config, { root, only: ['9000001'], dryRun: false, portraitCharacters }, async () => {
    if (++stages === 2) throw Error('source failed')
  }, async () => { promoted = true }), /source failed/)
  assert.equal(promoted, false)
  await assert.rejects(syncWardrobes(config, { root, only: ['unknown'], dryRun: true, portraitCharacters }, async () => {}, async () => {}), /Unregistered/)
  const pending = []
  await syncWardrobes(config, { root, only: [], dryRun: true, portraitCharacters: new Set(['officer']) }, async args => { pending.push(args) }, async () => {})
  assert.equal(pending.length, 3)
  assert.equal(pending[0][pending[0].indexOf('--only') + 1], 'officer')
  assert.equal(pending[1][pending[1].indexOf('--only') + 1], 'stand-in-1')
  assert.equal(pending[2][pending[2].indexOf('--only') + 1], 'officer')
})

test('cloud adapter rejects non-Cyberpunk paths before obtaining credentials or making a request', async () => {
  const forbidden = () => { throw Error('must not contact cloud') }
  const storage = new GcsArtStorage(forbidden, forbidden)
  await assert.rejects(storage.put('art/universes/farm-life/index.json', Buffer.from('x'), '0'), /outside/)
  await assert.rejects(storage.put('channels/v1/latest.json', Buffer.from('x'), '0'), /outside/)
  await assert.rejects(storage.read('art/universes/farm-life/index.json'), /outside/)
  await assert.rejects(storage.read('campaign/cyberpunk/../farm/index.json'), /Unsafe/)
})

test('native replacement refreshes declared dialogue/profile crops, preserves gameplay and is a no-op on repeat', async () => {
  const configure = config => {
    config.assets.push({ id: 'dialogue', file: 'dialogue.png' }, { id: 'profile', file: 'profile.png' })
    config.wardrobe = { members: [{ speaker: 9000001, looks: Object.fromEntries(['street','ship-casual','quarters','pilot','armor','armor-helmet'].map(role => [role,{ asset:'pilot',dialogue:'dialogue',profile:'profile' }])) }],
      scenes: [{ scene: 'sw1-ch1-s1', context: 'bridge' }], crops: [{ base:'pilot',width:40,height:60,dialogue:{asset:'dialogue',left:4,top:6,width:32,height:40},profile:{asset:'profile',left:8,top:6,size:24} }] }
  }
  const f = await fixture(configure), before = f.selected.files['campaign.json'].wardrobe
  const result = await publishArtCandidate(f.storage, f.selected, f.resolved)
  assert(result.promoted)
  const selected = await loadSelected(f.storage)
  assert.deepEqual(selected.files['campaign.json'].wardrobe, before)
  for (const [id,width,height] of [['dialogue',32,40],['profile',192,192]]) {
    const ref = selected.release.assets.find(a=>a.id===id), bytes = (await f.storage.read(PREFIX+ref.path)).bytes
    const size = await sharp(bytes).metadata();assert.equal(size.width,width);assert.equal(size.height,height)
    assert.notEqual(ref.sha256,sha(f.original))
  }
  const writes = f.storage.writes.length
  assert.equal((await publishArtCandidate(f.storage, selected, f.resolved)).promoted,false)
  assert.equal(f.storage.writes.length,writes)
  const wrong = { ...f.resolved,images:[{ ...f.resolved.images[0],bytes:f.original,width:41 }] }
  await assert.rejects(publishArtCandidate(f.storage, selected, wrong),/framing needs review/)
  selected.book.portraitFaces = [{speaker:9000001,base:'dialogue',emote:'happy',asset:'other',at:{x:0,y:0}}]
  await assert.rejects(publishArtCandidate(f.storage, selected, { ...f.resolved, images:[{ ...f.resolved.images[0],bytes:f.original }] }),/recipe together/)
  assert.equal(f.storage.writes.length,writes)
  const withFaces = { ...f.resolved, images:[{ ...f.resolved.images[0],bytes:f.original }], portraits:[{
    base:'pilot',speaker:9000001,faces:[{emote:'happy',image:{asset:'happy-face',bytes:f.face,extension:'.png',width:8,height:10},at:{x:8,y:10}}],
  }] }
  await publishArtCandidate(f.storage, selected, withFaces)
  const refreshed = await loadSelected(f.storage)
  assert.deepEqual(refreshed.book.portraitFaces.find(face=>face.base==='dialogue').at,{x:4,y:4})
  assert.deepEqual(refreshed.book.portraitFaces.find(face=>face.base==='pilot').at,{x:8,y:10})
  assert.equal(refreshed.book.wardrobe.members[0].looks.pilot.profile,'profile')
})

test('selects and rolls back four-act image and sprite updates under their own pointer', async t => {
  const f = await spriteFixture(t)
  const fourAct = { ...f.release, campaign: 'four-act' }
  const path = PREFIX + 'campaign/four-act.json'
  const immutable = PREFIX + 'campaign/releases/four-act/'
  f.storage.add(path, f.selected.pointer.bytes)
  await assert.rejects(loadSelected(f.storage, 'four-act'), /does not belong/)
  f.storage.add(path, encode(fourAct))
  f.storage.add(immutable + fourAct.release + '.json', encode(fourAct))
  const base = await loadSelected(f.storage, 'four-act')
  const old = await loadSelected(f.storage)
  const published = await publishArtCandidate(f.storage, base, f.resolved)
  assert.equal(published.promoted, true)
  assert.equal(published.release.campaign, 'four-act')
  assert((await f.storage.read(immutable + published.release.release + '.json')))
  const crew = await f.writeBundle('officer-one', 9000001, 'v001')
  const sources = await f.index([crew])
  const selected = await loadSelected(f.storage, 'four-act')
  await assert.rejects(f.publish(sources, { campaign: 'current' }, selected), /does not match the selected campaign/)
  const sprites = await f.publish(sources, {}, selected)
  assert.equal(sprites.promoted, true)
  assert((await f.storage.read(immutable + sprites.release + '.json')))
  const result = await loadSelected(f.storage, 'four-act')
  assert.deepEqual(result.release.combatSprites.map(row => row.outfit), [9000001])
  assert.deepEqual(result.files, selected.files)
  assert.deepEqual((await loadSelected(f.storage)).pointer, old.pointer)
  const rolledBack = await rollbackArt(f.storage, fourAct.release, false, 'four-act')
  assert.equal(rolledBack.promoted, true)
  assert.deepEqual((await loadSelected(f.storage, 'four-act')).release, fourAct)
  assert.deepEqual((await loadSelected(f.storage)).pointer, old.pointer)
})

test('publishes the active approved original album using an exact and separate four-act binding', async t => {
  const base = 'test-court-regent-joined-base', actor = 'original-test-court-regent', id = actor + '-base-v002'
  const f = await fixture(config => { config.assets.push({ id: base, file: base + '.png' }) })
  const path = PREFIX + 'campaign/four-act.json'
  f.storage.add(path, encode({ ...f.release, campaign: 'four-act' }))
  const selected = await loadSelected(f.storage, 'four-act')
  const root = await mkdtemp(join(tmpdir(), 'cyberpunk-original-album-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const platform = new MemoryStorage(ORIGINALS), folder = join(root, 'regents/silver/regent')
  const write = (file, value) => writeFile(file, encode(value))
  await mkdir(join(folder, 'v002'), { recursive: true })
  for (const section of ['dialogue-portraits', 'splash-art', 'categories/combat-sprites']) {
    await mkdir(join(folder, section), { recursive: true })
    await write(join(folder, section, 'active-study.json'), { ownerApproved: false, activeVersion: 'v001' })
  }
  await write(join(root, 'collection.json'), { schemaVersion: 1, kind: 'original-character-collection', id: 'test-court',
    ranks: [{ id: 'regents' }], courts: [{ id: 'silver' }], characters: [{ id: 'regent', rank: 'regents', court: 'silver' }] })
  await write(join(folder, 'character.json'), { id: actor })
  const active = join(folder, 'active-study.json')
  await write(active, { ownerApproved: true, activeVersion: 'v002' })
  const source = { id, title: 'Joined', state: 'joined', image: 'approved.png', sha256: sha(f.newer), width: 40, height: 60,
    approval: { status: 'approved', by: 'owner', on: '2026-01-01' } }
  await write(join(folder, 'v002/manifest.json'), { schemaVersion: 1, unitId: actor, fullBodyAssets: [
    source, { ...source, id: actor + '-draft-v002', image: 'unreviewed.png', approval: { status: 'draft' } },
  ] })
  await writeFile(join(folder, 'v002/approved.png'), f.newer)
  const album = await readOriginalAlbum(root)
  assert.deepEqual(album.entries.map(row => [row.actor, row.rank, row.court, row.id]), [[actor, 'regents', 'silver', id]])
  const binding = { asset: base, source: id, sha256: sha(f.newer), prior: sha(f.original) }
  const bindings = readOriginalBindings({ schemaVersion: 1, bindings: [binding] })
  const publish = (rows, options, campaign = selected) => publishOriginalImages(f.storage, platform, campaign, album, rows, options)
  await assert.rejects(publish([{ ...binding, asset: 'test-court-guard-joined-base' }]), /crosses actor identities/)
  await assert.rejects(publish([{ ...binding, prior: '1'.repeat(64) }]), /campaign art changed/)
  const plan = await publish(bindings, { dryRun: true })
  assert.equal(plan.changes, 1)
  assert.equal(platform.writes.length, 0)
  assert.equal(f.storage.writes.length, 0)
  const result = await publish(bindings)
  assert.equal(plan.release, result.release)
  assert.equal(result.promoted, true)
  const live = await loadSelected(f.storage, 'four-act')
  assert.equal(gameplayFingerprint(live.files), gameplayFingerprint(selected.files))
  assert.equal(live.release.assets.find(row => row.id === base).sha256, source.sha256)
  assert.equal((await loadSelected(f.storage)).release.release, 'baseline')
  const index = JSON.parse((await platform.read(ORIGINALS + 'test-court/index.json')).bytes)
  assert.equal(index.assets[0].sha256, source.sha256)
  assert.equal((await publish(bindings, {}, live)).promoted, false)
  assert.equal(platform.writes.length, 2)
  await write(active, { ownerApproved: false, activeVersion: 'v002' })
  await assert.rejects(publish(bindings, { stageOnly: true }, live), /album changed/)
})

test('art publishing preserves paged Story pins and guards approved room backdrop replacements', async () => {
  const f = await fixture()
  const pointer = PREFIX + 'campaign/four-act.json'
  const stories = { ...f.selected.files }
  delete stories['campaign.json']
  const register = (documents) => {
    const bytes = encode(documents)
    const digest = sha(bytes), path = `campaign/files/pack.${digest}.json`
    f.storage.add(PREFIX + path, bytes)
    f.storage.add(pointer, encode({ ...f.release, campaign: 'four-act',
      storyPages: [{ sources: Object.keys(documents), path, sha256: digest, bytes: bytes.length }] }))
  }
  register(stories)
  const selected = await loadSelected(f.storage, 'four-act')
  assert.deepEqual(selected.files, f.selected.files)
  const scene = { scene: 'sw1-ch1-s1', asset: 'pilot', replaces: 'other' }
  await assert.rejects(publishArtCandidate(f.storage, selected, { ...f.resolved,
    sceneBackdrops: [{ ...scene, replaces: 'stale' }] }, { dryRun: true }), /backdrop destination no longer matches/)
  const result = await publishArtCandidate(f.storage, selected, { ...f.resolved, sceneBackdrops: [scene] })
  assert(result.promoted)
  assert.deepEqual(result.release.storyPages, selected.release.storyPages)
  const published = await loadSelected(f.storage, 'four-act')
  assert.equal(published.book.art[0].backdrop, 'pilot')
  assert.deepEqual(published.book.art[0].portraits, selected.book.art[0].portraits)
  const arbitrary = Object.keys(stories)[0]
  register({ ...stories, [arbitrary]: { ...stories[arbitrary], altered: true } })
  await assert.rejects(loadSelected(f.storage, 'four-act'), /integrity check failed/)
})

const { publishSplashAlbums, readSplashAlbums, SPLASH_INDEX, splashPlatformId } = loadTs('./splash-platform.ts', import.meta.url)

test('canonical album splashes publish privately and bind without the authoring checkout', async t => {
  const f = await fixture()
  const authoring = await mkdtemp(join(tmpdir(), 'cyberpunk-splash-source-'))
  t.after(() => rm(authoring, { recursive: true, force: true }))
  const root = join(authoring, 'character-universes', 'cyberpunk')
  const pin = sha(f.newer)
  const albums = async (folder, record, approval = { by: 'owner', status: 'approved', imageSha256: pin }) => {
    const path = join(root, folder)
    await mkdir(path, { recursive: true })
    await writeFile(join(path, 'frame.png'), f.newer)
    await writeFile(join(path, 'manifest.json'), encode({ assets: [{ ...record, image: 'frame.png', width: 40, height: 60, sha256: pin,
      approval }] }))
  }
  await albums('splash-art', { id: 'solo-evening', outfitId: 9000001, outfit: 'quarters', scene: 'quarters-seated' })
  const ally = { id: 'ally-recovery', unitId: 'commander-one', role: 'boss-ally', outfit: 'reform-front', scene: 'spa-chair' }
  await albums('enemies/casual/splash-art', ally)
  await albums('enemies/splash-art', ally)
  const lieutenant = { id: 'lieutenant-first-watch', unitId: 'lieutenant-test', role: 'lieutenant', outfit: 'outdoor', scene: 'side-street' }
  await albums('enemies/lieutenants/splash-art', lieutenant, { by: 'owner', status: 'approved', sha256: pin })
  const platform = new MemoryStorage(SPLASH_INDEX.slice(0, -'index.json'.length))
  const catalog = await readSplashAlbums(authoring)
  assert.equal(catalog.sources.length, 3)
  assert.equal((await publishSplashAlbums(catalog, platform)).changes, 3)
  const lieutenantOnly = await readSplashAlbums(authoring, 'lieutenant')
  assert.equal(lieutenantOnly.sources.length, 1)
  assert.equal((await publishSplashAlbums(lieutenantOnly, platform)).total, 3)
  const first = platform.writes.length
  assert.equal((await publishSplashAlbums(catalog, platform)).changes, 0)
  assert.equal(platform.writes.length, first)
  assert.equal(JSON.parse((await platform.read(SPLASH_INDEX)).bytes).assets.some(row => row.role === 'boss-enemy'), false)

  const scene = f.selected.book.scenes.get('sw1-ch1-s1')
  const chapter = f.release.files.find(row => row.source.startsWith('chapters/'))
  const registry = join(authoring, 'destinations.json')
  await writeFile(registry, encode({ schemaVersion: 1, campaign: 'cyberpunk', bindings: [{ scene: scene.id,
    chapter: chapter.source, chapterSha256: chapter.sha256, place: scene.place, review: 'approved',
    from: { role: 'crew', id: 'solo-evening', platformId: splashPlatformId('crew', 'solo-evening'), actor: 9000001,
      outfit: 'quarters', variant: 'quarters-seated', sha256: pin } }] }))
  const options = { localAssets: false, dryRun: false, only: [] }
  const art = await resolveSplashBindings(registry, f.selected, platform, options)
  assert((await publishArtCandidate(f.storage, f.selected, art)).promoted)
  assert.equal((await loadSelected(f.storage)).book.art[0].composition.layers[0].asset, 'splash-' + pin.slice(0, 48))

  const cameo = { ...scene, cast: [...scene.cast, { heroine: lieutenant.unitId }] }
  const destination = { ...f.selected, book: { ...f.selected.book, scenes: new Map(f.selected.book.scenes).set(cameo.id, cameo) } }
  const from = { role: 'lieutenant', id: lieutenant.id, actor: lieutenant.unitId, outfit: lieutenant.outfit, variant: lieutenant.scene, sha256: pin }
  const binding = { scene: cameo.id, chapter: chapter.source, chapterSha256: chapter.sha256, place: cameo.place, review: 'approved', from }
  const setDestination = async row => writeFile(registry, encode({ schemaVersion: 1, campaign: 'cyberpunk', bindings: [row] }))
  await setDestination(binding)
  await assert.rejects(resolveSplashBindings(registry, destination, platform, options), /not a four-act Lieutenant/)
  destination.book.fourAct = { duos: new Map([['duo', { returns: [{ heroine: lieutenant.unitId }] }]]) }
  await setDestination({ ...binding, with: ['absent-ally'] })
  await assert.rejects(resolveSplashBindings(registry, destination, platform, options), /supporting splash actor/)
  await setDestination(binding)
  const placement = await resolveSplashBindings(registry, destination, platform, options)
  assert.equal(placement.sceneSplashes[0].asset, 'splash-' + pin.slice(0, 48))
})

test('a long cloud art batch refreshes an expired access token and retries the guarded write', async () => {
  let tokens = 0
  const attempts = []
  const client = new GcsArtStorage(async (url, options) => {
    attempts.push([url, options.headers.get('Authorization')])
    return new Response(null, { status: attempts.length === 1 ? 401 : 200 })
  }, async () => `token-${++tokens}`)
  await client.put(PREFIX + 'campaign/four-act.json', Buffer.from('{}'), '123')
  assert.equal(tokens, 2)
  assert.deepEqual(attempts.map(row => row[1]), ['Bearer token-1', 'Bearer token-2'])
  assert(attempts.every(row => row[0].endsWith('ifGenerationMatch=123')))
})

const { compileCyberBaseArt, stageCyberBaseArt, selectCyberBaseArt, verifyCyberBaseArt } = loadTs('./base-art.ts', import.meta.url)
const { CYBER_BASE_BOARDS, CYBER_BASE_POINTER, CYBER_BASE_SLOTS } = loadTs('../../packages/domain/src/cyberpunk-base-art.ts', import.meta.url)

test('publishes a standard-only game wardrobe while retaining both Story selections and archived bytes', async () => {
  const png = await sharp({ create: { width: 4, height: 6, channels: 3, background: 'cyan' } }).png().toBuffer()
  const digest = sha(png)
  const rows = CYBER_BASE_SLOTS.map(slot => ({ actorId: 'fixture-actor', board: 'uma', number: slot.number, outfit: slot.id === 'pilot' ? 'combat-station' : slot.source[0],
    path: 'uma-cyberpunk/' + (slot.id === 'pilot' ? 'human' : 'uma') + '/base-art/images/fixture-' + slot.id + '.' + digest.slice(0, 16) + '.png', sha256: digest, bytes: png.length }))
  const items = new Map()
  const writes = []
  const storage = {
    read: async key => {
      assert(!key.startsWith('art/universes/') && !key.startsWith('enemy-art/'), 'legacy source read')
      return items.get(key) ?? null
    },
    put: async (key, bytes, previous) => {
      assert(key === PREFIX + CYBER_BASE_POINTER || key.startsWith(PREFIX + 'campaign/files/'))
      assert.equal(previous, items.get(key)?.generation ?? '0')
      writes.push(key)
      items.set(key, { bytes, generation: String(writes.length + 20) })
    },
  }
  const seed = (key, bytes) => items.set(key, { bytes, generation: '9' })
  const indexes = {}
  for (const board of CYBER_BASE_BOARDS) {
    const value = encode({ schemaVersion: 1, kind: 'uma-franchise-art-catalog', world: 'uma-cyberpunk', board,
      category: 'base-art', rankerRevision: 3, assets: board === 'uma' ? rows.map(({ actorId, path, sha256, bytes }) =>
        ({ actorId, path, sha256, bytes, width: 4, height: 6 })) : [] })
    indexes[board] = sha(value)
    seed('character-art/uma-cyberpunk/' + board + '/base-art/board-index.json', value)
  }
  for (const row of rows) seed('character-art/' + row.path, png)
  const handoff = { schemaVersion: 1, world: 'uma-cyberpunk', standardOnly: true, rankerRevision: 3, indexes,
    assets: rows, actors: [{ actorId: 'fixture-actor', board: 'uma', edition: 'fixture-seat', ranked: 101 }] }
  for (const [path, value] of [['edition/selected.json', 'edition pinned'], ['edition/releases/old.json', 'edition archive'],
    ['campaign/four-act.json', 'ranked pinned'], ['campaign/releases/four-act/old.json', 'ranked archive']]) seed(PREFIX + path, encode(value))
  const storyPins = [...items.entries()].filter(([key]) => key.startsWith(PREFIX))
  const audit = await compileCyberBaseArt(storage, handoff)
  assert.equal(audit.coverage.boundAssets, 11)
  assert.deepEqual(audit.coverage.slots.pilot, { edition: 1, ranked: 1 })
  assert.deepEqual(audit.coverage.slots['armored-awakened'], { edition: 1, ranked: 1 })
  assert.equal(writes.length, 0)
  for (const wrong of [{ number: 6, outfit: 'armor-helmet' }, { outfit: 'winter-outdoors' }, { board: 'gen' },
      { actorId: 'wrong-form' }, { path: rows[0].path.replace('fixture-', 'private-') }, { bytes: 1 }]) {
    await assert.rejects(compileCyberBaseArt(storage, { ...handoff, assets: [{ ...rows[0], ...wrong }] }), /binding|pin differs/)
  }
  await assert.rejects(compileCyberBaseArt(storage, { ...handoff, indexes: { ...indexes, 'group-4': '0'.repeat(64) } }), /index differs/)
  const stage = await stageCyberBaseArt(storage, handoff)
  assert.equal(await storage.read(PREFIX + CYBER_BASE_POINTER), null)
  assert.equal((await verifyCyberBaseArt(storage, stage.selection)).actors[0].outfits.pajamas.sha256, digest)
  await assert.rejects(selectCyberBaseArt(storage, stage.selection, '123'), /generation changed/)
  const live = await selectCyberBaseArt(storage, stage.selection, '0')
  assert.equal(live.release, stage.selection.release)
  for (const [key, original] of storyPins) assert.deepEqual(await storage.read(key), original)
})

test('logical detachment keeps the exact archived book, checks surviving use, and never reads retired bytes', async () => {
  const { CAMPAIGN_DETACHED_MEDIA, campaignArchiveDetachment, selectDetachedCampaignArchive, verifyDetachedCampaignArchive } =
    loadTs('./detached-media.ts', import.meta.url)
  const id = 'invented-helmet'
  const fixtureArt = { images: [], portraits: [], skipped: [], sourceChecks: [] }
  const f = await fixture(config => {
    config.assets.push({ id, file: id + '.png' })
    config.wardrobe = { members: [{ speaker: 9000001, looks: Object.fromEntries([
      ['street', 'pilot'], ['ship-casual', 'pilot'], ['quarters', 'pilot'], ['pilot', 'pilot'],
      ['armor', 'pilot'], ['armor-helmet', id],
    ].map(([role, asset]) => [role, { asset }])) }], scenes: [
      { scene: 'sw1-ch1-s1', context: 'sealed', outfits: [{ speaker: 9000001, look: 'armor-helmet' }] },
    ], crops: [] }
  })
  const image = Buffer.from('invented retired helmet bytes')
  const asset = { id, path: 'campaign/files/pack.' + sha(image) + '.png', sha256: sha(image), bytes: image.length }
  const old = { ...f.release, assets: f.release.assets.map(row => row.id === id ? asset : row) }
  const raw = encode(old)
  const archive = 'campaign/releases/baseline.json'
  const pointer = PREFIX + 'campaign/preview.json'
  f.storage.add(PREFIX + archive, raw)
  f.storage.add(pointer, raw)
  f.storage.add(PREFIX + asset.path, image)
  const secondArchive = 'campaign/releases/second-fixture.json'
  const second = encode({ ...old, release: 'second-fixture' })
  f.storage.add(PREFIX + secondArchive, second)
  const archives = [{ path: archive, sha256: sha(raw), images: [asset.path] },
    { path: secondArchive, sha256: sha(second), images: [asset.path] }]
  const sidecar = encode({ schemaVersion: 2, kind: 'retired-helmet-only', files: [asset], archives })
  const reads = []
  const storage = {
    read(key) {
      reads.push(key)
      return f.storage.read(key)
    },
    put: f.storage.put.bind(f.storage),
  }
  assert.deepEqual(await verifyDetachedCampaignArchive(storage, sidecar), { sha256: sha(sidecar), images: 1, archives: 2, bindings: 2 })
  assert(!reads.includes(PREFIX + asset.path))
  assert(!reads.some(key => key.includes('/cold-media/')))
  await assert.rejects(selectDetachedCampaignArchive(storage, sidecar, '2'), /generation changed/)
  assert.equal((await selectDetachedCampaignArchive(storage, sidecar, '0')).images, 1)
  assert.deepEqual(f.storage.writes, [PREFIX + CAMPAIGN_DETACHED_MEDIA])
  f.storage.objects.delete(PREFIX + asset.path)
  assert.deepEqual(await rollbackArt(storage, 'baseline', true), { release: 'baseline', promoted: false })
  assert(!reads.includes(PREFIX + asset.path))
  assert.deepEqual((await storage.read(PREFIX + archive)).bytes, raw)
  assert.deepEqual((await storage.read(pointer)).bytes, raw)

  const selected = await loadSelected(storage)
  const candidate = await publishArtCandidate(storage, selected, fixtureArt, { stageOnly: true })
  assert(candidate.changes.includes('campaign:presentation'))
  assert(!candidate.release.assets.some(row => row.path === asset.path))
  const spriteStage = await publishCombatSprites(storage, new MemoryStorage(SPRITES), selected,
    { bundles: [], assertCurrent: async () => {} }, { stageOnly: true })
  const stagedRelease = JSON.parse((await storage.read(PREFIX + 'campaign/releases/' + spriteStage.release + '.json')).bytes)
  assert(!stagedRelease.assets.some(row => row.path === asset.path))
  assert.equal(spriteStage.status, 'staged')
  assert.deepEqual((await storage.read(pointer)).bytes, raw)
  const required = old.assets.find(row => row.id === 'pilot')
  f.storage.objects.delete(PREFIX + required.path)
  await assert.rejects(rollbackArt(storage, 'baseline', true), /Rollback file missing/)

  await assert.rejects(campaignArchiveDetachment(storage, archive, encode({ ...old, combatSprites: [] })), /fingerprint differs/)
  await assert.rejects(campaignArchiveDetachment(storage, archive.replace('baseline', 'unknown'), raw), /fingerprint differs/)
  await assert.rejects(verifyDetachedCampaignArchive(storage, encode({
    schemaVersion: 2, kind: 'retired-helmet-only', files: [{ ...asset, bytes: asset.bytes + 1 }], archives,
  })), /different pin/)

  const surviving = { ...old, assets: [...old.assets, { ...asset, id: 'invented-surviving-alias' }] }
  f.storage.add(PREFIX + archive, encode(surviving))
  await assert.rejects(verifyDetachedCampaignArchive(storage, encode({
    schemaVersion: 2, kind: 'retired-helmet-only', files: [asset],
    archives: [{ ...archives[0], sha256: sha(encode(surviving)) }],
  })), /surviving or unverified wardrobe binding/)
})

test('Ranked-style archived wardrobe resolves current same-speaker media after the old bytes are removed', async () => {
  const { selectCyberArchiveMedia } = loadTs('./archive-media.ts', import.meta.url)
  const { applyCampaignArchiveMedia, createCyberArchiveMediaResolver, CYBER_BASE_POINTER } =
    loadTs('../../packages/domain/src/index.ts', import.meta.url)
  const f = await fixture(config => {
    config.assets.push({ id: 'legacy-wardrobe', file: 'legacy-wardrobe.png' }, { id: 'unused-archive-copy', file: 'unused-archive-copy.png' })
    config.wardrobe = { members: [{ speaker: 9000001, looks: Object.fromEntries([
      ['street', 'legacy-wardrobe'], ['ship-casual', 'pilot'], ['quarters', 'pilot'], ['pilot', 'pilot'], ['armor', 'pilot'],
    ].map(([role, asset]) => [role, { asset }])) }], scenes: [], crops: [] }
  })
  const archived = Buffer.from('invented legacy base')
  const current = Buffer.from('invented approved current base')
  const pin = (bytes, ext) => ({ path: 'campaign/files/pack.' + sha(bytes) + '.' + ext, sha256: sha(bytes), bytes: bytes.length })
  const old = pin(archived, 'png'), sprite = pin(current, 'png')
  const assets = f.release.assets.map(a => ['legacy-wardrobe', 'unused-archive-copy'].includes(a.id) ? { ...old, id: a.id } : a)
  const release = { ...f.release, assets }
  const manifest = encode(release)
  const archive = 'campaign/releases/baseline.json'
  f.storage.add(PREFIX + archive, manifest)
  f.storage.add(PREFIX + 'campaign/preview.json', manifest)
  const approval = { schemaVersion: 1, rankerRevision: 3, actors: [
    { actorId: 'fixture-actor', board: 'uma', ranked: 9000001, outfits: { spring: { ...sprite, width: 1, height: 1 } } },
  ] }
  const basePin = pin(encode(approval), 'json')
  const base = { ...basePin, schemaVersion: 1, release: 'base-' + basePin.sha256.slice(0, 24) }
  f.storage.add(PREFIX + CYBER_BASE_POINTER, encode(base))
  f.storage.add(PREFIX + base.path, encode(approval))
  f.storage.add(PREFIX + sprite.path, current)
  const scope = { schemaVersion: 1, archive: { path: archive, sha256: sha(manifest) }, base,
    images: [{ original: old, replacement: { kind: 'current', actorId: 'fixture-actor', slot: 'spring' }, unusedAliases: ['unused-archive-copy'] }] }
  const falseUnused = { ...scope, images: [{ ...scope.images[0], unusedAliases: ['legacy-wardrobe'] }] }
  await assert.rejects(selectCyberArchiveMedia(f.storage, encode(falseUnused), '0'), /still has a configuration or authored reference/)
  assert.equal((await selectCyberArchiveMedia(f.storage, encode(scope), '0')).images, 1)
  const original = await loadSelected(f.storage)
  const rules = createCyberArchiveMediaResolver(scope, archive, sha(manifest), release, approval)
  const projected = applyCampaignArchiveMedia(original.book, new Map(assets.map(file => [file.id, file])), rules)
  assert.equal(projected.assets.get('legacy-wardrobe').path, sprite.path)
  assert(!projected.assets.has('unused-archive-copy'))
  assert.equal(projected.book.story, original.book.story)
  assert.equal(projected.book.wardrobe, original.book.wardrobe)
  assert.equal((await rollbackArt(f.storage, 'baseline', true)).release, 'baseline')
  const built = await publishArtCandidate(f.storage, original, { images: [], portraits: [], skipped: [], sourceChecks: [] }, { stageOnly: true })
  assert(built.release.assets.some(row => row.id === 'legacy-wardrobe' && row.path === sprite.path))
  assert(!built.release.assets.some(row => row.path === old.path))
  assert.deepEqual((await f.storage.read(PREFIX + archive)).bytes, manifest)
})

test('supplemental archival armor uses exact signed outfit, character and approved PNG pins', async () => {
  const { stageCyberArchiveArmor } = loadTs('./archive-media.ts', import.meta.url)
  const f = await fixture()
  const prefix = 'character-art/uma-cyberpunk/uma/base-art/'
  const digest = sha(f.newer)
  const path = prefix + 'images/invented-body-armor.' + digest.slice(0, 16) + '.png'
  const file = { path: 'campaign/files/pack.' + digest + '.png', sha256: digest, bytes: f.newer.length, width: 40, height: 60 }
  const catalog = prefix + 'index.json'
  f.storage.add(path, f.newer)
  f.storage.add(catalog, encode({ schemaVersion: 1, kind: 'uma-art-catalog', assets: [
    { ...file, actorId: '9000', path: path.slice('character-art/'.length) },
  ] }))
  const sets = {
    outfits: { set: 'outfits', items: [{ id: 9000001, characterId: 9000 }] },
    characters: { set: 'characters', items: [{ id: 9000 }] },
  }
  const files = Object.entries(sets).map(([name, doc]) => {
    const bytes = encode(doc), sha256 = sha(bytes)
    const path = 'data/' + name + '.' + sha256.slice(0, 16) + '.json'
    f.storage.add('files/' + path, bytes)
    return { path, sha256, bytes: bytes.length }
  })
  const version = 'a'.repeat(12)
  const manifest = encode({ version, schemaMajor: 1, files, sets: { outfits: files[0].path, characters: files[1].path } })
  f.storage.add('manifests/v1/' + version + '.json', manifest)
  f.storage.readMasterIdentity = path => f.storage.read(path)
  const generation = (await f.storage.read(catalog)).generation
  const source = { catalog, generation, path, file, master: { version, manifestSha256: sha(manifest), speaker: 9000001, character: 9000 } }
  await assert.rejects(stageCyberArchiveArmor(f.storage, '9000', { ...source, master: { ...source.master, speaker: 9000002 } }), /archived outfit/i)
  await assert.rejects(stageCyberArchiveArmor(f.storage, '9001', source), /master armor identity/i)
  await assert.rejects(stageCyberArchiveArmor(f.storage, '9000', { ...source, generation: String(Number(generation) + 1) }), /generation differs/i)
  assert.deepEqual(await stageCyberArchiveArmor(f.storage, '9000', source), file)
  assert.deepEqual((await f.storage.read(PREFIX + file.path)).bytes, f.newer)
})

test('an exact archived helmet scene still displays its approved Neutral', () => {
  const { applyCampaignArchiveMedia, wardrobeSceneArt } = loadTs('../../packages/domain/src/index.ts', import.meta.url)
  const speaker = 9000001
  const old = { path: 'old-file', sha256: 'a'.repeat(64), bytes: 1 }
  const approved = { path: 'approved-file', sha256: 'b'.repeat(64), bytes: 1 }
  const id = 'uma-9000001-armor-helmet'
  const portrait = { speaker, asset: id }
  const book = { art: [{ scene: 'invented-briefing', portraits: [portrait] }], scenes: new Map(),
    wardrobe: { members: [{ speaker, default: 'armor-helmet', looks: { 'armor-helmet': { asset: id } } }], scenes: [], crops: [] } }
  assert.equal(wardrobeSceneArt(book, 'invented-briefing').portraits.length, 0)
  const rules = new Map([[old.path, { old, current: approved, actor: { ranked: speaker },
    replacement: { kind: 'neutral', actorId: 'invented-actor', slot: 'body-armor' } }]])
  const projected = applyCampaignArchiveMedia(book, new Map([[id, old]]), rules)
  assert.deepEqual(wardrobeSceneArt(projected.book, 'invented-briefing').portraits, [portrait])
  assert.deepEqual(projected.assets.get(id), approved)
})

test('the normal sprite publisher rejects an exact retired bundle while allowing a different approved bundle', async t => {
  const f = await spriteFixture(t)
  const old = await f.writeBundle('officer-one', 9000001, 'v001')
  const registry = 'art/universes/cyberpunk/derived-retirement.json'
  f.platform.add(registry, encode({ schemaVersion: 1, kind: 'derived-art-retirement', universe: 'cyberpunk',
    expressions: [], sprites: [old.manifestSha256] }))
  await assert.rejects(f.publish(await f.index([old])), /exact retired payload/)
  assert.equal(f.platform.writes.length, 0)
  const derivative = await f.writeBundle('officer-one-v2', 9000001, 'v002', {
    sources: [{ label: 'Synthetic old template', sha256: old.manifestSha256 }],
  })
  await assert.rejects(f.publish(await f.index([derivative])), /retired payload or template/)
  assert.equal(f.platform.writes.length, 0)
  const current = await f.writeBundle('officer-one-v2', 9000001, 'v002')
  assert((await f.publish(await f.index([current]))).promoted)
})

test('retired splash bytes cannot be uploaded or bound, and a changed approved image replaces the exact retired cue', async t => {
  const f = await fixture()
  const folder = await mkdtemp(join(tmpdir(), 'cyberpunk-splash-retirement-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const ref = f.release.files.find(file => f.selected.files[file.source]?.scenes?.some(scene => scene.id === 'sw1-ch1-s1'))
  const manifest = join(folder, 'source.json'), registry = join(folder, 'bindings.json')
  const review = async (bytes, selected) => {
    const pin = sha(bytes)
    await writeFile(join(folder, 'splash.png'), bytes)
    await writeFile(manifest, encode({ assets: [{ id: 'meeting-cut', outfitId: 9000001, outfit: 'street', scene: 'street-meeting',
      image: 'splash.png', sha256: pin, width: 40, height: 60, approval: { by: 'owner', status: 'approved', imageSha256: pin } }] }))
    await writeFile(registry, encode({ schemaVersion: 1, campaign: 'cyberpunk', bindings: [{
      scene: 'sw1-ch1-s1', chapter: ref.source, chapterSha256: ref.sha256, place: 'sw1-docks', at: 'steps[0]', review: 'approved',
      from: { id: 'meeting-cut', manifest: 'source.json', actor: 9000001, role: 'crew', outfit: 'street', variant: 'street-meeting', sha256: pin },
    }] }))
    return resolveSplashBindings(registry, selected, f.storage, { localAssets: true, dryRun: true, only: [] })
  }
  const old = await review(f.original, f.selected)
  await publishArtCandidate(f.storage, f.selected, old)
  const before = await loadSelected(f.storage)
  const oldCue = before.book.art[0].backdropCues[0]
  const baseSha = 'd'.repeat(64)
  f.storage.add(PREFIX + 'campaign/derived-media.json', encode({ schemaVersion: 1, auditSha256: 'a'.repeat(64),
    base: { schemaVersion: 1, release: 'base-' + baseSha.slice(0, 24), path: 'campaign/files/pack.' + baseSha + '.json', sha256: baseSha, bytes: 1 },
    portraits: [], spriteManifests: [],
    splashes: { auditSha256: 'b'.repeat(64), images: [{ sha256: sha(f.original), bytes: f.original.length }] } }))
  await assert.rejects(review(f.original, before), /exact splash digest has been retired/)
  await assert.rejects(publishArtCandidate(f.storage, before, old), /exact splash digest has been retired/)

  const fresh = await review(f.newer, before)
  assert.equal(fresh.sceneSplashes[0].replaces, oldCue.asset)
  await publishArtCandidate(f.storage, before, fresh)
  const after = await loadSelected(f.storage)
  const cue = after.book.art[0].backdropCues[0]
  assert.equal(cue.at, oldCue.at)
  assert.equal(cue.asset, 'splash-' + sha(f.newer).slice(0, 48))
  assert.deepEqual(after.files[ref.source], before.files[ref.source])
})
