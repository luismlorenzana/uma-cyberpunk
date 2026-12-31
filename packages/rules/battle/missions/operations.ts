// The first release's Operations boards (docs/operations.md): one for each fight in the first release's chapters that the
// first fights and the lead fights don't already have, each about one of the canon's objectives. Act III's are at Mark 3, and
// two of them are the second of two linked boards. Proved in `operations.test.ts`.
import { atMark } from '../rig'
import type { Mark, Mission, Tile, UnitSetup } from '../types'
import { theFive, type Seat } from './five'

const SOLDIER = { side: 'foe', hp: { core: 18, left: 8, right: 8, legs: 10 }, charge: 1, move: 3, climb: 1, every: 100, reactions: ['counter'] } as const satisfies Partial<UnitSetup>
const CHORUS = { ...SOLDIER, sings: true } as const satisfies Partial<UnitSetup>
const LIGHT = { hp: { core: 14, left: 6, right: 6, legs: 8 } } as const satisfies Partial<UnitSetup>
const GUNS = { left: 'shield', right: 'machine-gun' } as const, KNIFE = { left: null, right: 'blade' } as const, RIFLE = { left: null, right: 'rifle' } as const
/** Somebody who carries a big gun on a plate. Break the gun and what it's winding up never comes. */
const HEAVY = { ...SOLDIER, hp: { core: 30, left: 14, right: 14, legs: 16 }, arms: { left: 'plate', right: 'cannon' }, move: 2 } as const satisfies Partial<UnitSetup>
/** A gun on a post. It shoots whoever's nearest, and a Deck can take it over. */
const TURRET = { side: 'foe', fixed: true, machine: true, hp: { core: 10, left: 0, right: 8, legs: 8 }, arms: { left: null, right: 'rifle' }, charge: 0, move: 0, climb: 0, every: 100, reactions: [] } as const satisfies Partial<UnitSetup>

type Places = Readonly<Record<Seat, readonly [at: Tile, first: number]>>
/** Theirs, at the act's Mark. */
const at = (mark: Mark) => (u: UnitSetup): UnitSetup => (mark === 1 ? u : atMark(u, mark))
const ring = ([x, z]: Tile): Tile[] => [[x, z - 1], [x + 1, z], [x, z + 1], [x - 1, z]]

/** A yard on three levels with a gantry along the back. A lead voice and her Chorus, and two more of them in round three. */
function sweep(id: string, mark: Mark, extra: Partial<Mission> = {}, fuller = false): Mission {
  const theirs = at(mark)
  return {
    id,
    heights: [
      '2222222222',
      '2211111122',
      '1100000011',
      '0000000000',
      '0000000000',
      '0000000000',
      '0000000000',
      '0000000000',
    ],
    blocked: [[3, 5], [6, 5]],
    cover: [{ id: 'crate', at: [2, 4], hp: 10 }, { id: 'barrel', at: [5, 3], hp: 8, holds: 'oil' }, { id: 'bales', at: [7, 4], hp: 10 }],
    units: [
      ...theFive({ her: [[1, 7], 0], blade: [[4, 6], 15], gun: [[5, 7], 30], net: [[7, 7], 45], med: [[3, 7], 60] }, 'N', mark),
      ...([
        { ...CHORUS, id: 'voice', tier: 'voice', at: [5, 1], face: 'S', arms: GUNS, first: 50 },
        { ...CHORUS, id: 'left', at: [1, 2], face: 'S', arms: GUNS, first: 60 },
        { ...CHORUS, ...LIGHT, id: 'knife', at: [6, 3], face: 'S', arms: KNIFE, first: 65 },
        { ...SOLDIER, ...LIGHT, id: 'high', at: [3, 0], face: 'S', arms: RIFLE, first: 80 },
        ...(fuller ? [{ ...CHORUS, id: 'right', at: [8, 2], face: 'S', arms: GUNS, first: 70 } as const] : []),
        { ...CHORUS, ...LIGHT, id: 'late-1', at: [0, 4], face: 'E', arms: KNIFE, first: 215, arrives: true },
        { ...CHORUS, id: 'late-2', at: [9, 4], face: 'W', arms: GUNS, first: 225, arrives: true },
      ] satisfies UnitSetup[]).map(theirs),
    ],
    counts: [],
    goal: { kind: 'clear', by: 900 },
    landings: [{ her: [0, 6], blade: [1, 5], gun: [0, 5], net: [1, 7], med: [0, 7] }],
    orders: 2,
    prizes: [{ id: 'legs/anchors', at: [9, 0] }],
    fewer: ['late-2'],
    more: [theirs(fuller ? { ...CHORUS, id: 'late-3', at: [9, 5], face: 'W', arms: GUNS, first: 235, arrives: true } : { ...CHORUS, id: 'right', at: [8, 2], face: 'S', arms: GUNS, first: 70 })],
    hangar: true,
    ...(mark !== 1 && { mark }),
    bar: 10,
    rewinds: 3,
    ...extra,
  }
}

