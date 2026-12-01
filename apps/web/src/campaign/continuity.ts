import { emptyStory, firstStation, newMember, type CampaignBook, type Save, type StationState } from '@cyber/domain'

const remap = (ids: readonly string[], pairs: ReadonlyMap<string, string>) =>
  [...new Set(ids.flatMap(id => pairs.get(id) ?? []))].sort()

/** Apply the release's exact continuity map once before the new book can open an activity. */
export function applyCampaignContinuity(save: Save, book: CampaignBook): Save {
  const plan = book.continuity
  if (!plan || save.story.flags.includes(plan.marker)) return save
  const known = new Set(book.supply?.ports.map(({ id }) => id))
  const world = save.worlds.current
  const stock = save.campaignSupply
  const hasPort = (id: string) => known.has(id)
  const scenes = remap(save.story.seen, plan.scenes), missions = remap(save.worlds.missions, plan.missions)
  const flags = remap(save.story.flags, plan.flags)
  const returned = new Set([...book.fourAct?.duos.values() ?? []].flatMap(duo => duo.returns.flatMap(row => {
    const quest = book.quests.find(q => q.id === row.quest)
    return quest && scenes.includes(quest.scene) ? [row.heroine] : []
  })))
  const existing = save.crew.filter(member => plan.members.has(member.outfit)
    && (!member.heroine || book.allies?.some(row => row.member === member.outfit && row.heroine === member.heroine && flags.includes(row.release.flag))))
  const allowedCast = new Set<string | number>([...existing.map(member => member.outfit), ...returned])
  const crew = existing.map(member => {
    const date = book.dates?.find(row => row.companion === member.outfit)
    if (!date) return member
    const decision = date.milestones.find(row => row.rank === 8)
    const retainedPath = decision && scenes.includes(decision.scene)
    return retainedPath ? member : { ...member, bond: { ...newMember(member.outfit).bond, rank: member.bond.rank, rapport: member.bond.rapport } }
  })
  for (const member of crew) if (member.heroine) allowedCast.add(member.heroine)
  const stations = Object.fromEntries(Object.entries(save.commandCrew).filter(([, officer]) => allowedCast.has(officer.outfit)))
  const squads = save.squads.flatMap(squad => {
    const members = squad.members.filter(outfit => allowedCast.has(outfit))
    return members.length ? [{ ...squad, members, leader: members.includes(squad.leader) ? squad.leader : members[0]! }] : []
  })
  let station: StationState | undefined = save.station
  if (station && book.supply) {
    const anchor = hasPort(station.anchor) ? station.anchor : book.supply.start
    station = { ...firstStation(save.campaignDay.day, anchor), absoluteWatch: station.absoluteWatch,
      rooms: station.rooms, off: station.off, shifts: station.shifts, reserves: station.reserves, integrity: station.integrity,
      autoStaff: station.autoStaff, automaticRations: station.automaticRations, rationShortfall: station.rationShortfall,
      preferredCabins: Object.fromEntries(Object.entries(station.preferredCabins ?? {}).filter(([id]) => allowedCast.has(id) || allowedCast.has(Number(id)))),
      lieutenantResidents: (station.lieutenantResidents ?? []).filter(id => returned.has(id)),
      deliveries: station.deliveries?.filter(delivery => hasPort(delivery.from)) }
  }
  const permit = (id: string) => book.story.worlds[id] !== undefined
  const contacts = (id: string) => id.split('-').every(part => allowedCast.has(Number(part)))
  return { ...save, crew, station, commandCrew: stations, squads,
    story: { ...emptyStory(), seen: scenes, flags: [...flags, plan.marker].sort(),
      files: Object.fromEntries(Object.entries(save.story.files).filter(([id, rows]) => book.story.files[id] && rows.every(index => index < book.story.files[id]!.lines.length))) },
    worlds: { current: world && permit(world) ? world : null, missions,
      known: Object.fromEntries(Object.entries(save.worlds.known).filter(([id]) => permit(id))) },
    mission: null, expedition: null, finaleProgress: undefined, pairScene: null, fleet: undefined, salvage: undefined,
    campaignDay: { ...save.campaignDay, pending: null },
    campaignSupply: stock && hasPort(stock.port) ? stock : null,
    cabinVisits: {}, expeditionXp: Object.fromEntries(Object.entries(save.expeditionXp ?? {}).filter(([id]) => returned.has(id))),
    combatTraining: Object.fromEntries(Object.entries(save.combatTraining ?? {}).filter(([id]) => allowedCast.has(id) || allowedCast.has(Number(id)))),
    inbox: save.inbox.filter(outfit => allowedCast.has(outfit)),
    dutyPresets: save.dutyPresets.map(preset => ({ ...preset, posts: Object.fromEntries(Object.entries(preset.posts).filter(([id]) => allowedCast.has(Number(id)))) })),
    partners: save.partners.filter(pair => allowedCast.has(pair.a) && allowedCast.has(pair.b)),
    camaraderie: Object.fromEntries(Object.entries(save.camaraderie).filter(([id]) => contacts(id))),
    operations: save.operations.filter(run => squads.some(squad => squad.id === run.squad) &&
      Object.values(book.story.worlds).some(world => world.operations?.some(operation => operation.id === run.id))),
    campaignProjects: Object.fromEntries(Object.entries(save.campaignProjects).filter(([id]) => book.projects?.some(project => project.id === id))) }
}
