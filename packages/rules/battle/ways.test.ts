// Each people's way exactly as docs/foes.md has it ("Ten peoples, one way each", and "The ranks"): the duel, the shut ways, the flood, the
// pack's three, the unlit flank, the Herald and her soldiers, and the forecast that shows all of it before anybody moves.
import { describe, expect, it } from 'vitest'
import { lastWay } from './brain'
import { at, begin, distance, foeTurn, forecast, ICE_FOR, joiners, leaderOf, play, SEAL_HP, setupOf, take, unitOf, unlitSide, type CountSetup, type Mission, type Part, type State, type Tile, type UnitSetup } from './index'
import { opens, shutWaiting } from './foes'
import { blowFrom, dealt } from './strike'
import { groundAt, pour } from './terrain'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', where: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({
  id, side, at: where, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'blade' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more,
})
const board = (units: UnitSetup[], more: Partial<Mission> = {}): Mission => ({ id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units, counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1, ...more })
const start = (m: Mission): State => begin(m, 1).state
const acting = (s: State, id: string): State => ({ ...s, acting: id })

describe('the duel', () => {
  const duel = (s: State, by: string, whom: string): State => ({ ...s, duel: { by, whom } })
  it('leaves the picked one to her: the rest never strike her, even with nobody else in reach', () => {
    // The picked one's beside the soldier; the other of yours is out of her reach.
    const s = duel(start(board([rig('a', 'crew', [3, 4]), rig('b', 'crew', [0, 0]), rig('lead', 'foe', [6, 6], { way: 'duel', tier: 'lieutenant' }), rig('x', 'foe', [3, 3], { way: 'duel', move: 1 })])), 'lead', 'a')
    const turn = foeTurn(acting(s, 'x'))
    expect(turn.strike?.target).not.toBe('a')
  })
  it('halves every blow at the duellist from anybody but the one she picked: weapons, signatures, shells and pushes', () => {
    const s = duel(start(board([rig('a', 'crew', [3, 5]), rig('b', 'crew', [4, 4]), rig('lead', 'foe', [3, 4], { way: 'duel', hp: { core: 60, left: 12, right: 12, legs: 30 } })])), 'lead', 'a')
    for (const by of ['sign', 'shell', 'push'] as const) {
      const lead = unitOf(s, 'lead'), was = lead.hp.legs
      dealt(s, by, 'b', lead, 'legs', 10, false, [])
      expect(was - lead.hp.legs, by).toBe(5)
      dealt(s, by, 'a', lead, 'legs', 10, false, [])
      expect(was - 5 - lead.hp.legs, `${by} from the one she picked`).toBe(10)
      lead.hp.legs = was
    }
  })
  it('shows the halved blow in the forecast before it lands', () => {
    const plain = start(board([rig('b', 'crew', [3, 5]), rig('lead', 'foe', [3, 4], { way: 'duel', hp: { core: 60, left: 12, right: 12, legs: 30 } })]))
    const strike = { unit: 'b', to: [3, 5] as Tile, strike: { target: 'lead', arm: 'right' as const, part: 'core' as const } }
    const full = forecast(plain, strike).parts[0]!, half = forecast(duel(plain, 'lead', 'a'), strike).parts[0]!
    expect(half.was - half.now).toBeLessThan(full.was - full.now)
  })
})

describe('the shut ways', () => {
  const exits = [{ id: 'w1', tiles: [[1, 3]] as Tile[] }, { id: 'w2', tiles: [[3, 3]] as Tile[] }, { id: 'w3', tiles: [[5, 3]] as Tile[] }]
  it('can’t shut a way somebody’s standing in: it waits, open, and shuts with its barrier the moment it’s clear', () => {
    const s = start(board([rig('a', 'crew', [1, 3]), rig('lead', 'foe', [3, 0], { way: 'seal', tier: 'lieutenant' })], { exits }))
    opens(s, unitOf(s, 'lead'), [])
    expect([s.sealed, s.shutting]).toEqual([[], 'w1'])
    expect(s.cover.some((c) => c.shut)).toBe(false)
    unitOf(s, 'a').z = 5
    const cues: never[] = []
    shutWaiting(s, cues)
    expect([s.sealed, s.shutting]).toEqual([['w1'], undefined])
    // A shut way takes 14 to break.
    expect(s.cover.find((c) => c.shut)).toMatchObject({ at: [1, 3], hp: SEAL_HP })
    expect(SEAL_HP).toBe(14)
  })
  it('crowds the last way once it’s the last, and not before', () => {
    const s = start(board([rig('a', 'crew', [3, 6]), rig('lead', 'foe', [3, 0], { way: 'seal', tier: 'lieutenant' })], { exits }))
    expect(lastWay({ ...s, sealed: ['w1'] }, 'lead')).toBeUndefined()
    expect(lastWay({ ...s, sealed: ['w1', 'w3'] }, 'lead')).toEqual([[3, 3]])
  })
})

describe('the flood', () => {
  it('rises from her feet on her level and below, never up: so getting above it answers it', () => {
    const m = board([rig('a', 'crew', [0, 6]), rig('lead', 'foe', [3, 3], { way: 'flood', tier: 'lieutenant' })], { heights: ['0000000', '0000000', '0000000', '0020000', '0000000', '0000000', '0000000'] })
    const s = start(m)
    for (let i = 0; i < 3; i += 1) opens(s, unitOf(s, 'lead'), [])
    expect(groundAt(s, [2, 3])).not.toBe('water')
    expect(groundAt(s, [4, 3])).toBe('water')
  })
})