const MAST: Tile[] = [[9, 0], [9, 1], [8, 1]]
/** Two roofs with a street between them. The place is on the far one, up its mast. The stair to it is shut, and opens from a
 * terminal in the street; the long way's along the near roof and over the bridge, and they're standing on it. */
function roofs(id: string, mark: Mark): Mission {
  const theirs = at(mark)
  return {
    id,
    heights: [
      '1111111222',
      '1111111022',
      '0000000022',
      '0000000011',
      '0000000000',
      '0000000000',
      '0000000000',
      '0000000000',
    ],
    blocked: [[7, 1], [7, 2], [5, 5]],
    cover: [{ id: 'crate', at: [2, 3], hp: 10 }, { id: 'barrel', at: [6, 3], hp: 8, holds: 'oil' }],
    switches: [{ id: 'stair', at: [5, 5], cost: 1, does: 'door', tiles: [[8, 3], [9, 3]] }],
    units: [
      ...theFive({ her: [[0, 7], 0], blade: [[2, 6], 15], gun: [[1, 7], 30], net: [[3, 7], 45], med: [[1, 6], 60] }, 'N', mark),
      ...([
        { ...TURRET, id: 'mast', at: [8, 0], face: 'S', first: 40 },
        { ...SOLDIER, id: 'bridge', at: [6, 0], face: 'W', arms: GUNS, first: 50 },
        { ...SOLDIER, ...LIGHT, id: 'roof', at: [3, 0], face: 'S', arms: RIFLE, first: 60 },
        { ...SOLDIER, id: 'stair-guard', at: [8, 4], face: 'W', arms: GUNS, first: 70 },
        { ...SOLDIER, ...LIGHT, id: 'top', at: [8, 2], face: 'S', arms: KNIFE, first: 75 },
        { ...SOLDIER, ...LIGHT, id: 'street', at: [5, 3], face: 'S', arms: KNIFE, first: 80 },
        { ...SOLDIER, id: 'late-1', at: [9, 6], face: 'W', arms: GUNS, first: 210, arrives: true },
        { ...SOLDIER, ...LIGHT, id: 'late-2', at: [0, 0], face: 'E', arms: RIFLE, first: 230, arrives: true },
      ] satisfies UnitSetup[]).map(theirs),
    ],
    counts: [],
    goal: { kind: 'reach', tiles: MAST, by: 800 },
    landings: [{ her: [9, 7], blade: [7, 6], gun: [8, 7], net: [6, 7], med: [7, 7] }],
    orders: 2,
    prizes: [{ id: 'core/light', at: [0, 1] }],
    fewer: ['late-2'],
    more: [theirs({ ...SOLDIER, ...LIGHT, id: 'late-3', at: [4, 0], face: 'S', arms: RIFLE, first: 240, arrives: true })],
    hangar: true,
    ...(mark !== 1 && { mark }),
    bar: 10,
    rewinds: 3,
  }
}

/** A terminal in the middle of a yard, a sniper up the back, and more of them coming in from both ends. The heavy on the gantry
 * winds up a shell on the terminal: step away, or break her gun. */
