// Every pair's Herald (docs/foes.md, "A Herald for every pair"): the third act's second board, after the approach, with both of the
// pair's Lieutenants back beside her. Twenty pairs, four to a system: three of them free one of the outer people's Heralds, and the
// fourth one of the inner people's. Each fights her own people's way, and so does each Lieutenant, so a system's two ways meet on
// one board. Which of them it is, the story says (`castOn`). Proved in `heralds.test.ts`.
import { WAYS, type Way } from '../foes'
import { atMark } from '../rig'
import type { CountSetup, CoverSetup, Mission, Prize, Tile, UnitSetup } from '../types'
import { theFive } from './five'
import { CHORUS, GUNS, KNIFE, LIGHT, RIFLE, SOLDIER, SYSTEMS, type System } from './last'

/** Where a pair's Herald holds her stage. Each of a system's four has her own, and the same four go round all five systems. */
interface Stage {
  heights: readonly string[]
  blocked: readonly Tile[]
  cover: readonly CoverSetup[]
  /** Her two Lieutenants: the outer people's, and the inner's. */
  outer: Tile
  inner: Tile
  voice: Tile
  left: Tile
  high: Tile
  prize: Prize
}
const STAGES: readonly Stage[] = [
  // The conductor's: a wide stage, the Herald up in the middle of it.
  {
    heights: ['11222222211', '11112221111', '11000000011', '10000000001', '00001110000', '00000000000', '00000000000', '00000000000'],
    blocked: [[3, 3], [7, 3]],
    cover: [{ id: 'crate', at: [2, 5] }, { id: 'bales', at: [8, 5] }, { id: 'pipe', at: [5, 3], hp: 10, holds: 'water' }],
    outer: [8, 2], inner: [2, 1], voice: [5, 2], left: [3, 2], high: [2, 0], prize: { id: 'arm/lance', at: [10, 2] },
  },
  // Two towers, one Lieutenant up on each, and her on a pillar between them.
  {
    heights: ['22211111222', '22100200122', '11000000011', '00000100000', '00001110000', '00000100000', '00000000000', '00000000000'],
    blocked: [[2, 3], [8, 3]],
    cover: [{ id: 'crate', at: [2, 6] }, { id: 'bales', at: [8, 6] }, { id: 'barrel', at: [4, 2], hp: 10, holds: 'oil' }],
    outer: [9, 1], inner: [1, 1], voice: [5, 2], left: [3, 1], high: [8, 0], prize: { id: 'core/plated', at: [0, 0] },
  },
  // A long ramp up to her from one side, and the low ground open on the other.
  {
    heights: ['22222111111', '22221100000', '11110000000', '00000000011', '00000000111', '00000000000', '00000000000', '00000000000'],
    blocked: [[5, 3]],
    cover: [{ id: 'crate', at: [3, 5] }, { id: 'bales', at: [7, 4] }, { id: 'pipe', at: [9, 6], hp: 10, holds: 'water' }],
    outer: [8, 3], inner: [2, 2], voice: [4, 2], left: [6, 2], high: [1, 0], prize: { id: 'legs/anchors', at: [10, 0] },
  },
  // A gallery right across the back, and the pit below it.
  {
    heights: ['11111111111', '12222222221', '11000000011', '10000000001', '00000000000', '00011011000', '00000000000', '00000000000'],
    blocked: [[4, 4], [6, 4]],
    cover: [{ id: 'crate', at: [1, 5] }, { id: 'bales', at: [9, 5] }, { id: 'barrel', at: [5, 5], hp: 10, holds: 'oil' }],
    outer: [9, 2], inner: [1, 2], voice: [5, 2], left: [3, 1], high: [8, 1], prize: { id: 'core/reactor', at: [10, 0] },
  },
]
/** Each of the twenty, measured out (`heralds.test.ts`): her Core, how long you have, and how hard her Lieutenants' big attacks land.
 * The ways that meet on a board make some far harder than others, so each is set to about three wins in four. */
const TUNE: Readonly<Record<string, Partial<{ core: number; by: number; power: number; /** Her people are lighter, and nobody's up with a rifle: for the ways that make each of them twice as hard to put down. */ light: true }>>> = {
  'the-conductor': { core: 70, power: 38 }, 'herald-arclight-outer-2': { core: 76 }, 'herald-arclight-outer-3': { power: 30 }, 'herald-arclight-inner-1': { core: 74, by: 800 },
  'herald-nacre-outer-1': { core: 66 }, 'herald-nacre-outer-2': { core: 80, by: 900 }, 'herald-nacre-outer-3': { core: 104, by: 700 }, 'herald-nacre-inner-1': { core: 70, by: 1100, power: 14, light: true },
  'herald-cindervale-outer-3': { core: 68 }, 'herald-cindervale-inner-1': { core: 100, power: 12, light: true },
  'herald-far-meridian-outer-3': { core: 56 }, 'herald-far-meridian-inner-1': { core: 96, by: 750 },
  'herald-virelai-outer-1': { core: 58, power: 10 }, 'herald-virelai-outer-2': { core: 58, by: 1200 }, 'herald-virelai-inner-1': { core: 96, by: 650 },
}
const PLAIN = { core: 62, by: 1000, power: 22 }

/** How her people's big attack finds you: who she's duelling, the last way out, or straight down the line she faces. She braces for a
 * line, so she never walks into her own. */
