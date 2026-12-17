import type { BattleMap, Objective, Role, Tile } from '../../packages/battle/src/index'
import { editionBosses, type EditionCatalog, type EditionChapterPlan, type EditionScenario, type Mission } from '../../packages/domain/src/index'
import { editionGuardProfile } from './edition-wave-one'

type Ground = 'quay' | 'terrace' | 'yard' | 'rail' | 'junction' | 'chamber'
type System = keyof typeof sites
type Location = { ground: Ground; axis: number; covers: [number, number]; focus: Tile }
const location = (ground: Ground, axis: number, covers: [number, number], focus: Tile): Location => ({ ground, axis, covers, focus })

// Each court has its capital, then separate landing and engagement positions for its five pairs.
// Board geometry stands in for the actual approach, barriers, and protected point described in the operation brief.
const sites = {
  arclight: {
    capital: location('quay', 3, [2, 9], [7, 2]), node: location('junction', 5, [2, 8], [7, 4]),
    routes: [
      [location('quay', 5, [1, 9], [5, 5]), location('yard', 4, [3, 8], [6, 2])],
      [location('chamber', 4, [2, 8], [4, 5]), location('junction', 6, [2, 9], [7, 2])],
      [location('rail', 3, [1, 8], [3, 5]), location('terrace', 2, [4, 9], [8, 2])],
      [location('chamber', 6, [3, 8], [5, 5]), location('junction', 5, [2, 9], [7, 3])],
      [location('quay', 6, [2, 8], [7, 5]), location('chamber', 5, [2, 8], [5, 2])],
    ],
    rescues: ['Lockkeepers’ release', 'Return clerk'],
  },
  cindervale: {
    capital: location('yard', 5, [3, 8], [5, 2]), node: location('rail', 4, [2, 7], [5, 4]),
    routes: [
      [location('quay', 7, [3, 8], [7, 4]), location('junction', 4, [3, 7], [6, 2])],
      [location('yard', 4, [2, 9], [4, 5]), location('terrace', 6, [3, 8], [7, 2])],
      [location('quay', 4, [3, 9], [5, 5]), location('rail', 5, [1, 8], [7, 3])],
      [location('rail', 7, [2, 9], [6, 5]), location('yard', 6, [2, 8], [8, 2])],
      [location('chamber', 3, [1, 8], [4, 5]), location('yard', 5, [1, 7], [6, 3])],
    ],
    rescues: ['Dial keeper', 'Returns clerk'],
  },
  'far-meridian': {
    capital: location('terrace', 5, [2, 9], [7, 3]), node: location('yard', 7, [1, 9], [5, 4]),
    routes: [
      [location('terrace', 6, [2, 8], [6, 5]), location('yard', 3, [2, 7], [5, 2])],
      [location('junction', 4, [1, 9], [4, 4]), location('chamber', 4, [2, 8], [8, 3])],
      [location('rail', 6, [3, 9], [6, 4]), location('rail', 2, [2, 7], [4, 2])],
      [location('terrace', 3, [1, 8], [5, 6]), location('rail', 4, [2, 9], [6, 3])],
      [location('quay', 4, [2, 7], [5, 6]), location('quay', 3, [1, 9], [3, 2])],
    ],
    rescues: ['Car escort', 'Relief worker'],
  },
  nacre: {
    capital: location('quay', 6, [2, 7], [7, 3]), node: location('quay', 4, [1, 9], [6, 4]),
    routes: [
      [location('quay', 6, [1, 9], [6, 5]), location('quay', 2, [3, 8], [4, 2])],
      [location('terrace', 4, [2, 9], [4, 6]), location('chamber', 3, [2, 7], [6, 2])],
      [location('terrace', 5, [1, 8], [5, 4]), location('junction', 6, [1, 8], [7, 3])],
      [location('quay', 3, [2, 8], [4, 5]), location('chamber', 6, [1, 9], [8, 2])],
      [location('quay', 7, [1, 8], [7, 6]), location('junction', 5, [3, 8], [5, 3])],
    ],
    rescues: ['Ward attendant', 'Skiff pilot'],
  },
  virelai: {
    capital: location('quay', 5, [2, 9], [6, 3]), node: location('quay', 7, [2, 8], [7, 4]),
    routes: [
      [location('quay', 3, [3, 9], [4, 5]), location('quay', 6, [2, 7], [7, 2])],
      [location('rail', 3, [2, 9], [4, 6]), location('terrace', 6, [1, 8], [8, 2])],
      [location('terrace', 4, [3, 7], [5, 4]), location('quay', 4, [1, 9], [4, 3])],
      [location('yard', 7, [2, 8], [6, 6]), location('junction', 6, [3, 8], [6, 2])],
      [location('terrace', 6, [1, 9], [7, 5]), location('chamber', 4, [1, 7], [5, 2])],
    ],
    rescues: ['Walkway operator', 'Freight worker'],
  },
} satisfies Record<string, { capital: Location; node: Location; routes: [Location, Location][]; rescues: [string, string] }>

