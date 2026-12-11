import { RULES_VERSION, parseMap, startBattle, type BattleInput, type BattleMap, type Objective, type Role, type UnitInput } from '@cyber/battle'
import { bestRig, STAND_IN_BANDS } from '../crew/crew'
import { loadoutOf } from '../crew/parts'
import { editionBosses, type EditionCatalog, type EditionParty, type EditionScenario } from './edition'
import type { Mission } from './types'

const objectiveKinds = {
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
  const kind = objectiveKinds[mission.objective.kind]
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
  const { objective, regulars, formation, civilian } = scenario
  if (objective.kind !== objectiveKinds[mission.objective.kind]) throw new Error(`${mission.id}: scenario changes the mission objective`)
  const map = parseMap(scenario.map, `edition scenario ${mission.id}`, RULES_VERSION)
  if (map.spawns.squad.length !== 5 || !Number.isSafeInteger(regulars) || regulars < 0 || regulars > 8) {
    throw new Error(`${mission.id}: expected five deployment tiles and zero to eight rank-and-file opponents`)
  }
  if (formation && (formation.length !== regulars || formation.some(entry =>
    !['chorus', 'mute'].includes(entry.kind) || !['vanguard', 'striker', 'gunner', 'netrunner', 'medic'].includes(entry.role)))) {
    throw new Error(`${mission.id}: invalid rank-and-file formation`)
  }
  if ((objective.kind === 'freeLeader' && objective.collar === 'latch') !== !!civilian) {
    throw new Error(`${mission.id}: a latch rescue needs the registered civilian`)
  }
  const squad = party.seats.map((seat, i) => unit('squad', i, `ally-${i}`, seat.name, seat.role, seat.id))
  const bosses = editionBosses(mission)
  const named = new Map(catalog.enemies.flatMap(enemy => enemy.slug ? [[enemy.slug, enemy] as const] : []))
  if (new Set(bosses).size !== bosses.length || bosses.some(slug => !named.has(slug))) throw new Error(`${mission.id}: unknown or repeated named opponent`)
  const enemy = bosses.map((slug, i) => {
    const entry = named.get(slug)!
    const role = entry.rank === 'lieutenant' ? formation?.find(guard => guard.kind === 'chorus')?.role ?? 'vanguard' : 'vanguard'
    return unit('enemy', i, `opponent-${i}`, entry.name ?? 'Named opponent', role, slug)
  })
  if (objective.kind === 'freeLeader') {
    enemy.push({ ...unit('enemy', enemy.length, 'collared', civilian?.label ?? 'Collared civilian', 'striker', civilian?.id ?? 'collared'),
      leader: true, hold: 'collar', ...(civilian ? { fixed: true } : {}) })
  }
  if (objective.kind === 'defeatLeader') {
    if (enemy.length > 1) throw new Error(`${mission.id}: defeat-leader needs one boss`)
    enemy[0] = { ...(enemy[0] ?? unit('enemy', 0, 'opponent-0', 'Lieutenant', 'vanguard', 'lieutenant')), leader: true }
  }
  const type = catalog.enemies.find(row => row.slug === bosses[0]) ?? catalog.enemies.find(row => row.rank === 'lieutenant' && row.party === party.number)
  for (let i = 0; i < regulars; i++) {
    const entry = formation?.[i]
    const chorus = !!type && (entry ? entry.kind === 'chorus' : bosses.length > 0 || i > 0)
    enemy.push(unit('enemy', enemy.length, `guard-${i}`, chorus ? 'Chorus guard' : 'Mute',
      entry?.role ?? (i % 2 ? 'striker' : 'gunner'), chorus ? type.people : 'mute'))
  }
  if (enemy.length < 1 || enemy.length > map.spawns.enemy.length) throw new Error(`${mission.id}: board has the wrong number of opponent spawns`)
  return {
    rulesVersion: RULES_VERSION, seed: `edition:${mission.id}`, map, objective, units: [...squad, ...enemy],
    ...(['reach', 'hold', 'hack', 'escort'].includes(objective.kind) ? { goalRequired: true } : {}),
  }
}

export function validateEditionBattle(catalog: EditionCatalog, party: EditionParty, mission: Mission, scenario?: EditionScenario) {
  const input = editionBattle(catalog, party, mission, scenario)
  startBattle(input)
  return input
}
