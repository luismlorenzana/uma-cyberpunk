import { CAPITAL_SQUAD_SIZE, EXPEDITION_RULES_VERSION, RULES_VERSION, parseMap, startBattle, type BattleInput, type BattleMap, type Objective, type Role, type UnitInput } from '@cyber/battle'
import { bestRig, rigStats, STAND_IN_BANDS } from '../crew/crew'
import { campaignArmor, campaignLevel } from '../campaign-progression'
import { BACK_ROLE, loadoutOf, PARTS_BY_ID, RIG_SLOTS, SLOT_KIND, type Rig } from '../crew/parts'
import { editionBosses, editionFormation, type EditionCatalog, type EditionChapterPlan, type EditionParty, type EditionScenario, type EditionSeat } from './edition'
import type { Mission } from './types'
import { editionOwnsRig, type EditionWorkshop } from './edition-workshop'

export const editionObjectiveKinds = {
  'defeat-all': 'defeatAll', 'defeat-leader': 'defeatLeader', 'free-leader': 'freeLeader',
  reach: 'reach', hold: 'hold', escort: 'escort', hack: 'hack',
} satisfies Record<Mission['objective']['kind'], Objective['kind']>

function provisionalMap(mission: Mission): BattleMap {
  return {
    schemaVersion: 1, id: 'edition-preview', width: 9, depth: 8,
    heights: Array.from({ length: 8 }, () => '000000000'),
    tiles: ['.........', '.........', '...c.c...', '..#...#..', '.........', '...c.c...', '.........', '.........'],
    spawns: { squad: [[2, 6], [3, 6], [4, 6], [5, 6], [6, 6]], enemy: [[4, 1], [2, 2], [6, 2], [3, 1], [5, 1], [1, 1], [7, 1], [8, 1]] },
    ...(mission.objective.kind === 'hack' ? { props: [{ kind: 'terminal', id: 'terminal', tile: [4, 2], does: { lights: true } }] } : {}),
  }
}

export function provisionalEditionScenario(mission: Mission): EditionScenario {
  const map = provisionalMap(mission)
  const kind = editionObjectiveKinds[mission.objective.kind]
  let objective: Objective
  switch (kind) {
    case 'hold': objective = { kind, rounds: 2 }; break
    case 'reach': objective = { kind, tile: [4, 0] }; break
    case 'escort': objective = { kind, unit: 'ally-0', tile: [4, 0] }; break
    case 'hack': objective = { kind, count: 1 }; break
    default: objective = { kind }
  }
  return { map, objective, regulars: 2 }
}

function unit(side: UnitInput['side'], spawn: number, id: string, label: string, role: Role, ref: string): UnitInput {
  const bands = side === 'squad' ? STAND_IN_BANDS : { ...STAND_IN_BANDS, speed: 2 as const, stamina: 2 as const, wit: 2 as const }
  return {
    id, side, spawn, label, facing: side === 'squad' ? 'N' : 'S', chargeCap: 3,
    bands, link: side === 'squad', loadout: loadoutOf(bestRig(role, STAND_IN_BANDS)),
    ref: { kind: 'standin', id: ref },
  }
}

/** Four squad seats plus the fifth seat on the same board, with no borrowed crew. */
export function editionBattle(catalog: EditionCatalog, party: EditionParty, mission: Mission, scenario = provisionalEditionScenario(mission)): BattleInput {
  return buildEditionBattle(catalog, party.seats, mission, scenario, party.number)
}

export interface EditionFittings {
  roles?: Readonly<Record<string, Role>>
  xp?: Readonly<Record<string, number>>
  rigs?: Readonly<Record<string, Rig>>
  workshop?: EditionWorkshop
  recovery?: Readonly<Record<string, number>>
}

