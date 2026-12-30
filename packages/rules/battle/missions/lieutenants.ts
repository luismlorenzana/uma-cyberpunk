// Every people's Lieutenant (docs/foes.md, "A board for every way"): the first act's lead fight, one board for each of the ten ways.
// The duel's and the seal's are `leads.ts`, the first release's; the other eight are here, each her people's way made into a whole board.
// Which of her people's five she is, the story says (`castOn`). Proved in `lieutenants.test.ts`.
import { WAYS, type Way } from '../foes'
import type { CountSetup, CoverSetup, Mission, Prize, Tile, UnitSetup } from '../types'
import { theFive, type Seat } from './five'
import { CHORUS, GUNS, KNIFE, LIGHT, RIFLE, rows, SOLDIER } from './last'

type Foe = Omit<UnitSetup, 'side' | 'way' | 'charge' | 'move' | 'climb' | 'every' | 'reactions' | 'hp'> & Partial<Pick<UnitSetup, 'hp' | 'move'>>
interface Yard {
  heights: readonly string[]
  blocked?: readonly Tile[]
  cover: readonly CoverSetup[]
  floor?: Mission['floor']
  five: Readonly<Record<Seat, readonly [at: Tile, first: number]>>
  /** Where she stands, what she carries and how she's built. Her right arm holds her big attack. */
  her: { at: Tile; arms: UnitSetup['arms']; hp: UnitSetup['hp']; move?: number; guarded?: true; hovers?: true }
  /** Her people with her from the start: the lead voice first. */
  chorus: readonly Foe[]
  /** The two who come by round three, and the one more on Hard. */
  late: readonly [Foe, Foe]
  more: Foe
  /** Where her big attack comes down, and how hard. */
  blow: Pick<CountSetup, 'tiles' | 'line' | 'on' | 'power'>
  by: number
  prize: Prize
}
const voice = (at: Tile, first: number, arms: UnitSetup['arms'] = GUNS): Foe => ({ id: 'voice', tier: 'voice', at, face: 'S', arms, first })
const light = (f: Foe): Foe => ({ ...f, hp: LIGHT.hp })
const inRows = (from: number, to: number, x0: number, x1: number) => rows(from, to, 10).filter(([x]) => x >= x0 && x <= x1)

