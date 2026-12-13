import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  COMMAND_STATIONS, EDITION_BRIDGE_STORY_PHASES, editionChapterScenes, walkSteps, type EditionBridgeStoryCue,
  type EditionBridgeStoryPhase, type EditionCatalog, type EditionSortie, type StoryPack,
} from '../../packages/domain/src/index'

interface DialogueRow {
  sortie: string
  placement: EditionSortie['placement']
  consumers: { chapter: string; chapterSha256: string; scene: string; step: string }[]
  cues: (EditionBridgeStoryCue & { phase: EditionBridgeStoryPhase })[]
}

const hash = /^[a-f0-9]{64}$/
const key = /^[a-z0-9][a-z0-9-]{0,95}$/
const text = (value: unknown) => typeof value === 'string' && value.trim().length > 0 && value.length <= 420

export function bindEditionBridgeDialogue(file: string, catalog: EditionCatalog, story: StoryPack, pins: Record<string, string>, storyRevision: string) {
  const bytes = readFileSync(file)
  const manifest = JSON.parse(bytes.toString('utf8')) as {
    schemaVersion?: number; storyRevision?: string; approval?: { status: string }; sorties?: DialogueRow[]
  }
  if (manifest.schemaVersion !== 1 || manifest.approval?.status !== 'accepted' || manifest.storyRevision !== storyRevision ||
    !Array.isArray(manifest.sorties) || !catalog.sorties || manifest.sorties.length !== Object.keys(catalog.sorties).length) {
    throw new Error('Bridge dialogue requires a Story-accepted register for every compiled sortie.')
  }
  const speakers = new Set([...(catalog.parties.flatMap(party => party.seats.map(seat => seat.speaker))), 'captain' as const])
  const ids = new Set<string>()
  const rows = new Set<string>()
  for (const row of manifest.sorties) {
    const sortie = Object.hasOwn(catalog.sorties, row.sortie) ? catalog.sorties[row.sortie] : undefined
    const consumers = Object.entries(catalog.bridgeByChapter ?? {}).flatMap(([chapter, key]) => key === row.sortie ? [chapter] : [])
    if (!sortie || rows.has(row.sortie) || sortie.placement !== row.placement || !Array.isArray(row.consumers) ||
        row.consumers.length !== consumers.length || new Set(row.consumers.map(x => x.chapter)).size !== consumers.length) {
      throw new Error(`${row.sortie}: bridge dialogue must match the actual phase and all of its chapter consumers.`)
    }
    for (const anchor of row.consumers) {
      const chapter = story.chapters[anchor.chapter]
      const scenes = chapter && editionChapterScenes(chapter)
      const scene = scenes?.find(scene => scene.id === anchor.scene)
      const marker = scene && [...walkSteps(scene.steps, 'steps')].find(step => step.path === anchor.step)?.step
      const atEntry = scene === scenes?.[0] && marker === scene?.steps[0]
      const atEnd = scene === scenes?.at(-1) && marker === scene?.steps.at(-1)
      if (!consumers.includes(anchor.chapter) || !scene || !marker || !hash.test(anchor.chapterSha256) ||
          anchor.chapterSha256 !== pins[`stories/chapters/${anchor.chapter}.json`] ||
          (row.placement === 'deployment' ? marker.kind !== 'battle' : row.placement === 'entry' ? !atEntry : !atEnd)) {
        throw new Error(`${anchor.chapter}: bridge dialogue insertion marker or Story hash differs.`)
      }
    }
    const dialogue: NonNullable<EditionSortie['dialogue']> = {}
    for (const cue of row.cues) {
      if (!key.test(cue.id) || ids.has(cue.id) || !EDITION_BRIDGE_STORY_PHASES.includes(cue.phase) || Object.hasOwn(dialogue, cue.phase) ||
          !Array.isArray(cue.lines) || cue.lines.length < 1 || cue.lines.length > 12 || cue.lines.some(line =>
            !text(line.text) || !text(line.fallback) || line.speaker !== undefined && !speakers.has(line.speaker) ||
            line.station !== undefined && (!COMMAND_STATIONS.includes(line.station) || line.speaker !== undefined))) {
        throw new Error(`${row.sortie}: invalid dialogue cue, speaker or fallback.`)
      }
      dialogue[cue.phase] = { id: cue.id, lines: cue.lines }
      ids.add(cue.id)
    }
    if (!dialogue.start || !dialogue.won) throw new Error(`${row.sortie}: start and win cues are required.`)
    sortie.dialogue = dialogue
    rows.add(row.sortie)
  }
  return createHash('sha256').update(bytes).digest('hex')
}
