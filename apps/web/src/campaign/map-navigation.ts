import { CAPABILITY_NAME, portProjectOpen, type CampaignBook, type CampaignQuest, type Save, type SupplyPort } from '@cyber/domain'
import { questAvailable, questComplete } from './quests'
import { stationJourney, stationRoute } from './station-travel'
import { systemName } from './player-labels'

const gateText: Record<string, string> = {
  'fa-finale-transit-ready': 'Meet Act IV readiness and choose a finale formation in Operations.',
  'fa-five-great-nodes-cut': 'Complete the five-node operation in Act IV.',
  'fa-lark-berth-open': 'Complete a crossing to Lark Anchorage.',
  'fa-return-to-play': 'Complete the homecoming to reopen civilian routes.',
}

export function mapPorts(book: CampaignBook) {
  const ports = book.supply?.ports ?? []
  const quests = new Map(book.quests.map(quest => [quest.id, quest]))
  const recruitment = new Map(book.recruits?.map(row => [row.outfit, row.signOn]))
  const groups = [...book.fourAct?.systems.values() ?? []].map(system => {
    const duos = [...book.fourAct!.duos.values()].filter(duo => duo.system === system.id)
    const ids = [system.capital?.operation, system.capital?.settlement, ...duos.flatMap(duo => [duo.local?.base, duo.local?.evidence])]
    for (const arc of book.fourAct!.arcs.values()) if (arc.system === system.id) ids.push(recruitment.get(arc.outfit))
    const landings = new Set(ids.map(id => id && quests.get(id)?.port))
    return { id: system.id, name: systemName(system.id), ports: ports.filter(port => landings.has(port.id)), capital: system.capital }
  })
  const known = new Set(groups.flatMap(group => group.ports.map(port => port.id)))
  return [...groups, { id: 'frontier', name: 'Frontier & return', ports: ports.filter(port => !known.has(port.id)), capital: undefined }]
}

export function portRoute(book: CampaignBook, save: Save, port: SupplyPort, from: string, fuel: number, drives: readonly string[]) {
  if (port.id === from) return { state: 'docked' as const, text: 'Docked' }
  const journey = stationJourney(save, book, port.id)
  const stop = journey?.stops[0]
  if (journey && stop) {
    if (stop.route.fuel > fuel) return { state: 'short' as const, text: 'Need ' + (stop.route.fuel - fuel) + ' fuel to depart', journey, stop }
    const summary = journey.fuel + ' fuel · ' + journey.watches + (journey.watches === 1 ? ' watch' : ' watches')
    return { state: 'open' as const, text: summary, journey, stop }
  }
  const network = book.supply
  const possible = network && stationRoute(network, from, port.id,
    network.routes.flatMap(route => route.needs ?? []), network.routes.flatMap(route => route.flag ?? []))
  const restriction = possible?.find(({ route }) => (route.flag && !save.story.flags.includes(route.flag))
    || (route.needs && !drives.includes(route.needs)))?.route
  const reason = restriction?.flag && !save.story.flags.includes(restriction.flag)
    ? gateText[restriction.flag] ?? 'Earn passage clearance through the campaign.'
    : restriction?.needs ? 'Requires ' + (CAPABILITY_NAME[restriction.needs] ?? 'a drive upgrade') + '.'
      : 'There is no charted route from this berth.'
  return { state: 'locked' as const, text: 'Route locked', reason }
}

export function portActivities(book: CampaignBook, save: Save, port: string) {
  const signOns = new Set(book.recruits?.map(row => row.signOn))
  const candidates = book.quests.filter(quest => quest.port === port)
  const recruits = candidates.filter(quest => signOns.has(quest.id) && questAvailable(save, book, quest, port)).length
  const activities = candidates.filter(quest => !signOns.has(quest.id))
  const ready = activities.filter(quest => questAvailable(save, book, quest, port))
  const projects = book.projects?.filter(project => portProjectOpen(book, save, project, port)) ?? []
  return { ready, recruits, projects, completed: activities.filter(quest => questComplete(save, quest, book)).length,
    pending: activities.length }
}

export function operationPlace(book: CampaignBook, quest: CampaignQuest): string | undefined {
  return book.scenes.get(quest.scene)?.place
}

export function mapPlaceName(id: string): string {
  return id.split('-').map(word => word[0]?.toUpperCase() + word.slice(1)).join(' ')
}
