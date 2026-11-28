import { capacityOf, loadOf, type Bands } from '@cyber/battle'
import {
  CAMPAIGN_WORKSHOP_ALLOY_MAX, awayMembers, canTakeOrdinaryAssignment, observeManagement, campaignSupport, developedPort, issuedCampaignRig, loadoutOf, loadShipment, PARTS_BY_ID, rigProblem, startSupply,
  type CampaignBook, type Rig, type Save,
} from '@cyber/domain'
import { SCENARIOS } from '../mission/battleInput'
import { questComplete } from './quests'
import { salvageRecipes, salvageSite } from './salvage'
import { stationOf } from './watch'

export function workshopAt(save: Save, book: CampaignBook) {
  const { workshop, supply } = book
  if (!supply || save.mission || save.expedition || save.campaignDay.pending || save.pairScene) return null
  const invitation = book.quests.find(({ id }) => id === workshop?.after)
  const cargo = save.campaignSupply ?? startSupply(supply)
  const port = supply.ports.find(({ id }) => id === cargo.port)
  const legacy = workshop && invitation && questComplete(save, invitation, book) && cargo.port === workshop.port ? workshop : undefined
  const site = salvageSite(save, book)
  if (!port || !legacy && !site?.docked && !site?.base) return null
  const recipes = [...legacy?.recipes ?? [], ...salvageRecipes.filter(recipe => !!save.salvage?.clears[recipe.contract]
    || save.campaignGear.parts.includes(recipe.part))]
  return { recipes, cargo, port: developedPort(book, save, port), legacy: !!legacy }
}

export function workshopBlock(save: Save, book: CampaignBook): { reason: string; destination?: string; ground?: boolean } {
  if (save.expedition) return { reason: 'Park or complete the expedition to use the Workshop.' }
  if (save.mission || save.campaignDay.pending || save.pairScene) return { reason: 'Finish the current activity to use the Workshop.' }
  const stock = save.campaignSupply ?? (book.supply && startSupply(book.supply))
  const anchor = stationOf(save, book).anchor
  const destination = stock && [anchor, book.workshop?.port].find(port => port && port !== stock.port
    && workshopAt({ ...save, campaignSupply: { ...stock, port } }, book))
  if (destination) {
    const name = destination === anchor ? 'Homestretch' : book.supply?.ports.find(port => port.id === destination)?.name
    return { reason: name ? 'Dock at ' + name + ' to use the Workshop.' : 'Dock at an open Workshop.', destination }
  }
  if (book.fourAct && !save.worlds.missions.some(id => book.ground.has(id))) {
    return { reason: 'Win a campaign ground battle to unlock salvage and its Workshop recipes.', ground: true }
  }
  return { reason: 'Dock at Homestretch or an operating liberation base.' }
}

export function sendWorkshopAlloy(save: Save, book: CampaignBook): Save {
  const at = workshopAt(save, book)
  const shipment = at?.legacy && loadShipment(at.cargo, at.port, 'alloy')
  if (!shipment || save.campaignGear.alloy + shipment.alloy > CAMPAIGN_WORKSHOP_ALLOY_MAX) return save
  return observeManagement(save, { ...save, campaignSupply: shipment.supply, campaignGear: { ...save.campaignGear, alloy: save.campaignGear.alloy + shipment.alloy } })
}

export function craftCampaignPart(save: Save, book: CampaignBook, part: string): Save {
  const recipe = workshopAt(save, book)?.recipes.find((entry) => entry.part === part)
  const gear = save.campaignGear
  if (!recipe || gear.parts.includes(part) || gear.alloy < recipe.alloy) return save
  return observeManagement(save, { ...save, campaignGear: { alloy: gear.alloy - recipe.alloy, parts: [...gear.parts, part] } })
}

export function rigFits(rig: Rig, bands: Bands): boolean {
  if (rigProblem(rig)) return false
  const loadout = loadoutOf(rig)
  return loadOf(loadout) <= capacityOf({ loadout, bands })
}

export function fittedGroundRig(rig: Rig | null | undefined, scenario: string, expansion?: string): Rig | null {
  const lead = SCENARIOS[scenario]?.input.units.find(({ side }) => side === 'squad')
  if (!rig || !lead) return null
  const fitted = expansion ? { ...rig, back: expansion } : rig
  return rigFits(fitted, lead.bands) ? fitted : null
}

export function fittedSummary(rig: Rig): string {
  return [rig.rightHand, rig.leftArm, rig.rightArm === rig.leftArm ? null : rig.rightArm, rig.back]
    .flatMap((part) => part ? [PARTS_BY_ID.get(part)!.name] : []).join(' · ')
}

function supportsWorkshopMissions(book: CampaignBook, rig: Rig): boolean {
  return !!book.workshop?.missions.every((id) => {
    const mission = Object.values(book.story.chapters).flatMap(({ missions }) => missions).find((entry) => entry.id === id)
    const ground = book.ground.get(id)
    const scenarios = [mission?.scenario, ground?.alternate?.scenario].filter((entry): entry is string => !!entry)
    return scenarios.length > 0 && scenarios.every((id) => fittedGroundRig(rig, id, ground?.expansion) !== null)
  })
}

function partFitting(save: Save, book: CampaignBook, outfit: number, part: string, equip: boolean) {
  const member = save.crew.find(entry => entry.outfit === outfit)
  if (!member || !canTakeOrdinaryAssignment(member) || campaignSupport(book, save).ashore.has(outfit)
    || awayMembers(save.operations, save.squads).includes(outfit)) return 'Choose a crew member available to equip.'
  const recipe = workshopAt(save, book)?.recipes.find(entry => entry.part === part)
  if (!recipe || !save.campaignGear.parts.includes(part)) return 'Build this part at an open Workshop first.'
  const issued = issuedCampaignRig()
  const rig = member.rig ?? issued
  if ((rig[recipe.slot] === part) === equip) return equip ? 'Part already fitted.' : 'Part already removed.'
  if (equip && save.crew.some(entry => entry.outfit !== outfit && entry.rig && Object.values(entry.rig).includes(part))) return 'Remove this part from its current rig first.'
  const next = { ...rig, [recipe.slot]: equip ? part : issued[recipe.slot] }
  const invalid = rigProblem(next)
  if (invalid) return invalid
  const fits = salvageRecipes.some(entry => entry.part === part)
    ? rigFits(next, { speed: 3, stamina: 3, power: 3, guts: 3, wit: 3 })
    : supportsWorkshopMissions(book, next)
  return fits ? { member, next } : 'This fitting exceeds the rig’s permitted Load or mission limits.'
}

export function partFittingBlock(save: Save, book: CampaignBook, outfit: number, part: string, equip: boolean): string | undefined {
  const result = partFitting(save, book, outfit, part, equip)
  if (typeof result === 'string') return result
}

export function fitCampaignPart(save: Save, book: CampaignBook, outfit: number, part: string, equip: boolean): Save {
  const result = partFitting(save, book, outfit, part, equip)
  if (typeof result === 'string') return save
  return observeManagement(save, { ...save, crew: save.crew.map(entry => entry === result.member ? { ...entry, rig: result.next } : entry) })
}
