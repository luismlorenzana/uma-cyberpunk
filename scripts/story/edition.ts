import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  bindEditionSorties, checksReport, editionArchive, editionBosses, EDITION_ACT_I, EDITION_LABELS, EDITION_POINTER, editionNightFlag, editionNightOutcomes, editionRosterShape,
  parseEditionRelease, parsePack, retiredCyberBaseLook, validateEditionOperation, walkSteps,
  type Chapter, type EditionArtFile, type EditionCatalog, type EditionChapterPlan, type EditionRelease, type EditionScenario, type MissionObjective, type StoryPack,
} from '../../packages/domain/src/index'
import { writeAtomic, writeRelease } from './release-files'
import { compileEditionRegisters } from './edition-registers'
import { bindEditionScenario, waveOneScenario } from './edition-wave-one'
import { laterEditionScenario } from './edition-later-acts'
import { readEditionLooks } from './edition-looks'
import { readEditionExpressionAlbum } from './edition-expressions'
import { readEditionPresentation } from './edition-presentation'
import { readEditionDuets, readEditionVisitPlan } from './edition-duets'
import { bindEditionDates, readEditionUc43 } from './edition-dates'
import { bindEditionPrism } from './edition-prism'
import { readEditionPersonalEndings } from './edition-endings'
import { readEditionRelationships } from './edition-relationships'
import { bindEditionBridgeDialogue, editionBridgeAnchorTemplate, editionPredecessorBridgeApproval } from './edition-bridge-dialogue'
import { laterActOneScenario } from './edition-later-act-one'
import { bindEditionPredecessor, readEditionPredecessor, type VerifiedEditionPredecessor } from './edition-compatibility'
import { readEditionInput } from './edition-source'
import { readHostedArchiveMedia } from '../art/archive-media'
import { CAMPAIGN_PREFIX, GcsArtStorage } from '../art/storage'

const encode = (value: unknown) => Buffer.from(JSON.stringify(value))
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const ordered = (a: string, b: string) => a.localeCompare(b, 'en')
const actionKinds = new Set<string>(['strike', 'collared', 'lieutenant'])
const hasFrame = (plan: EditionChapterPlan) => plan.act === 'prologue' || plan.act === 'I'
const chapterIdAt = (file: string) => /^stories\/chapters\/(.+)\.json$/.exec(file)?.[1] ?? ''
function sortieRegister(pins?: Record<string, string>) {
  const bytes = readFileSync(new URL('../../docs/design/edition-ship-sorties.json', import.meta.url))
  if (pins) pins['game/edition-ship-sorties.json'] = hash(bytes)
  return JSON.parse(bytes.toString('utf8')) as unknown
}

function readRegister(dir: string, relative: string, pins: Record<string, string>) {
  const bytes = readFileSync(resolve(dir, relative.slice('registers/'.length)))
  pins[relative] = hash(bytes)
  return JSON.parse(bytes.toString('utf8')) as unknown
}

function editionStoryRevisions(pins: Record<string, string>, plan: ReadonlyMap<string, EditionChapterPlan>) {
  const storyPins = Object.entries(pins).filter(([file]) => file !== 'registers/approved-duets.json' &&
    plan.get(chapterIdAt(file))?.kind !== 'duet').sort(([a], [b]) => ordered(a, b))
  return { storyRevision: hash(encode(storyPins)), bridgeStoryRevision: hash(encode(storyPins.filter(([file]) =>
    plan.get(chapterIdAt(file))?.stage !== 'ne4'))) }
}

type EditionSource = string | { book: string }
const resolveSource = (source: EditionSource) => typeof source === 'string' ? { dir: source } : source

function readEditionAnchorTemplate(source: EditionSource) {
  const { input, registers } = readEditionInput(resolveSource(source), {}, true)
  if (!input || input.problems.length) throw new Error('Edition Story files cannot be read')
  const pins: Record<string, string> = {}
  const metadata = Object.fromEntries(Object.entries(input.files).filter(([file]) => !file.startsWith('chapters/')))
  const { pack: base } = parsePack(metadata)
  if (!base) throw new Error('Edition casting and worlds cannot be parsed')
  const read = (file: string) => readRegister(registers, file, pins)
  const { catalog } = compileEditionRegisters(read('registers/parties.json'), read('registers/enemies.json'), read('registers/plan.json'), base)
  if (catalog.parties.length === 40) read('registers/duets.json')
  const plan = new Map(catalog.chapters.map(row => [row.id, row]))
  Object.assign(catalog, bindEditionSorties(catalog, sortieRegister()))
  for (const [file, bytes] of Object.entries(input.raw)) if (!file.startsWith('chapters/') || plan.has(chapterIdAt(`stories/${file}`))) {
    pins[`stories/${file}`] = hash(bytes)
  }
  const target = Object.fromEntries(Object.keys(catalog.bridgeByChapter ?? {}).map(id => [`chapters/${id}.json`, input.files[`chapters/${id}.json`]]))
  const { pack, errors } = parsePack({ ...metadata, ...target })
  if (!pack || errors.length) throw new Error(errors.map(error => error.message).join('\n') || 'Edition bridge chapters cannot be parsed')
  return editionBridgeAnchorTemplate(catalog, pack, pins, editionStoryRevisions(pins, plan).bridgeStoryRevision)
}