/** The eight boards, by way. Each says in a line what it asks. */
const YARDS: Readonly<Partial<Record<Way, Yard>>> = {
  // A sunk yard with a cut cable in it. The water spreads from her feet a tile a turn, and when it reaches the cable everybody in it is
  // live. Bring her down before then, or get out of the wet.
  flood: {
    heights: ['2222222222', '2100000012', '1100000011', '1000000001', '1000000001', '1100000011', '2100000012', '2210000122'],
    blocked: [[2, 3], [7, 3]],
    cover: [{ id: 'crate', at: [3, 5], hp: 10 }, { id: 'pipe', at: [7, 5], hp: 10, holds: 'water' }, { id: 'barrel', at: [8, 6], hp: 8, holds: 'oil' }],
    floor: { cables: [[5, 6]] },
    five: { her: [[3, 7], 0], blade: [[4, 6], 15], gun: [[5, 7], 30], net: [[6, 7], 45], med: [[2, 7], 60] },
    her: { at: [5, 0], arms: { left: 'rifle', right: 'cannon' }, hp: { core: 44, left: 18, right: 30, legs: 26 }, hovers: true },
    chorus: [voice([4, 1], 55), { id: 'left', at: [1, 2], face: 'S', arms: GUNS, first: 65 }, light({ id: 'high', at: [8, 1], face: 'S', arms: RIFLE, first: 75 })],
    late: [light({ id: 'late-1', at: [0, 4], face: 'E', arms: KNIFE, first: 215, arrives: true }), { id: 'late-2', at: [9, 4], face: 'W', arms: GUNS, first: 225, arrives: true }],
    more: { id: 'right', at: [8, 2], face: 'S', arms: GUNS, first: 60 },
    blow: { tiles: [], line: 7, power: 30 },
    by: 800,
    prize: { id: 'legs/hovers', at: [9, 0] },
  },
  // A gantry right across the back. She keeps to it and her own keep by her, and her big attack comes down all round her: from in front
  // you wear her down, and crowding her is what she punishes.
  decoy: {
    heights: ['2222222222', '1122112211', '0000000000', '0000000000', '0001001000', '0001001000', '0000000000', '0000000000'],
    cover: [{ id: 'crate', at: [2, 5], hp: 10 }, { id: 'bales', at: [7, 5], hp: 10 }, { id: 'barrel', at: [5, 3], hp: 8, holds: 'oil' }],
    five: { her: [[3, 7], 0], blade: [[5, 6], 15], gun: [[4, 7], 30], net: [[7, 7], 45], med: [[6, 7], 60] },
    her: { at: [5, 0], arms: { left: 'rifle', right: 'cannon' }, hp: { core: 50, left: 34, right: 34, legs: 36 }, move: 0, guarded: true },
    chorus: [voice([4, 1], 55), { id: 'left', at: [6, 1], face: 'S', arms: GUNS, first: 65 }],
    late: [light({ id: 'late-1', at: [0, 3], face: 'E', arms: KNIFE, first: 215, arrives: true }), { id: 'late-2', at: [9, 3], face: 'W', arms: GUNS, first: 225, arrives: true }],
    more: light({ id: 'high', at: [8, 0], face: 'S', arms: RIFLE, first: 75 }),
    blow: { tiles: inRows(1, 2, 3, 7), power: 28 },
    by: 620,
    prize: { id: 'core/light', at: [0, 0] },
  },
  // Terraces down from the furnace, and oil on the floor. Wherever her people strike, the floor's alight, and her cannon comes straight
  // down the line she's facing: push her, and the line goes with her.
  burn: {
    heights: ['2222111111', '2211110000', '1100000000', '0000000000', '0000000011', '0000000011', '0000000000', '0000000000'],
    blocked: [[6, 2]],
    cover: [{ id: 'crate', at: [2, 5], hp: 10 }, { id: 'pipe', at: [7, 3], hp: 10, holds: 'water' }, { id: 'barrel', at: [5, 2], hp: 8, holds: 'oil' }],
    floor: { lies: { oil: [[5, 4], [6, 4], [5, 5]] } },
    five: { her: [[4, 7], 0], blade: [[5, 6], 15], gun: [[3, 7], 30], net: [[7, 7], 45], med: [[6, 7], 60] },
    her: { at: [3, 1], arms: { left: 'rifle', right: 'cannon' }, hp: { core: 54, left: 18, right: 20, legs: 22 } },
    chorus: [voice([4, 2], 55), { id: 'left', at: [1, 2], face: 'S', arms: GUNS, first: 65 }, light({ id: 'high', at: [2, 0], face: 'S', arms: RIFLE, first: 75 })],
    late: [light({ id: 'late-1', at: [9, 2], face: 'W', arms: KNIFE, first: 215, arrives: true }), { id: 'late-2', at: [0, 4], face: 'E', arms: GUNS, first: 225, arrives: true }],
    more: { id: 'right', at: [7, 2], face: 'S', arms: GUNS, first: 60 },
    blow: { tiles: [], line: 6, power: 30 },
    by: 580,
    prize: { id: 'arm/flamer', at: [0, 0] },
  },
  // Two raised plates either side, and her up between them. The first break on any of them doesn't take, so whatever you're breaking,
  // break it twice. Her big attack is on the line you came in on.
  shrug: {
    heights: ['1111221111', '2210000122', '2100000012', '1000000001', '0000000000', '0001111000', '0000000000', '0000000000'],
    cover: [{ id: 'crate', at: [2, 4], hp: 10 }, { id: 'bales', at: [7, 4], hp: 10 }, { id: 'barrel', at: [5, 3], hp: 8, holds: 'oil' }],
    five: { her: [[3, 7], 0], blade: [[5, 6], 15], gun: [[4, 7], 30], net: [[7, 7], 45], med: [[6, 7], 60] },
    her: { at: [5, 0], arms: { left: 'rifle', right: 'cannon' }, hp: { core: 40, left: 16, right: 18, legs: 20 } },
    chorus: [voice([4, 1], 55), { id: 'left', at: [1, 1], face: 'S', arms: GUNS, first: 65 }, light({ id: 'high', at: [8, 1], face: 'S', arms: RIFLE, first: 75 })],
    late: [light({ id: 'late-1', at: [0, 4], face: 'E', arms: KNIFE, first: 215, arrives: true }), { id: 'late-2', at: [9, 4], face: 'W', arms: GUNS, first: 225, arrives: true }],
    more: { id: 'right', at: [6, 1], face: 'S', arms: GUNS, first: 60 },
    blow: { tiles: inRows(6, 7, 2, 7), power: 30 },
    by: 800,
    prize: { id: 'core/plated', at: [4, 0] },
  },
  // A yard of pillars. Nobody can aim at her from further off until she's struck, so somebody has to find her: stand beside her, or wait
  // for her to show herself. Her big attack's on the middle.
  unseen: {
    heights: ['1111111111', '1200000021', '1000000001', '0000000000', '0000000000', '1000000001', '2100000012', '2100000012'],
    blocked: [[2, 2], [7, 2], [4, 4], [1, 5], [8, 5]],
    cover: [{ id: 'crate', at: [3, 3], hp: 10 }, { id: 'bales', at: [6, 5], hp: 10 }, { id: 'drum', at: [5, 2], hp: 8, holds: 'oil' }],
    five: { her: [[4, 7], 0], blade: [[5, 6], 15], gun: [[3, 7], 30], net: [[6, 7], 45], med: [[5, 7], 60] },
    her: { at: [5, 1], arms: { left: 'blade', right: 'cannon' }, hp: { core: 44, left: 18, right: 20, legs: 22 }, move: 4 },
    chorus: [voice([4, 1], 55), { id: 'left', at: [1, 1], face: 'S', arms: GUNS, first: 65 }, light({ id: 'high', at: [8, 1], face: 'S', arms: RIFLE, first: 75 })],
    late: [light({ id: 'late-1', at: [0, 3], face: 'E', arms: KNIFE, first: 215, arrives: true }), { id: 'late-2', at: [9, 3], face: 'W', arms: GUNS, first: 225, arrives: true }],
    more: { id: 'right', at: [6, 1], face: 'S', arms: GUNS, first: 60 },
    blow: { tiles: inRows(4, 5, 2, 7), power: 30 },
    by: 700,
    prize: { id: 'legs/runners', at: [0, 0] },
  },
  // A long hall cut into lanes. Whoever of hers charges in a straight line leaves it iced, and nobody can run on ice; her cannon comes
  // down the lane she faces.
  freeze: {
    heights: ['2222222222', '1111111111', '0000000000', '0000000000', '0000000000', '0000000000', '1000000001', '1000000001'],
    blocked: [[3, 3], [3, 4], [6, 3], [6, 4]],
    cover: [{ id: 'crate', at: [1, 4], hp: 10 }, { id: 'bales', at: [8, 4], hp: 10 }, { id: 'pipe', at: [5, 5], hp: 8, holds: 'water' }],
    five: { her: [[4, 7], 0], blade: [[5, 6], 15], gun: [[3, 7], 30], net: [[6, 7], 45], med: [[2, 7], 60] },
    her: { at: [4, 1], arms: { left: 'rifle', right: 'cannon' }, hp: { core: 46, left: 18, right: 20, legs: 22 }, move: 4 },
    chorus: [voice([5, 1], 55), { id: 'left', at: [1, 1], face: 'S', arms: GUNS, first: 65 }, light({ id: 'high', at: [8, 0], face: 'S', arms: RIFLE, first: 75 })],
    late: [light({ id: 'late-1', at: [0, 2], face: 'E', arms: KNIFE, first: 215, arrives: true }), { id: 'late-2', at: [9, 2], face: 'W', arms: GUNS, first: 225, arrives: true }],
    more: { id: 'right', at: [7, 1], face: 'S', arms: GUNS, first: 60 },
    blow: { tiles: [], line: 7, power: 30 },
    by: 700,
    prize: { id: 'legs/anchors', at: [9, 0] },
  },
  // Pens with low walls. Three of hers round the same one of yours strike as one, so keep them apart: a pack that can't close is three
  // soldiers.
  pack: {
    heights: ['1112222111', '1110000111', '0000000000', '0000000000', '0100000010', '0100000010', '0000000000', '0000000000'],
    blocked: [[3, 3], [6, 3]],
    cover: [{ id: 'crate', at: [2, 5], hp: 10 }, { id: 'bales', at: [7, 5], hp: 10 }, { id: 'barrel', at: [5, 2], hp: 8, holds: 'oil' }],
    five: { her: [[3, 7], 0], blade: [[5, 6], 15], gun: [[4, 7], 30], net: [[7, 7], 45], med: [[6, 7], 60] },
    her: { at: [5, 0], arms: { left: 'blade', right: 'cannon' }, hp: { core: 46, left: 18, right: 30, legs: 26 }, move: 1 },
    chorus: [voice([4, 1], 55), { id: 'left', at: [1, 1], face: 'S', arms: KNIFE, first: 65 }, { id: 'high', at: [8, 1], face: 'S', arms: KNIFE, first: 75 }, light({ id: 'right', at: [6, 1], face: 'S', arms: KNIFE, first: 60 })],
    late: [light({ id: 'late-1', at: [0, 3], face: 'E', arms: KNIFE, first: 215, arrives: true }), { id: 'late-2', at: [9, 3], face: 'W', arms: GUNS, first: 225, arrives: true }],
    more: light({ id: 'near', at: [3, 1], face: 'S', arms: KNIFE, first: 70 }),
    blow: { tiles: inRows(4, 6, 1, 8), power: 30 },
    by: 900,
    prize: { id: 'arm/lance', at: [3, 0] },
  },
  // A hall half in the dark. She lights one side of you each turn and comes in from the other: her blow from in front lands on the flank
  // that isn't lit, and which that is is on the forecast before anybody moves.
  unlit: {
    heights: ['2222222222', '2110000112', '1000000001', '0000000000', '0000000000', '0011001100', '0000000000', '0000000000'],
    cover: [{ id: 'crate', at: [1, 4], hp: 10 }, { id: 'bales', at: [8, 4], hp: 10 }, { id: 'barrel', at: [5, 2], hp: 8, holds: 'oil' }],
    five: { her: [[4, 7], 0], blade: [[5, 6], 15], gun: [[3, 7], 30], net: [[6, 7], 45], med: [[5, 7], 60] },
    her: { at: [4, 0], arms: { left: 'blade', right: 'cannon' }, hp: { core: 84, left: 18, right: 30, legs: 26 } },
    chorus: [voice([5, 1], 55), { id: 'left', at: [1, 2], face: 'S', arms: GUNS, first: 65 }, light({ id: 'high', at: [8, 0], face: 'S', arms: RIFLE, first: 75 })],
    late: [light({ id: 'late-1', at: [0, 3], face: 'E', arms: KNIFE, first: 215, arrives: true }), { id: 'late-2', at: [9, 3], face: 'W', arms: GUNS, first: 225, arrives: true }],
    more: { id: 'right', at: [7, 2], face: 'S', arms: GUNS, first: 60 },
    blow: { tiles: [], line: 6, power: 30 },
    by: 520,
    prize: { id: 'core/reactor', at: [0, 0] },
  },
}

