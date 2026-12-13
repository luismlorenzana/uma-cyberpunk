import type { BattleMap, Objective, Prop, Tile } from '../../packages/battle/src/types'
import { editionBosses, type EditionCatalog, type EditionChapterPlan, type EditionScenario, type Mission } from '../../packages/domain/src/index'
import { editionGuardProfile, type ActI } from './edition-wave-one'

interface OperationSite {
  entry: 2 | 4 | 6
  focus: Tile
  mutes: Tile[]
  cover: Tile[]
  chorus: Tile[]
}

interface District {
  rows: string[]
  parties: [Record<ActI, OperationSite>, Record<ActI, OperationSite>]
}

function site(entry: OperationSite['entry'], focus: Tile, mutes: Tile[], cover: Tile[], chorus: Tile[] = []): OperationSite {
  return { entry, focus, mutes, cover, chorus }
}

// Sister parties use the same district, with their own approach, position to defend,
// civilian or commander placement and enemy lanes. # is a barrier, 1 is elevated,
// w is wet ground, = is grating, c is cover, and p marks a breakable pipe.
const districts: District[] = [
  // Parties 11 and 12: hall platforms and side aisle.
  {
    rows: ['.1.11.1..', '.1.11.1..', '...c..c..', '..#...#..', '..c...c..', '.c.....c.', '.........'],
    parties: [
      {
        strike: site(2, [4, 2], [[3, 0], [5, 2], [7, 2]], [[2, 4], [4, 3]]),
        collared: site(2, [4, 1], [[3, 0], [6, 2], [7, 3]], [[2, 3], [5, 4]]),
        lieutenant: site(2, [5, 1], [[2, 4], [7, 2]], [[4, 5]], [[3, 0], [6, 0]]),
      },
      {
        strike: site(6, [5, 3], [[2, 2], [5, 3], [7, 1]], [[6, 4]]),
        collared: site(6, [7, 2], [[2, 1], [5, 2], [6, 4]], [[5, 3], [7, 5]]),
        lieutenant: site(6, [6, 0], [[4, 3], [7, 4]], [[6, 5]], [[3, 1], [7, 1]]),
      },
    ],
  },
  // Parties 13 and 14: skids, waterline and slips.
  {
    rows: ['.w...ww..', '.w.==.w..', '.w.c..w..', '...c..w..', '...=...w.', '..c..c...', '.........'],
    parties: [
      {
        strike: site(2, [3, 4], [[3, 1], [6, 1], [7, 2]], [[2, 3], [3, 5]]),
        collared: site(2, [3, 1], [[5, 0], [5, 2], [7, 4]], [[2, 4], [4, 3]]),
        lieutenant: site(2, [5, 0], [[1, 3], [7, 2]], [[3, 3]], [[3, 1], [6, 1]]),
      },
      {
        strike: site(6, [6, 5], [[2, 2], [4, 2], [6, 2]], [[5, 5], [6, 3]]),
        collared: site(6, [7, 1], [[2, 3], [4, 2], [6, 3]], [[5, 4], [6, 5]]),
        lieutenant: site(6, [6, 0], [[3, 3], [7, 4]], [[5, 2]], [[2, 3], [7, 1]]),
      },
    ],
  },
  // Parties 15 and 16: furnace floor, cold steps and service culvert.
  {
    rows: ['..p....p.', '...111...', '..c111c..', '..=====..', '...c.c...', '...#.....', '.c...c...'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [6, 2], [7, 4]], [[2, 3], [3, 5]]),
        collared: site(2, [2, 1], [[5, 1], [5, 3], [7, 4]], [[2, 3], [4, 4]]),
        lieutenant: site(2, [4, 1], [[4, 5], [7, 2]], [[4, 5]], [[2, 3], [6, 2]]),
      },
      {
        strike: site(6, [6, 4], [[2, 2], [4, 3], [7, 2]], [[5, 4], [6, 5]]),
        collared: site(6, [7, 2], [[2, 1], [4, 3], [6, 4]], [[5, 3], [6, 5]]),
        lieutenant: site(6, [6, 1], [[2, 3], [4, 4], [7, 4]], [[5, 4]], [[4, 0], [6, 2]]),
      },
    ],
  },
  // Parties 17 and 18: nursery curb, seed-bed gantry and berth.
  {
    rows: ['..11111..', '...c.c...', '..#...#..', '..1...1..', '..1cc.1..', '..=...=..', '.........'],
    parties: [
      {
        strike: site(2, [3, 4], [[1, 1], [4, 0], [6, 3]], [[2, 4], [4, 3]]),
        collared: site(2, [3, 1], [[4, 0], [6, 3], [7, 4]], [[2, 3], [3, 4]]),
        lieutenant: site(2, [5, 0], [[3, 1], [7, 2]], [[4, 3]], [[2, 1], [7, 1]]),
      },
      {
        strike: site(6, [5, 4], [[2, 3], [4, 1], [6, 4]], [[5, 3], [6, 5]]),
        collared: site(6, [6, 1], [[3, 2], [4, 0], [5, 2]], [[5, 4], [6, 5]]),
        lieutenant: site(6, [7, 0], [[3, 2], [6, 3]], [[5, 5]], [[4, 1], [7, 2]]),
      },
    ],
  },
  // Parties 19 and 20: irrigation stair, cistern and lower lift.
  {
    rows: ['....11...', '.www11...', '...c.1...', '..#..#...', '..1..1c..', '..1..1...', '.c.....c.'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 2], [5, 1], [7, 4]], [[3, 4], [4, 5]]),
        collared: site(2, [3, 2], [[3, 0], [5, 1], [7, 4]], [[2, 4], [4, 3]]),
        lieutenant: site(2, [5, 1], [[4, 2], [7, 4]], [[4, 3]], [[1, 1], [7, 0]]),
      },
      {
        strike: site(6, [6, 4], [[2, 2], [4, 1], [7, 2]], [[5, 4], [6, 5]]),
        collared: site(6, [7, 2], [[2, 2], [4, 4], [6, 4]], [[5, 4], [7, 5]]),
        lieutenant: site(6, [6, 1], [[3, 3], [4, 4], [8, 0]], [[6, 5], [5, 6], [8, 5]], [[3, 0], [7, 2]]),
      },
    ],
  },
  // Parties 21 and 22: workshop rail, parts window and test bench.
  {
    rows: ['.c..11...', '.c..11...', '...c..c..', '..#...#..', '..===....', '...c..c..', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [5, 3], [7, 4]], [[2, 5], [4, 5]]),
        collared: site(2, [3, 2], [[3, 0], [5, 1], [7, 3]], [[2, 3], [4, 4]]),
        lieutenant: site(2, [4, 1], [[2, 5], [7, 2]], [[3, 4]], [[3, 1], [6, 1]]),
      },
      {
        strike: site(6, [6, 5], [[2, 1], [4, 3], [7, 1]], [[5, 3], [6, 3]]),
        collared: site(6, [5, 1], [[1, 3], [4, 2], [7, 4]], [[5, 4], [6, 4]]),
        lieutenant: site(6, [6, 1], [[3, 4], [7, 5]], [[5, 5]], [[4, 2], [7, 1]]),
      },
    ],
  },
  // Parties 23 and 24: reading-room ledge, beacon deck and lock.
  {
    rows: ['..w111w..', '.ww....w.', '.w.c...w.', '...c=..w.', '....==...', '..c...c..', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[2, 2], [4, 3], [7, 2]], [[3, 3], [2, 5]]),
        collared: site(2, [3, 0], [[4, 2], [5, 3], [6, 4]], [[3, 3], [5, 4]]),
        lieutenant: site(2, [4, 0], [[3, 3], [7, 3]], [[4, 4]], [[2, 1], [6, 1]]),
      },
      {
        strike: site(6, [6, 5], [[2, 3], [5, 1], [7, 3]], [[5, 5], [6, 3]]),
        collared: site(6, [6, 2], [[2, 1], [4, 0], [7, 4]], [[5, 3], [6, 5]]),
        lieutenant: site(6, [0, 1], [[3, 6], [7, 3]], [[3, 5]], [[2, 1], [4, 3]]),
      },
    ],
  },
  // Parties 25 and 26: warm passage, grilles and main valves.
  {
    rows: ['..p......', '..#..#...', '..c..c...', '..=..=...', '..=..=c..', '...c.c...', '.c.....c.'],
    parties: [
      {
        strike: site(2, [3, 4], [[3, 1], [5, 2], [7, 4]], [[2, 4], [4, 3]]),
        collared: site(2, [3, 1], [[4, 0], [5, 3], [6, 4]], [[2, 4], [3, 2]]),
        lieutenant: site(2, [4, 0], [[3, 2], [6, 4], [7, 4]], [[3, 4]], [[3, 1], [6, 1]]),
      },
      {
        strike: site(6, [5, 4], [[3, 1], [4, 4], [7, 2]], [[5, 3], [6, 5]]),
        collared: site(6, [6, 2], [[3, 1], [4, 3], [6, 5]], [[5, 5], [6, 4]]),
        lieutenant: site(6, [6, 1], [[2, 3], [4, 4]], [[5, 5]], [[3, 1], [7, 2]]),
      },
    ],
  },
  // Parties 27 and 28: return eave, roost and tempering decks.
  {
    rows: ['...111...', '...1.1...', '..=..=...', '..=cc=...', '..c...c..', '...##....', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[1, 1], [5, 1], [7, 4]], [[2, 3], [3, 5]]),
        collared: site(2, [3, 2], [[4, 1], [5, 3], [7, 4]], [[2, 4], [4, 3]]),
        lieutenant: site(2, [4, 0], [[3, 1], [6, 3]], [[4, 4]], [[1, 2], [7, 0]]),
      },
      {
        strike: site(6, [6, 4], [[2, 2], [4, 3], [7, 1]], [[5, 3], [6, 3]]),
        collared: site(6, [5, 3], [[2, 1], [4, 0], [6, 4]], [[5, 4], [6, 5]]),
        lieutenant: site(6, [6, 1], [[3, 3], [7, 4]], [[5, 4]], [[4, 2], [7, 1]]),
      },
    ],
  },
  // Parties 29 and 30: net stalls, crane and carrier return.
  {
    rows: ['.w..11...', '....11...', '..c.11c..', '..1.1.1..', '..1...1..', '....=....', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [4, 3], [7, 3]], [[2, 3], [3, 4]]),
        collared: site(2, [3, 1], [[2, 2], [4, 3], [5, 4]], [[2, 3], [3, 4]]),
        lieutenant: site(2, [4, 2], [[5, 3], [7, 3]], [[3, 4]], [[2, 1], [6, 1]]),
      },
      {
        strike: site(6, [6, 4], [[2, 3], [4, 3], [7, 2]], [[5, 4], [6, 5]]),
        collared: site(6, [7, 2], [[2, 1], [4, 2], [6, 4]], [[5, 2], [6, 5]]),
        lieutenant: site(6, [6, 1], [[2, 3], [4, 3], [7, 4]], [[5, 4]], [[4, 2], [7, 1]]),
      },
    ],
  },
  // Parties 31 and 32: gear corridor, return alley and rack shutters.
  {
    rows: ['..#...#..', '..#...#..', '...c.c...', '...1.1...', '...1.1...', '..c...c..', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [5, 3], [7, 4]], [[3, 4], [4, 5]]),
        collared: site(2, [4, 1], [[3, 0], [5, 2], [7, 4]], [[3, 2], [5, 4]]),
        lieutenant: site(2, [5, 0], [[3, 1], [7, 3]], [[4, 5]], [[1, 1], [7, 1]]),
      },
      {
        strike: site(6, [6, 4], [[2, 2], [4, 3], [7, 1]], [[5, 4], [6, 5]]),
        collared: site(6, [7, 2], [[1, 1], [4, 3], [6, 4]], [[5, 3], [6, 5]]),
        lieutenant: site(6, [5, 1], [[3, 3], [7, 5]], [[5, 4]], [[4, 1], [7, 1]]),
      },
    ],
  },
  // Parties 33 and 34: ward span, supply boats and pontoon.
  {
    rows: ['.w.111.w.', '.w.c.c.w.', '...=.==..', '.w.=...w.', '.w.c...w.', '..c..c...', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [4, 3], [7, 2]], [[3, 4], [2, 5]]),
        collared: site(2, [3, 1], [[4, 2], [5, 3], [7, 4]], [[2, 3], [4, 4]]),
        lieutenant: site(2, [4, 0], [[3, 3], [7, 3]], [[4, 3]], [[2, 2], [6, 2]]),
      },
      {
        strike: site(6, [6, 5], [[2, 2], [4, 3], [7, 2]], [[5, 3], [6, 3]]),
        collared: site(6, [6, 2], [[2, 1], [4, 3], [7, 3]], [[5, 3], [6, 5]]),
        lieutenant: site(6, [5, 1], [[3, 4], [7, 4]], [[5, 4]], [[2, 1], [7, 1]]),
      },
    ],
  },
  // Parties 35 and 36: dry cart turnout, ash lane and toll gate.
  {
    rows: ['.p.111.p.', '..1...1..', '..1.c.1..', '..c.c.c..', '...#.....', '..c...c..', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [5, 3], [7, 4]], [[2, 5], [4, 5]]),
        collared: site(2, [3, 1], [[4, 2], [5, 4], [7, 3]], [[2, 3], [3, 5]]),
        lieutenant: site(2, [4, 0], [[3, 3], [7, 4]], [[4, 3]], [[2, 3], [6, 1]]),
      },
      {
        strike: site(6, [6, 3], [[2, 1], [4, 3], [7, 2]], [[5, 4], [6, 4]]),
        collared: site(6, [7, 2], [[2, 3], [4, 3], [6, 5]], [[5, 3], [6, 7]]),
        lieutenant: site(6, [6, 1], [[3, 3], [7, 4]], [[5, 4]], [[4, 1], [7, 1]]),
      },
    ],
  },
  // Parties 37 and 38: relay practice crossing, waiting room and return line.
  {
    rows: ['..1111...', '...c.c...', '...===...', '..#...#..', '..c...c..', '...1.1...', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [4, 3], [7, 4]], [[2, 3], [4, 5]]),
        collared: site(2, [3, 1], [[4, 2], [5, 3], [7, 4]], [[2, 4], [3, 4]]),
        lieutenant: site(2, [4, 0], [[3, 2], [7, 3]], [[4, 4]], [[2, 1], [6, 1]]),
      },
      {
        strike: site(6, [6, 4], [[1, 3], [4, 3], [7, 1]], [[5, 3], [6, 5]]),
        collared: site(6, [7, 2], [[2, 1], [4, 3], [5, 3]], [[5, 4], [6, 5]]),
        lieutenant: site(6, [6, 1], [[3, 3], [7, 4]], [[5, 5]], [[4, 2], [7, 1]]),
      },
    ],
  },
  // Parties 39 and 40: reservoir dry ledge, cracked grate and lift.
  {
    rows: ['.ww111w..', '.w..11w..', '...c.1...', '..===....', '.w.=.c.w.', '.w.c...w.', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [4, 2], [7, 4]], [[3, 4], [2, 5]]),
        collared: site(2, [3, 2], [[4, 1], [5, 3], [7, 4]], [[2, 4], [4, 3]]),
        lieutenant: site(2, [4, 0], [[3, 3], [7, 3]], [[4, 4]], [[2, 1], [6, 1]]),
      },
      {
        strike: site(6, [6, 5], [[2, 2], [4, 3], [7, 2]], [[5, 4], [6, 3]]),
        collared: site(6, [7, 2], [[2, 1], [4, 3], [6, 4]], [[5, 4], [6, 5]]),
        lieutenant: site(6, [6, 1], [[3, 3], [7, 4]], [[5, 4]], [[4, 1], [7, 1]]),
      },
    ],
  },
  // Parties 41 and 42: loading gate, tow and staffed platform.
  {
    rows: ['...111...', '..#111#..', '...c.c...', '..==.==..', '..=...=..', '..c...c..', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [5, 3], [7, 4]], [[2, 3], [3, 4]]),
        collared: site(2, [3, 2], [[4, 0], [5, 3], [7, 4]], [[2, 4], [4, 3]]),
        lieutenant: site(2, [4, 0], [[3, 2], [6, 3]], [[4, 3]], [[1, 1], [7, 1]]),
      },
      {
        strike: site(6, [6, 4], [[2, 2], [4, 3], [7, 2]], [[5, 4], [6, 5]]),
        collared: site(6, [7, 2], [[2, 3], [4, 3], [6, 4]], [[5, 4], [6, 5]]),
        lieutenant: site(6, [5, 1], [[3, 3], [7, 4]], [[5, 5]], [[4, 0], [7, 2]]),
      },
    ],
  },
  // Parties 43 and 44: care quay stairs, tide gate and public berths.
  {
    rows: ['.ww111w..', '.w.111.w.', '...c.c.w.', '.w.=...w.', '...==....', '..c...c..', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [4, 1], [7, 4]], [[2, 3], [3, 4]]),
        collared: site(2, [3, 1], [[4, 2], [5, 3], [7, 4]], [[2, 3], [4, 4]]),
        lieutenant: site(2, [4, 0], [[3, 3], [7, 4]], [[4, 3]], [[2, 2], [6, 1]]),
      },
      {
        strike: site(6, [6, 5], [[2, 2], [4, 3], [7, 2]], [[5, 5], [6, 4]]),
        collared: site(6, [7, 2], [[2, 2], [4, 3], [6, 4]], [[5, 4], [6, 5]]),
        lieutenant: site(6, [6, 1], [[3, 3], [7, 4]], [[5, 4]], [[4, 1], [7, 1]]),
      },
    ],
  },
  // Parties 45 and 46: loading shed, firing yard and service bay.
  {
    rows: ['..p...p..', '...c.c...', '..#...#..', '..1...1..', '..1...1..', '..c...c..', '.........'],
    parties: [
      {
        strike: site(2, [3, 4], [[3, 1], [5, 2], [7, 4]], [[2, 3], [2, 5]]),
        collared: site(2, [3, 1], [[4, 3], [5, 3], [7, 4]], [[2, 4], [3, 5]]),
        lieutenant: site(2, [4, 0], [[3, 2], [7, 3]], [[4, 3]], [[3, 1], [6, 1]]),
      },
      {
        strike: site(6, [6, 4], [[2, 1], [4, 3], [7, 2]], [[5, 4], [6, 5]]),
        collared: site(6, [7, 2], [[2, 1], [4, 3], [6, 4]], [[5, 4], [6, 5]]),
        lieutenant: site(6, [6, 1], [[3, 3], [7, 4]], [[5, 4]], [[4, 1], [7, 1]]),
      },
    ],
  },
  // Parties 47 and 48: low supply slip, signal platform and food berth.
  {
    rows: ['.ww111w..', '.w..11.w.', '..=c...w.', '..==...w.', '...c.c...', '..c...c..', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [4, 2], [7, 4]], [[2, 3], [3, 4]]),
        collared: site(2, [3, 1], [[4, 2], [5, 3], [7, 4]], [[2, 3], [4, 4]]),
        lieutenant: site(2, [4, 0], [[3, 3], [7, 3]], [[4, 3]], [[2, 1], [6, 1]]),
      },
      {
        strike: site(6, [6, 5], [[2, 2], [4, 3], [7, 2]], [[5, 5], [6, 3]]),
        collared: site(6, [1, 2], [[3, 2], [5, 3], [7, 4]], [[2, 3], [4, 4]]),
        lieutenant: site(6, [6, 1], [[3, 3], [7, 4]], [[5, 4]], [[4, 1], [7, 1]]),
      },
    ],
  },
  // Parties 49 and 50: crate landing, kitchen shed and freight controls.
  {
    rows: ['...111...', '....1....', '..c.1.c..', '..#..#...', '...1.1...', '..c...c..', '.........'],
    parties: [
      {
        strike: site(2, [2, 4], [[3, 1], [4, 3], [7, 4]], [[3, 4], [2, 5]]),
        collared: site(2, [3, 1], [[4, 2], [5, 4], [7, 4]], [[2, 4], [3, 4]]),
        lieutenant: site(2, [4, 0], [[3, 2], [7, 4]], [[4, 3]], [[2, 1], [6, 1]]),
      },
      {
        strike: site(6, [6, 5], [[2, 2], [4, 3], [7, 2]], [[5, 4], [6, 3]]),
        collared: site(6, [7, 2], [[2, 1], [4, 3], [6, 4]], [[5, 4], [6, 5]]),
        lieutenant: site(6, [6, 1], [[3, 3], [7, 4]], [[5, 4]], [[4, 1], [7, 1]]),
      },
    ],
  },
]