function parseBook(files: Record<string, unknown>) {
  const { pack, errors } = parsePack(files)
  const findings = checksReport(pack, [], new Date().toISOString()).findings.filter(row => row.level === 'error')
  if (!pack || errors.length || findings.length) {
    throw new Error([...errors.map(issue => issue.message), ...findings.map(issue => `${issue.file} ${issue.where}: ${issue.message}`)].join('\n') || 'Edition book is missing')
  }
  return pack
}

function placeholder(plan: EditionChapterPlan, catalog: EditionCatalog, book: StoryPack) {
  const party = catalog.parties.find(row => row.number === plan.party || row.pair === plan.pair)
  const place = party?.place ?? book.worlds[plan.world]!.locations[0]?.id
  if (!place) throw new Error(`${plan.id}: no place for a preview scene`)
  const seats = catalog.parties.flatMap(row => row.seats)
  if (plan.cast === 'any') throw new Error(`${plan.id}: the frame requires a fixed cast`)
  const cast = plan.cast.map(id => {
    const seat = seats.find(member => member.id === id)!
    return typeof seat.speaker === 'number' ? { outfit: seat.speaker } : { heroine: seat.id }
  })
  const scenes = []
  const steps: object[] = [{ narrate: 'Preview dialogue. This chapter is awaiting Story.' }]
  const scene = { id: `${plan.id}-opening`, place, trigger: { talk: place }, cast, steps }
  const missions = []
  scenes.push(scene)
  if (plan.kind === 'home') {
    const speaker = seats.find(seat => seat.id === plan.member)!.speaker
    steps.push({ choice: ['Look around', 'Check the notice', 'Plan the errand'].map((text, i) => ({ text, then: [
      { line: { speaker, text: `Preview response ${i + 1}.` } },
      { narrate: ['The first branch ends here.', 'The notice branch ends here.', 'The errand branch ends here.'][i] },
    ] })) })
    scenes.push({ ...scene, id: `${plan.id}-closing`, steps: [{ narrate: 'The errand is now available.' }] })
  } else if (plan.kind === 'aboard') {
    steps.push({ captain: [
      { tone: 'warm', text: 'Welcome aboard', rapport: 0 },
      { tone: 'steady', text: 'Bring both parties in', rapport: 0 },
    ] }, ...plan.flags.map(flag => ({ flag })))
  } else if (actionKinds.has(plan.kind)) {
    const id = `${plan.id}-mission`
    const boss = plan.kind === 'lieutenant' ? catalog.enemies.find(row => row.party === plan.party && row.rank === 'lieutenant')?.slug : undefined
    const kind: MissionObjective = plan.kind === 'strike' ? 'defeat-all' : plan.kind === 'collared' ? 'free-leader' : 'defeat-leader'
    missions.push({ id, place, objective: { kind }, brief: 'Preview board with two cover lanes and a route through the middle.',
      enemies: boss ? [{ slot: 'boss', pool: [boss] }] : [] })
    steps.push({ battle: id })
    scenes.push({ ...scene, id: `${plan.id}-return`, trigger: { after: id }, steps: [{ narrate: 'Operation complete.' }] })
  }
  return { schemaVersion: 1, layer: 'placeholder', id: plan.id, world: plan.world, number: plan.number,
    danger: plan.danger, needs: plan.needs, leads: plan.leads, scenes, missions }
}

const sameList = <T>(a: readonly T[], b: readonly T[]) => a.length === b.length && a.every((value, i) => value === b[i])
const forbidden = new Set(['aboard', 'join', 'path', 'refit', 'call', 'file', 'standing'])
const chapterError = (chapter: Chapter, message: string): never => { throw new Error(`${chapter.id}: ${message}`) }

