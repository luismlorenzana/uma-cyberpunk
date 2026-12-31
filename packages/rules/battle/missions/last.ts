// Cyberpunk's last foes (docs/foes.md): the Heralds who hold the five capitals in the second act, and the ten Queens in the fourth.
// Each is her people's way, made into a whole board; a Queen's rig is part of the board. Proved in `last.test.ts`.
import { WAYS, type Way } from '../foes'
import { atMark } from '../rig'
import type { CountSetup, Mark, Mission, Tile, UnitSetup } from '../types'
import { theFive } from './five'

/** The rank and file, as every lead fight has them. */
export const SOLDIER = { side: 'foe', hp: { core: 18, left: 8, right: 8, legs: 10 }, charge: 1, move: 3, climb: 1, every: 100, reactions: ['counter'] } as const satisfies Partial<UnitSetup>
export const CHORUS = { ...SOLDIER, sings: true } as const satisfies Partial<UnitSetup>
export const LIGHT = { hp: { core: 14, left: 6, right: 6, legs: 8 } } as const satisfies Partial<UnitSetup>
export const GUNS = { left: 'shield', right: 'machine-gun' } as const, KNIFE = { left: null, right: 'blade' } as const, RIFLE = { left: null, right: 'rifle' } as const

/** The five systems, and the two peoples of each: the outer raids it, the inner holds its capital. */
export const SYSTEMS = ['arclight', 'nacre', 'cindervale', 'far-meridian', 'virelai'] as const
export type System = (typeof SYSTEMS)[number]
/** Every tile of those rows, `w` wide. */
export const rows = (from: number, to: number, w: number): Tile[] => Array.from({ length: to - from + 1 }, (_, k) => Array.from({ length: w }, (_, x): Tile => [x, from + k])).flat()

/** How each capital's measured out (`last.test.ts`): her Core, how long you have, and whether one more of her Chorus is there from the
 * start. Each people's way makes its own Herald harder or easier, so each is set to the same three wins in four. */
