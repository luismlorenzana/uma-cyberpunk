import type { CampaignQuest } from './campaign'
import { walkSteps } from './check'
import type { FourActCampaign } from './four-act'
import type { P } from './parse'
import type { Scene } from './types'

export interface CutterVisit {
  quest: string
  duo: string
  ship: string
  uma: number
  general: string
  lieutenant: string
  seen: string[]
  friendship?: true
  completionFlag?: string
}

export function parseCutterVisits(p: P, value: unknown, quests: ReadonlyMap<string, CampaignQuest>,
  scenes: ReadonlyMap<string, Scene>, campaign: FourActCampaign, shipBattles: ReadonlySet<string>) {
  const visits = new Map<string, CutterVisit>()
  const assignments = new Set<string>()
  const completionFlags = new Set<string>()
  for (const visit of p.list(value, 'cutterVisits', (raw, path): CutterVisit => {
    const row = p.object(raw, path, ['quest', 'duo', 'ship', 'uma', 'general', 'lieutenant', 'seen', 'friendship', 'completionFlag'],
      ['quest', 'duo', 'ship', 'uma', 'general', 'lieutenant', 'seen'])
    const quest = p.slug(row.quest, path + '.quest')
    const duo = p.slug(row.duo, path + '.duo')
    const ship = p.slug(row.ship, path + '.ship')
    const uma = p.outfit(row.uma, path + '.uma')
    const general = p.slug(row.general, path + '.general')
    const lieutenant = p.slug(row.lieutenant, path + '.lieutenant')
    const friendship = row.friendship === undefined ? undefined : row.friendship === true ? true
      : p.fail(path + '.friendship', 'expected true')
    const completionFlag = row.completionFlag === undefined ? undefined : p.slug(row.completionFlag, path + '.completionFlag')
    const seen = p.list(row.seen, path + '.seen', (id, at) => p.slug(id, at), 8)
    const formation = campaign.duos.get(duo)?.expedition
    const arc = campaign.arcs.get(uma)
    if (!formation?.route || formation.ship !== ship || arc?.general !== general || !arc.lieutenants.includes(lieutenant)
      || !formation.members.some(member => member.role === 'uma' && member.outfit === uma)
      || !formation.members.some(member => member.role === 'boss-ally' && member.heroine === general)
      || !formation.members.some(member => member.role !== 'uma' && member.role !== 'boss-ally' && member.heroine === lieutenant)) {
      p.fail(path, 'expected the lieutenant and her General on their expedition cutter')
    }
    const approach = formation.route.stops.find(id => {
      const encounter = quests.get(id)?.encounter
      return encounter && shipBattles.has(encounter)
    })
    const secured = approach && formation.route.stops[formation.route.stops.indexOf(approach) + 1]
    const record = quests.get(quest)
    if (!record || record.scene !== quest || record.port || record.encounter || record.requiresAny
      || !secured || record.after !== secured || !record.flags?.length || (!friendship && (!record.requires?.length || !seen.length))
      || seen.some(id => !scenes.has(id))) {
      p.fail(path, 'expected a cabin quest gated by the first approach, residence, consent and the relationship scene')
    }
    const scene = scenes.get(quest)
    if (!scene?.cast.some(member => member.heroine === lieutenant)
      || (!friendship && !scene.cast.some(member => member.heroine === general))) {
      return p.fail(path, 'expected the visit’s residents in the scene')
    }
    if (friendship && !completionFlag) p.fail(path + '.completionFlag', 'expected an explicit friendship visit result')
    if (completionFlag && (completionFlags.has(completionFlag) || ![...walkSteps(scene.steps, path)]
      .some(({ step }) => step.kind === 'flag' && step.set && step.flag === completionFlag))) {
      p.fail(path + '.completionFlag', 'expected a unique authored visit result')
    }
    if (completionFlag) completionFlags.add(completionFlag)
    return { quest, duo, ship, uma, general, lieutenant, seen,
      ...(friendship ? { friendship } : {}), ...(completionFlag ? { completionFlag } : {}) }
  }, 300)) {
    const assignment = visit.lieutenant + (visit.friendship ? '/friendship' : '/shared')
    if (visits.has(visit.quest) || assignments.has(assignment)) p.fail('cutterVisits', 'duplicate quest or lieutenant visit')
    visits.set(visit.quest, visit)
    assignments.add(assignment)
  }
  return visits
}