function validateChapter(chapter: Chapter, plan: EditionChapterPlan, catalog: EditionCatalog, story: StoryPack, frame: boolean, reserves: ReadonlySet<string>) {
  if (chapter.layer !== (frame ? 'placeholder' : 'scripted') || chapter.world !== plan.world || chapter.number !== plan.number ||
      chapter.danger !== plan.danger || !sameList(chapter.leads, plan.leads) || !sameList(chapter.needs, plan.needs)) {
    chapterError(chapter, 'header differs from the registered plan')
  }
  if (!chapter.scenes.length || chapter.missions.length !== plan.battles) chapterError(chapter, 'scene or mission count differs from the registered plan')
  const used = new Set<string>(), sceneIds = new Set<string>()
  const known = new Set([...catalog.parties.flatMap(p => p.seats.map(seat => seat.id)), ...story.casting.minor.filter(id => !reserves.has(id)), 'captain'])
  // Solo chapters can include a speaking partner from the same registered party.
  const partyCast = plan.party === undefined ? [] : (catalog.parties[plan.party - 1]?.seats ?? []).map(seat => seat.id)
  const allowedCast = plan.cast === 'any' ? null : new Set([...plan.cast, ...partyCast])
  for (const scene of chapter.scenes) {
    if (sceneIds.has(scene.id)) chapterError(chapter, 'duplicate scene ID')
    sceneIds.add(scene.id)
    if ('after' in scene.trigger && !used.has(scene.trigger.after)) chapterError(chapter, 'after scene precedes its battle')
    for (const actor of scene.cast) {
      const id = actor.outfit === undefined ? actor.heroine : String(actor.outfit)
      if (id ? !known.has(id) || (allowedCast !== null && !allowedCast.has(id)) : !actor.minor || !known.has(actor.minor)) chapterError(chapter, 'scene contains an unregistered cast member')
    }
    for (const { step } of walkSteps(scene.steps, 'steps')) {
      if (step.kind === 'battle') {
        if (scene.steps.at(-1) !== step || used.has(step.mission)) chapterError(chapter, 'battle must be the scene’s last step and occur once')
        used.add(step.mission)
      }
    }
  }
  if (used.size !== chapter.missions.length || chapter.missions.some(mission => !used.has(mission.id) ||
    !chapter.scenes.some(scene => 'after' in scene.trigger && scene.trigger.after === mission.id))) chapterError(chapter, 'each battle needs its own aftermath scene')
  const steps = [...chapter.scenes.flatMap(scene => scene.steps), ...chapter.debrief.steps]
  for (const { step } of walkSteps(steps, 'steps')) {
    if (forbidden.has(step.kind)) chapterError(chapter, `unsupported edition step ${step.kind}`)
    if (step.kind === 'line' || step.kind === 'thought' || step.kind === 'emote') {
      const id = String(step.kind === 'emote' ? step.actor : step.speaker)
      if (!known.has(id)) chapterError(chapter, 'dialogue speaker is absent from casting')
    }
    if (step.kind === 'flag' && step.flag.startsWith('ne-night-') && plan.kind !== 'night') {
      chapterError(chapter, 'a night outcome belongs to its personal night')
    }
    if (step.kind === 'flag' && /^ne-p[0-9]{2}-aboard$/.test(step.flag) &&
        (!plan.flags.includes(step.flag) || !step.set || !steps.includes(step))) chapterError(chapter, 'boarding flags must be unconditional and owned by this pair')
  }
  if (chapter.debrief.steps.some(step => [...walkSteps([step], 'debrief')].some(row => row.step.kind === 'battle'))) chapterError(chapter, 'a debrief cannot start a battle')
  if (plan.kind === 'home') {
    const hubs = chapter.scenes.flatMap((scene, index) => scene.steps.flatMap(step => step.kind === 'choice' ? [{ index, step }] : []))
    const hub = hubs[0]
    if (hubs.length !== 1 || !hub || hub.index >= chapter.scenes.length - 1 || ![3, 4].includes(hub.step.options.length)
      || hub.step.options.some(option => !option.then.some(step => step.kind === 'line'))) {
      chapterError(chapter, 'Home needs one choice of three or four spoken branches before its closing scene')
    }
  }
  if (plan.kind === 'shared' && [...walkSteps(steps, 'steps')].some(({ step }) => step.kind === 'flag')) {
    chapterError(chapter, 'party evenings must not set relationship flags')
  }
  if (plan.kind === 'night' && plan.member) {
    const expected = editionNightOutcomes(plan).map(outcome => editionNightFlag(plan.member!, outcome))
    const flags = [...walkSteps(steps, 'steps')].flatMap(({ step }) => step.kind === 'flag' ? [step.flag] : [])
    const turns = [...walkSteps(steps, 'steps')].flatMap(({ step }) => step.kind === 'captain'
      ? [step.options] : []).filter(options => options.some(option => option.then.some(step => step.kind === 'flag')))
    if (flags.length !== expected.length || !expected.every(flag => flags.includes(flag)) ||
        turns.length !== 1 || turns[0]!.length !== expected.length || turns[0]!.some(option =>
          option.then.filter(step => step.kind === 'flag' && step.set && expected.includes(step.flag)).length !== 1)) {
      chapterError(chapter, 'a personal night needs one turn with each eligible outcome exactly once')
    }
  }
  if (plan.flags.some(flag => !steps.some(step => step.kind === 'flag' && step.set && step.flag === flag))) chapterError(chapter, 'missing registered boarding flag')
  const enemySlugs = new Set(catalog.enemies.flatMap(row => row.slug ?? []))
  if (plan.kind === 'hush' && catalog.finaleOpponent) enemySlugs.add(catalog.finaleOpponent.slug)
  for (const mission of chapter.missions) {
    if (mission.scenario || mission.fixedSquad || mission.enemies.some(slot => slot.slot !== 'boss' || slot.pool.length !== 1 || !enemySlugs.has(slot.pool[0]!))) {
      chapterError(chapter, 'Story missions specify one named register slug per boss slot and game-owned deployments')
    }
    if (plan.kind === 'collared' && mission.objective.kind !== 'free-leader') chapterError(chapter, 'the Collar mission needs a rescue objective')
    if (plan.kind === 'lieutenant') {
      const boss = catalog.enemies.find(row => row.party === plan.party && row.rank === 'lieutenant')?.slug
      if (!['defeat-leader', 'hold'].includes(mission.objective.kind) || (!frame && (!boss || !editionBosses(mission).includes(boss)))) {
        chapterError(chapter, 'the final mission needs its assigned lieutenant')
      }
    }
  }
}

