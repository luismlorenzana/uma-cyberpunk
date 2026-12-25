import { newMember, newSave, parseCampaignBook, parseSave, resumeCommand, STAND_IN_FILES,
  type CampaignBook, type CampaignSupply, type CommandAction, type CommandEncounter, type FixedDuo, type Save } from '@cyber/domain'
import { describe, expect, it } from 'vitest'
import { retry } from '../mission/director'
import { bridgeCrew, missionAshore } from './call-up'
import { assignOfficer, drillOfficer, issueCommand, launchCommand, settleCommand } from './command'
import { finaleBridgeAllies } from './cy90'
import { freezeCommandCast } from './cinematics'

const encounter: CommandEncounter = {
  id: 'relay-convoy', cost: { fuel: 1, provisions: 2 }, transport: 6, enemy: 15,
  threats: [{ section: 'fore', power: 5, fighters: 2 }, { section: 'aft', power: 8, fighters: 3 },
    { section: 'fore', power: 8, fighters: 4 }, { section: 'aft', power: 9, fighters: 1 }],
  calls: { evade: 'Turning', brace: 'Shielding', fire: 'Firing', intercept: 'Intercepting', strike: 'Striking', reroute: 'Rerouting' },
}
const stock: CampaignSupply = { port: 'relay', stores: {}, fuel: 6, provisions: 4, shortfall: 0, reliefDay: null }
const outf = 9000701

const ready = (): Save => ({ ...newSave('captain', '2026-11-17T19:00:00Z'), crew: [newMember(outf)], campaignSupply: stock,
  mission: { chapter: 'relay', id: encounter.id, step: 'deploy', squad: [outf], battle: null, won: null } })