describe('the pack', () => {
  it('strikes as one only with the three of them within two tiles of her', () => {
    const pack = (id: string, where: Tile) => rig(id, 'foe', where, { way: 'pack', reactions: ['join'], arms: { left: null, right: 'rifle' } })
    // Rifles, so the one three tiles off could join too: she's first in line, and still she doesn't strike as one of them.
    const s = start(board([rig('a', 'crew', [3, 3]), pack('far', [3, 6]), pack('p1', [3, 1]), pack('p2', [1, 3]), pack('p3', [5, 3])]))
    const free = joiners(s, 'p1', 'a').filter((j) => j.free).map((j) => j.unit).sort()
    expect(free).toEqual(['p2', 'p3'])
    expect(distance(at(unitOf(s, 'far')), at(unitOf(s, 'a')))).toBe(3)
  })
})

describe('the unlit flank', () => {
  it('is an ordinary blow from that side: harder than the front, and her Guts don’t soften it as they do a Cover', () => {
    const s = start(board([rig('a', 'crew', [3, 4], { guts: 5 } as Partial<UnitSetup>), rig('x', 'foe', [3, 3], { way: 'unlit', arms: { left: null, right: 'rifle' } })]))
    const w = { power: 10, range: [1, 4] as [number, number], pattern: 'one' as const }, a = unitOf(s, 'a')
    const unlit = blowFrom(s, w, [3, 3], a, 'strike', 'left', 1, false), covered = blowFrom(s, w, [3, 3], a, 'strike', 'left', 1, true)
    const side = blowFrom(s, w, [2, 4], a, 'strike')
    expect(unlit.amount).toBe(side.amount)
    expect(covered.amount).toBeLessThan(unlit.amount)
  })
  it('turns over with every turn taken, and the screen reads it from the rules', () => {
    const s = start(board([rig('a', 'crew', [3, 4]), rig('x', 'foe', [3, 0], { way: 'unlit' })]))
    expect(unlitSide({ ...s, turns: 0 })).not.toBe(unlitSide({ ...s, turns: 1 }))
  })
})

describe('the Herald', () => {
  it('sends only a soldier within four tiles of her: cut her off from them, and she sends nobody', () => {
    const singer = (id: string, where: Tile) => rig(id, 'foe', where, { sings: true, first: 10 })
    const s = start(board([rig('a', 'crew', [3, 6]), rig('h', 'foe', [0, 0], { tier: 'herald' }), singer('near', [0, 3]), singer('far', [6, 6])]))
    s.time = 60
    for (const id of ['near', 'far']) unitOf(s, id).next = 200
    const cues: { kind: string; whom?: string }[] = []
    opens(s, unitOf(s, 'h'), cues as never)
    expect(cues.filter((c) => c.kind === 'conducts').map((c) => c.whom)).toEqual(['near'])
    const alone = start(board([rig('a', 'crew', [3, 6]), rig('h', 'foe', [0, 0], { tier: 'herald' }), singer('far', [6, 6])]))
    alone.time = 60; unitOf(alone, 'far').next = 200
    const none: { kind: string }[] = []
    opens(alone, unitOf(alone, 'h'), none as never)
    expect(none.filter((c) => c.kind === 'conducts')).toEqual([])
  })
  it('passes to the next highest of her way when she’s down', () => {
    const s = start(board([rig('a', 'crew', [3, 6]), rig('h', 'foe', [0, 0], { tier: 'herald', way: 'seal' }), rig('l', 'foe', [6, 0], { tier: 'lieutenant', way: 'seal' }), rig('v', 'foe', [3, 0], { tier: 'voice', way: 'seal' })]))
    expect(leaderOf(s, 'seal')?.id).toBe('h')
    unitOf(s, 'h').kneels = true
    expect(leaderOf(s, 'seal')?.id).toBe('l')
  })
  it('is never hit by a Lieutenant’s big attack, even one that would break her', () => {
    const blow: CountSetup = { id: 'blow', unit: 'l', part: 'right', at: 60, tiles: [[0, 0], [0, 1]], power: 40 }
    const s = start(board([rig('a', 'crew', [0, 1]), rig('h', 'foe', [0, 0], { tier: 'herald', hp: { core: 20, left: 8, right: 8, legs: 8 } }), rig('l', 'foe', [6, 0], { tier: 'lieutenant', first: 900 })], { counts: [blow] }))
    let now = s
    for (let i = 0; i < 6 && now.counts.length && !now.over; i += 1) now = play(now, { unit: now.acting!, to: at(unitOf(now, now.acting!)) }).state
    expect(now.counts).toEqual([])
    expect(unitOf(now, 'h').hp.core).toBe(20)
    expect(unitOf(now, 'a').hp.core).toBeLessThan(30)
  })
})

describe('the ground they leave', () => {
  it('ices for two rounds, and fire melts it', () => {
    const s = start(board([rig('a', 'crew', [0, 6]), rig('x', 'foe', [6, 0])]))
    pour(s, [[3, 3]], 'ice', [])
    expect(groundAt(s, [3, 3])).toBe('ice')
    expect(ICE_FOR).toBe(200)
    pour(s, [[3, 3]], 'fire', [])
    expect(groundAt(s, [3, 3])).not.toBe('ice')
  })
})

describe('what a foe knows', () => {
  it('is only what the board shows: the same state gives the same turn, and choosing it changes nothing', () => {
    const s = start(board([rig('a', 'crew', [3, 5]), rig('b', 'crew', [1, 5]), rig('x', 'foe', [3, 2], { arms: { left: null, right: 'rifle' } })]))
    const now = acting(s, 'x'), before = JSON.stringify(now)
    expect(foeTurn(now)).toEqual(foeTurn(JSON.parse(before) as State))
    expect(JSON.stringify(now)).toBe(before)
    expect(take(now, foeTurn(now)).state).toBeDefined()
    expect(setupOf(now.mission, 'x').way).toBeUndefined()
  })
})
