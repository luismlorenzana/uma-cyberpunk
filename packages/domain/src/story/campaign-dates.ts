import { BOND_TUNING } from '../crew/bonds'
import { walkSteps } from './steps'
import { P } from './parse'
import { campaignSpeaker, type CampaignAlly } from './campaign-allies'
import type { Scene, Step, StoryPack } from './types'

export interface DateVisit {
  scene: string
  morning: string | null
  title: string
}

export interface DateMilestone extends DateVisit {
  rank: number
  rapport: number
  after?: string
  legacyFlag?: string
  relationship?: { heart: string; trust: string }
  /** A shore milestone is offered at this port; ordinary ship evenings stay available. */
  port?: string
}

export interface PickableRankedDate extends DateVisit {
  id: string
  venues: string[]
  rank: number
  accept: string
  decline: string
  rapport: number
}

export interface CampaignDate {
  companion: number
  overnightRank?: number
  after: string
  milestones: DateMilestone[]
  regular: DateVisit
  awards: { quest: string; rapport: number }[]
  routes?: PickableRankedDate[]
}

/** The scene player follows one branch, then continues through the remaining steps. Keep only the two outcome bits. */
function pickedDateEndings(steps: readonly Step[], states: Set<number>, story: StoryPack,
  bits: ReadonlyMap<string, number>, p: P, path: string, calls = new Set<string>()): Set<number> {
  for (const step of steps) {
    if (step.kind === 'battle' || step.kind === 'join' || step.kind === 'aboard' || step.kind === 'refit') {
      p.fail(path, 'a picked date cannot change the roster or ship or start a battle')
    }
    if (step.kind === 'flag') {
      const bit = bits.get(step.flag)
      if (bit !== undefined) states = new Set([...states].map(state => step.set ? state | bit : state & ~bit))
      continue
    }
    if (step.kind === 'call') {
      const call = story.calls[step.call]
      if (!call?.branches.length || calls.has(step.call)) p.fail(path, 'invalid or recursive date Call ' + step.call)
      states = new Set(call.branches.flatMap(branch => [...pickedDateEndings(branch.then, states, story, bits, p, path,
        new Set([...calls, step.call]))]))
      continue
    }
    const branches = step.kind === 'choice' || step.kind === 'captain' ? step.options.map(option => option.then)
      : step.kind === 'path' ? [step.trust, step.heart] : []
    if (branches.length) states = new Set(branches.flatMap(branch => [...pickedDateEndings(branch, states, story, bits, p, path, calls)]))
  }
  return states
}

