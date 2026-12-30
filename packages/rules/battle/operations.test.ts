// Operations (docs/operations.md): the canon's seven objectives, the first release's boards, each by the six rules every mission
// passes (docs/rpg/definition.md §6), and a pair's two linked boards.
import { describe, expect, it } from 'vitest'
import { boardFor, careful, CHAPTER_FIGHTS, foeTurn, linked, managed, MISSIONS, play, prepare, reached, replay, result, rushes, setupOf, sideOf, step, unitOf, waits, WAYS, type Crew, type Fight, type Mission, type Player, type State, type Terms } from './index'

/** By the third act a crew has learned something, as the conductor's test has it. */
const LATER: Crew = Object.fromEntries(['her', 'blade', 'gun', 'net', 'med'].map((id) => [id, { level: 12, ranks: { bulwark: 3, thruster: 3, launcher: 3, deck: 3, med: 3 } }]))
/** The far side as a careful crossing comes to it: the first five worked the lock. */
const LOCKED: Terms = { before: { won: true, used: ['lock'], beaten: [], found: [] } }
const BOARDS = [
  ['the-sweep', 'clear', undefined], ['the-roofs', 'reach', undefined], ['the-cage-car', 'rescue', undefined], ['the-relay', 'hack', undefined],
  ['the-sweep-3', 'clear', LATER], ['the-relay-3', 'hack', LATER], ['the-gate', 'hack', LATER], ['the-far-side', 'escort', LATER, LOCKED], ['the-approach', 'clear', LATER],
] as const
function fight(mission: string, player: Player, crew?: Crew, seed = 7, terms?: Terms): Fight {
  let f = prepare(mission, seed, {}, undefined, crew, terms)
  while (!f.state.over && f.turns.length < 80) f = step(f, player(f.state))
  return f
}
/** How often a player who chooses well that often wins, over that many seeds. It lets the worker breathe between fights, so a long run
 * doesn't hold up the test runner's own messages on a slow machine (#294). */
async function wins(mission: string, good: number, n: number, crew?: Crew, terms?: Terms): Promise<number> {
  let won = 0
  for (let i = 0; i < n; i += 1) {
    if (fight(mission, careful(good, i), crew, i, terms).state.over?.won) won += 1
    await new Promise((r) => setImmediate(r))
  }
  return won / n
}
/** Plays on with the crew waiting, until `until` says stop. */
function waitUntil(s: State, until: (s: State) => boolean): State {
  while (!s.over && !until(s)) s = play(s, sideOf(s, s.acting!) === 'crew' ? waits(s) : foeTurn(s)).state
  return s
}

describe.each(BOARDS)('%s, by the six rules', (id, kind, crew, terms?: Terms) => {
  const m: Mission = MISSIONS[id]!
  it(`is about one of the canon's objectives: ${kind}`, () => { expect(m.goal.kind).toBe(kind) })
  it.each([['waits', waits], ['only runs at the goal', rushes]] as const)('1 and 2. is lost by somebody who only %s', (_, player) => {
    expect(fight(id, player, crew, 7, terms).state.over).toMatchObject({ won: false })
  })
  it('3. a quarter of the board is off the ground, on two levels or more', () => {
    const levels = [...m.heights.join('')].map(Number)
    expect(levels.filter(Boolean).length / levels.length).toBeGreaterThanOrEqual(0.25)
    expect(Math.max(...levels)).toBeGreaterThanOrEqual(2)
  })
  it('4, 5 and 6. there’s something on the board to use, something changes by round three, and something worth fetching', () => {
    expect((m.switches ?? []).filter((w) => w.does !== 'hack').length + m.cover.filter((c) => c.holds).length).toBeGreaterThan(0)
    expect(m.units.some((u) => u.arrives && u.first <= 300) || (m.changes ?? []).some((c) => c.at <= 300) || m.counts.some((c) => c.at <= 300)).toBe(true)
    expect(m.prizes).toHaveLength(1)
  })
  it('has somewhere else to come down, for the plan', () => {
    const landing = m.landings![0]!, { state } = prepare(id, 7, {}, undefined, crew, { ...terms, landing: 1 })
    for (const [seat, at] of Object.entries(landing)) expect([unitOf(state, seat).x, unitOf(state, seat).z]).toEqual(at)
  })
  it('can be won, and plays back the same', () => {
    const f = fight(id, careful(1, 0), crew, 7, terms)
    expect(f.state.over).toEqual({ won: true })
    expect(replay(id, 7, f.turns, {}, undefined, crew, terms).state).toEqual(f.state)
    expect(result(f, { her: 'h1' })!.barSpent).toEqual({ h1: m.bar })
  }, 60_000)
  it('is fair: random taps hardly ever win, and good choices win most of the time', async () => {
    expect(await wins(id, 0, 10, crew, terms)).toBeLessThan(0.1)
    // Over forty seeds every one of them is between 60% and 85%.
    const good = await wins(id, 0.85, 16, crew, terms)
    expect(good).toBeGreaterThan(0.45)
    expect(good).toBeLessThan(0.97)
  }, 120_000)
})