function predecessorRosterArt(prior: VerifiedEditionPredecessor, catalog: EditionCatalog) {
  const previous = prior.entries['edition-catalog.json'] as EditionCatalog
  const looks: NonNullable<EditionCatalog['looks']> = {}
  const portraits: NonNullable<EditionCatalog['presentation']>['portraits'] = {}
  const assets = new Map<string, { file: EditionArtFile; source: string }>()
  const manifest = new Map(prior.manifest.art?.map(file => [file.path, file]))
  const next = new Map(catalog.parties.flatMap(party => party.seats.map(seat => [seat.id, seat])))
  const verify = (file: EditionArtFile) => {
    const signed = manifest.get(file.path)
    if (!signed || signed.sha256 !== file.sha256 || signed.bytes !== file.bytes) throw new Error('Carried Edition art is absent from the predecessor archive')
    assets.set(file.path, { file: signed, source: resolve(prior.root, signed.path) })
  }
  for (const seat of previous.parties.flatMap(party => party.seats)) {
    const current = next.get(seat.id)
    if (current?.speaker !== seat.speaker || current.board !== seat.board) continue
    for (const [outfit, file] of Object.entries(previous.looks?.[seat.id] ?? {})) {
      if (retiredCyberBaseLook(outfit) || prior.detachedArt?.has(file.path)) continue
      verify(file)
      looks[seat.id] = { ...looks[seat.id], [outfit]: file }
    }
    for (const [outfit, look] of Object.entries(previous.presentation?.portraits[String(seat.speaker)] ?? {})) {
      if (retiredCyberBaseLook(outfit) || prior.detachedArt?.has(look.neutral.path)) continue
      verify(look.neutral)
      const expressions = look.expressions.filter(expression => !prior.detachedArt?.has(expression.file.path))
      for (const expression of expressions) verify(expression.file)
      portraits[String(seat.speaker)] = { ...portraits[String(seat.speaker)], [outfit]: { ...look, expressions } }
    }
  }
  return { looks, portraits, assets: [...assets.values()] }
}