export function laterActOneScenario(plan: EditionChapterPlan, catalog: EditionCatalog, mission: Mission): EditionScenario | undefined {
  const { party, kind } = plan
  if (party === undefined || party <= 10 || (kind !== 'strike' && kind !== 'collared' && kind !== 'lieutenant')) return
  const district = districts[Math.floor((party - 11) / 2)]
  const layout = district?.parties[(party - 11) % 2]?.[kind]
  if (!district || !layout) throw new Error(`${plan.id}: missing district board`)
  const rows = [...district.rows, '.........', '.........'].map(row => [...row])
  const { entry, focus, mutes, chorus, cover } = layout
  const front: Tile[] = [[entry - 1, 7], [entry, 7], [entry + 1, 7]]
  const squad: Tile[] = [...front, [entry - 1, 8], [entry + 1, 8]]
  const boss = editionBosses(mission)
  if (boss.length !== (kind === 'lieutenant' ? 1 : 0)) throw new Error(`${plan.id}: unexpected count of named opponents`)
  const enemy = [...(kind === 'strike' ? [] : [focus]), ...mutes, ...chorus]
  for (const [x, y] of cover) {
    if (rows[y]?.[x] === '.') rows[y]![x] = 'c'
  }
  if (kind === 'strike' && rows[focus[1]]?.[focus[0]] === '.') rows[focus[1]]![focus[0]] = 'c'
  const wet: Tile[] = []
  const props: Prop[] = []
  for (const [y, row] of rows.entries()) for (const [x, cell] of row.entries()) {
    if (cell === 'w') wet.push([x, y])
    if (cell === 'p') props.push({ kind: 'pipe', id: `pipe-${x}-${y}`, tile: [x, y] })
  }
  const map: BattleMap = {
    schemaVersion: 1, id: plan.id, width: 9, depth: rows.length,
    heights: rows.map(row => row.map(cell => cell === '1' ? '1' : '0').join('')),
    tiles: rows.map(row => row.map(cell => '#c='.includes(cell) ? cell : '.').join('')),
    spawns: { squad, enemy },
    ...(wet.length ? { states: { wet } } : {}),
    ...(props.length ? { props } : {}),
  }
  const objective: Objective = kind === 'strike' ? { kind: 'hold', rounds: plan.danger > 2 ? 3 : 2 }
    : kind === 'collared' ? { kind: 'freeLeader', collar: 'latch' }
      : { kind: 'defeatLeader' }
  const profile = editionGuardProfile(plan, catalog, mission)
  const formation = [
    ...mutes.map(() => ({ kind: 'mute' as const, role: profile.mute })),
    ...chorus.map(() => ({ kind: 'chorus' as const, role: profile.chorus })),
  ]
  return { map, objective, regulars: formation.length, formation }
}
