import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  COMMAND_ORDERS, editionChapterScenes, editionObjectiveKinds, lookFor, parsePack, placeLookContext, walkSteps,
  type EditionArtFile, type EditionCatalog, type MissionObjective, type Scene, type Step,
} from '../../packages/domain/src/index'
import { jsonFingerprint } from '../art/publish'
import { CAMPAIGN_PREFIX, GcsArtStorage, type ArtStorage } from '../art/storage'
import { readEditionPresentation } from './edition-presentation'
import { readHostedEditionSelection, readVerifiedEditionDocuments } from './hosted-edition'

interface ArchivePin { release: string; manifestSha256: string }
interface AssetPin { id: string; sha256: string; bytes: number }
interface ScenePin extends AssetPin { placement: 'location' | 'scene' | 'before' }
interface NativeSceneryPin { native: true }
type SceneryPin = AssetPin | NativeSceneryPin
type SceneSceneryPin = ScenePin | NativeSceneryPin
interface PresentationScope {
  schemaVersion: 1
  change: 'story-and-art' | 'presentation-only'
  archive: ArchivePin
  previous: ArchivePin & { generation: string }
  revisions: { story: string; relationships: string; dates: string; acceptance: string }
  date: {
    chapter: string
    world: string
    place: string
    relationship: { chapter: string; scene: string; step: string; accept: string }
    opening: { scene: string; step: string; art: SceneSceneryPin }
    finale: {
      scene: string; invitation: string; decision: string; accept: string; morning: string
      invitationArt: SceneSceneryPin; morningArt: SceneSceneryPin
    }
    portrait: { step: string; outfit: 'ship-casual' | 'street'; neutral: AssetPin; expression?: AssetPin }
  }
  ground: { chapter: string; scene: string; step: string; mission: string; world: string; place: string; objective: MissionObjective; art: SceneryPin }
  bridge: { sortie: string; entryDialogue: string; securedDialogue: string; entry: SceneryPin; secured: SceneryPin }
}
type Reader = Pick<ArtStorage, 'read'>
type Compiled = ReturnType<typeof readEditionPresentation>
type Issue = { consumer: string; reason: string }
const digest = /^[a-f0-9]{64}$/
const identifier = /^[a-z0-9][a-z0-9-]{0,95}$/
const rootStep = /^steps\[\d+\]$/
function native(pin?: SceneryPin): pin is NativeSceneryPin {
  return !!pin && typeof pin === 'object' && 'native' in pin && pin.native === true && Object.keys(pin).length === 1
}

function assetPin(pin?: SceneryPin): pin is AssetPin {
  return !!pin && typeof pin === 'object' && !('native' in pin) && identifier.test(pin.id) && digest.test(pin.sha256) &&
    Number.isSafeInteger(pin.bytes) && pin.bytes > 0
}

const spoken = (step?: Step) => step?.kind === 'line' || step?.kind === 'narrate' || step?.kind === 'thought'
const sameFile = (file: EditionArtFile | undefined, expected: EditionArtFile | undefined) =>
  !!file && !!expected && file.path === expected.path && file.sha256 === expected.sha256 && file.bytes === expected.bytes
const sameJson = (a: unknown, b: unknown) => jsonFingerprint(a ?? null) === jsonFingerprint(b ?? null)