export function readEditionSource(source: EditionSource, frame: boolean, scenarios?: string, album?: string, placement?: string,
  approvedDuets?: string, approvedBridgeCues?: string, expressionAlbum?: string, approvedRelationships?: string,
  predecessor?: VerifiedEditionPredecessor, carryArt = false) {
  const { input, registers, supplements, receipt, handbackPath } = readEditionInput(resolveSource(source),
    { duets: approvedDuets, bridgeCues: approvedBridgeCues, relationships: approvedRelationships }, frame)
  const { duets, bridgeCues, relationships: relationshipFile } = supplements
  const uc43 = receipt && !frame ? readEditionUc43(handbackPath, relationshipFile, registers, duets) : undefined
  if (!input || input.problems.length || !Object.hasOwn(input.files, 'casting.json')) throw new Error(input?.problems.map(p => p.message).join('\n') || 'Edition Story folder is missing or invalid')
  const pins = Object.fromEntries(Object.entries(input.raw).map(([file, bytes]) => [`stories/${file}`, hash(bytes)]))
  const read = (file: string) => readRegister(registers, file, pins)
  const book = parseBook(input.files)
  const { catalog, reserves } = compileEditionRegisters(read('registers/parties.json'), read('registers/enemies.json'), read('registers/plan.json'), book)
  if (catalog.chapters.some(plan => plan.kind === 'duet')) throw new Error('Two-Uma visits are a separate approved supplement.')
  const shape = editionRosterShape(catalog.parties.length)!
  const visitPlan = shape.visits ? readEditionVisitPlan(read('registers/duets.json'), catalog, uc43 ? 480 : undefined) : undefined
  if (duets) {
    const delivery = readEditionDuets(duets, catalog, book, pins, visitPlan)
    catalog.chapters.push(...delivery.rows)
    pins['registers/approved-duets.json'] = delivery.sha256
  }
  if (uc43) catalog.chapters.push(...bindEditionPrism(uc43.prism, catalog, book, pins))
  const plan = new Map(catalog.chapters.map(row => [row.id, row]))
  const files = { ...input.files }
  for (const id of Object.keys(book.chapters)) {
    if (plan.has(id)) continue
    if (!duets && visitPlan?.has(id)) {
      delete book.chapters[id]
      delete files[`chapters/${id}.json`]
      delete pins[`stories/chapters/${id}.json`]
    } else throw new Error(`${id}: unregistered Story chapter`)
  }
  const { storyRevision, bridgeStoryRevision } = editionStoryRevisions(pins, plan)
  if (frame) for (const entry of catalog.chapters.filter(hasFrame)) {
    if (book.chapters[entry.id]) continue
    files[`chapters/${entry.id}.json`] = placeholder(entry, catalog, book)
    catalog.placeholders.push(entry.id)
  }
  const authored = new Map<string, EditionScenario>()
  if (scenarios && existsSync(scenarios)) for (const filename of readdirSync(scenarios).filter(name => name.endsWith('.json')).sort(ordered)) {
    const id = filename.slice(0, -5)
    const bytes = readFileSync(resolve(scenarios, filename))
    const value = JSON.parse(bytes.toString('utf8')) as EditionScenario
    if (!value || !value.map || !value.objective || !Number.isSafeInteger(value.regulars)) throw new Error(`${filename}: expected map, objective and regulars`)
    authored.set(id, value)
    pins[`scenarios/${filename}`] = hash(bytes)
  }
  const compiled = frame ? parseBook(files) : book
  const seen = new Set<string>()
  const hasLater = Object.values(book.chapters).some(chapter => plan.get(chapter.id)?.stage === 'ne3')
  if (hasLater) {
    Object.assign(catalog, bindEditionSorties(catalog, sortieRegister(pins)))
    // The final chapter has one authored opponent outside the registered court seats.
    const finale = catalog.chapters.find(row => row.kind === 'hush')
    const chapter = finale && book.chapters[finale.id]
    const court = new Set(catalog.enemies.flatMap(row => row.slug ?? []))
    if (chapter) {
      const additional = chapter.missions.flatMap(editionBosses).filter(slug => !court.has(slug))
      const slug = additional.length === 1 ? additional[0] : undefined
      const name = slug && book.casting.labels?.[slug]
      if (!slug || !name || reserves.has(slug) || !book.casting.minor.includes(slug) ||
        !chapter.scenes.some(scene => scene.cast.some(actor => actor.minor === slug))) chapterError(chapter, 'missing the registered finale opponent')
      catalog.finaleOpponent = { slug: slug!, name: name! }
    }
  }
  if (bridgeCues) {
    const priorPins = predecessor?.entries['source-pins.json'] as Record<string, string> | undefined
    const priorCueApproval = editionPredecessorBridgeApproval(priorPins, uc43,
      priorPins && uc43 && relationshipFile ? hash(readFileSync(relationshipFile)) : undefined)
    pins['story/approved-bridge-cues.json'] = bindEditionBridgeDialogue(bridgeCues, catalog, book, pins, bridgeStoryRevision, priorCueApproval)
  }
  if (carryArt && !predecessor) throw new Error('Carrying Edition portraits requires an exact predecessor archive')
  const carried = carryArt && predecessor ? predecessorRosterArt(predecessor, catalog) : undefined
  const artwork = album ? readEditionLooks(album, catalog) : undefined
  if (carried) {
    catalog.looks = carried.looks
    pins['art/carried-predecessor.json'] = predecessor!.manifestSha256
  }
  if (artwork) {
    const looks = catalog.looks ??= {}
    for (const [seat, outfits] of Object.entries(artwork.looks)) looks[seat] = { ...looks[seat], ...outfits }
    pins['art/approved-album.json'] = artwork.manifestSha256
  }
  const relationships = relationshipFile ? readEditionRelationships(relationshipFile, storyRevision, catalog, book, files, pins, uc43?.priorStoryRevision) : undefined
  if (relationships) {
    catalog.relationships = relationships.catalog
    pins['registers/approved-relationships.json'] = relationships.sha256
  }
  if (uc43) {
    const dates = bindEditionDates(uc43, catalog, book, files, pins)
    catalog.social = dates.social
    catalog.chapters.push(...dates.plans)
    Object.assign(pins, uc43.pins)
  }
  const supplementedBook = relationships ? parseBook(files) : book
  const endingPlans = uc43 && handbackPath && relationshipFile
    ? readEditionPersonalEndings(handbackPath, relationshipFile, catalog, supplementedBook, files, pins) : []
  catalog.chapters.push(...endingPlans)
  const presentationBook = endingPlans.length ? parseBook(files) : supplementedBook
  const placeholderIds = new Set(catalog.placeholders)
  for (const chapter of Object.values(compiled.chapters)) {
    const spec = plan.get(chapter.id)!
    validateChapter(chapter, spec, catalog, compiled, placeholderIds.has(chapter.id), reserves)
    for (const mission of chapter.missions) {
      if (seen.has(mission.id)) chapterError(chapter, 'duplicate mission ID across chapters')
      seen.add(mission.id)
      const placeholder = placeholderIds.has(chapter.id)
      const board = authored.get(mission.id) ?? (spec.act === 'I'
        ? placeholder ? undefined : waveOneScenario(spec, catalog, mission) ?? laterActOneScenario(spec, catalog, mission)
        : laterEditionScenario(spec, catalog, mission))
      if (!board && !placeholder) chapterError(chapter, 'missing the authored ground board')
      const scenario = board && spec.act === 'I' && !placeholder ? bindEditionScenario(chapter, mission, compiled, board, spec, catalog) : board
      if (scenario) catalog.scenarios[mission.id] = scenario
      const pairs = spec.cast === 'any' ? catalog.pairs.map(pair => pair.id) : [undefined]
      for (const selected of pairs) validateEditionOperation(catalog, spec, mission, scenario, selected)
      authored.delete(mission.id)
    }
  }
  if (authored.size) throw new Error(`Scenario has no imported edition mission: ${[...authored.keys()].join(', ')}`)
  const presentation = placement ? readEditionPresentation(placement, storyRevision, presentationBook, catalog,
    relationships?.sha256, uc43?.pins['relationships/dates.json'], carryArt ? predecessor : undefined) : undefined
  if (presentation) {
    catalog.presentation = presentation.presentation
    pins['art/presentation.json'] = presentation.manifestSha256
  }
  if (carried) {
    const target = catalog.presentation ??= { backgrounds: {}, scenes: {}, portraits: {}, bridge: {} }
    for (const [speaker, outfits] of Object.entries(carried.portraits)) {
      target.portraits[speaker] = { ...outfits, ...target.portraits[speaker] }
    }
  }
  const expressionArt = expressionAlbum ? readEditionExpressionAlbum(expressionAlbum, catalog) : undefined
  if (expressionArt) {
    const presentation = catalog.presentation ??= { backgrounds: {}, scenes: {}, portraits: {}, bridge: {} }
    for (const [speaker, outfits] of Object.entries(expressionArt.portraits)) {
      // Explicit edition placements take precedence over otherwise matching album outfits.
      presentation.portraits[speaker] = { ...outfits, ...presentation.portraits[speaker] }
    }
    pins['art/expression-album.json'] = expressionArt.manifestSha256
    pins['art/expression-approvals.json'] = expressionArt.approvalSha256
  }
  const artFiles = [...new Map([...(carried?.assets ?? []), ...(artwork?.assets ?? []), ...(presentation?.assets ?? []), ...(expressionArt?.assets ?? [])]
    .map(item => [item.file.path, item])).values()]
  pins['story/revision'] = storyRevision
  const scenarioRevision = pins['game/edition-scenarios.json'] = hash(encode(catalog.scenarios))
  const rolePins = {
    casting: /^stories\/casting\.json$/, chapters: /^stories\/chapters\//, worlds: /^stories\/worlds\//,
    registers: /^registers\//, relationships: /^(relationships\/|registers\/approved-relationships\.json$)/,
  }
  const sourceReceipt = receipt && { ...receipt, revisions: Object.fromEntries(Object.entries(rolePins).map(([role, pattern]) =>
    [role, hash(encode(Object.entries(pins).filter(([path]) => pattern.test(path)).sort()))])) }
  return { files: { ...files, 'edition-catalog.json': catalog, 'source-pins.json': pins,
    ...(sourceReceipt ? { 'edition-source.json': sourceReceipt } : {}) }, catalog, artFiles,
    summary: { planned: plan.size, authored: Object.keys(book.chapters).length, placeholders: catalog.placeholders.length,
      baseChapters: shape.chapters, partyRevision: catalog.partyRevision, canonRevision: catalog.canonRevision,
      bridgeConsumers: Object.keys(catalog.bridgeByChapter ?? {}).length,
      parties: catalog.parties.length, pairs: catalog.pairs.length, seats: catalog.parties.reduce((n, party) => n + party.seats.length, 0),
      storyRevision, bridgeStoryRevision, ...(sourceReceipt ? { source: sourceReceipt } : {}),
      personalNights: Object.keys(book.chapters).filter(id => plan.get(id)?.kind === 'night').length,
      partyEvenings: Object.keys(book.chapters).filter(id => plan.get(id)?.kind === 'shared').length,
      scenarioRevision, bridgeSorties: Object.keys(catalog.sorties ?? {}).length, enemySlots: catalog.enemies.length, authoredScenarios: Object.keys(catalog.scenarios).length,
      ...(artwork ? { approvedLookFiles: artwork.assets.length, rosterPortraits: Object.values(artwork.looks).filter(row => row.street).length,
        ambiguousLooks: artwork.ambiguous.length, artRevision: artwork.manifestSha256 } : {}),
      ...(presentation ? { presentationImages: presentation.assets.length, presentationRevision: presentation.manifestSha256 } : {}),
      ...(expressionArt ? { approvedExpressionOutfits: expressionArt.outfits, approvedExpressions: expressionArt.expressions,
        skippedExpressionOutfits: expressionArt.skipped.length, expressionRevision: expressionArt.revision } : {}),
      ...(relationships ? { relationshipRevision: relationships.sha256, relationshipProfiles: Object.keys(relationships.catalog.profiles).length,
        relationshipActivities: relationships.activities, restBindings: Object.keys(relationships.catalog.rest).length } : {}),
      ...(uc43 ? { prismChapters: catalog.chapters.filter(plan => plan.prism).length, dateChapters: catalog.chapters.filter(plan => plan.kind === 'date').length,
        datesRevision: uc43.pins['relationships/dates.json'], perksRevision: uc43.pins['relationships/perks.json'],
        uc43Receipt: uc43.pins['relationships/uc43-handback.json'] } : {}),
      ...(endingPlans.length ? { personalEndings: endingPlans.length } : {}),
      ...(duets ? { approvedDuets: catalog.chapters.filter(plan => plan.kind === 'duet').length } : {}),
      ...(bridgeCues ? { authoredBridgeSorties: Object.values(catalog.sorties ?? {}).filter(row => row.dialogue).length } : {}) } }
}

