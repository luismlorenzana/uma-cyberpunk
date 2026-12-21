import { awayMembers, campaignSupport, crewSpeaker, type CampaignBook, type Save } from '@cyber/domain'
import { nameOf } from '../story/runner'
import { stationOf, stationPresent, voyageCrew } from './watch'

export function rankedSocialPeople(save: Save, book: CampaignBook, port?: string) {
  const station = stationOf(save, book)
  const duty = new Set(Object.values(save.commandCrew).map(row => row.outfit))
  const away = new Set([...awayMembers(save.operations, save.squads), ...save.mission?.squad ?? []])
  const voyage = voyageCrew(save)
  const excludes = (member: Save['crew'][number]) => duty.has(member.outfit) || away.has(member.outfit) || voyage.has(crewSpeaker(member))
  const person = (member: Save['crew'][number]) => {
    const speaker = crewSpeaker(member)
    return { id: String(member.outfit), artActorId: String(speaker), name: nameOf(book.story, speaker) }
  }
  const aboard = stationPresent(save, book)
  if (!port) return aboard.filter(member => !excludes(member)).map(person)
  const current = save.campaignSupply?.port ?? book.supply?.start
  if (port !== current) return []
  const arrived = port === station.anchor ? aboard : save.crew.filter(member => station.travellers?.includes(member.outfit))
  const home = campaignSupport(book, save).ashore
  const local = new Set(book.sectors?.filter(sector => sector.port === port && home.has(sector.officer)).map(sector => sector.officer))
  return [...new Map([...arrived, ...save.crew.filter(member => local.has(member.outfit))].filter(member => !excludes(member))
    .map(member => [member.outfit, person(member)])).values()]
}