export function editionRigProblem(role: Role, rig: Rig): string | null {
  for (const slot of RIG_SLOTS) {
    const id = rig?.[slot]
    if (id === null && ['leftHand', 'rightHand', 'coat'].includes(slot)) continue
    if (typeof id !== 'string' || PARTS_BY_ID.get(id)?.slot !== SLOT_KIND[slot]) return 'Choose a valid part for each required slot.'
  }
  const back = PARTS_BY_ID.get(rig.back!)
  if (back?.slot !== 'back' || BACK_ROLE[back.kind] !== role) return 'Choose a Back unit for this class.'
  const stats = rigStats(rig, STAND_IN_BANDS)
  if (!stats.weapons.length) return 'Equip at least one weapon.'
  return stats.problem
}

export function editionRig(role: Role, stored?: Rig, workshop?: EditionWorkshop): Rig {
  return stored && editionOwnsRig(stored, workshop) && !editionRigProblem(role, stored) ? stored : bestRig(role, STAND_IN_BANDS)
}

export function editionRigBands(recovering: number) {
  return recovering > 0 ? { ...STAND_IN_BANDS, stamina: 2 as const } : STAND_IN_BANDS
}

export const EDITION_LATE_ARMOR_FLOOR = 5

export function editionRigLoadout(rig: Rig, xp = 0, issuedReinforcement = false) {
  const { core, leftArm, rightArm, legs, ...rest } = loadoutOf(rig)
  const level = campaignLevel(xp, 1)
  const armor = campaignArmor(Math.max(level, issuedReinforcement ? EDITION_LATE_ARMOR_FLOOR : 1))
  if (!armor.core && !armor.arms && !armor.legs) return { ...rest, core, leftArm, rightArm, legs }
  return { ...rest, core: { ...core, hp: (core.hp ?? 0) + armor.core },
    leftArm: { ...leftArm, hp: (leftArm.hp ?? 0) + armor.arms },
    rightArm: { ...rightArm, hp: (rightArm.hp ?? 0) + armor.arms },
    legs: { ...legs, hp: (legs.hp ?? 0) + armor.legs } }
}

