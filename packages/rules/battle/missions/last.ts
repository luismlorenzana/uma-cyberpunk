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
  arclight: { core: 50, by: 1000, more: true }, nacre: { core: 56, by: 1100, more: false }, cindervale: { core: 44, by: 1000, more: false },
  'far-meridian': { core: 58, by: 900, more: false }, virelai: { core: 58, by: 800, more: true },
}
/** `capital-arclight`: the system's inner Herald, holding its capital against the five Leaders the canon sends (Act II). */
export function capital(system: System): Mission {
  const tune = CAPITAL_TUNE[system]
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
    heights: [
      '22222222222',
      '21111111112',
      '11000000011',
      '00000000000',
      '00001110000',
      '00000000000',
      '00000000000',
      '00000000000',
    ],
    blocked: [[2, 4], [8, 4]],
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
  duel: { core: 84, more: true }, seal: { core: 84, more: true }, flood: { core: 84, more: true }, decoy: { core: 64, more: false }, burn: { core: 76, more: true },
  shrug: { core: 68, more: false }, unseen: { core: 68, more: false }, freeze: { core: 84, more: true }, pack: { core: 88, more: false }, unlit: { core: 92, more: true },
}
/** Her Core, up on her rig, and the three limbs round it that are the way up. */
const SUMMIT: Tile = [5, 2], LIMBS = { left: [4, 2], right: [6, 2], legs: [5, 3] } as const satisfies Record<string, Tile>
/** `queen-arclight-outer`: a Queen (Act IV), her people's way at its fullest. Her rig is part of the board: three tiles wide, its arms and
 * Legs are pieces of her that fight, and when one breaks it's ground to climb. Her Core's up on top, and only somebody up there with
 * her can reach it. */
export function queen(people: string): Mission {
  const way = WAYS[people]!, mark: Mark = 4, theirs = (u: UnitSetup) => atMark({ ...u, way }, mark), tune = QUEEN_TUNE[way]
  const limb = (id: 'left' | 'right' | 'legs', arms: UnitSetup['arms'], first: number): UnitSetup => theirs({ id, side: 'foe', tier: 'queen', limb: id, at: LIMBS[id], face: 'S', hp: { core: id === 'legs' ? 44 : 40, left: 0, right: 0, legs: 0 }, arms, charge: 0, move: 0, climb: 0, every: 100, first, reactions: [], steady: true })
  const song = (id: string, at: number): CountSetup => ({ id, unit: 'right', part: 'core', at, tiles: rows(5, 6, 11), power: 24 })
  return {
    id: `queen-${people.replace('.', '-')}`,
    heights: [
      '22222222222',
      '22221212222',
      '00012321000',
      '00001210000',
      '00000100000',
      '00000000000',
      '00000000000',
      '00000000000',
      '00000000000',
    ],
    blocked: [[5, 1]],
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