const CAPITAL_TUNE: Readonly<Record<System, { core: number; by: number; more: boolean }>> = {
  arclight: { core: 50, by: 1000, more: true }, nacre: { core: 56, by: 1100, more: false }, cindervale: { core: 52, by: 1000, more: false },
  'far-meridian': { core: 66, by: 850, more: false }, virelai: { core: 54, by: 900, more: false },
}
/** Each capital is its own place (docs/foes.md, "The five capitals' Heralds"): the yard before her, and what stands in it. */
const CAPITAL_MAPS: Readonly<Record<System, { heights: readonly string[]; blocked: readonly Tile[] }>> = {
  // A plaza under the relay spire, wide open, with a rise in the middle.
  arclight: { heights: ['22222222222', '21111111112', '11000000011', '00000000000', '00001110000', '00000000000', '00000000000', '00000000000'], blocked: [[2, 4], [8, 4]] },
  // A deep hall: her gallery right across the back, and the floor below it open to the sides.
  nacre: { heights: ['22222222222', '11122222111', '11000000011', '10000000001', '00011011000', '00000000000', '00000000000', '00000000000'], blocked: [[2, 4], [8, 4]] },
  // The forge steps: terraces down from her side to the far one.
  cindervale: { heights: ['22222111111', '22211110000', '21100000000', '11000000011', '00000000111', '00000000000', '00000000000', '00000000000'], blocked: [[2, 4], [8, 4]] },
  // A crown of corridors: two long lanes walled in either side of the middle.
  'far-meridian': { heights: ['11122222111', '11111111111', '10000000001', '10000000001', '00000000000', '00000000000', '11000000011', '00000000000'], blocked: [[3, 3], [3, 4], [7, 3], [7, 4]] },
  // Garden terraces, with planters standing in the yard.
  virelai: { heights: ['22211111222', '21100000112', '11000000011', '00010001000', '00011011000', '00000000000', '00000000000', '00000000000'], blocked: [[2, 4], [8, 4]] },
}
/** `capital-arclight`: the system's inner Herald, holding its capital against the five Leaders the canon sends (Act II). */
export function capital(system: System): Mission {
  const tune = CAPITAL_TUNE[system], map = CAPITAL_MAPS[system]
  const people = `${system}.inner`, way = WAYS[people]!, mark: Mark = 2
  // Whoever leaves a decoy keeps her own close: they stay by her, so running at her is running into them.
  const theirs = (u: UnitSetup) => atMark({ ...u, way, ...(way === 'decoy' && u.sings && { guards: 'herald' }) }, mark)
  const seals = way === 'seal'
  // Her big attack comes down on the middle of the yard: for whoever shuts the ways out, on the last way left, and for whoever leaves a
  // decoy, all round where she stands, so crowding her is what it punishes.
  const near = way === 'decoy' ? rows(1, 3, 11).filter(([x]) => x >= 3 && x <= 7) : rows(5, 6, 11).filter(([x]) => x >= 3 && x <= 7)
  const blow = (id: string, at: number): CountSetup => (seals ? { id, unit: 'herald', part: 'right', at, tiles: [], on: 'exit', power: 26 } : { id, unit: 'herald', part: 'right', at, tiles: near, power: 24 })
  return {
    id: `capital-${system}`,
    heights: map.heights,
    blocked: map.blocked,
    ...(seals && { exits: [1, 5, 9].map((x) => ({ id: `way-${x}`, tiles: [[x, 3]] as Tile[] })) }),
    cover: [{ id: 'crate', at: [3, 6], hp: 14 }, { id: 'bales', at: [7, 6], hp: 14 }, way === 'burn' || way === 'flood' ? { id: 'pipe', at: [5, 3], hp: 10, holds: 'water' } : { id: 'barrel', at: [5, 3], hp: 10, holds: 'oil' }],
    units: [
      ...theFive({ her: [[3, 7], 0], blade: [[5, 6], 15], gun: [[4, 7], 30], net: [[7, 7], 45], med: [[6, 7], 60] }, 'N', mark),
      theirs({ ...SOLDIER, id: 'herald', slot: `${people}.herald-1`, tier: 'herald', at: way === 'decoy' ? [5, 0] : [5, 1], face: 'S', hp: way === 'decoy' ? { core: tune.core, left: 40, right: 40, legs: 44 } : { core: tune.core, left: 22, right: 20, legs: 26 }, arms: GUNS, first: 50, ...(way === 'decoy' && { move: 1 }) }),
      theirs({ ...CHORUS, id: 'voice', tier: 'voice', at: [5, 2], face: 'S', arms: GUNS, first: 60 }),
      theirs({ ...CHORUS, id: 'left', at: [1, 2], face: 'S', arms: GUNS, first: 70 }),
      // Whoever leaves a decoy has less round her: what she does is cover enough.
      ...(way === 'decoy' ? [] : [theirs({ ...CHORUS, ...LIGHT, id: 'high', at: [9, 0], face: 'S', arms: RIFLE, first: 80 })]),
      ...(tune.more ? [theirs({ ...CHORUS, id: 'right', at: [9, 2], face: 'S', arms: GUNS, first: 75 })] : []),
      theirs({ ...CHORUS, ...LIGHT, id: 'late-1', at: [0, 4], face: 'E', arms: KNIFE, first: 215, arrives: true }),
      theirs({ ...CHORUS, id: 'late-2', at: [10, 4], face: 'W', arms: GUNS, first: 225, arrives: true }),
    ],
    counts: [blow('blow', 300)],
    goal: { kind: 'beat', unit: 'herald', by: tune.by },
    landings: [{ her: [0, 7], blade: [1, 6], gun: [0, 6], net: [1, 7], med: [2, 7] }],
    // Her keel ship's over the city (docs/bridge.md). Sink her and none of this happens; go down without and all of it does.
    above: {
      guns: [{ id: 'landing', at: 70, shells: { tiles: rows(6, 7, 11).filter(([x]) => x >= 2 && x <= 8), power: 12 } }, { id: 'landing-2', at: 170, shells: { tiles: rows(5, 7, 11).filter(([x]) => x >= 3 && x <= 7), power: 12 } }],
      tail: [{ id: 'way-in', at: 330, shells: { tiles: rows(4, 5, 11).filter(([x]) => x >= 3 && x <= 7), power: 7 } }],
      relay: [0, 10].map((x, i): UnitSetup => atMark({ side: 'foe', id: `turret-${i + 1}`, at: [x, 1], face: 'S', hp: { core: 8, left: 0, right: 6, legs: 8 }, arms: { left: null, right: 'rifle' }, charge: 0, move: 0, climb: 0, every: 100, first: 55 + i * 35, reactions: [], steady: true, machine: true }, mark)),
      hangar: ['late-1', 'late-2'],
      ledge: { her: [0, 7], blade: [1, 6], gun: [0, 6], net: [1, 7], med: [2, 7] },
    },
    mark,
    orders: 2,
    prizes: [{ id: 'core/plated', at: [10, 0] }],
    fewer: ['late-2'],
    more: [theirs({ ...CHORUS, id: tune.more ? 'right-2' : 'right', at: [9, 3], face: 'W', arms: GUNS, first: 75 })],
    again: [blow('blow-2', 520)],
    hangar: true,
    bar: 25,
    rewinds: 3,
  }
}

