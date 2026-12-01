
import {
  nextCampaignStop, rehabilitationQuestIds, shipCapabilities,
  type CampaignBook, type CampaignQuest, type CombatAct, type Save, type Speaker,
} from '@cyber/domain'
import { SCENARIOS } from '../mission/battleInput'
import { careLeadAway, careVenue, isCareSession } from './appointments'
import { expeditionForQuest, expeditionPlan, expeditionQuestBlock } from './expedition'
import { generalPhase, personalMissionBlock, questAvailable } from './quests'

export const campaignActs = ['Act I', 'Act II', 'Act III', 'Act IV', 'Shared'] as const
export type CampaignAct = typeof campaignActs[number]
export type RosterKind = 'Uma' | 'General' | 'Lieutenant'
export const characterTabs = ['Stats', 'Equipment', 'Progression', 'Relationships', 'Story'] as const
export type CharacterTab = typeof characterTabs[number]

export interface RosterBrowse {
  kind: RosterKind
  search: string
  page: number
  selected?: Speaker
  tab?: CharacterTab
  activeOnly?: boolean
}

export const operationTypes = ['All', 'Ship', 'Ground', 'Story', 'Salvage'] as const
export const operationStates = ['Ready', 'Travel', 'All', 'Completed', 'Locked'] as const
export interface OperationBrowse {
  type: typeof operationTypes[number]
  state: typeof operationStates[number]
  act: CampaignAct | 'All acts'
  search: string
  page: number
}

export interface RosterEntry {
  speaker: Speaker
  kind: RosterKind
  system?: string
  lead?: number
  quests: readonly string[]
}

export function indexCampaignNavigation(book: CampaignBook) {
  const quests = new Map(book.quests.map(quest => [quest.id, quest]))
  const byEncounter = new Map(book.quests.flatMap(quest => quest.encounter ? [[quest.encounter, quest] as const] : []))
  const acts = new Map<string, CampaignAct>()
  const roster: RosterEntry[] = []
  const operationActors = new Map<string, Speaker>()
  const tag = (id: string | undefined, act: CampaignAct) => {
    if (id && !acts.has(id)) acts.set(id, act)
  }
  const parents = (quest: CampaignQuest) => [quest.after, ...quest.requires ?? [], ...quest.requiresAny ?? []]
  function tagChain(id: string | undefined, act: CampaignAct) {
    const quest = id && quests.get(id)
    if (!quest || acts.has(quest.id) || quest.id === book.opening) return
    acts.set(quest.id, act)
    for (const parent of parents(quest)) tagChain(parent, act)
  }
  const catalog = book.fourAct
  for (const recruit of book.recruits ?? []) {
    const arc = catalog?.arcs.get(recruit.outfit)
    const personal = [...(recruit.origin ? [recruit.origin] : []), recruit.signOn, ...recruit.story]
    roster.push({ speaker: recruit.outfit, kind: 'Uma', system: arc?.system, quests: [...personal, ...rehabilitationQuestIds(arc)] })
    for (const id of personal) {
      tag(id, 'Act I')
      operationActors.set(id, recruit.outfit)
    }
    if (arc) {
      const rehabilitation = rehabilitationQuestIds(arc)
      roster.push({ speaker: arc.general, kind: 'General', system: arc.system, lead: recruit.outfit,
        quests: [...[arc.capture?.operation, arc.capture?.custody].filter((id): id is string => !!id), ...rehabilitation] })
      for (const id of rehabilitation) {
        tag(id, 'Act II')
        operationActors.set(id, arc.general)
      }
    }
  }
  for (const duo of catalog?.duos.values() ?? []) {
    for (const entry of duo.returns) {
      const lead = duo.umas.find(outfit => catalog?.arcs.get(outfit)?.lieutenants.includes(entry.heroine))
      roster.push({ speaker: entry.heroine, kind: 'Lieutenant', system: duo.system, lead,
        quests: entry.operation ? [entry.operation, entry.quest] : [entry.quest] })
      tagChain(entry.quest, 'Act II')
      tagChain(entry.operation, 'Act II')
      operationActors.set(entry.quest, entry.heroine)
      if (entry.operation) operationActors.set(entry.operation, entry.heroine)
    }
    tagChain(duo.local?.base, 'Act II')
    tagChain(duo.local?.evidence, 'Act II')
  }
  for (const system of catalog?.systems.values() ?? []) {
    tagChain(system.capital?.settlement, 'Act II')
    tagChain(system.capital?.operation, 'Act II')
  }
  for (const id of catalog?.capitalRoutes?.keys() ?? []) tagChain(id, 'Act II')
  for (const id of catalog?.transit?.quests ?? []) tag(id, 'Act III')
  for (const duo of catalog?.duos.values() ?? []) {
    const route = duo.expedition?.route
    if (route) for (const id of [route.launch, ...route.stops, route.return]) tagChain(id, 'Act III')
  }
  const finale = book.fourActFinale
  if (finale) {
    for (const id of [finale.start, finale.witnessesAt, finale.speakerAt, ...finale.harbor.crossings]) tagChain(id, 'Act IV')
    for (const encounter of [...finale.ground, finale.hushApproach]) tagChain(byEncounter.get(encounter)?.id, 'Act IV')
    for (const [id, repair] of finale.recoveries) {
      tagChain(id, 'Act IV')
      tagChain(repair.preparation, 'Act IV')
    }
    const homecoming = book.quests.find(quest => book.scenes.get(quest.scene)?.steps
      .some(step => step.kind === 'flag' && step.flag === finale.returnToPlay))
    tagChain(homecoming?.id, 'Act IV')
  }
  const missions = new Map(Object.values(book.story.chapters).flatMap(chapter =>
    chapter.missions.map(mission => [mission.id, { mission, chapter }] as const)))
  return { quests, acts, roster, missions, operationActors }
}