function relay(id: string, mark: Mark, terminal: string, extra: Partial<Mission> = {}, waves: readonly UnitSetup[] = []): Mission {
  const theirs = at(mark), at4: Tile = [4, 4]
  return {
    id,
    heights: [
      '2222222222',
      '2221111222',
      '1100000011',
      '0000000000',
      '0000000000',
      '0000000000',
      '0000000000',
      '0000000000',
    ],
    blocked: [at4],
    cover: [{ id: 'crate', at: [3, 3], hp: 10 }, { id: 'crate-2', at: [6, 5], hp: 10 }, { id: 'drum', at: [5, 2], hp: 8, holds: 'oil' }],
    switches: [{ id: terminal, at: at4, cost: 1, does: 'hack' }],
    units: [
      ...theFive({ her: [[3, 7], 0], blade: [[5, 6], 15], gun: [[4, 7], 30], net: [[5, 7], 45], med: [[6, 7], 60] }, 'N', mark),
      ...([
        { ...SOLDIER, ...LIGHT, id: 'sniper', at: [4, 0], face: 'S', arms: RIFLE, first: 40 },
        { ...HEAVY, id: 'heavy', at: [8, 1], face: 'S', first: 55 },
        { ...SOLDIER, id: 'left', at: [1, 2], face: 'S', arms: GUNS, first: 60 },
        { ...SOLDIER, ...LIGHT, id: 'right', at: [8, 3], face: 'W', arms: KNIFE, first: 70 },
        { ...SOLDIER, id: 'west', at: [0, 5], face: 'E', arms: GUNS, first: 160, arrives: true },
        { ...SOLDIER, ...LIGHT, id: 'east', at: [9, 5], face: 'W', arms: KNIFE, first: 170, arrives: true },
        { ...SOLDIER, id: 'east-2', at: [9, 6], face: 'W', arms: GUNS, first: 260, arrives: true },
        ...waves,
      ] satisfies UnitSetup[]).map(theirs),
    ],
    counts: [{ id: 'shell', unit: 'heavy', part: 'right', at: 240, tiles: [at4, ...ring(at4)], power: 22 }],
    goal: { kind: 'hack', terminal, needs: 4, by: 800 },
    landings: [{ her: [0, 7], blade: [1, 6], gun: [0, 6], net: [1, 7], med: [2, 7] }],
    orders: 2,
    prizes: [{ id: 'arm/flamer', at: [0, 0] }],
    fewer: ['east-2'],
    more: [theirs({ ...SOLDIER, ...LIGHT, id: 'east-3', at: [9, 4], face: 'W', arms: RIFLE, first: 180, arrives: true })],
    again: [{ id: 'shell-2', unit: 'heavy', part: 'right', at: 440, tiles: [at4, ...ring(at4)], power: 22 }],
    hangar: true,
    ...(mark !== 1 && { mark }),
    bar: 10,
    rewinds: 3,
    ...extra,
  }
}

// --- Act I

export const SWEEP = sweep('the-sweep', 1)
export const ROOFS = roofs('the-roofs', 1)
export const RELAY = relay('the-relay', 1, 'relay')