/** `lieutenant-nacre-outer`: the board for a Lieutenant of that people (Act I). She leaves at half her Core, or when her count's broken
 * and she's had enough; driving her off wins it. */
export function lieutenant(people: string): Mission {
  const way = WAYS[people]!, yard = YARDS[way]
  if (!yard) throw new Error(`${people} fights on a board of the first release's`)
  // Whoever leaves a decoy keeps her own close: they stay by her, so running at her is running into them.
  const theirs = (f: Foe): UnitSetup => ({ ...CHORUS, ...f, side: 'foe', way, ...(yard.her.guarded && !f.arrives && { guards: 'lieutenant' }) })
  const blow = (id: string, at: number): CountSetup => ({ id, unit: 'lieutenant', part: 'right', at, ...yard.blow })
  return {
    id: `lieutenant-${people.replace('.', '-')}`,
    heights: yard.heights,
    blocked: yard.blocked ?? [],
    cover: yard.cover,
    ...(yard.floor && { floor: yard.floor }),
    units: [
      ...theFive(yard.five, 'N'),
      { ...SOLDIER, id: 'lieutenant', slot: `${people}.lieutenant-1`, tier: 'lieutenant', way, at: yard.her.at, face: 'S', hp: yard.her.hp, arms: yard.her.arms, move: yard.her.move ?? 3, ...(yard.her.hovers && { hovers: true }), first: 40, retreats: true },
      ...[...yard.chorus, ...yard.late].map(theirs),
    ],
    counts: [blow('blow', 290)],
    goal: { kind: 'beat', unit: 'lieutenant', by: yard.by },
    orders: 2,
    prizes: [yard.prize],
    fewer: ['late-2'],
    more: [theirs(yard.more)],
    again: [blow('blow-2', 490)],
    hangar: true,
    bar: 15,
    rewinds: 3,
  }
}

/** The peoples with a board here: every one but the first release's two. */
export const LIEUTENANTS: readonly Mission[] = Object.entries(WAYS).filter(([, way]) => way && YARDS[way]).map(([people]) => lieutenant(people))