export type CampaignNavigation = ReturnType<typeof indexCampaignNavigation>

export function combatActFor(navigation: CampaignNavigation, quest?: CampaignQuest): CombatAct {
  switch (quest && navigation.acts.get(quest.id)) {
    case 'Act II': return 2
    case 'Act III': return 3
    case 'Act IV': return 4
    default: return 1
  }
}

export interface CombatReadiness { act: CombatAct; minimum: number; maximum: number; support?: number; bridge?: number }

export function combatReadiness(book: CampaignBook, navigation: CampaignNavigation, quest?: CampaignQuest): CombatReadiness | undefined {
  const id = quest?.encounter
  if (!book.fourAct || !id || !book.ground.has(id) && !book.commands.has(id)) return
  const act = combatActFor(navigation, quest)
  const configured = book.combatReadiness?.get(id)
  if (configured) return { ...configured, act }
  if (act === 4) {
    const formation = book.fourActFinale?.ground.includes(id)
    return formation ? { act, minimum: 11, maximum: 15, support: 8, bridge: 2 }
      : { act, minimum: 6, maximum: 10, bridge: 1 }
  }
  if (act === 3) return { act, minimum: 7, maximum: 12, support: 6, bridge: 2 }
  if (act === 2) {
    const capital = [...book.fourAct.systems.values()].some(system => system.capital?.operation === quest.id)
    return { act, minimum: capital ? 6 : 3, maximum: capital ? 9 : 6, bridge: 1 }
  }
  return book.ground.get(id)?.rescue ? { act, minimum: 2, maximum: 4 } : { act, minimum: 1, maximum: 2, bridge: 0 }
}

export function operationObjective(book: CampaignBook, save: Save, quest: CampaignQuest, navigation: CampaignNavigation) {
  const id = quest.encounter
  if (!id || book.commands.has(id)) return undefined
  const ground = book.ground.get(id)
  if (ground?.rescue) return 'Break the Collar and recover the leader'
  const alternate = ground?.alternate
  const scenario = alternate && save.story.flags.includes(alternate.flag) ? alternate.scenario : navigation.missions.get(id)?.mission.scenario
  const objective = scenario ? SCENARIOS[scenario]?.input.objective : undefined
  switch (objective?.kind) {
    case 'hack': return objective.last ? 'Secure the channels before the final terminal' : 'Secure ' + objective.count + (objective.count === 1 ? ' terminal' : ' terminals')
    case 'hold': return 'Hold for ' + objective.rounds + ' rounds'
    case 'escort': return 'Escort the protected unit'
    case 'reach': return 'Reach the objective zone'
    case 'freeLeader': return 'Free the leader'
    case 'defeatLeader': return 'Subdue the commander'
    case 'defeatAll': return 'Clear the opposition'
    default: return ground?.title
  }
}

