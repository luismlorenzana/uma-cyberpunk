import { type EditionCatalog, type EditionChapterPlan, type StoryPack, walkSteps } from '../../packages/domain/src/index'
import { P } from '../../packages/domain/src/story/parse'

const p = new P('UC43 Prism handback')
const slots = [
  { id: 'ne-prism-heart-1', side: 'heart', beat: 'glimmer', slot: 'heart-glimmer' },
  { id: 'ne-prism-heart-2', side: 'heart', beat: 'lit', slot: 'heart-lit' },
  { id: 'ne-prism-deed-1', side: 'deed', beat: 'glimmer', slot: 'deed-glimmer' },
  { id: 'ne-prism-deed-2', side: 'deed', beat: 'lit', slot: 'deed-lit' },
  { id: 'ne-prism-true-ending', side: 'whole', beat: 'true-ending', slot: 'whole' },
] as const

export function bindEditionPrism(input: { plan: unknown; receipt: unknown }, catalog: EditionCatalog, story: StoryPack,
  pins: Readonly<Record<string, string>>): EditionChapterPlan[] {
  const plans = p.list(input.plan, 'sync.prism', (row, at) => p.object(row, at,
    ['id', 'side', 'beat', 'kind', 'act', 'stage', 'world', 'place', 'places', 'cast', 'leads', 'needs', 'number', 'danger', 'battles', 'words'],
    ['id', 'side', 'beat', 'kind', 'act', 'stage', 'world', 'cast', 'leads', 'needs', 'number', 'danger', 'battles']), slots.length)
  const approvals = p.list(input.receipt, 'receipt.prism', (row, at) => p.object(row, at,
    ['chapter', 'side', 'beat', 'sha256']), slots.length)
  if (plans.length !== slots.length || approvals.length !== slots.length) throw new Error('UC43 needs all five approved Prism chapters')
  const knownPlaces = (world: string) => new Set(story.worlds[world]?.locations.map(location => location.id))
  const basePlans = new Map(catalog.chapters.map(plan => [plan.id, plan]))
  return slots.map(({ id, side, beat, slot }) => {
    const plan = plans.find(row => row.id === id)
    const approval = approvals.find(row => row.chapter === id)
    const chapter = story.chapters[id]
    if (!plan || !approval || !chapter || basePlans.has(id) || plan.side !== side || plan.beat !== beat ||
      approval.side !== side || approval.beat !== beat || typeof approval.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(approval.sha256) ||
      pins[`stories/chapters/${id}.json`] !== approval.sha256) {
      return p.fail(id, 'Prism chapter or approval pin differs from the frozen plan')
    }

    const ending = slot === 'whole'
    const kind = ending ? 'true-ending' : 'prism'
    const places = knownPlaces(chapter.world)
    if (plan.act !== 'IV' || plan.stage !== 'uc43' || plan.kind !== kind || plan.battles !== 0 || chapter.layer !== 'scripted' ||
      chapter.world !== plan.world || chapter.number !== plan.number || chapter.danger !== plan.danger ||
      !same(plan.leads, chapter.leads) || !same(plan.needs, chapter.needs) || chapter.missions.length || chapter.debrief.steps.length ||
      !chapter.scenes.length || chapter.scenes.some(scene => !places.has(scene.place) || 'after' in scene.trigger ||
        [...walkSteps(scene.steps, 'steps')].some(({ step }) => !['line', 'narrate', 'thought', 'emote'].includes(step.kind)))) {
      return p.fail(id, 'Prism chapter differs from the approved scene and location contract')
    }
    const opening = chapter.scenes[0]
    const endingPlaces = ending ? p.list(plan.places, id + '.places', (place, at) => p.slug(place, at), 12) : []
    if (ending ? plan.cast !== 'any' || plan.place !== undefined || chapter.needs.length !== 1 ||
        basePlans.get(chapter.needs[0]!)?.kind !== 'lark' || new Set(endingPlaces).size !== endingPlaces.length ||
        endingPlaces.some(place => !places.has(place)) || chapter.scenes.some(scene => !endingPlaces.includes(scene.place))
      : plan.places !== undefined || !same(plan.cast, []) || chapter.needs.length || chapter.scenes.length !== 1 ||
        !opening || opening.place !== plan.place || opening.cast.some(actor => !actor.minor) ||
        !('talk' in opening.trigger) || opening.trigger.talk !== plan.place) {
      return p.fail(id, 'ship sign or Lark ending has an invalid prerequisite, cast or trigger')
    }
    return { id, kind, prism: slot, act: 'IV', stage: 'ne4', world: chapter.world, number: chapter.number, danger: chapter.danger,
      cast: ending ? 'any' : [], leads: chapter.leads, needs: chapter.needs, flags: [], battles: 0 }
  })
}

function same(a: unknown, b: readonly unknown[]) {
  return Array.isArray(a) && a.length === b.length && b.every((value, i) => a[i] === value)
}
