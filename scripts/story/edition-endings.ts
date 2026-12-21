import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { editionChapterScenes, parseChapter, walkSteps, type EditionCatalog, type EditionChapterPlan, type StoryPack } from '../../packages/domain/src/index'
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
  const plans = p.list(receipt.endings, 'endings', (value, at): EditionChapterPlan => {
    const row = p.object(value, at, ['seat', 'chapter', 'sha256', 'title', 'standing', 'after', 'flag'])
    const id = p.slug(row.chapter, at + '.chapter')
    const seat = seats.get(p.slug(row.seat, at + '.seat'))
    const after = p.slug(row.after, at + '.after')
    const flag = p.slug(row.flag, at + '.flag')
    const title = p.text(row.title, at + '.title', 80)
    const standing = row.standing
    const prerequisite = catalog.chapters.find(plan => plan.id === after)
    if (!seat || completedSeats.has(seat.id) || !id.startsWith('ne-') || book.chapters[id] || usedFlags.has(flag) ||
        catalog.chapters.some(plan => plan.id === id) || prerequisite?.act !== 'IV' || prerequisite.prism || prerequisite.ending ||
        !book.chapters[after] || standing !== 'trusted' && standing !== 'true-love' || standing === 'true-love' && seat.romance === 'friend-only' ||
        !catalog.relationships?.profiles[seat.id]?.some(activity => activity.kind === standing && activity.accept)) {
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
    if (chapter.id !== id || chapter.layer !== 'scripted' || chapter.needs.length !== 1 || chapter.needs[0] !== after ||
        chapter.missions.length || chapter.debrief.steps.length ||
        !chapter.scenes.some(scene => scene.cast.some(actor => (actor.outfit ?? actor.heroine) === seat.speaker)) ||
        chapter.scenes.some(scene => !places.has(scene.place) || 'after' in scene.trigger ||
          scene.cast.some(actor => !actor.minor && (actor.outfit ?? actor.heroine) !== seat.speaker)) ||
        steps.some(step => !allowed.has(step.kind) || step.kind === 'captain' && step.options.some(option => option.rapport)) ||
        flags.length !== 1 || flags[0]?.flag !== flag || !flags[0].set || !chapter.scenes.at(-1)?.steps.includes(flags[0])) {
      return p.fail(at, 'chapter must tell this seat’s ending and close with its own unconditional outcome')
    }
    if (Object.hasOwn(files, path)) return p.fail(at, 'duplicate chapter')
    files[path] = raw
    pins['relationships/endings/' + id + '.json'] = sha256
    completedSeats.add(seat.id)
    usedFlags.add(flag)
    return { id, kind: 'personal-ending', act: 'IV', stage: 'ne4', world: chapter.world, number: chapter.number, danger: chapter.danger,
      leads: chapter.leads, needs: chapter.needs, cast: [seat.id], member: seat.id, flags: [flag], battles: 0, ending: { standing, title } }
  }, seats.size)
  if (!plans.length) return p.fail('endings', 'expected a reviewed group')
  pins['relationships/personal-endings.json'] = editionDigest(bytes)
  return plans
}