function layout(id: string, site: Location, opponents: number, terminal: boolean, seats: number): BattleMap {
  const width = 11, depth = 10
  const tiles = Array.from({ length: depth }, () => Array<string>(width).fill('.'))
  const wet: Tile[] = []
  const heights = Array.from({ length: depth }, () => Array<string>(width).fill('0'))
  const set = (x: number, y: number, tile: string) => { tiles[y]![x] = tile }
  const { axis, covers, focus } = site
  for (const x of covers) {
    set(x, 4, 'c')
    set(x, 7, 'c')
    set(x, site.ground === 'chamber' ? 2 : 3, '#')
  }
  switch (site.ground) {
    case 'quay':
      for (let x = 0; x < width; x++) if (Math.abs(x - axis) > 1) wet.push([x, 5])
      break
    case 'terrace':
      for (let y = 2; y < 5; y++) for (let x = axis; x < width; x++) heights[y]![x] = '1'
      break
    case 'rail':
      for (let y = 2; y < 8; y++) if (y !== 5) set(axis, y, '=')
      set(axis + 1, 4, 'c')
      break
    case 'yard':
      set(axis, 5, 'c')
      set(axis - 1, 4, '#')
      set(axis + 2, 6, 'c')
      break
    case 'junction':
      set(axis - 2, 4, '#')
      set(axis + 1, 5, '#')
      set(axis, 3, 'c')
      break
    case 'chamber':
      for (let x = 1; x < width - 1; x++) if (Math.abs(x - axis) > 1 && x !== 2 && x !== 8) set(x, 4, '#')
      set(axis, 6, 'c')
      break
  }
  const line = seats / 2
  const squad: Tile[] = Array.from({ length: seats }, (_, i) => [3 + i % line, i < line ? 8 : 9])
  const candidates: Tile[] = [focus, [2, 1], [8, 1], [4, 1], [6, 1], [1, 0], [9, 0], [5, 0]]
  const used = new Set(squad.map(String))
  if (terminal) used.add(String(focus))
  const enemy = candidates.filter(at => {
    if (used.has(String(at))) return false
    used.add(String(at))
    return true
  }).slice(0, opponents)
  for (const [x, y] of [...squad, ...enemy, focus]) set(x, y, '.')
  return {
    schemaVersion: 2, id, width, depth, heights: heights.map(row => row.join('')), tiles: tiles.map(row => row.join('')),
    spawns: { squad, enemy },
    ...(wet.length ? { states: { wet } } : {}),
    ...(terminal ? { props: [{ kind: 'terminal' as const, id: 'return-signal', tile: focus, does: { lights: true } }] } : {}),
  }
}

export function laterEditionScenario(plan: EditionChapterPlan, catalog: EditionCatalog, mission: Mission): EditionScenario {
  const pair = catalog.pairs.find(entry => entry.id === plan.pair)
  const system = (pair?.system ?? catalog.parties.find(party => party.world === plan.world)?.system) as System | undefined
  const district = system ? sites[system] : undefined
  const wave = pair ? catalog.parties[pair.parties[0] - 1]?.wave : undefined
  const route = wave ? district?.routes[wave - 1] : undefined
  const site = plan.kind === 'capital-op' ? district?.capital : plan.kind === 'node' ? district?.node
    : plan.kind === 'reach' ? route?.[0] : plan.kind === 'end' ? route?.[1]
    : plan.kind === 'concord' ? location('chamber', 5, [1, 9], [5, 2])
    : plan.kind === 'hush' ? location('terrace', 7, [1, 9], [6, 2]) : undefined
  if (!site) throw new Error(`${plan.id}: missing authored ten-seat terrain`)
  const bosses = editionBosses(mission)
  const localParty = pair?.parties[0] ?? catalog.parties.find(party => party.system === system)?.number
  const ancestry = catalog.enemies.find(enemy => bosses.includes(enemy.slug ?? '') ||
    (!bosses.length && enemy.party === localParty && enemy.rank === 'lieutenant'))
  const profile = ancestry ? editionGuardProfile({ ...plan, party: localParty }, catalog, mission) : undefined
  let objective: Objective
  let civilian: EditionScenario['civilian']
  switch (mission.objective.kind) {
    case 'hold': objective = { kind: 'hold', rounds: 3 }; break
    case 'hack': objective = { kind: 'hack', count: 1 }; break
    case 'defeat-all': objective = { kind: 'defeatAll' }; break
    case 'defeat-leader': objective = { kind: 'defeatLeader' }; break
    case 'free-leader': {
      const label = wave && district?.rescues[wave - 4]
      if (!label) throw new Error(`${plan.id}: missing protected civilian role`)
      civilian = { id: 'local-resident', label }
      objective = { kind: 'freeLeader', collar: 'latch' }
      break
    }
    default: throw new Error(`${plan.id}: objective does not have a ten-seat board`)
  }
  const regulars = objective.kind === 'defeatAll' ? Math.min(2, 7 - bosses.length) : 4
  const formation: NonNullable<EditionScenario['formation']> = Array.from({ length: regulars }, (_, i) => {
    const kind = i % 3 === 2 ? 'mute' : 'chorus'
    const role: Role = profile?.[kind] ?? 'gunner'
    return { kind, role }
  })
  return { map: layout(plan.id, site, bosses.length + regulars + Number(!!civilian), objective.kind === 'hack', plan.cast === 'any' ? 10 : plan.cast.length),
    objective, civilian, regulars, formation, people: ancestry?.people }
}