function checkScope(scope: PresentationScope) {
  if (!scope || typeof scope !== 'object') throw new Error('Expected a v1 UC43 presentation scope')
  const { archive, previous, revisions, date, ground, bridge } = scope
  const scenePins = [date?.opening?.art, date?.finale?.invitationArt, date?.finale?.morningArt]
  const scenery = [bridge?.entry, bridge?.secured, ground?.art]
  if (scope.schemaVersion !== 1 || !['story-and-art', 'presentation-only'].includes(scope.change) ||
      !archive || !previous || archive.release === previous.release || !/^\d+$/.test(previous.generation) || previous.generation === '0' ||
      !revisions || [archive.manifestSha256, previous.manifestSha256, revisions.story, revisions.relationships, revisions.dates, revisions.acceptance]
        .some(value => !digest.test(value)) ||
      [date?.chapter, date?.world, date?.place, date?.relationship?.chapter, date?.relationship?.scene, date?.relationship?.accept, date?.opening?.scene, date?.finale?.scene, ground?.chapter, ground?.scene,
        ground?.mission, ground?.world, ground?.place, ground?.objective, bridge?.sortie, bridge?.entryDialogue, bridge?.securedDialogue].some(value => !value || !identifier.test(value)) ||
      [date.opening.step, date.finale.invitation, date.finale.decision, date.portrait?.step, ground.step].some(value => !value || !rootStep.test(value)) ||
      typeof date.relationship.step !== 'string' || typeof date.finale.accept !== 'string' || typeof date.finale.morning !== 'string' ||
      !['ship-casual', 'street'].includes(date.portrait.outfit) ||
      !assetPin(date.portrait.neutral) || (date.portrait.expression !== undefined && !assetPin(date.portrait.expression)) ||
      scenery.some(art => !native(art) && !assetPin(art)) ||
      scenePins.some(art => !native(art) && (!assetPin(art) || !['location', 'scene', 'before'].includes(art.placement)))) {
    throw new Error('Invalid v1 UC43 presentation scope')
  }
}

function unpack(documents: Record<string, unknown>) {
  const { 'edition-catalog.json': value, 'source-pins.json': pins, 'edition-source.json': _receipt, ...storyFiles } = documents
  const catalog = value as EditionCatalog
  const { pack: story, errors } = parsePack(storyFiles)
  if (catalog?.schemaVersion !== 1 || !story || errors.length) throw new Error('Edition readback does not contain a valid Story and catalog')
  const { presentation: _presentation, looks: _looks, ...rules } = catalog
  return { story, catalog, pins: pins as Record<string, string> | undefined,
    fingerprint: { story: jsonFingerprint(storyFiles), gameplay: jsonFingerprint(rules) } }
}

function sceneArt(compiled: Compiled, chapter: string, world: string, scene: Scene, path: readonly string[], openChoice?: string) {
  const row = compiled.source.scenes?.find(entry => entry.chapter === chapter && entry.scene === scene.id)
  const backdrop = row?.backdrop
    ? { id: row.backdrop, placement: 'scene' }
    : { id: compiled.source.backgrounds?.find(entry => entry.world === world && entry.place === scene.place)?.asset, placement: 'location' }
  const byStep = new Map([...walkSteps(scene.steps, 'steps')].map(({ step, path }) => [path, step]))
  const byCue = new Map(row?.cuts?.map(cut => [cut.step + ':' + cut.timing, cut.asset]))
  let active: { id: string; step: string; timing: 'before' | 'after' } | undefined
  let illustration: string | null = null
  function apply(step: string, timing: 'before' | 'after') {
    const cue = step + ':' + timing
    if (!byCue.has(cue)) return
    const id = byCue.get(cue)
    active = id ? { id, step, timing } : undefined
  }
  for (const [index, step] of path.entries()) {
    apply(step, 'before')
    if (index === path.length - 1) break
    const prior = byStep.get(step)
    if (prior?.kind === 'illustration') illustration = prior.asset
    if (step !== openChoice) apply(step, 'after')
  }
  if (illustration) return { id: undefined, placement: 'story illustration' }
  return active ? { id: active.id, placement: active.step === path.at(-1) ? active.timing : 'earlier cut' } : backdrop
}

function rootThrough(scene: Scene, target: string) {
  const paths = scene.steps.map((_, i) => 'steps[' + i + ']')
  return paths.slice(0, paths.indexOf(target) + 1)
}

