import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { dirname } from 'node:path'
import {
  CAMPAIGN_FILE_PATH, COMMAND_ORDERS, editionChapterScenes, LOOKS, retiredCyberBaseLook, walkSteps, type EditionBridgeArtCue, type EditionCatalog, type EditionFixedSprite,
  type EditionArtFile, type EditionNativeScenery, type EditionPresentation, type Look, type StoryPack,
} from '../../packages/domain/src/index'
import { readApprovedEditionPng, type ApprovedEditionPng } from './edition-looks'
import type { VerifiedEditionPredecessor } from './edition-compatibility'

interface Manifest {
  schemaVersion: 1
  storyRevision: string
  relationshipRevision?: string
  datesRevision?: string
  assets: ApprovedEditionPng[]
  backgrounds?: { world: string; place: string; asset: string }[]
  scenes?: { chapter: string; scene: string; backdrop?: string; cuts?: {
    step: string; timing: 'before' | 'after'; asset?: string; portraits?: 'show' | 'hide'
  }[] }[]
  portraits?: { speaker: number | string; outfit: Look; neutral: string;
    priorLook?: { release: string; manifestSha256: string; seat: string; sha256: string; bytes: number }; expressions?: {
    emote: string; asset: string; at?: { x: number; y: number }
  }[] }[]
  bridge?: { sortie: string; cue: EditionBridgeArtCue; asset: string }[]
  boards?: { chapter: string; mission: string; asset: string }[]
  sprites?: (EditionFixedSprite & { approval: { status: string; manifestSha256: string } })[]
  nativeScenery?: EditionNativeScenery
}
function validPublishedPin(file: { path: string; sha256: string; bytes: number }, extension: 'json' | 'png') {
  return file && CAMPAIGN_FILE_PATH.test(file.path) && file.path === `campaign/files/pack.${file.sha256}.${extension}` &&
    /^[a-f0-9]{64}$/.test(file.sha256) && Number.isSafeInteger(file.bytes) && file.bytes > 0 && file.bytes <= 32 * 1024 * 1024
}
const key = /^[a-z0-9][a-z0-9-]{0,95}$/
const bridgeCues: readonly EditionBridgeArtCue[] = ['entry', ...COMMAND_ORDERS, 'emitter-disabled', 'secured', 'lost']