describe('campaign ship command', () => {
  it('keeps a released Ally’s board identity in a frozen command and its save replay', () => {
    const aboard = { ...ready(), crew: [{ ...newMember(outf), heroine: 'soul-00000000-0000-4000-8000-000000000052' }] }
    const assigned = assignOfficer(aboard, 'pilot', outf)
    const speaker = { speaker: 'soul-00000000-0000-4000-8000-000000000052', name: 'Tess Vale' }
    const deployed = launchCommand(assigned, stock, encounter, { ashore: new Set(), relay: 0,
      cast: { crew: {}, objective: 'Shuttle', present: [speaker] } })
    const restored = parseSave(JSON.parse(JSON.stringify(deployed)))
    expect(restored.crew[0]?.heroine).toBe(speaker.speaker)
    const run = resumeCommand(restored.mission?.battle?.input, [])
    expect(run?.input.presentation?.crew.pilot).toEqual(speaker)
  })

  it('excludes a restricted adviser from a stale station assignment and frozen command cast', () => {
    const assigned = assignOfficer(ready(), 'pilot', outf)
    const guest = { ...newMember(outf), heroine: 'adviser', expeditionOnly: true as const }
    const stale = parseSave({ ...assigned, crew: [guest] })
    expect(assignOfficer(stale, 'gunnery', outf)).toBe(stale)
    expect(drillOfficer(stale, 'pilot')).toBe(stale)
    const battle = launchCommand(stale, stock, encounter)
    expect(battle.mission?.squad).toEqual([])
    const run = resumeCommand(battle.mission?.battle?.input, [])
    expect(run?.input.presentation?.present).toEqual([])
    expect(run?.input.presentation?.crew.pilot).toBeUndefined()
    expect(run?.input.officers.pilot).toBe(0)
  })

  it('credits the finale escort bridge and keeps its passengers off stale bridge assignments', () => {
    const base = parseCampaignBook({ ...STAND_IN_FILES, 'campaign.json': { schemaVersion: 1, draft: true,
      opening: 'opening', quests: [{ id: 'opening', title: 'First Watch', scene: 'sw1-ch1-s1' }], art: [], assets: [] } })
    const escort = outf + 1
    const duo: FixedDuo = { id: 'finale-duo', system: 'relay', umas: [outf, outf + 2], returns: [],
      expedition: { ship: 'finale-cutter', members: [{ role: 'uma', outfit: outf }] } }
    const book: CampaignBook = { ...base, fourActFinale: { hushApproach: encounter.id } as NonNullable<CampaignBook['fourActFinale']>,
      fourAct: { schemaVersion: 1, systems: new Map(), arcs: new Map(), duos: new Map([[duo.id, duo]]), personalQuestOwners: new Map() } }
    const crew = [newMember(outf), newMember(escort)]
    const assigned = assignOfficer(assignOfficer({ ...ready(), crew, campaignCurve: 1,
      finaleProgress: { duo: duo.id, releases: [] } }, 'pilot', outf), 'gunnery', escort)
    const ashore = missionAshore(book, assigned)
    expect(ashore).toEqual(new Set([outf]))
    let flown = launchCommand(assigned, stock, encounter, { ashore, relay: 0 })
    const cast = resumeCommand(flown.mission?.battle?.input, [])?.input.presentation
    expect(cast?.crew.pilot).toBeUndefined()
    expect(cast?.crew.gunnery?.speaker).toBe(escort)
    expect(cast?.present.map(actor => actor.speaker)).toEqual([escort])
    for (let turn = 0; turn < 3; turn++) flown = issueCommand(flown, encounter.id, turn, { order: 'fire', shields: 0, guns: 3, fighters: 0 })
    expect(flown.mission?.won).toBe(true)
    expect(settleCommand(flown, encounter.id, { book, act: 4 }).crew.map(member => member.xp)).toEqual([0, 100])
  })

  it('admits only a cleared available General on a temporary finale bridge assignment', () => {
    const base = parseCampaignBook({ ...STAND_IN_FILES, 'campaign.json': { schemaVersion: 1, draft: true,
      opening: 'opening', quests: [{ id: 'opening', title: 'First Watch', scene: 'sw1-ch1-s1' }], art: [], assets: [] } })
    const general = outf + 3, guest = outf + 4
    const clearance = { id: 'clearance', title: 'Clearance', scene: 'approved-clearance' }
    const arc = { outfit: outf, general: 'general', system: 'relay', home: { world: 'relay', place: 'bridge' }, lieutenants: [],
      rehabilitation: { sessions: [], release: 'release', quarters: 'quarters', clearance: clearance.id } }
    const book = { ...base, quests: [...base.quests, clearance],
      allies: [{ heroine: 'general', member: general, partner: outf }] as CampaignBook['allies'],
      fourAct: { schemaVersion: 1 as const, systems: new Map(), arcs: new Map([[outf, arc]]), duos: new Map(), personalQuestOwners: new Map() } }
    const initial = assignOfficer(ready(), 'gunnery', outf)
    const invited = { ...initial, crew: [...initial.crew, { ...newMember(general), heroine: 'general', expeditionOnly: true as const },
      { ...newMember(guest), heroine: 'guest', expeditionOnly: true as const }] }
    expect(finaleBridgeAllies(invited, book).size).toBe(0)
    const cleared = { ...invited, story: { ...invited.story, seen: [clearance.scene] } }
    const allowed = finaleBridgeAllies(cleared, book)
    expect([...allowed]).toEqual([general])
    expect(bridgeCrew(cleared, new Set([general]), allowed).map(member => member.outfit)).toEqual([outf])
    expect(assignOfficer(cleared, 'gunnery', guest, new Set(), allowed)).toBe(cleared)
    expect(assignOfficer(cleared, 'gunnery', general)).toBe(cleared)
    const assigned = parseSave(JSON.parse(JSON.stringify(assignOfficer(cleared, 'gunnery', general, new Set(), allowed))))
    expect(assigned.commandCrew).toEqual(initial.commandCrew)
    expect(assigned.mission?.callUp?.stations?.gunnery).toBe(general)
    const launched = launchCommand(assigned, stock, encounter, { relay: 0, ashore: new Set(), clearedAllies: allowed,
      cast: freezeCommandCast(assigned, book, encounter.id, 'Shuttle', allowed) })
    const cast = resumeCommand(launched.mission?.battle?.input, [])?.input.presentation
    expect(cast?.crew.gunnery?.speaker).toBe('general')
    expect(cast?.present.map(row => row.speaker)).toEqual([outf, 'general'])
  })

  it('freezes assigned skills and charges launch only once', () => {
    const assigned = assignOfficer(ready(), 'gunnery', outf)
    const trained = drillOfficer(assigned, 'gunnery')
    expect(drillOfficer(trained, 'gunnery')).toBe(trained)
    const loaded = parseSave(JSON.parse(JSON.stringify(trained)))
    const battle = launchCommand(loaded, stock, encounter)
    expect(battle.campaignSupply).toMatchObject({ fuel: 5, provisions: 2 })
    expect(battle.mission?.battle?.input).toMatchObject({ officers: { gunnery: 1, pilot: 0, shields: 0, engineering: 0 } })
    expect(launchCommand(battle, stock, encounter)).toBe(battle)
    const short = { ...stock, fuel: 0 }
    expect(launchCommand(loaded, short, encounter)).toBe(loaded)
  })

  it('loses unprotected, retries for free, resumes and wins with focused fire', () => {
    let save = launchCommand(assignOfficer(ready(), 'pilot', outf), stock, encounter)
    const evade: CommandAction = { order: 'evade', shields: 1, guns: 1, fighters: 1 }
    const fire: CommandAction = { order: 'fire', shields: 0, guns: 3, fighters: 0 }
    for (let turn = 0; turn < 3; turn++) save = issueCommand(save, encounter.id, turn, evade)
    expect(save.mission?.won).toBe(false)
    expect(settleCommand(save, encounter.id, { requiredLead: outf })).toBe(save)
    save = retry(save)
    const first = issueCommand(save, encounter.id, 0, fire)
    expect(issueCommand(first, encounter.id, 0, fire)).toBe(first)
    save = parseSave(JSON.parse(JSON.stringify(first)))
    const replay = resumeCommand(save.mission?.battle?.input, save.mission!.battle!.actions)
    expect(replay?.state).toMatchObject({ turn: 1, enemy: 10, transport: 4 })
    save = issueCommand(issueCommand(save, encounter.id, 1, fire), encounter.id, 2, fire)
    expect(save.mission?.won).toBe(true)
    expect(save.campaignSupply).toMatchObject({ fuel: 5, provisions: 2 })
    const cleared = settleCommand(save, encounter.id)
    expect(cleared.worlds.missions).toEqual([encounter.id])
    expect(cleared.mission).toBeNull()
    expect(settleCommand(cleared, encounter.id)).toBe(cleared)
    const awaitingDebrief = { ...save, crew: [...save.crew, newMember(outf + 1)] }
    const credited = settleCommand(awaitingDebrief, encounter.id, { requiredLead: outf })
    expect(parseSave(credited).crew.map(member => member.xp)).toEqual([50, 0])
    const restoredResult = { ...credited, mission: awaitingDebrief.mission }
    expect(settleCommand(restoredResult, encounter.id, { requiredLead: outf }).crew).toEqual(credited.crew)
  })

  it('rejects power overdrafts and applies fighter and engineering orders', () => {
    const save = launchCommand(ready(), stock, encounter)
    expect(issueCommand(save, encounter.id, 0, { order: 'fire', shields: 1, guns: 2, fighters: 1 })).toBe(save)
    const blocked = issueCommand(save, encounter.id, 0, { order: 'intercept', shields: 1, guns: 1, fighters: 1 })
    const rerouted = issueCommand(blocked, encounter.id, 1, { order: 'reroute', shields: 2, guns: 0, fighters: 1 })
    const first = resumeCommand(blocked.mission!.battle!.input, blocked.mission!.battle!.actions)
    const second = resumeCommand(rerouted.mission!.battle!.input, rerouted.mission!.battle!.actions)
    expect(first?.state.last?.intercepted).toBe(2)
    expect(second?.state.power).toBe(4)
  })
})