const aim = (way: Way): Pick<CountSetup, 'tiles' | 'line' | 'on'> => (way === 'duel' ? { tiles: [], on: 'duel' } : way === 'seal' ? { tiles: [], on: 'exit' } : { tiles: [], line: 6 })

/** The pair's Herald of that slot (`arclight.outer.herald-2`), on her own stage. The first release's is the conductor. */
export function herald(people: string, n: number): Mission {
  const [system, side] = people.split('.') as [System, 'outer' | 'inner'], stage = STAGES[side === 'inner' ? 3 : n - 1]!
  const id = people === 'arclight.outer' && n === 1 ? 'the-conductor' : `herald-${system}-${side}-${n}`, tune = { ...PLAIN, ...TUNE[id] }
  const way = WAYS[people]!, outer = WAYS[`${system}.outer`]!, inner = WAYS[`${system}.inner`]!, third = (u: UnitSetup) => atMark(u, 3)
  const theirs = (u: Omit<UnitSetup, 'side' | 'way' | 'charge' | 'move' | 'climb' | 'every' | 'reactions' | 'hp'> & Partial<Pick<UnitSetup, 'hp'>>) => third({ ...CHORUS, ...u, ...(tune.light && LIGHT), way })
  // Both of them, as the five left them in the first act: heavier where they were broken, and this time they stay.
  const back = (unit: 'back' | 'back-2', her: 'outer' | 'inner', at: Tile, first: number): UnitSetup => third({ ...SOLDIER, id: unit, slot: `${system}.${her}.lieutenant-${n}`, tier: 'lieutenant', way: her === 'outer' ? outer : inner, again: true, at, face: 'S', hp: { core: 28, left: 14, right: 14, legs: 18 }, arms: { left: 'blade', right: 'cannon' }, move: 3, first })
  const blow = (count: string, unit: 'back' | 'back-2', at: number): CountSetup => ({ id: count, unit, part: 'right', at, power: tune.power, ...aim(unit === 'back' ? outer : inner) })
  const seals = outer === 'seal' || inner === 'seal' || way === 'seal'
  return {
    id,
    heights: stage.heights,
    blocked: stage.blocked,
    ...(seals && { exits: [1, 5, 9].map((x) => ({ id: `way-${x}`, tiles: [[x, 4]] as Tile[] })) }),
    cover: stage.cover,
    units: [
      ...theFive({ her: [[3, 7], 0], blade: [[5, 6], 15], gun: [[4, 7], 30], net: [[7, 7], 45], med: [[6, 7], 60] }, 'N', 3),
      third({ ...SOLDIER, id: 'herald', slot: `${people}.herald-${n}`, tier: 'herald', way, at: [5, 1], face: 'S', hp: { core: tune.core, left: 22, right: 20, legs: 26 }, arms: GUNS, first: 50 }),
      back('back', 'outer', stage.outer, 135), back('back-2', 'inner', stage.inner, 165),
      theirs({ id: 'voice', tier: 'voice', at: stage.voice, face: 'S', arms: GUNS, first: 60 }),
      ...(tune.light ? [] : [theirs({ ...LIGHT, id: 'high', at: stage.high, face: 'S', arms: RIFLE, first: 80 })]),
      theirs({ ...LIGHT, id: 'late-1', at: [0, 4], face: 'E', arms: KNIFE, first: 215, arrives: true }),
      theirs({ id: 'late-2', at: [10, 4], face: 'W', arms: GUNS, first: 225, arrives: true }),
    ],
    counts: [blow('blow', 'back', 330), blow('blow-2', 'back-2', 430)],
    goal: { kind: 'beat', unit: 'herald', by: tune.by },
    // The expedition's second board (docs/operations.md): if the first five cleared the approach, the second wave never comes, and if
    // they put current through the gantry on the way, everybody comes in with a Charge more.
    after: { from: 'the-approach', links: [{ when: 'won', without: ['late-1', 'late-2', 'late-3'] }, { when: { used: 'cable' }, charge: 1 }] },
    mark: 3,
    orders: 2,
    prizes: [stage.prize],
    fewer: ['late-2'],
    more: [theirs({ id: 'left', at: stage.left, face: 'S', arms: GUNS, first: 70 }), theirs({ id: 'late-3', at: [0, 5], face: 'E', arms: GUNS, first: 230, arrives: true })],
    again: [blow('blow-3', 'back', 600)],
    hangar: true,
    bar: 25,
    rewinds: 3,
  }
}

/** The pair's Herald a slot names: the outer people's first three, and the inner people's first. Any other Herald isn't a pair's. */
export function heraldBoard(slot: string): string | undefined {
  const [, system, side, n] = /^([a-z-]+)\.(outer|inner)\.herald-([1-3])$/.exec(slot) ?? []
  if (!system || !(SYSTEMS as readonly string[]).includes(system) || (side === 'inner' && n !== '1')) return undefined
  return system === 'arclight' && side === 'outer' && n === '1' ? 'the-conductor' : `herald-${system}-${side}-${n}`
}
/** All twenty, the conductor first. */
export const HERALDS: readonly Mission[] = SYSTEMS.flatMap((system) => [herald(`${system}.outer`, 1), herald(`${system}.outer`, 2), herald(`${system}.outer`, 3), herald(`${system}.inner`, 1)])