function pack(source: EditionSource, out: string, release: string, frame: boolean, prior: VerifiedEditionPredecessor | undefined, scenarios?: string, album?: string, placement?: string, duets?: string, bridgeCues?: string, expressionAlbum?: string, relationshipFile?: string, carryArt = false) {
  const archive = editionArchive(release)
  if (typeof source !== 'string' && !frame && !prior) throw new Error('An authored BOOK.json pack requires --predecessor')
  if (frame && prior) throw new Error('A frame cannot inherit an authored edition profile')
  const { files, summary, artFiles, catalog } = readEditionSource(source, frame, scenarios, album, placement, duets, bridgeCues, expressionAlbum, relationshipFile, prior, carryArt)
  const expectedVisits = catalog.social ? 480 : 410
  if (!frame && summary.parties === 40 && (summary.authored !== summary.baseChapters + expectedVisits + (summary.prismChapters ?? 0) ||
      summary.approvedDuets !== expectedVisits || summary.authoredBridgeSorties !== 14)) {
    throw new Error('The authored re-cut release needs the full base Story, the approved visits and Prism chapters, and the bridge cues')
  }
  const rebound = artFiles.find(({ file }) => prior?.detachedArt?.has(file.path))
  if (rebound) throw new Error('Edition successor cannot republish detached predecessor media: ' + rebound.file.path)
  const binding = prior ? bindEditionPredecessor(prior, { catalog, story: parseBook(files) }) : undefined
  const names = Object.keys(files).sort(ordered)
  const pages: EditionRelease['pages'] = []
  // The UC43 book adds 600 dates inside the same 80-page manifest limit.
  const pageSize = catalog.social ? 48 : 40
  for (let i = 0; i < names.length; i += pageSize) {
    const bytes = encode(Object.fromEntries(names.slice(i, i + pageSize).map(name => [name, files[name as keyof typeof files]])))
    const sha256 = hash(bytes)
    const path = `edition/files/pack.${sha256}.json`
    pages.push({ path, sha256, bytes: bytes.byteLength })
    writeRelease(resolve(out, path), bytes)
  }
  for (const { file, source } of artFiles) {
    const bytes = readFileSync(source)
    if (bytes.length !== file.bytes || hash(bytes) !== file.sha256) throw new Error('Approved art changed during edition packing')
    writeRelease(resolve(out, file.path), bytes)
  }
  const manifest = parseEditionRelease({ schemaVersion: binding || typeof source !== 'string' ? 2 : 1, campaign: 'edition', release, frame, pages,
    ...(binding ? { continuity: binding.continuity } : {}),
    ...(artFiles.length ? { art: artFiles.map(asset => asset.file) } : {}) })
  writeRelease(resolve(out, archive), encode(manifest))
  return { ...summary, ...binding, release, frame, pages: pages.length,
    ...(prior?.detachedArt ? { detachedPredecessorArt: prior.detachedArt.size } : {}) }
}

