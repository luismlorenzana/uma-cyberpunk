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

export function editionBridgeAnchorTemplate(catalog: EditionCatalog, story: StoryPack, pins: Record<string, string>, storyRevision: string) {
  const sorties = Object.entries(catalog.sorties ?? {}).map(([id, sortie]): DialogueRow => {
    const consumers = Object.entries(catalog.bridgeByChapter ?? {}).filter(([, key]) => key === id).map(([chapter]) => {
      const script = story.chapters[chapter]
      const scenes = script && editionChapterScenes(script)
      const scene = sortie.placement === 'deployment' ? scenes?.find(entry => entry.steps.some(step => step.kind === 'battle'))
        : sortie.placement === 'entry' ? scenes?.[0] : scenes?.at(-1)
      const marker = sortie.placement === 'deployment' ? scene?.steps.find(step => step.kind === 'battle')
        : sortie.placement === 'entry' ? scene?.steps[0] : scene?.steps.at(-1)
      const step = scene && [...walkSteps(scene.steps, 'steps')].find(entry => entry.step === marker)?.path
      const chapterSha256 = pins[`stories/chapters/${chapter}.json`]
      if (!scene || !step || !chapterSha256) throw new Error(`${chapter}: bridge insertion marker is missing`)
      return { chapter, chapterSha256, scene: scene.id, step }
    })
    return { sortie: id, placement: sortie.placement, consumers, cues: [] }
  })
  return { schemaVersion: 1, storyRevision, approval: { status: 'draft' }, sorties }
}

export function editionPredecessorBridgeApproval(previous: Readonly<Record<string, string>> | undefined,
  uc43: { priorRelationshipSha256?: string; pins: Readonly<Record<string, string>> } | undefined, relationshipSha256?: string) {
  const previousRelationship = previous?.['registers/approved-relationships.json']
  const approval = previous?.['story/approved-bridge-cues.json']
  if (!previous || !previousRelationship || !approval || !uc43) return undefined
  if (previousRelationship === uc43.priorRelationshipSha256) return approval
  // A successor may add endings alongside an unchanged accepted and corrected UC43 relationship book.
  const accepted = uc43.pins['relationships/uc43-handback.json']
  const amendment = 'relationships/uc43-relationship-options.json'
  if (accepted && previous['relationships/uc43-handback.json'] === accepted &&
      previous[amendment] === uc43.pins[amendment] && previousRelationship === relationshipSha256) return approval
}

export function bindEditionBridgeDialogue(file: string, catalog: EditionCatalog, story: StoryPack, pins: Record<string, string>,
  storyRevision: string, predecessorApproval?: string) {
  const bytes = readFileSync(file)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const manifest = JSON.parse(bytes.toString('utf8')) as {
    schemaVersion?: number; storyRevision?: string; approval?: { status: string }; sorties?: DialogueRow[]
  }
  const matchesRevision = manifest.storyRevision === storyRevision
  const carriesExactApproval = predecessorApproval === sha256 && typeof manifest.storyRevision === 'string' && hash.test(manifest.storyRevision)
  if (manifest.schemaVersion !== 1 || manifest.approval?.status !== 'accepted' || (!matchesRevision && !carriesExactApproval) ||
    !Array.isArray(manifest.sorties) || !catalog.sorties || manifest.sorties.length !== Object.keys(catalog.sorties).length) {
    throw new Error('Bridge dialogue requires a Story-accepted register for every compiled sortie.')
  }
  const speakers = new Set([...(catalog.parties.flatMap(party => party.seats.map(seat => seat.speaker))), 'captain' as const])
  const recut = catalog.parties.length === 40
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
    if (!Array.isArray(row.cues)) throw new Error(`${row.sortie}: a cue list is required.`)
    const dialogue: NonNullable<EditionSortie['dialogue']> = {}
    const capital = sortie.scope === 'system' && catalog.chapters.find(plan => plan.id === consumers[0])
    const capitalLeaders = new Set(capital && capital.cast !== 'any' ? capital.cast : [])
    for (const cue of row.cues) {
      if (!key.test(cue.id) || ids.has(cue.id) || !EDITION_BRIDGE_STORY_PHASES.includes(cue.phase) || Object.hasOwn(dialogue, cue.phase) ||
          !Array.isArray(cue.lines) || cue.lines.length < 1 || cue.lines.length > 12 || cue.lines.some(line =>
            !text(line.text) || !text(line.fallback) || line.speaker !== undefined && !speakers.has(line.speaker) ||
            line.station !== undefined && (!COMMAND_STATIONS.includes(line.station) || line.speaker !== undefined))) {
        throw new Error(`${row.sortie}: invalid dialogue cue, speaker or fallback.`)
      }
      if (recut && (cue.id !== `${row.sortie.replace(/^ed-bridge-/, '')}-${cue.phase}` ||
          cue.lines.some(line => line.speaker !== undefined && line.speaker !== 'captain' && !capitalLeaders.has(String(line.speaker))))) {
        throw new Error(`${row.sortie} ${cue.id}: cue or named speaker differs from the re-cut bridge contract`)
      }
      dialogue[cue.phase] = { id: cue.id, lines: cue.lines }
      ids.add(cue.id)
    }
    if (!dialogue.start || !dialogue.won) throw new Error(`${row.sortie}: start and win cues are required.`)
    if (recut && (!dialogue.lost || !dialogue.retry || !dialogue.withdraw ||
        Boolean(dialogue['emitter-disabled']) !== Boolean(sortie.encounter.assault))) {
      throw new Error(`${row.sortie}: missing or unexpected bridge outcome cue`)
    }
    sortie.dialogue = dialogue
    rows.add(row.sortie)
  }
  return sha256
}