/** How each Queen's measured out (`last.test.ts`): her Core, and whether a second of her Chorus stands on the far gantry from the start.
 * Some ways make a Queen far harder than others, so each is set to the same three wins in four. */
const QUEEN_TUNE: Readonly<Record<Way, { core: number; more: boolean }>> = {
  duel: { core: 96, more: false }, seal: { core: 96, more: false }, flood: { core: 68, more: true }, decoy: { core: 36, more: false }, burn: { core: 114, more: false },
  shrug: { core: 44, more: false }, unseen: { core: 68, more: false }, freeze: { core: 104, more: false }, pack: { core: 88, more: false }, unlit: { core: 92, more: false },
}
/** Where a Queen is fought (docs/foes.md, "The ten Queens"): an outer Queen at her system's node, and the inner five in the Concord.
 * Her rig is the same three tiles in every one of them; what's round it is the place's. */
const RIG_ROWS = ['00012321000', '00001210000', '00000100000'] as const
const place = (back: readonly [string, string], front: readonly [string, string, string, string], blocked: readonly Tile[]) => ({ heights: [...back, ...RIG_ROWS, ...front], blocked: [[5, 1] as Tile, ...blocked] })
const NODES: Readonly<Record<System, { heights: readonly string[]; blocked: readonly Tile[] }>> = {
  // The relay mast's foot: a gantry right across, and the yard open below.
  arclight: place(['22222222222', '22221212222'], ['00000000000', '00000000000', '00000000000', '00000000000'], []),
  // A sunk anchorage: a low back wall, and quays either side of the way in.
  nacre: place(['11111111111', '22221212222'], ['00000000000', '21000000012', '11000000011', '00000000000'], []),
  // The slag terraces, stepping down on one side.
  cindervale: place(['22222222222', '22221212222'], ['21000000000', '22100000000', '00000000000', '00000000000'], [[9, 6]]),
  // A ring of berths: a pillar each side, and raised walkways along the edges.
  'far-meridian': place(['22222222222', '22221212222'], ['10000000001', '10000000001', '00000000000', '00000000000'], [[2, 5], [8, 5]]),
  // The root garden, with beds raised either side.
  virelai: place(['22222222222', '22221212222'], ['00100000100', '01100000110', '00000000000', '00000000000'], []),
}
// The Concord: a hall of state, its pillars, and the dais the inner Queens hold court from.
const CONCORD = place(['22222222222', '22221212222'], ['00000000000', '11000000011', '11000000011', '00000000000'], [[3, 6], [7, 6]])
/** Her Core, up on her rig, and the three limbs round it that are the way up. */
const SUMMIT: Tile = [5, 2], LIMBS = { left: [4, 2], right: [6, 2], legs: [5, 3] } as const satisfies Record<string, Tile>
/** `queen-arclight-outer`: a Queen (Act IV), her people's way at its fullest. Her rig is part of the board: three tiles wide, its arms and
 * Legs are pieces of her that fight, and when one breaks it's ground to climb. Her Core's up on top, and only somebody up there with
 * her can reach it. */