/** Shift change's platform at another hour, with all five of yours: more guards, and the relief in round three. */
const PLATFORM = {
  heights: ['1112222111', '1111001111', '0000000000', '0000000000', '0000000000', '0000000000', '0000000000'],
  blocked: [[7, 5], [8, 5], [3, 5]] as Tile[],
} as const
const GUARD = { ...SOLDIER, guards: 'dockhand' } as const satisfies Partial<UnitSetup>
export const CAGE_CAR: Mission = {
  id: 'the-cage-car',
  ...PLATFORM,
  cover: [{ id: 'crate', at: [5, 4], hp: 10 }, { id: 'drum', at: [3, 2], hp: 8, holds: 'oil' }],
  units: [
    ...theFive({ her: [[0, 3], 0], blade: [[1, 5], 15], gun: [[0, 5], 30], net: [[1, 6], 45], med: [[0, 6], 60] }, 'E'),
    { id: 'dockhand', side: 'foe', at: [3, 3], face: 'E', hp: { core: 30, left: 12, right: 12, legs: 24 }, arms: { left: null, right: 'loader' },
      charge: 0, move: 3, climb: 1, every: 100, first: 90, reactions: [],
      collar: { march: 2, route: [[3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [8, 2], [9, 2]] } },
    { ...GUARD, id: 'near', at: [2, 3], face: 'W', arms: GUNS, first: 30, escort: true },
    { ...GUARD, id: 'far', at: [4, 4], face: 'W', arms: GUNS, first: 50 },
    { ...GUARD, ...LIGHT, id: 'knife', at: [5, 2], face: 'W', arms: KNIFE, first: 60 },
    { ...GUARD, ...LIGHT, id: 'watch', at: [6, 0], face: 'S', arms: RIFLE, first: 70 },
    { ...GUARD, id: 'post', at: [6, 4], face: 'W', arms: GUNS, first: 75 },
    { ...GUARD, ...LIGHT, id: 'gantry', at: [8, 0], face: 'S', arms: RIFLE, first: 85 },
    { ...GUARD, id: 'relief', at: [9, 4], face: 'W', arms: GUNS, first: 250, arrives: true },
    { ...GUARD, ...LIGHT, id: 'relief-2', at: [9, 5], face: 'W', arms: RIFLE, first: 270, arrives: true },
    { ...GUARD, id: 'relief-3', at: [9, 3], face: 'W', arms: GUNS, first: 290, arrives: true },
  ],
  counts: [],
  goal: { kind: 'rescue', unit: 'dockhand', exit: [[0, 4], [0, 5]] },
  landings: [{ her: [1, 2], blade: [2, 2], gun: [0, 2], net: [1, 1], med: [0, 1] }],
  orders: 2,
  prizes: [{ id: 'legs/runners', at: [8, 1] }],
  fewer: ['gantry', 'relief-3'],
  more: [{ ...GUARD, id: 'back', at: [2, 5], face: 'W', arms: GUNS, first: 50 }],
  hangar: true,
  bar: 15,
  rewinds: 3,
}

// --- Act III: a pair's ten, as two fives on two linked boards

/** More of them, in rounds four and five, for a crew that's learned enough to clear the yard before the terminal's done. */
const LATE_WAVES: UnitSetup[] = [
  { ...SOLDIER, id: 'west-2', at: [0, 6], face: 'E', arms: GUNS, first: 330, arrives: true },
  { ...SOLDIER, ...LIGHT, id: 'east-4', at: [9, 4], face: 'W', arms: KNIFE, first: 360, arrives: true },
  { ...SOLDIER, ...LIGHT, id: 'west-3', at: [0, 4], face: 'E', arms: RIFLE, first: 430, arrives: true },
]

/** The gate's lock, worked from the relay's yard at the third act's Mark. The lights are a terminal too. */
export const GATE = relay('the-gate', 3, 'lock', {
  goal: { kind: 'hack', terminal: 'lock', needs: 4, by: 700 },
  switches: [{ id: 'lock', at: [4, 4], cost: 1, does: 'hack' }, { id: 'lights', at: [9, 2], cost: 1, does: 'dark' }],
  prizes: [{ id: 'core/plated', at: [0, 0] }],
  bar: 15,
  // The picket over the first crossing (docs/bridge.md, "Six cues"): what's left of her is over the lock.
  above: {
    guns: [{ id: 'landing', at: 70, shells: { tiles: [[2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]], power: 12 } }, { id: 'landing-2', at: 170, shells: { tiles: [[3, 5], [4, 5], [5, 5], [3, 6], [4, 6], [5, 6]], power: 12 } }],
    tail: [{ id: 'lock-shells', at: 330, shells: { tiles: [[3, 3], [5, 3], [3, 5], [5, 5]], power: 7 } }],
    relay: [0, 9].map((x, i): UnitSetup => atMark({ side: 'foe', id: `turret-${i + 1}`, at: [x, 1], face: 'S', hp: { core: 8, left: 0, right: 6, legs: 8 }, arms: { left: null, right: 'rifle' }, charge: 0, move: 0, climb: 0, every: 100, first: 55 + i * 35, reactions: [], steady: true, machine: true }, 3)),
    hangar: ['west', 'east'],
    ledge: { her: [0, 7], blade: [1, 6], gun: [0, 6], net: [1, 7], med: [2, 7] },
  },
}, LATE_WAVES)

const FAR_EXIT: Tile[] = [[10, 3], [10, 4]]
/** The far side of the gate. Somebody you're bringing through walks from the left to the way out on the right, through the gate
 * in the wall, which only opens from its terminal. If the first five worked the lock, two of the garrison went back to it, and if
 * they put the lights out as well, it's dark here for a while. */
export const FAR_SIDE: Mission = {
  id: 'the-far-side',
  heights: [
    '11111211111',
    '11111211111',
    '00000000000',
    '00000000000',
    '00000000000',
    '00000000000',
    '00000000000',
  ],
  blocked: [[5, 2], [5, 5], [5, 6], [4, 1]],
  cover: [{ id: 'crate', at: [3, 4], hp: 14 }, { id: 'barrel', at: [7, 4], hp: 10, holds: 'oil' }, { id: 'bales', at: [8, 5], hp: 14 }],
  switches: [{ id: 'gate', at: [4, 1], cost: 1, does: 'door', tiles: [[5, 3], [5, 4]] }],
  units: [
    ...theFive({ her: [[0, 3], 0], blade: [[2, 3], 15], gun: [[2, 5], 30], net: [[0, 5], 45], med: [[1, 5], 60] }, 'E', 3),
    atMark({ id: 'ward', side: 'crew', ward: true, at: [1, 4], face: 'E', hp: { core: 40, left: 12, right: 12, legs: 16 }, arms: { left: null, right: null }, charge: 0, move: 3, climb: 0, every: 100, first: 70, reactions: [] }, 3),
    ...([
      { ...SOLDIER, id: 'post', at: [7, 3], face: 'W', arms: GUNS, first: 40 },
      { ...SOLDIER, id: 'post-2', at: [7, 5], face: 'W', arms: GUNS, first: 55 },
      { ...SOLDIER, ...LIGHT, id: 'high', at: [8, 0], face: 'S', arms: RIFLE, first: 65 },
      { ...SOLDIER, id: 'voice', tier: 'voice', sings: true, at: [9, 1], face: 'W', arms: GUNS, first: 75 },
      { ...SOLDIER, ...LIGHT, id: 'knife', at: [6, 6], face: 'W', arms: KNIFE, first: 85 },
      { ...SOLDIER, id: 'gate-guard', at: [6, 4], face: 'W', arms: GUNS, first: 45 },
      { ...SOLDIER, ...LIGHT, id: 'high-2', at: [6, 0], face: 'S', arms: KNIFE, first: 60 },
      { ...SOLDIER, ...LIGHT, id: 'late-1', at: [0, 2], face: 'E', arms: KNIFE, first: 260, arrives: true },
      { ...SOLDIER, id: 'late-2', at: [10, 6], face: 'W', arms: GUNS, first: 230, arrives: true },
    ] satisfies UnitSetup[]).map((u) => atMark(u, 3)),
  ],
  counts: [],
  goal: { kind: 'escort', unit: 'ward', exit: FAR_EXIT, by: 800 },
  after: { from: 'the-gate', links: [{ when: 'won', without: ['gate-guard'] }, { when: { used: 'lights' }, dark: 150 }] },
  landings: [{ her: [1, 2], blade: [2, 2], gun: [3, 2], net: [0, 2], med: [1, 3] }],
  orders: 2,
  prizes: [{ id: 'arm/lance', at: [10, 0] }],
  fewer: ['late-2'],
  more: [atMark({ ...SOLDIER, id: 'late-3', at: [10, 2], face: 'W', arms: GUNS, first: 240, arrives: true }, 3)],
  hangar: true,
  mark: 3,
  bar: 15,
  rewinds: 3,
}

/** The way in to where the Herald is, cleared at the third act's Mark. There's grating on the gantry, and a cable to it. */
export const APPROACH = sweep('the-approach', 3, {
  // A Reach's arrival, or the Palinode's, flies over it (docs/bridge.md, "The later acts' sorties").
  overhead: true,
  floor: { grating: [[1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1]] },
  blocked: [[3, 5], [6, 5], [0, 2]],
  switches: [{ id: 'cable', at: [0, 2], cost: 1, does: 'live' }],
  prizes: [{ id: 'legs/hovers', at: [9, 0] }],
  goal: { kind: 'clear', by: 800 },
  bar: 15,
})

/** The road fights of Act III's pair chapters: two of Act I's boards at the third act's Mark, the relay with the gate's late waves. */
export const SWEEP_3 = sweep('the-sweep-3', 3)
export const RELAY_3 = relay('the-relay-3', 3, 'relay', { goal: { kind: 'hack', terminal: 'relay', needs: 4, by: 700 }, bar: 15 }, LATE_WAVES)
