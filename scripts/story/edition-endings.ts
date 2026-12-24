import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { editionAllowsCourtship, editionChapterScenes, parseChapter, walkSteps, type EditionCatalog, type EditionChapterPlan, type StoryPack } from '../../packages/domain/src/index'
import { P } from '../../packages/domain/src/story/parse'
import { editionDigest } from './edition-source'

const p = new P('Edition personal-ending handback')
const allowed = new Set(['line', 'thought', 'narrate', 'emote', 'illustration', 'wait', 'choice', 'captain', 'flag'])

/** Optional additive Story delivery. The reviewed receipt owns each seat, prerequisite and exact chapter. */
export function readEditionPersonalEndings(uc43Handback: string, relationshipFile: string, catalog: EditionCatalog, book: StoryPack,
  files: Record<string, unknown>, pins: Record<string, string>): EditionChapterPlan[] {
  const receiptPath = resolve(dirname(uc43Handback), 'personal-endings.json')
  if (!existsSync(receiptPath)) return []
  const bytes = readFileSync(receiptPath)
  const receipt = p.object(JSON.parse(bytes.toString('utf8')), 'receipt', ['schemaVersion', 'accepted', 'by', 'uc43Sha256', 'endings'])
  const parent = pins['relationships/uc43-handback.json']
  if (receipt.schemaVersion !== 1 || typeof receipt.accepted !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(receipt.accepted) ||
      typeof receipt.by !== 'string' || !receipt.by.trim() || !parent || receipt.uc43Sha256 !== parent) {
    return p.fail('receipt', 'expected reviewed endings pinned to the accepted UC43 handback')
  }

  const seats = new Map(catalog.parties.flatMap(party => party.seats.map(seat => [seat.id, seat] as const)))
  const completedSeats = new Set<string>()
  const usedFlags = new Set(Object.values(book.chapters).flatMap(chapter => editionChapterScenes(chapter)
    .flatMap(scene => [...walkSteps(scene.steps, '')].flatMap(({ step }) => step.kind === 'flag' ? [step.flag] : []))))
  const reviewed = p.list(receipt.endings, 'endings', (value, at): EditionChapterPlan | undefined => {
    const row = p.object(value, at, ['seat', 'chapter', 'sha256', 'title', 'standing', 'after', 'milestone', 'milestoneFlag', 'scene', 'resolved', 'deferred'])
    // Older receipts may include retired entries alongside endings that can still ship.
    if (row.standing === 'trusted') return undefined
    const id = p.slug(row.chapter, at + '.chapter')
    const seat = seats.get(p.slug(row.seat, at + '.seat'))
    const after = p.slug(row.after, at + '.after')
    const milestone = p.slug(row.milestone, at + '.milestone')
    const milestoneFlag = p.slug(row.milestoneFlag, at + '.milestoneFlag')
    const sceneId = p.slug(row.scene, at + '.scene')
    const resolved = p.object(row.resolved, at + '.resolved', ['flag', 'path', 'epilogue'])
    const deferred = p.object(row.deferred, at + '.deferred', ['flag', 'path'])
    const resolveFlag = p.slug(resolved.flag, at + '.resolved.flag')
    const deferFlag = p.slug(deferred.flag, at + '.deferred.flag')
    const title = p.text(row.title, at + '.title', 80)
    const standing = row.standing
    const prerequisite = catalog.chapters.find(plan => plan.id === after)
    if (!seat || completedSeats.has(seat.id) || !id.startsWith('ne-') || book.chapters[id] || resolveFlag === deferFlag || usedFlags.has(resolveFlag) || usedFlags.has(deferFlag) ||
        catalog.chapters.some(plan => plan.id === id) || prerequisite?.act !== 'IV' || prerequisite.prism || prerequisite.ending ||
        !book.chapters[after] || standing !== 'true-love' || !editionAllowsCourtship(seat.romance) ||
        !catalog.relationships?.profiles[seat.id]?.some(activity => activity.kind === standing && activity.chapter === milestone && activity.accept === milestoneFlag)) {
      return p.fail(at, 'invalid seat, relationship milestone, chapter, Act IV prerequisite or completion flag')
    }

    const path = 'chapters/' + id + '.json'
    const source = readFileSync(resolve(dirname(relationshipFile), 'endings', id + '.json'))
    const sha256 = editionDigest(source)
    if (sha256 !== row.sha256) return p.fail(at + '.sha256', 'personal ending chapter pin differs')
    const raw = JSON.parse(source.toString('utf8')) as unknown
    const chapter = parseChapter(raw, path)
    const places = new Set(book.worlds[chapter.world]?.locations.map(place => place.id))
    const steps = chapter.scenes.flatMap(scene => [...walkSteps(scene.steps, '')].map(({ step }) => step))
    const flags = steps.filter(step => step.kind === 'flag')
    const closing = chapter.scenes.at(-1)
    const turn = closing?.steps.at(-1)
    const options = turn?.kind === 'captain' || turn?.kind === 'choice' ? turn.options : []
    const anchors = new Map([...walkSteps(closing?.steps ?? [], 'steps')].map(({ path, step }) => [path, step]))
    const binding = (path: unknown, flag: string) => {
      const step = typeof path === 'string' && anchors.get(path)
      return step && step.kind === 'flag' && step.set && step.flag === flag ? step : undefined
    }
    const finish = binding(resolved.path, resolveFlag)
    const defer = binding(deferred.path, deferFlag)
    const next = typeof resolved.epilogue === 'string' && anchors.get(resolved.epilogue)
    const closure = next && (next.kind === 'line' || next.kind === 'thought' || next.kind === 'narrate') ? next : undefined
    const resolution = finish && options.find(option => option.then.some(step => step === finish))
    const deferral = defer && options.find(option => option.then.some(step => step === defer))
    if (chapter.id !== id || chapter.layer !== 'scripted' || chapter.needs.length !== 1 || chapter.needs[0] !== after ||
        chapter.missions.length || chapter.debrief.steps.length ||
        !chapter.scenes.some(scene => scene.cast.some(actor => (actor.outfit ?? actor.heroine) === seat.speaker)) ||
        chapter.scenes.some(scene => !places.has(scene.place) || 'after' in scene.trigger ||
          scene.cast.some(actor => !actor.minor && (actor.outfit ?? actor.heroine) !== seat.speaker)) ||
        steps.some(step => !allowed.has(step.kind) || step.kind === 'captain' && step.options.some(option => option.rapport)) ||
        closing?.id !== sceneId || options.length !== 2 || flags.length !== 2 || !finish || !resolution || !closure ||
        resolution.then.indexOf(closure) <= resolution.then.indexOf(finish) || !deferral || resolution === deferral) {
      return p.fail(at, 'chapter must bind distinct resolve and defer branches and an epilogue after resolution')
    }
    if (Object.hasOwn(files, path)) return p.fail(at, 'duplicate chapter')
    files[path] = raw
    pins['relationships/endings/' + id + '.json'] = sha256
    completedSeats.add(seat.id)
    usedFlags.add(resolveFlag)
    usedFlags.add(deferFlag)
    return { id, kind: 'personal-ending', act: 'IV', stage: 'ne4', world: chapter.world, number: chapter.number, danger: chapter.danger,
      leads: chapter.leads, needs: chapter.needs, cast: [seat.id], member: seat.id, flags: [resolveFlag], battles: 0, ending: { standing, title, defer: deferFlag } }
  }, seats.size)
  if (!reviewed.length) return p.fail('endings', 'expected a reviewed group')
  const plans = reviewed.filter(plan => plan !== undefined)
  if (!plans.length) return []
  pins['relationships/personal-endings.json'] = editionDigest(bytes)
  return plans
}