describe('the objectives', () => {
  it('defeat all: the ones still on their way count, so it isn’t over until they’ve come and gone', () => {
    const { state } = prepare('the-sweep', 7)
    const all = state.units.filter((u) => sideOf(state, u.id) === 'foe')
    for (const u of all.filter((x) => x.here)) u.kneels = true
    const later = waitUntil(play(state, waits(state)).state, (s) => s.units.some((u) => u.id === 'late-1' && u.here))
    expect(later.over).toBeNull()
    expect(prepare('the-sweep', 7).state.mission.goal).toEqual({ kind: 'clear', by: 900 })
  })
  it('reach: the place is taken by somebody of yours on it with nobody of theirs beside her', () => {
    const { state } = prepare('the-roofs', 7), her = unitOf(state, 'her')
    ;[her.x, her.z] = [8, 1]
    expect(reached(state)).toBe(false)
    for (const u of state.units.filter((x) => sideOf(state, x.id) === 'foe' && !setupOf(state.mission, x.id).fixed)) u.kneels = true
    expect(reached(state)).toBe(true)
  })
  it('escort: whoever you bring through only walks, and if she’s hurt it’s lost', () => {
    const f = fight('the-far-side', waits, LATER)
    expect(f.state.over).toEqual({ won: false, why: 'hurt' })
    expect(unitOf(f.state, 'ward').kneels).toBe(true)
    expect(result(f, { her: 'h1' })!.freed).toBeUndefined()
  })
  it('hack: only a Deck works the terminal, from beside it, a Charge a go, and it’s done when it’s had enough', () => {
    let { state } = prepare('the-relay', 7)
    const net = unitOf(state, 'net'), blade = unitOf(state, 'blade')
    ;[net.x, net.z] = [4, 5]
    ;[blade.x, blade.z] = [3, 4]
    for (const id of ['net', 'blade']) unitOf(state, id).charge = 3
    state = waitUntil(state, (s) => s.acting === 'blade')
    expect(() => play(state, { unit: 'blade', to: [3, 4], use: 'relay' })).toThrow()
    state = waitUntil(play(state, waits(state)).state, (s) => s.acting === 'net')
    const worked = play(state, { unit: 'net', to: [4, 5], use: 'relay' }).state
    expect([worked.worked, unitOf(worked, 'net').charge]).toEqual([1, unitOf(state, 'net').charge - 1])
    expect(worked.over).toBeNull()
  })
})

describe('two linked boards', () => {
  it('what the first five managed is plain data, kept with the second', () => {
    const f = fight('the-gate', careful(1, 0), LATER)
    const done = managed(f.state)
    expect(done.won).toBe(true)
    expect(done.used).toContain('lock')
    expect(JSON.parse(JSON.stringify(done))).toEqual(done)
    expect(() => managed(prepare('the-gate', 7).state)).toThrow()
  })
  it('the crossing: if the lock was worked, one of the garrison went back to it; if the lights went out, it starts dark here', () => {
    const far = MISSIONS['the-far-side']!
    expect(linked(far, { won: true, used: ['lock'], beaten: [], found: [] }).units.map((u) => u.id)).not.toContain('gate-guard')
    expect(linked(far, { won: false, used: ['lights'], beaten: [], found: [] }).units.map((u) => u.id)).toContain('gate-guard')
    expect(prepare('the-far-side', 7, {}, undefined, LATER, { before: { won: false, used: ['lights'], beaten: [], found: [] } }).state.dark).toBe(150)
    expect(prepare('the-far-side', 7, {}, undefined, LATER).state.dark).toBe(0)
  })
  it('the expedition: if the approach was cleared, the Herald’s second wave never comes; a live gantry gives everybody a Charge', () => {
    const won = { won: true, used: ['cable'], beaten: [], found: [] }
    const plain = prepare('the-conductor', 7, {}, undefined, LATER).state, after = prepare('the-conductor', 7, {}, undefined, LATER, { before: won }).state
    expect(after.units.map((u) => u.id)).not.toContain('late-1')
    expect(unitOf(after, 'gun').charge).toBe(unitOf(plain, 'gun').charge + 1)
    expect(() => linked(MISSIONS['dry-lock']!, won)).toThrow()
  })
  it('a pair’s crossing plays on two linked boards, and the second plays back the same from what the first left', () => {
    const first = fight('the-gate', careful(1, 0), LATER), before = managed(first.state)
    const second = fight('the-far-side', careful(1, 0), LATER, 7, { before })
    expect(second.state.over).toEqual({ won: true })
    expect(replay('the-far-side', 7, second.turns, {}, undefined, LATER, { before }).state).toEqual(second.state)
  }, 60_000)
  it('the second board is easier for what the first five managed', async () => {
    const won = { won: true, used: ['lock'], beaten: [], found: [] }, lost = { won: false, used: [], beaten: [], found: [] }
    expect(await wins('the-far-side', 0.85, 10, LATER, { before: won })).toBeGreaterThan(await wins('the-far-side', 0.85, 10, LATER, { before: lost }))
  }, 120_000)
})