export function readEditionPresentation(manifest: string, storyRevision: string, story: StoryPack, catalog: EditionCatalog, relationshipRevision?: string, datesRevision?: string,
  predecessor?: Pick<VerifiedEditionPredecessor, 'manifest' | 'manifestSha256' | 'entries' | 'detachedArt'>) {
  const path = realpathSync(manifest)
  const root = dirname(path)
  const bytes = readFileSync(path)
  const source = JSON.parse(bytes.toString('utf8')) as Partial<Manifest>
  if (source.schemaVersion !== 1 || source.storyRevision !== storyRevision || !Array.isArray(source.assets)) {
    throw new Error('Edition presentation must pin the current Story revision and its approved asset register.')
  }
  const register = new Map<string, ApprovedEditionPng>()
  for (const row of source.assets) {
    if (!key.test(row.id) || register.has(row.id)) throw new Error(`Invalid or duplicate art asset: ${row.id}`)
    register.set(row.id, row)
  }
  const verified = new Map<string, ReturnType<typeof readApprovedEditionPng>>()
  const carried = new Map<string, { file: EditionArtFile }>()
  function asset(id: string) {
    const saved = verified.get(id)
    if (saved) return saved
    const row = register.get(id)
    if (!row) throw new Error(`Unknown art asset: ${id}`)
    const picture = readApprovedEditionPng(root, row)
    verified.set(id, picture)
    return picture
  }
  const presentation: EditionPresentation = { backgrounds: {}, scenes: {}, portraits: {}, bridge: {} }
  for (const row of source.backgrounds ?? []) {
    const location = `${row.world}/${row.place}`
    if (Object.hasOwn(presentation.backgrounds, location) || !Object.hasOwn(story.worlds, row.world) ||
        !story.worlds[row.world]?.locations.some(place => place.id === row.place)) throw new Error(`Invalid or duplicate background: ${location}`)
    presentation.backgrounds[location] = asset(row.asset).file
  }
  const personalNights = new Set(relationshipRevision ? catalog.chapters.filter(chapter => chapter.kind === 'night').map(chapter => chapter.id) : [])
  for (const row of source.scenes ?? []) {
    if (row.chapter.startsWith('ne-date-') && (!datesRevision || source.datesRevision !== datesRevision)) {
      throw new Error(row.chapter + ': date scene art must pin the approved date register')
    }
    const relationshipScene = row.chapter.startsWith('ne-social-') || personalNights.has(row.chapter)
    if (relationshipScene && (!relationshipRevision || source.relationshipRevision !== relationshipRevision)) {
      throw new Error(`${row.chapter}: scene art must pin the approved relationship register`)
    }
    const chapter = story.chapters[row.chapter]
    const scene = chapter && editionChapterScenes(chapter).find(scene => scene.id === row.scene)
    const id = `${row.chapter}/${row.scene}`
    if (Object.hasOwn(presentation.scenes, id) || !scene || (!row.backdrop && !row.cuts?.length)) throw new Error(`Invalid or duplicate scene art: ${id}`)
    const steps = new Set([...walkSteps(scene.steps, 'steps')].map(step => step.path))
    const visited = new Set<string>()
    const cuts = (row.cuts ?? []).map(cut => {
      const cueKey = `${cut.step}:${cut.timing}`
      if (!steps.has(cut.step) || visited.has(cueKey) || !['before', 'after'].includes(cut.timing) ||
        (cut.portraits !== undefined && !['show', 'hide'].includes(cut.portraits))) {
        throw new Error(`${id}: invalid or duplicate cut at ${cueKey}`)
      }
      visited.add(cueKey)
      return { step: cut.step, timing: cut.timing, image: cut.asset ? asset(cut.asset).file : undefined, portraits: cut.portraits }
    })
    presentation.scenes[id] = { backdrop: row.backdrop ? asset(row.backdrop).file : undefined, cuts }
  }
  const speakers = new Set(catalog.parties.flatMap(party => party.seats.map(seat => seat.speaker)))
  for (const chapter of Object.values(story.chapters)) for (const scene of chapter.scenes) for (const actor of scene.cast) {
    const speaker = actor.outfit ?? actor.heroine ?? actor.minor
    if (speaker !== undefined) speakers.add(speaker)
  }
  for (const row of source.portraits ?? []) {
    if (!speakers.has(row.speaker) || !LOOKS.includes(row.outfit)) throw new Error('Portrait speaker or outfit is unknown.')
    const outfits = presentation.portraits[String(row.speaker)] ??= {}
    if (outfits[row.outfit]) throw new Error('Duplicate portrait outfit in edition presentation.')
    if (row.priorLook) {
      const prior = row.priorLook
      const previous = predecessor?.entries['edition-catalog.json'] as EditionCatalog | undefined
      const saved = previous?.looks?.[prior.seat]?.[row.outfit]
      const originalSeat = previous?.parties.flatMap(party => party.seats).find(seat => seat.id === prior.seat)
      const nextSeat = catalog.parties.flatMap(party => party.seats).find(seat => seat.id === prior.seat)
      if (retiredCyberBaseLook(row.outfit) || !key.test(row.neutral) || register.has(row.neutral) || carried.has(row.neutral) ||
          prior.release !== predecessor?.manifest.release || prior.manifestSha256 !== predecessor?.manifestSha256 ||
          !originalSeat || originalSeat.board !== nextSeat?.board || originalSeat.speaker !== nextSeat.speaker ||
          nextSeat.speaker !== row.speaker || !saved || predecessor?.detachedArt?.has(saved.path) ||
          saved.sha256 !== prior.sha256 || saved.bytes !== prior.bytes ||
          !predecessor?.manifest.art?.some(file => file.path === saved.path && file.sha256 === saved.sha256 && file.bytes === saved.bytes) ||
          row.expressions?.length) {
        throw new Error('Portrait must carry the exact approved predecessor seat and outfit')
      }
      carried.set(row.neutral, { file: saved })
      outfits[row.outfit] = { neutral: saved, expressions: [] }
      continue
    }
    const neutral = asset(row.neutral)
    const emotes = new Set<string>()
    const expressions = (row.expressions ?? []).map(expression => {
      const picture = asset(expression.asset)
      const at = expression.at
      if (at ? !Number.isSafeInteger(at.x) || !Number.isSafeInteger(at.y) || at.x < 0 || at.y < 0 ||
        at.x + picture.width > neutral.width || at.y + picture.height > neutral.height
        : picture.width !== neutral.width || picture.height !== neutral.height) {
        throw new Error(`${expression.asset}: expression does not fit the pinned neutral framing`)
      }
      if (!key.test(expression.emote) || expression.emote === 'neutral' || emotes.has(expression.emote)) throw new Error('Invalid or duplicate expression tag.')
      emotes.add(expression.emote)
      return { emote: expression.emote, file: picture.file, at }
    })
    outfits[row.outfit] = { neutral: neutral.file, expressions }
  }
  for (const row of source.bridge ?? []) {
    if (!catalog.sorties || !Object.hasOwn(catalog.sorties, row.sortie) || !bridgeCues.includes(row.cue)) throw new Error('Invalid bridge art trigger.')
    const cues = presentation.bridge[row.sortie] ??= {}
    if (Object.hasOwn(cues, row.cue)) throw new Error(`Duplicate bridge art cue: ${row.sortie}/${row.cue}`)
    cues[row.cue] = asset(row.asset).file
  }
  for (const row of source.boards ?? []) {
    const chapter = story.chapters[row.chapter]
    const boards = presentation.boards ??= {}
    if (!chapter?.missions.some(mission => mission.id === row.mission) || !catalog.scenarios[row.mission] ||
        Object.hasOwn(boards, row.mission)) throw new Error(`Invalid or duplicate board art: ${row.chapter}/${row.mission}`)
    boards[row.mission] = asset(row.asset).file
  }
  for (const row of source.sprites ?? []) {
    const known = row.side === 'squad' ? catalog.parties.some(party => party.seats.some(seat => seat.id === row.actor))
      : row.side === 'enemy' && (row.actor === 'mute' || catalog.finaleOpponent?.slug === row.actor ||
        catalog.enemies.some(enemy => enemy.slug === row.actor || enemy.people === row.actor))
    const mission = row.mission && Object.values(story.chapters).flatMap(chapter => chapter.missions).find(mission => mission.id === row.mission)
    if (!known || row.mission && !mission || !key.test(row.character) || !key.test(row.set.set) ||
        !validPublishedPin(row.manifest, 'json') || row.approval?.status !== 'approved' || row.approval.manifestSha256 !== row.manifest.sha256 ||
        !Array.isArray(row.pages) || !row.pages.length || row.pages.some(page => !validPublishedPin(page, 'png') || !/^[a-z0-9][a-z0-9._/-]*\.png$/.test(page.file)
          || page.file.split('/').some(part => part === '..' || !part)) ||
        new Set(row.pages.map(page => page.file)).size !== row.pages.length ||
        !Array.isArray(row.set.attacks) || row.set.attacks.some(mount => !['left', 'right', 'back'].includes(mount)) ||
        new Set(row.set.attacks).size !== row.set.attacks.length || row.set.medic !== undefined && row.set.medic !== true) {
      throw new Error(`Invalid approved fixed sprite for ${row.actor}`)
    }
    const bound = presentation.sprites ??= []
    if (bound.some(sprite => sprite.actor === row.actor && sprite.side === row.side && sprite.mission === row.mission)) {
      throw new Error(`Duplicate fixed sprite for ${row.actor}`)
    }
    const { actor, side, character, manifest, pages, set } = row
    bound.push({ actor, side, character, manifest, pages, set, ...(row.mission ? { mission: row.mission } : {}) })
  }
  if (source.nativeScenery !== undefined) {
    if (!relationshipRevision || source.relationshipRevision !== relationshipRevision || !datesRevision || source.datesRevision !== datesRevision) {
      throw new Error('Native scenery must pin the approved date and relationship revisions')
    }
    const declared = source.nativeScenery
    if (!declared || typeof declared !== 'object' || Array.isArray(declared) || Object.keys(declared).some(field => !['locations', 'scenes', 'bridge', 'boards'].includes(field))) {
      throw new Error('Invalid native scenery register')
    }
    function requireNative<T>(rows: T[] | undefined, identify: (row: T) => string, available: (row: T) => boolean) {
      if (rows === undefined) return
      if (!Array.isArray(rows)) throw new Error('Invalid native scenery rows')
      const seen = new Set<string>()
      for (const row of rows) {
        const id = identify(row)
        if (seen.has(id) || !available(row)) throw new Error('Invalid or conflicting native scenery: ' + id)
        seen.add(id)
      }
    }
    requireNative(declared.locations, row => row.world + '/' + row.place, row =>
      !!story.worlds[row.world]?.locations.some(place => place.id === row.place) && !presentation.backgrounds[row.world + '/' + row.place])
    requireNative(declared.scenes, row => row.chapter + '/' + row.scene, row => {
      const chapter = story.chapters[row.chapter]
      const scene = chapter && editionChapterScenes(chapter).find(scene => scene.id === row.scene)
      const existing = presentation.scenes[row.chapter + '/' + row.scene]
      return !!scene && !presentation.backgrounds[chapter.world + '/' + scene.place] &&
        !existing?.backdrop && !existing?.cuts?.some(cut => cut.image)
    })
    requireNative(declared.bridge, row => row.sortie + '/' + row.cue, row =>
      !!catalog.sorties?.[row.sortie] && ['entry', 'secured'].includes(row.cue) && !presentation.bridge[row.sortie]?.[row.cue])
    requireNative(declared.boards, row => row.chapter + '/' + row.mission, row =>
      !!story.chapters[row.chapter]?.missions.some(mission => mission.id === row.mission) &&
      !!catalog.scenarios[row.mission] && !presentation.boards?.[row.mission])
    presentation.nativeScenery = declared
  }
  return { presentation, source, assetsById: new Map<string, { file: EditionArtFile }>([...verified, ...carried]), assets: [...verified.values()], manifestSha256: createHash('sha256').update(bytes).digest('hex') }
}
