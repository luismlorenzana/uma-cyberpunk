import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { EDITION_RELATIONSHIP_KINDS, editionAllowsCourtship, editionChapterScenes, parseChapter, walkSteps, type EditionCatalog,
  type EditionRelationshipActivity, type EditionRelationships, type EditionStanding, type Step, type StoryPack } from '../../packages/domain/src/index'
import { P } from '../../packages/domain/src/story/parse'

const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const allowed = new Set(['line', 'thought', 'narrate', 'emote', 'illustration', 'wait', 'choice', 'captain', 'flag'])
const standings: EditionStanding[] = ['crew', 'trusted', 'romance', 'true-love']

function conditionalFlag(steps: readonly Step[], id: string) {
  const flags = [...walkSteps(steps, 'steps')].filter(({ step }) => step.kind === 'flag' && step.flag === id)
  return flags.length === 1 && flags[0]!.step.kind === 'flag' && flags[0]!.step.set &&
    /\.(choice|captain)\[\d+\]\.then\[\d+\]/.test(flags[0]!.path)
}

export function readEditionRelationships(file: string, storyRevision: string, catalog: EditionCatalog, book: StoryPack,
  files: Record<string, unknown>, pins: Record<string, string>, acceptedUc43Prior?: string) {
  const bytes = readFileSync(file)
  const p = new P('edition relationships')
  const source = p.object(JSON.parse(bytes.toString('utf8')), 'register', ['schemaVersion', 'storyRevision', 'approval', 'profiles', 'rest'])
  const approval = p.object(source.approval, 'approval', acceptedUc43Prior ? ['status', 'by', 'uc43'] : ['status'], ['status'])
  const storyMatches = source.storyRevision === storyRevision || (acceptedUc43Prior && source.storyRevision === acceptedUc43Prior)
  if (source.schemaVersion !== 1 || approval.status !== 'accepted' || !storyMatches || catalog.parties.length !== 40) {
    return p.fail('register', 'expected a Story-approved relationship register pinned to the 40-party edition')
  }
  const seats = new Map(catalog.parties.flatMap(party => party.seats.map(seat => [seat.id, seat] as const)))
  const profiles: EditionRelationships['profiles'] = Object.create(null)
  const rest: EditionRelationships['rest'] = Object.create(null)
  const ids = new Set(Object.keys(book.chapters))
  const visits = new Map(catalog.chapters.filter(row => row.kind === 'night').map(row => [row.id, row]))
  let activities = 0
  p.list(source.profiles, 'profiles', (value, at) => {
    const row = p.object(value, at, ['seat', 'activities'])
    const seat = seats.get(p.slug(row.seat, at + '.seat'))
    if (!seat || Object.hasOwn(profiles, seat.id)) return p.fail(at, 'expected one profile for a registered seat')
    const seen = new Set<string>()
    profiles[seat.id] = p.list(row.activities, at + '.activities', (value, at): EditionRelationshipActivity => {
      const entry = p.object(value, at, ['chapter', 'title', 'kind', 'threshold', 'sha256', 'accept', 'watch', 'ports', 'standing'],
        ['chapter', 'title', 'kind', 'threshold', 'sha256'])
      const id = p.slug(entry.chapter, at + '.chapter')
      const kind = entry.kind as EditionRelationshipActivity['kind']
      const threshold = p.int(entry.threshold, at + '.threshold', 0, 10000)
      if (!id.startsWith('ne-social-') || ids.has(id) || !EDITION_RELATIONSHIP_KINDS.includes(kind) ||
        (kind !== 'talk' && seen.has(kind)) || (!editionAllowsCourtship(seat.romance) && (kind === 'romance' || kind === 'true-love'))) {
        return p.fail(id, 'invalid, duplicate or ineligible relationship activity')
      }
      const accept = kind === 'talk' ? undefined : id + '-accepted'
      if (entry.accept !== accept) return p.fail(id, 'milestones need their own accepted flag')
      const watch = entry.watch as EditionRelationshipActivity['watch']
      const standing = entry.standing as EditionStanding | undefined
      if ((watch !== undefined && watch !== 'free' && watch !== 'night') ||
        (standing !== undefined && (!standings.includes(standing) || kind !== 'talk' ||
          (!editionAllowsCourtship(seat.romance) && (standing === 'romance' || standing === 'true-love'))))) return p.fail(id, 'invalid context')
      const ports = entry.ports === undefined ? undefined : p.list(entry.ports, at + '.ports', (value, path) => {
        const world = p.slug(value, path)
        if (!catalog.parties.some(party => party.world === world)) return p.fail(path, 'unknown home port')
        return world
      }, 5)
      const path = 'chapters/' + id + '.json'
      const chapterBytes = readFileSync(resolve(dirname(file), path))
      if (digest(chapterBytes) !== entry.sha256) return p.fail(id, 'relationship chapter pin differs')
      const raw = JSON.parse(chapterBytes.toString('utf8')) as unknown
      const chapter = parseChapter(raw, path)
      if (chapter.id !== id || chapter.layer !== 'scripted' || chapter.missions.length || !chapter.scenes.length ||
        !book.worlds[chapter.world] || chapter.needs.some(id => !book.chapters[id]) ||
        chapter.leads.some(lead => !book.casting.leads.some(entry => entry.outfit === lead))) return p.fail(id, 'invalid relationship chapter header')
      if (chapter.scenes.some(scene => 'after' in scene.trigger || !scene.cast.some(actor => (actor.outfit ?? actor.heroine) === seat.speaker) ||
        scene.cast.some(actor => (actor.outfit ?? actor.heroine) !== seat.speaker))) return p.fail(id, 'scenes must stage their own registered actor')
      const steps = editionChapterScenes(chapter).flatMap(scene => scene.steps)
      const invalid = [...walkSteps(steps, 'steps')].find(({ step }) => !allowed.has(step.kind) ||
        ((step.kind === 'line' || step.kind === 'thought') && step.speaker !== 'captain' && step.speaker !== seat.speaker) ||
        (step.kind === 'emote' && step.actor !== seat.speaker) ||
        (step.kind === 'flag' && step.flag !== accept) ||
        (step.kind === 'choice' && step.options.some(option => option.lead)))
      if (invalid || (accept && !conditionalFlag(steps, accept))) return p.fail(id, 'unsupported scene effect or missing authored acceptance branch')
      files[path] = raw
      pins['relationships/' + path] = digest(chapterBytes)
      ids.add(id)
      seen.add(kind)
      activities++
      return { chapter: id, title: p.text(entry.title, at + '.title', 80), kind, threshold, accept, watch, ports, standing }
    }, 24)
    if (seen.has('true-love') && !seen.has('romance')) return p.fail(at, 'True Love needs a romance milestone for the same seat')
  }, 200)
  p.list(source.rest, 'rest', (value, at) => {
    const row = p.object(value, at, ['chapter', 'sha256', 'flag', 'scene', 'step', 'morning'])
    const id = p.slug(row.chapter, at + '.chapter')
    const seat = visits.get(id)?.member
    const chapter = book.chapters[id]
    const flag = p.slug(row.flag, at + '.flag')
    if (!seat || !chapter || Object.hasOwn(rest, id) || pins['stories/chapters/' + id + '.json'] !== row.sha256) {
      return p.fail(id, 'rest must pin a registered personal night')
    }
    const scenes = editionChapterScenes(chapter)
    const sceneIndex = scenes.findIndex(scene => scene.id === row.scene)
    const scene = scenes[sceneIndex]
    const steps = scene ? [...walkSteps(scene.steps, 'steps')] : []
    const firstIndex = steps.findIndex(entry => entry.path === row.step)
    const marker = steps[firstIndex]?.step
    const morning = p.object(row.morning, at + '.morning', ['scene', 'step'])
    const morningIndex = scenes.findIndex(scene => scene.id === morning.scene)
    const morningScene = scenes[morningIndex]
    const morningSteps = morningScene ? [...walkSteps(morningScene.steps, 'steps')] : []
    const moment = morningSteps.findIndex(entry => entry.path === morning.step)
    const line = morningSteps[moment]?.step
    const flagPath = steps[firstIndex]?.path ?? ''
    const branch = flagPath.slice(0, flagPath.lastIndexOf('.then[') + 6)
    const follows = typeof morning.step === 'string' && (morningIndex > sceneIndex && /^steps\[\d+\]$/.test(morning.step) ||
      morningIndex === sceneIndex && moment > firstIndex && (morning.step.startsWith(branch) || /^steps\[\d+\]$/.test(morning.step)))
    const heart = 'ne-night-' + seat + '-heart'
    const friend = 'ne-night-' + seat + '-friend'
    if ((flag !== heart && flag !== friend) || marker?.kind !== 'flag' || marker.flag !== flag ||
      !scene || !conditionalFlag(scene.steps, flag) || !follows ||
      (line?.kind !== 'line' && line?.kind !== 'narrate')) return p.fail(id, 'rest must bind an affirmative branch followed by its morning line')
    rest[id] = { seat, flag, morning: { scene: p.slug(morning.scene, at + '.morning.scene'), step: p.text(morning.step, at + '.morning.step', 160) } }
  }, 200)
  return { catalog: { profiles, rest }, sha256: digest(bytes), activities }
}