function buildEditionBattle(catalog: EditionCatalog, seats: EditionSeat[], mission: Mission, scenario: EditionScenario,
  party?: number, fittings?: EditionFittings, issuedReinforcement = false): BattleInput {
  const { objective, regulars, formation, civilian } = scenario
  if (objective.kind !== editionObjectiveKinds[mission.objective.kind]) throw new Error(`${mission.id}: scenario changes the mission objective`)
  const rulesVersion = seats.length > 5 ? EXPEDITION_RULES_VERSION : RULES_VERSION
  const map = parseMap(scenario.map, `edition scenario ${mission.id}`, rulesVersion)
  if (![5, CAPITAL_SQUAD_SIZE, 10].includes(seats.length) || map.spawns.squad.length !== seats.length || !Number.isSafeInteger(regulars) || regulars < 0 || regulars > 8) {
    throw new Error(`${mission.id}: board does not match its edition formation`)
  }
  if (formation && (formation.length !== regulars || formation.some(entry =>
    !['chorus', 'mute'].includes(entry.kind) || !['vanguard', 'striker', 'gunner', 'netrunner', 'medic'].includes(entry.role)))) {
    throw new Error(`${mission.id}: invalid rank-and-file formation`)
  }
  if ((objective.kind === 'freeLeader' && objective.collar === 'latch') !== !!civilian) {
    throw new Error(`${mission.id}: a latch rescue needs the registered civilian`)
  }
  const roles = seats.map(seat => fittings?.roles?.[seat.id] ?? seat.role)
  const issueDeck = objective.kind === 'hack' && !roles.includes('netrunner')
  const squad = seats.map((seat, i) => {
    const role = roles[i]!
    const issued = i === 0 && issueDeck
    const fighter = unit('squad', i, `ally-${i}`, seat.name, issued ? 'netrunner' : role, seat.id)
    if (issued) fighter.terminalOnly = true
    if (fittings?.recovery?.[seat.id]) fighter.bands = editionRigBands(fittings.recovery[seat.id]!)
    if (fittings?.xp || fittings?.rigs || issuedReinforcement) {
      const rig = editionRig(issued ? 'netrunner' : role, issued ? undefined : fittings?.rigs?.[seat.id], fittings?.workshop)
      fighter.loadout = editionRigLoadout(rig, fittings?.xp?.[seat.id] ?? 0, issuedReinforcement)
    }
    return fighter
  })
  const bosses = editionBosses(mission)
  const named = new Map(catalog.enemies.flatMap(enemy => enemy.slug ? [[enemy.slug, enemy] as const] : []))
  const finale = catalog.finaleOpponent
  if (new Set(bosses).size !== bosses.length || bosses.some(slug => !named.has(slug) && slug !== finale?.slug)) throw new Error(`${mission.id}: unknown or repeated named opponent`)
  const enemy = bosses.map((slug, i) => {
    const entry = named.get(slug)
    const role = entry?.rank === 'lieutenant' ? formation?.find(guard => guard.kind === 'chorus')?.role ?? 'vanguard' : 'vanguard'
    return unit('enemy', i, `opponent-${i}`, entry?.name ?? (finale?.slug === slug ? finale.name : 'Named opponent'), role, slug)
  })
  if (objective.kind === 'freeLeader') {
    enemy.push({ ...unit('enemy', enemy.length, 'collared', civilian?.label ?? 'Collared civilian', 'striker', civilian?.id ?? 'collared'),
      leader: true, hold: 'collar', ...(civilian ? { fixed: true } : {}) })
  }
  if (objective.kind === 'defeatLeader') {
    if (enemy.length > 1) throw new Error(`${mission.id}: defeat-leader needs one boss`)
    enemy[0] = { ...(enemy[0] ?? unit('enemy', 0, 'opponent-0', 'Lieutenant', 'vanguard', 'lieutenant')), leader: true }
  }
  const type = catalog.enemies.find(row => row.slug === bosses[0]) ?? catalog.enemies.find(row => scenario.people ? scenario.people === row.people : row.rank === 'lieutenant' && row.party === party)
  for (let i = 0; i < regulars; i++) {
    const entry = formation?.[i]
    const chorus = !!type && (entry ? entry.kind === 'chorus' : bosses.length > 0 || i > 0)
    enemy.push(unit('enemy', enemy.length, `guard-${i}`, chorus ? 'Chorus guard' : 'Mute',
      entry?.role ?? (i % 2 ? 'striker' : 'gunner'), chorus ? type.people : 'mute'))
  }
  if (enemy.length < 1 || enemy.length > map.spawns.enemy.length) throw new Error(`${mission.id}: board has the wrong number of opponent spawns`)
  return {
    rulesVersion, seed: `edition:${mission.id}`, map, objective, units: [...squad, ...enemy],
    ...(['reach', 'hold', 'hack', 'escort'].includes(objective.kind) ? { goalRequired: true } : {}),
  }
}

export function validateEditionOperation(catalog: EditionCatalog, plan: EditionChapterPlan, mission: Mission,
  scenario?: EditionScenario, pairId?: string, fittings?: EditionFittings) {
  if (!scenario && plan.act !== 'I') throw new Error(`${mission.id}: later operation requires its authored board`)
  const input = buildEditionBattle(catalog, editionFormation(catalog, plan, pairId), mission,
    scenario ?? provisionalEditionScenario(mission), plan.party, fittings, plan.act !== 'I' && plan.act !== 'prologue')
  try { startBattle(input) } catch (error) { throw new Error(`${plan.id}: ${error instanceof Error ? error.message : String(error)}`) }
  return input
}

export function validateEditionBattle(catalog: EditionCatalog, party: EditionParty, mission: Mission, scenario?: EditionScenario) {
  const input = editionBattle(catalog, party, mission, scenario)
  startBattle(input)
  return input
}