export function parseCampaignDates(value: unknown, story: StoryPack, scenes: ReadonlyMap<string, Scene>,
  quests: ReadonlySet<string>, reserved: ReadonlySet<string>, companions: ReadonlySet<number>, ports: ReadonlySet<string> = new Set(),
  allies: readonly CampaignAlly[] = []): CampaignDate[] {
  const p = new P('campaign.json')
  const cast = new Set([...story.casting.crewOrder, ...story.casting.leads.map(({ outfit }) => outfit)])
  const usedScenes = new Set(reserved), usedCompanions = new Set(companions), usedRoutes = new Set<string>()
  function quest(value: unknown, path: string): string {
    const id = p.slug(value, path)
    return quests.has(id) ? id : p.fail(path, `unknown quest ${id}`)
  }
  function scene(value: unknown, path: string, companion: number, pathAllowed = false): Scene {
    const id = p.slug(value, path)
    const declared = scenes.get(id)
    if (!declared || usedScenes.has(id)) return p.fail(path, `unknown or already assigned scene ${id}`)
    const speaker = campaignSpeaker(allies, companion)
    if (!declared.cast.some(({ outfit, heroine }) => typeof speaker === 'number' ? outfit === speaker : heroine === speaker)) p.fail(path, 'the companion must appear in the scene')
    for (const { step } of walkSteps(declared.steps, path)) {
      if (['battle', 'join', 'aboard', 'refit'].includes(step.kind)) p.fail(path, 'a quarters scene cannot change the roster or ship')
      if (!pathAllowed && (step.kind === 'path' || step.kind === 'captain' && step.options.some(option => option.rapport))) p.fail(path, 'bond choices belong in milestones')
    }
    usedScenes.add(id)
    return declared
  }
  return p.list(value, 'dates', (value, path) => {
    const d = p.object(value, path, ['companion', 'after', 'milestones', 'regular', 'awards', 'overnightRank', 'routes'], ['companion', 'after', 'milestones', 'regular', 'awards'])
    const related = typeof d.companion === 'string' ? allies.find(ally => ally.heroine === d.companion) : undefined
    const companion = related?.member ?? p.outfit(d.companion, `${path}.companion`)
    if ((!cast.has(companion) && !related) || usedCompanions.has(companion)) p.fail(`${path}.companion`, 'expected a unique crew companion')
    usedCompanions.add(companion)
    function visit(o: Record<string, unknown>, field: string, milestone = false): DateVisit {
      return { title: p.text(o.title, `${field}.title`, 60), scene: scene(o.scene, `${field}.scene`, companion, milestone).id,
        morning: o.morning === undefined ? null : scene(o.morning, `${field}.morning`, companion).id }
    }
    let priorRank = 0, paths = 0
    const milestones = p.list(d.milestones, `${path}.milestones`, (value, field): DateMilestone => {
      const fields = ['scene', 'title', 'rank', 'rapport']
      const m = p.object(value, field, [...fields, 'morning', 'after', 'legacyFlag', 'port', 'relationship'], fields)
      const rank = p.int(m.rank, `${field}.rank`, 1, 10)
      if (rank <= priorRank) p.fail(`${field}.rank`, 'milestone ranks must increase')
      priorRank = rank
      const entry = visit(m, field, true)
      const steps = scenes.get(entry.scene)!.steps
      const pathSteps = [...walkSteps(steps, field)].filter(({ step }) => step.kind === 'path')
      const relationship = m.relationship === undefined ? undefined : (() => {
        const key = field + '.relationship'
        const row = p.object(m.relationship, key, ['heart', 'trust'])
        const heart = p.slug(row.heart, key + '.heart'), trust = p.slug(row.trust, key + '.trust')
        const choices = steps.filter(step => step.kind === 'captain' && step.options.some(option =>
          option.then.some(effect => effect.kind === 'flag' && effect.set && (effect.flag === heart || effect.flag === trust))))
        const decision = choices[0]
        if (!related || paths || pathSteps.length || rank !== BOND_TUNING.pathRank || heart === trust || choices.length !== 1 ||
          decision?.kind !== 'captain' || ![heart, trust].every(flag => decision.options.some(option => option.then.some(effect =>
            effect.kind === 'flag' && effect.set && effect.flag === flag))) || decision.options.some(option =>
            option.then.filter(effect => effect.kind === 'flag' && effect.set && (effect.flag === heart || effect.flag === trust)).length > 1)) {
          p.fail(key, 'expected one Captain choice with distinct friendship and consent results at rank 8')
        }
        paths++
        return { heart, trust }
      })()
      if (pathSteps.length) {
        const choice = steps.find((step) => step.kind === 'path')
        if (paths || rank !== BOND_TUNING.pathRank || pathSteps.length !== 1 || !choice || !choice.trust.length || !choice.heart.length) {
          p.fail(field, 'expected one top-level Trust or Heart choice with both branches at rank 8')
        }
        paths++
      }
      if (m.legacyFlag !== undefined && (rank !== 1 || pathSteps.length)) p.fail(field, 'only the first milestone can credit a legacy flag')
      const port = m.port === undefined ? undefined : p.slug(m.port, `${field}.port`)
      if (port !== undefined && !ports.has(port)) p.fail(`${field}.port`, 'unknown shore port')
      return { ...entry, rank, rapport: p.int(m.rapport, `${field}.rapport`, 0, 1000),
        ...(port === undefined ? {} : { port }),
        ...(relationship ? { relationship } : {}),
        ...(m.after === undefined ? {} : { after: quest(m.after, `${field}.after`) }),
        ...(m.legacyFlag === undefined ? {} : { legacyFlag: p.slug(m.legacyFlag, `${field}.legacyFlag`) }) }
    }, 10)
    if (paths !== 1 || milestones[0]?.rank !== 1) p.fail(`${path}.milestones`, 'expected rank 1 opening and rank 8 relationship decision')
    const regular = visit(p.object(d.regular, `${path}.regular`, ['scene', 'morning', 'title'], ['scene', 'title']), `${path}.regular`)
    const paid = new Set<string>()
    const awards = p.list(d.awards, `${path}.awards`, (value, field) => {
      const a = p.object(value, field, ['quest', 'rapport'])
      const id = quest(a.quest, `${field}.quest`)
      if (paid.has(id)) p.fail(field, 'duplicate quest award')
      paid.add(id)
      return { quest: id, rapport: p.int(a.rapport, `${field}.rapport`, 1, 1000) }
    }, 24)
    const after = quest(d.after, `${path}.after`)
    if (related && related.release.quest !== after) p.fail(`${path}.after`, 'Ally dates start at the release quest')
    const overnightRank = d.overnightRank === undefined ? undefined : p.int(d.overnightRank, `${path}.overnightRank`, BOND_TUNING.pathRank, 10)
    const routes = d.routes === undefined ? undefined : p.list(d.routes, path + '.routes', (raw, field): PickableRankedDate => {
      const row = p.object(raw, field, ['id', 'title', 'scene', 'morning', 'venues', 'rank', 'accept', 'decline', 'rapport'],
        ['id', 'title', 'scene', 'venues', 'rank', 'accept', 'decline', 'rapport'])
      const id = p.slug(row.id, field + '.id')
      if (usedRoutes.has(id)) p.fail(field + '.id', 'duplicate date route')
      usedRoutes.add(id)
      const venues = p.list(row.venues, field + '.venues', (value, where) => p.slug(value, where), 12)
      if (!venues.length || new Set(venues).size !== venues.length || venues.some(venue => !ports.has(venue))) {
        p.fail(field + '.venues', 'expected exact authored ports')
      }
      const entry = visit(row, field, true)
      const accept = p.slug(row.accept, field + '.accept'), decline = p.slug(row.decline, field + '.decline')
      const bits = new Map([[accept, 1], [decline, 2]])
      const endings = pickedDateEndings(scenes.get(entry.scene)!.steps, new Set([0]), story, bits, p, field + '.scene')
      if (endings.size !== 2 || !endings.has(1) || !endings.has(2)) {
        p.fail(field, 'expected distinct authored stay and decline outcomes, one at every ending')
      }
      if (entry.morning) pickedDateEndings(scenes.get(entry.morning)!.steps, new Set([0]), story, new Map(), p, field + '.morning')
      return { ...entry, id, venues, rank: p.int(row.rank, field + '.rank', 1, 10), accept, decline,
        rapport: p.int(row.rapport, field + '.rapport', 0, 1000) }
    }, 30)
    return { companion, after, milestones, regular, awards, ...(routes ? { routes } : {}), ...(overnightRank === undefined ? {} : { overnightRank }) }
  }, 60 + allies.length)
}