function select(out: string, release: string, frame: boolean) {
  const bytes = readFileSync(resolve(out, editionArchive(release)))
  const manifest = parseEditionRelease(JSON.parse(bytes.toString('utf8')))
  if (manifest.release !== release || manifest.frame !== frame) throw new Error('Edition archive does not match the requested release and mode')
  for (const page of [...manifest.pages, ...(manifest.art ?? [])]) {
    const body = readFileSync(resolve(out, page.path))
    if (body.length !== page.bytes || hash(body) !== page.sha256) throw new Error(`${page.path}: failed edition integrity check`)
  }
  writeAtomic(resolve(out, EDITION_POINTER), bytes)
  return { selected: release, pages: manifest.pages.length, frame: manifest.frame }
}

async function editionCommand() {
  const [command, release] = process.argv.slice(2)
  const option = (name: string) => {
    const i = process.argv.indexOf(name)
    if (i < 0) return undefined
    const value = process.argv[i + 1]
    if (!value || value.startsWith('--')) throw new Error(`${name} requires a path`)
    return value
  }
  try {
    const explicitDir = option('--dir')
    const explicitBook = option('--book')
    if (explicitDir && explicitBook) throw new Error('Choose either --book or --dir')
    const dir = explicitDir ?? process.env.UMA_CYBER_EDITION
    const localBook = 'content/story-authoring/BOOK.json'
    const book = explicitBook ?? (!dir && existsSync(localBook) ? localBook : undefined)
    const source = book ? { book } : dir ?? '../uma-story-authoring/content/cyberpunk-edition'
    const predecessor = option('--predecessor')
    const out = resolve(option('--out') ?? 'content/edition-release')
    const scenarios = option('--scenarios')
    const album = option('--approved-looks')
    const placement = option('--approved-presentation')
    const duets = option('--approved-duets')
    const bridgeCues = option('--approved-bridge-cues')
    const expressionAlbum = option('--approved-expression-album')
    const relationships = option('--approved-relationships')
    const frame = process.argv.includes('--frame')
    const carryCurrent = process.argv.includes('--carry-current-art')
    const carryArt = process.argv.includes('--carry-approved-art')
    if (carryCurrent && (carryArt || !predecessor || frame || command !== 'check' && command !== 'pack')) {
      throw new Error('--carry-current-art requires check or pack and an authored --predecessor')
    }
    const prior = predecessor && (command === 'check' || command === 'pack')
      ? await readPackPredecessor(out, predecessor, carryCurrent) : undefined
    if (command === 'anchors') console.log(JSON.stringify(readEditionAnchorTemplate(source), null, 2))
    else if (command === 'check') {
      if (frame && predecessor) throw new Error('A frame cannot inherit an authored edition profile')
      console.log(JSON.stringify(readEditionSource(source, frame, scenarios, album, placement, duets, bridgeCues, expressionAlbum, relationships, prior, carryArt || carryCurrent).summary))
    }
    else if (command === 'pack' && release) console.log(JSON.stringify(pack(source, out, release, frame, prior, scenarios, album, placement, duets, bridgeCues, expressionAlbum, relationships, carryArt || carryCurrent)))
    else if (command === 'select' && release) console.log(JSON.stringify(select(out, release, frame)))
    else throw new Error('Use campaign:edition check, anchors, pack <release>, or select <release>')
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}

async function readPackPredecessor(root: string, release: string, carryCurrent: boolean) {
  if (!carryCurrent) return readEditionPredecessor(root, release)
  const archive = editionArchive(release)
  const bytes = readFileSync(resolve(root, archive))
  const storage = new GcsArtStorage()
  const hosted = await storage.read(CAMPAIGN_PREFIX + archive)
  if (!hosted?.bytes.equals(bytes)) throw new Error('The predecessor differs from the exact hosted Edition archive')
  const manifest = parseEditionRelease(JSON.parse(bytes.toString('utf8')))
  const detached = await readHostedArchiveMedia(storage, archive, hash(bytes), manifest)
  return readEditionPredecessor(root, release, new Set(detached?.keys()))
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) void editionCommand()