export async function preflightEditionPresentation(hosted: Reader, scope: PresentationScope, placement: string, candidate: Reader = hosted) {
  checkScope(scope)
  const issues: Issue[] = [], fallbacks: Issue[] = []
  const placements: Record<string, AssetPin> = {}
  const fail = (consumer: string, reason: string) => issues.push({ consumer, reason })
  const selected = await readHostedEditionSelection(hosted)
  if (!sameJson(selected, scope.previous)) throw new Error('Selected Edition differs from the pinned predecessor or generation')
  const next = await readVerifiedEditionDocuments(candidate, scope.archive.release, scope.archive.manifestSha256)
  const old = await readVerifiedEditionDocuments(hosted, scope.previous.release, scope.previous.manifestSha256)
  const expectedPrior = { release: scope.previous.release, sha256: scope.previous.manifestSha256 }
  if (!sameJson(next.manifest.continuity?.prior, expectedPrior)) fail('archive', 'candidate does not bind the exact selected predecessor')
  const { catalog, story, pins, fingerprint } = unpack(next.documents)
  const previousFingerprint = unpack(old.documents).fingerprint
  if (scope.change === 'presentation-only') {
    if (fingerprint.story !== previousFingerprint.story) fail('archive', 'presentation-only refresh changed the Story fingerprint')
    if (fingerprint.gameplay !== previousFingerprint.gameplay) fail('archive', 'presentation-only refresh changed the gameplay fingerprint')
  }
  const { revisions, date, ground, bridge } = scope
  const privatePins = {
    'story/revision': revisions.story, 'registers/approved-relationships.json': revisions.relationships,
    'relationships/dates.json': revisions.dates, 'relationships/uc43-handback.json': revisions.acceptance,
  }
  for (const [name, sha256] of Object.entries(privatePins)) {
    if (pins?.[name] !== sha256) fail(name, 'missing or stale approved source revision')
  }
  let nativeScenery: NonNullable<EditionCatalog['presentation']>['nativeScenery']
  const report = async () => {
    if (!sameJson(await readHostedEditionSelection(hosted), selected)) fail('selection', 'selected Edition changed during preflight')
    return { passed: issues.length === 0, archive: scope.archive, previous: scope.previous, revisions,
      fingerprint, previousFingerprint, placements, issues, fallbacks, nativeScenery }
  }
  let compiled: Compiled
  try {
    compiled = readEditionPresentation(placement, revisions.story, story, catalog, revisions.relationships, revisions.dates,
      { manifest: old.manifest, manifestSha256: scope.previous.manifestSha256, entries: old.documents })
  } catch (error) {
    fail('placement register', error instanceof Error ? error.message : String(error))
    return report()
  }
  if (pins?.['art/presentation.json'] !== compiled.manifestSha256) fail('placement register', 'archive does not pin these approved placement bytes')
  if (compiled.source.relationshipRevision !== revisions.relationships || compiled.source.datesRevision !== revisions.dates) {
    fail('placement register', 'missing or stale approved date or relationship revision')
  }
  const actual = catalog.presentation
  const declarations = compiled.presentation.nativeScenery
  nativeScenery = actual?.nativeScenery
  if (!sameJson(actual?.nativeScenery, declarations)) fail('native scenery', 'archive differs from the pinned declarations')
  for (const row of declarations?.locations ?? []) {
    if (actual?.backgrounds[row.world + '/' + row.place]) fail('native location', 'archive adds an image to a declared native location')
  }
  for (const row of declarations?.scenes ?? []) {
    if (!sameJson(actual?.scenes[row.chapter + '/' + row.scene], compiled.presentation.scenes[row.chapter + '/' + row.scene])) {
      fail('native scene', 'archive differs from the declared native scene')
    }
    const chapter = story.chapters[row.chapter]
    const scene = chapter && editionChapterScenes(chapter).find(scene => scene.id === row.scene)
    if (scene && actual?.backgrounds[chapter.world + '/' + scene.place]) fail('native scene', 'archive adds a location image to a declared native scene')
  }
  for (const row of declarations?.boards ?? []) {
    if (actual?.boards?.[row.mission]) fail('native board', 'archive adds an image to a declared native board')
  }
  for (const row of declarations?.bridge ?? []) {
    if (actual?.bridge[row.sortie]?.[row.cue]) fail('native bridge', 'archive adds an image to a declared native bridge cue')
  }
  const artFiles = new Map(next.manifest.art?.map(file => [file.path, file]))
  function verifyAsset(consumer: string, approved: AssetPin, id: string | undefined, file: EditionArtFile | undefined) {
    const compiledFile = id && compiled.assetsById.get(id)?.file
    if (!id || !file) { fail(consumer, 'required approved placement missing'); return }
    if (id !== approved.id) { fail(consumer, 'wrong approved asset identity'); return }
    if (!compiledFile || approved.sha256 !== compiledFile.sha256 || approved.bytes !== compiledFile.bytes ||
        !sameFile(file, compiledFile) || !sameFile(file, artFiles.get(file.path))) {
      fail(consumer, 'approved digest, byte count or archive file pin differs')
      return
    }
    placements[consumer] = approved
  }
  function verifyNative(consumer: string, declared: boolean, hasImage: boolean, reason: string) {
    if (!declared || hasImage) fail(consumer, 'missing or conflicting pinned native scenery declaration')
    else fallbacks.push({ consumer, reason })
  }
  function sceneCue(consumer: string, scene: Scene | undefined, path: string[], expected: SceneSceneryPin, openChoice?: string) {
    if (!scene || scene.place !== date.place || !path.length) {
      fail(consumer, 'wrong or missing date scene, place or step')
      return
    }
    const key = date.chapter + '/' + scene.id
    const bound = actual?.scenes[key]
    const expectedScene = compiled.presentation.scenes[key]
    if (!sameJson(bound, expectedScene)) fail(consumer, 'hosted scene placement differs from the approved cuts and backdrop')
    const cue = sceneArt(compiled, date.chapter, date.world, scene, path, openChoice)
    if (native(expected)) {
      const declared = declarations?.locations?.some(row => row.world === date.world && row.place === date.place) ||
        declarations?.scenes?.some(row => row.chapter === date.chapter && row.scene === scene.id)
      verifyNative(consumer, !!declared, !!(cue.id || actual?.backgrounds[date.world + '/' + date.place]),
        'native venue presentation')
      return
    }
    if (cue.id && cue.placement !== expected.placement) fail(consumer, 'wrong presentation layer or timed cut address')
    const file = cue.placement === 'before' ? bound?.cuts?.find(cut => cut.step === path.at(-1) && cut.timing === 'before')?.image
      : cue.placement === 'scene' ? bound?.backdrop : actual?.backgrounds[date.world + '/' + date.place]
    verifyAsset(consumer, expected, cue.id, file)
  }
  const chapter = story.chapters[date.chapter]
  const plan = catalog.chapters.find(row => row.id === date.chapter)
  const datePlan = plan?.date
  const milestone = datePlan && catalog.relationships?.profiles[datePlan.seat]?.find(row => row.kind === datePlan.stage)
  const relationshipScene = story.chapters[date.relationship.chapter]?.scenes.find(row => row.id === date.relationship.scene)
  const relationshipStep = relationshipScene && [...walkSteps(relationshipScene.steps, 'steps')].find(row => row.path === date.relationship.step)?.step
  if (plan?.kind !== 'date' || !datePlan || chapter?.world !== date.world || catalog.placeholders.includes(date.chapter) ||
      milestone?.chapter !== date.relationship.chapter || milestone?.accept !== date.relationship.accept ||
      relationshipStep?.kind !== 'flag' || !relationshipStep.set || relationshipStep.flag !== date.relationship.accept ||
      !chapter?.needs.includes(date.relationship.chapter) ||
      !pins?.['relationships/chapters/' + date.relationship.chapter + '.json']?.match(digest) ||
      !pins?.['relationships/dates/' + date.chapter + '.json']?.match(digest)) {
    fail('date', 'missing accepted date, relationship milestone, or authored chapter pin')
  }
  const opening = chapter?.scenes.find(scene => scene.id === date.opening.scene)
  const openingPath = opening && rootThrough(opening, date.opening.step)
  if (!opening || opening.id !== chapter?.scenes[0]?.id || !openingPath?.length) fail('date opening', 'missing opening scene or step')
  sceneCue('date opening', opening, openingPath ?? [], date.opening.art)
  const finale = chapter?.scenes.find(scene => scene.id === date.finale.scene)
  const finaleSteps = new Map(finale && [...walkSteps(finale.steps, 'steps')].map(row => [row.path, row.step]))
  const invitationPath = finale ? rootThrough(finale, date.finale.invitation) : []
  const decisionPath = finale && rootThrough(finale, date.finale.decision)
  const decision = finaleSteps.get(date.finale.decision)
  if (finale?.id !== chapter?.scenes.at(-1)?.id || !spoken(finaleSteps.get(date.finale.invitation)) || !decisionPath?.length || invitationPath.length >= decisionPath.length) {
    fail('date invitation', 'invitation does not lead to the pinned decision')
  }
  sceneCue('date invitation', finale, invitationPath, date.finale.invitationArt)
  if (decision?.kind === 'choice' || decision?.kind === 'captain') {
    const branches = decision.options.map((option, i) => {
      const path = date.finale.decision + '.' + decision.kind + '[' + i + '].then'
      return { direct: option.then.map((step, index) => ({ step, path: path + '[' + index + ']' })),
        accepts: [...walkSteps(option.then, path)].filter(row =>
          row.step.kind === 'flag' && row.step.set && row.step.flag === datePlan?.accept) }
    })
    const affirmative = branches.filter(branch => branch.accepts.length)
    const branch = affirmative[0]
    const acceptsAt = branch?.direct.findIndex(row => row.path === date.finale.accept) ?? -1
    const morningAt = branch?.direct.findIndex(row => row.path === date.finale.morning && spoken(row.step)) ?? -1
    if (branches.length < 2 || affirmative.length !== 1 || branch?.accepts.length !== 1 ||
        branch.accepts[0]?.path !== date.finale.accept || acceptsAt < 0 || morningAt <= acceptsAt || !decisionPath?.length) {
      fail('morning', 'morning does not follow the approved acceptance flag within the affirmative option')
    } else {
      const path = [...decisionPath, ...branch.direct.slice(0, morningAt + 1).map(row => row.path)]
      sceneCue('morning', finale, path, date.finale.morningArt, date.finale.decision)
    }
  } else fail('morning', 'missing pinned date choice')

  const seat = datePlan && catalog.parties.flatMap(party => party.seats).find(row => row.id === datePlan.seat)
  const actor = seat?.speaker
  const emote = opening && [...walkSteps(opening.steps, 'steps')].find(row => row.path === date.portrait.step)?.step
  if (actor === undefined || emote?.kind !== 'emote' || emote.actor !== actor ||
      !opening?.cast.some(member => (member.outfit ?? member.heroine ?? member.minor) === actor)) {
    fail('date portrait', 'wrong or missing approved actor and expression step')
  } else {
    const outfits = actual?.portraits[String(actor)]
    const wardrobe = catalog.looks?.[String(actor)]
    const requested = lookFor(datePlan?.watch === 'free' ? 'ship' : placeLookContext(opening.place), opening.look)
    const outfit = !opening.look && requested === 'ship-casual' && !outfits?.[requested] && !wardrobe?.[requested] ? 'street' : requested
    if (outfit !== date.portrait.outfit) fail('date portrait', 'resolved outfit differs from the approved look')
    if (outfit === 'street' && requested === 'ship-casual') fallbacks.push({ consumer: 'date portrait', reason: 'approved Street neutral for missing Ship Casual' })
    const row = compiled.source.portraits?.find(row => row.speaker === actor && row.outfit === outfit)
    verifyAsset('date portrait', date.portrait.neutral, row?.neutral, outfits?.[outfit]?.neutral)
    const expression = outfits?.[outfit]?.expressions.find(row => row.emote === emote.emote)
    const expressionRow = row?.expressions?.find(row => row.emote === emote.emote)
    if (date.portrait.expression) verifyAsset('date expression', date.portrait.expression, expressionRow?.asset, expression?.file)
    else if (!expression && !expressionRow) fallbacks.push({ consumer: 'date expression', reason: 'neutral portrait for missing optional expression' })
    else fail('date expression', 'present expression needs its approved scope pin')
  }

  const operation = story.chapters[ground.chapter]
  const battleScene = operation && editionChapterScenes(operation).find(scene => scene.id === ground.scene)
  const battle = battleScene && [...walkSteps(battleScene.steps, 'steps')].find(row => row.path === ground.step)?.step
  const mission = operation?.missions.find(row => row.id === ground.mission)
  if (operation?.world !== ground.world || mission?.place !== ground.place || battle?.kind !== 'battle' || battle.mission !== ground.mission ||
      mission?.objective.kind !== ground.objective || catalog.scenarios[ground.mission]?.objective.kind !== editionObjectiveKinds[ground.objective]) {
    fail('ground board', 'wrong linked chapter, deployment step, mission, location or objective')
  }
  const board = compiled.source.boards?.find(row => row.chapter === ground.chapter && row.mission === ground.mission)
  if (native(ground.art)) {
    const declared = declarations?.boards?.some(row => row.chapter === ground.chapter && row.mission === ground.mission)
    verifyNative('ground board', !!declared, !!(board || actual?.boards?.[ground.mission]), 'native schematic board')
  } else verifyAsset('ground board', ground.art, board?.asset, actual?.boards?.[ground.mission])
  if (!actual?.sprites?.some(row => row.mission === ground.mission)) {
    fallbacks.push({ consumer: 'ground fixed sprites', reason: 'no mission-specific pack; shared approved packs or built-in tactical figures' })
  }
  const sortie = catalog.sorties?.[bridge.sortie]
  if (catalog.bridgeByChapter?.[ground.chapter] !== bridge.sortie || sortie?.encounter.id !== bridge.sortie ||
      sortie.placement !== 'deployment' || sortie.dialogue?.start?.id !== bridge.entryDialogue || sortie.dialogue?.won?.id !== bridge.securedDialogue) {
    fail('bridge sortie', 'wrong deployment consumer, encounter, entry or secured dialogue')
  }
  const cues = actual?.bridge[bridge.sortie]
  if (!sameJson(cues, compiled.presentation.bridge[bridge.sortie])) fail('bridge sortie', 'hosted bridge cues differ from approved placements')
  for (const cue of ['entry', 'secured'] as const) {
    const row = compiled.source.bridge?.find(row => row.sortie === bridge.sortie && row.cue === cue)
    const image = bridge[cue]
    if (native(image)) {
      const declared = declarations?.bridge?.some(row => row.sortie === bridge.sortie && row.cue === cue)
      verifyNative('bridge ' + cue, !!declared, !!(row || cues?.[cue]), 'built-in bridge UI')
    } else verifyAsset('bridge ' + cue, image, row?.asset, cues?.[cue])
  }
  for (const cue of [...COMMAND_ORDERS, 'emitter-disabled', 'lost'] as const) {
    if (!cues?.[cue]) fallbacks.push({ consumer: 'bridge ' + cue, reason: cues?.entry ? 'approved entry image' : 'built-in bridge UI' })
  }
  return report()
}

function localArchive(root: string): Reader {
  return {
    async read(path) {
      // Publisher supplies only validated Edition archive and payload paths.
      if (!path.startsWith(CAMPAIGN_PREFIX + 'edition/')) throw new Error('Expected an Edition object')
      const file = resolve(root, path.slice(CAMPAIGN_PREFIX.length))
      try { return { bytes: await readFile(file), generation: '0' } }
      catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
    },
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [scopeFile, placement, option, root, ...extra] = process.argv.slice(2)
  async function run() {
    if (!scopeFile || !placement || (option !== undefined && (option !== '--local' || !root)) || extra.length) {
      throw new Error('Use <private-scope.json> <approved-placement.json> [--local <pack-root>]')
    }
    const scope = JSON.parse(await readFile(scopeFile, 'utf8')) as PresentationScope
    const report = await preflightEditionPresentation(new GcsArtStorage(), scope, placement, root ? localArchive(root) : undefined)
    console.log(JSON.stringify(report, null, 2))
    if (!report.passed) process.exitCode = 1
  }
  void run().catch((error: Error) => { console.error(error.message); process.exitCode = 1 })
}