describe('the first release’s chapters', () => {
  it('every chapter’s fight has a board, and a pair’s objective is two', () => {
    for (const [chapter, { road, objective }] of Object.entries(CHAPTER_FIGHTS)) for (const board of [road, objective].flat()) expect(MISSIONS[board], `${chapter}: ${board}`).toBeDefined()
    expect(boardFor('party/12/strike/road')).toBe('the-sweep')
    expect(boardFor('party/12/freed/objective')).toBe('the-cage-car')
    expect(boardFor('pair/6/crossing/objective')).toEqual(['the-gate', 'the-far-side'])
    expect(MISSIONS['the-far-side']!.after!.from).toBe('the-gate')
    expect(MISSIONS['the-conductor']!.after!.from).toBe('the-approach')
    expect(boardFor('home/arclight/capital/objective')).toBe('capital-arclight')
    expect(boardFor('home/far-meridian/node/objective')).toBe('queen-far-meridian-outer')
    expect(boardFor('home/elsewhere/node/objective')).toBeUndefined()
  })
  it('a Lieutenant’s own fight is her people’s way, whichever of their five she is, and every way has one', () => {
    expect(boardFor('party/1/lieutenant/objective', ['arclight.outer.lieutenant-1'])).toBe('the-challenge')
    expect(boardFor('party/12/lieutenant/objective', ['arclight.inner.lieutenant-2'])).toBe('the-last-way')
    expect(boardFor('party/8/lieutenant/objective', ['far-meridian.inner.lieutenant-1'])).toBe('lieutenant-far-meridian-inner')
    expect(boardFor('party/33/lieutenant/objective', ['nacre.outer.lieutenant-4'])).toBe('lieutenant-nacre-outer')
    // Until the pack says who she is, it's the first release's.
    expect(boardFor('party/7/lieutenant/objective')).toBe('the-challenge')
    for (const people of Object.keys(WAYS)) expect(MISSIONS[boardFor('party/1/lieutenant/objective', [`${people}.lieutenant-3`]) as string], people).toBeDefined()
  })
  it('every board seats five of yours', () => {
    for (const id of new Set(Object.values(CHAPTER_FIGHTS).flatMap((b) => [b.road, b.objective].flat()))) {
      const seats = MISSIONS[id]!.units.filter((u) => u.side === 'crew' && !u.fixed && !u.local && !u.ward)
      expect(seats, id).toHaveLength(5)
    }
  })
})

describe('one new thing at a time (docs/rpg/definition.md §5), in the order play runs', () => {
  // Her opening is the last lift alone, and every fight after it is a chapter's: the strike, the freed, then the lieutenant.
  const order = ['strike', 'freed', 'lieutenant'].flatMap((c) => [CHAPTER_FIGHTS[c]!.road, CHAPTER_FIGHTS[c]!.objective] as string[])
  const first = (has: (m: Mission) => boolean) => order.find((id) => has(MISSIONS[id]!))
  it('meets the boards §5 lists, in its order', () => {
    expect(order.slice(0, 5)).toEqual(['the-sweep', 'dry-lock', 'the-roofs', 'the-cage-car', 'the-relay'])
  })
  it('opens the Hangar at the sweep, with all five and two Orders, and first meets a Collar at the cage car', () => {
    expect(first((m) => !!m.hangar)).toBe('the-sweep')
    expect(first((m) => (m.orders ?? 0) > 0)).toBe('the-sweep')
    expect(MISSIONS['the-sweep']!.units.filter((u) => u.side === 'crew')).toHaveLength(5)
    expect(first((m) => m.goal.kind === 'rescue')).toBe('the-cage-car')
    expect(first((m) => m.goal.kind === 'reach')).toBe('the-roofs')
    expect(first((m) => m.goal.kind === 'hack')).toBe('the-relay')
  })
  it('sends Shift change and its bench from no chapter', () => {
    const every = Object.values(CHAPTER_FIGHTS).flatMap((c) => [c.road, c.objective].flat())
    expect(every).not.toContain('shift-change')
    expect(every.filter((id) => MISSIONS[id]?.bench)).toEqual([])
  })
})