export function queen(people: string): Mission {
  const way = WAYS[people]!, mark: Mark = 4, theirs = (u: UnitSetup) => atMark({ ...u, way }, mark), tune = QUEEN_TUNE[way]
  const map = people.endsWith('.inner') ? CONCORD : NODES[people.split('.')[0] as System]
  const limb = (id: 'left' | 'right' | 'legs', arms: UnitSetup['arms'], first: number): UnitSetup => theirs({ id, side: 'foe', tier: 'queen', limb: id, at: LIMBS[id], face: 'S', hp: { core: id === 'legs' ? 44 : 40, left: 0, right: 0, legs: 0 }, arms, charge: 0, move: 0, climb: 0, every: 100, first, reactions: [], steady: true })
  const song = (id: string, at: number): CountSetup => ({ id, unit: 'right', part: 'core', at, tiles: rows(5, 6, 11), power: 24 })
  return {
    id: `queen-${people.replace('.', '-')}`,
    // The Concord's and the Hush's sorties fly over a Queen's board (docs/bridge.md, "The later acts' sorties").
    overhead: true,
    heights: map.heights,
    blocked: map.blocked,
    ...(way === 'seal' && { exits: [1, 5, 9].map((x) => ({ id: `way-${x}`, tiles: [[x, 5]] as Tile[] })) }),
    cover: [{ id: 'crate', at: [2, 6], hp: 16 }, { id: 'bales', at: [8, 6], hp: 16 }, way === 'burn' || way === 'flood' ? { id: 'pipe', at: [5, 6], hp: 12, holds: 'water' } : { id: 'barrel', at: [5, 6], hp: 12, holds: 'oil' }],
    units: [
      ...theFive({ her: [[3, 8], 0], blade: [[5, 7], 15], gun: [[4, 8], 30], net: [[7, 8], 45], med: [[6, 8], 60] }, 'N', mark),
      // She's first, so she's the one who does whatever her people do once.
      theirs({ id: 'queen', side: 'foe', tier: 'queen', slot: `${people}.queen`, aloft: true, at: SUMMIT, face: 'S', hp: { core: tune.core, left: 0, right: 0, legs: 0 }, arms: { left: null, right: null }, charge: 0, move: 0, climb: 0, every: 100, first: 40, reactions: [], steady: true }),
      limb('left', { left: null, right: 'machine-gun' }, 50), limb('right', { left: null, right: 'rifle' }, 60), limb('legs', { left: null, right: 'maul' }, 70),
      theirs({ ...CHORUS, id: 'voice', tier: 'voice', at: [2, 1], face: 'S', arms: GUNS, first: 55 }),
      theirs({ ...CHORUS, id: 'left-2', at: [1, 1], face: 'S', arms: GUNS, first: 65 }),
      theirs({ ...CHORUS, ...LIGHT, id: 'high', at: [8, 0], face: 'S', arms: RIFLE, first: 75 }),
      ...(tune.more ? [theirs({ ...CHORUS, id: 'right-2', at: [9, 1], face: 'S', arms: GUNS, first: 70 })] : []),
      theirs({ ...CHORUS, ...LIGHT, id: 'late-1', at: [0, 3], face: 'E', arms: KNIFE, first: 215, arrives: true }),
      theirs({ ...CHORUS, id: 'late-2', at: [10, 3], face: 'W', arms: GUNS, first: 225, arrives: true }),
    ],
    counts: [song('song', 300), song('song-2', 550)],
    goal: { kind: 'beat', unit: 'queen', by: 900 },
    landings: [{ her: [0, 8], blade: [1, 7], gun: [0, 7], net: [1, 8], med: [2, 8] }],
    mark,
    orders: 2,
    prizes: [{ id: 'arm/lance', at: [10, 0] }],
    fewer: ['late-2'],
    more: [theirs({ ...CHORUS, ...LIGHT, id: 'high-2', at: [2, 0], face: 'S', arms: RIFLE, first: 80 })],
    again: [song('song-3', 750)],
    hangar: true,
    bar: 25,
    rewinds: 3,
  }
}

export const CAPITALS: readonly Mission[] = SYSTEMS.map(capital)
export const QUEENS: readonly Mission[] = SYSTEMS.flatMap((s) => [queen(`${s}.outer`), queen(`${s}.inner`)])
/** `hush-arclight`: an outer Queen's voice anchors her node, and her body sleeps in the Hush (the canon's `games/cyberpunk/foes.md`, "The
 * ranks"). The game's last fight is her there: her own board, the same rig and the same tuning, fought again where she sleeps, so it's
 * dressed as that place and not her node (docs/foes.md, "Where they're fought"). */
export const hush = (system: System): Mission => ({ ...queen(`${system}.outer`), id: `hush-${system}` })
export const HUSHES: readonly Mission[] = SYSTEMS.map(hush)