export function rosterStatus(entry: RosterEntry, save: Save, book: CampaignBook, complete: ReadonlySet<string>) {
  if (entry.kind === 'Uma') return save.crew.some(member => member.outfit === entry.speaker) ? 'Recruited' : 'Recruitment'
  if (entry.kind === 'General') return generalPhase(save, book, entry.lead!) ?? 'Rival General'
  return entry.quests.every(id => complete.has(id)) ? 'Returned' : 'Return pending'
}

export function campaignQuestAccess(quest: CampaignQuest, book: CampaignBook, save: Save, port: string | undefined,
  complete: ReadonlySet<string>) {
  const care = isCareSession(book, quest.id)
  const venue = care ? careVenue(book, save, quest.id) : quest.port
  const destination = book.supply?.ports.find(entry => entry.id === venue)
  const done = complete.has(quest.id)
  const clear = !save.mission && !save.campaignDay.pending && !save.pairScene
  const met = (!quest.after || complete.has(quest.after)) && !quest.requires?.some(id => !complete.has(id))
    && (!quest.requiresAny || quest.requiresAny.some(id => complete.has(id)))
  const check = clear && !done && met && (!care || !careLeadAway(save, book, quest.id))
  const ready = check && (!venue || venue === port) && questAvailable(save, book, quest, port)
  const remote = check && !ready && !!destination && !!port && port !== destination.id && !save.expedition
    && questAvailable(save, book, quest, destination.id)
  const via = remote && book.supply
    ? nextCampaignStop(book.supply, port!, destination.id, shipCapabilities(save.ship), save.story.flags) : null
  const travels = !!via
  const nextPort = book.supply?.ports.find(entry => entry.id === via)
  return { done, ready, destination, travels, nextPort, remote,
    state: done ? 'Completed' as const : ready ? 'Ready' as const : travels ? 'Travel' as const : 'Locked' as const }
}

export function describeCampaignQuest(quest: CampaignQuest, book: CampaignBook, save: Save, port: string | undefined,
  complete: ReadonlySet<string>, navigation: CampaignNavigation, access = campaignQuestAccess(quest, book, save, port, complete)) {
  const byTitle = (id: string) => navigation.quests.get(id)?.title
  let reason: string | undefined
  if (access.state === 'Locked') {
    const required = [quest.after, ...quest.requires ?? []].find(id => id && !complete.has(id))
    const branch = quest.requiresAny?.some(id => complete.has(id)) ? [] : quest.requiresAny?.flatMap(id => byTitle(id) ?? [])
    const duo = expeditionForQuest(book, quest.id, save.expedition?.duo)
    reason = !access.done && (save.mission || save.campaignDay.pending || save.pairScene) ? 'Finish the current activity'
      : access.remote ? 'Check passage to ' + access.destination?.name + ' in Navigation'
      : required ? 'Finish ' + (byTitle(required) ?? 'the prior chapter') : branch?.length ? 'Complete one of the required operations'
        : expeditionQuestBlock(save, book, quest.id, duo, row => complete.has(row.id))
          ?? (careLeadAway(save, book, quest.id) ? 'Recall the lead Uma for rehabilitation' : undefined)
          ?? personalMissionBlock(save, book, quest) ?? 'Continue the campaign to unlock this'
  }
  return { ...access, reason }
}


/** Continue the current personal route or expedition before considering other chapters it unlocked. */
export function nextStoryChapter(quest: CampaignQuest, book: CampaignBook, save: Save, port: string | undefined,
  complete: ReadonlySet<string>, navigation: CampaignNavigation) {
  const duo = expeditionForQuest(book, quest.id, save.expedition?.duo)
  if (save.expedition && duo?.id === save.expedition.duo) return expeditionPlan(save, book, complete)?.next

  const track = book.recruits?.find(row => row.story.includes(quest.id))?.story
  const index = track?.indexOf(quest.id) ?? -1
  if (track && index >= 0) {
    const next = track.slice(index + 1).find(id => !complete.has(id))
    if (next) return navigation.quests.get(next)
  }

  const signOns = new Set(book.recruits?.map(row => row.signOn))
  const invitations = new Set(book.allies?.map(row => row.pairConsent))
  const following = book.quests.filter(row => !complete.has(row.id) && !signOns.has(row.id) && !invitations.has(row.id)
    && [row.after, ...row.requires ?? [], ...row.requiresAny ?? []].includes(quest.id))
  return following.find(row => {
    const access = campaignQuestAccess(row, book, save, port, complete)
    return access.ready || access.travels
  }) ?? following[0]
}
