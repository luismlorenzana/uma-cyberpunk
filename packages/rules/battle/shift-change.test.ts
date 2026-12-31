// Shift change's promises (docs/rpg/definition.md §6 and §17): the six rules every mission passes, and that whoever wears the
// shield arm, it can be won.
import { describe, expect, it } from 'vitest'
import { at, distance, foeTurn, fromSide, heightAt, isGuest, MISSIONS, openings, play, prepare, reachable, replay, result, setupOf, sideOf, step, strikes, turnsOf, unitOf, wayOut, type Fight, type Kit, type State, type Tile, type Turn } from './index'
import { behind } from './board'
import { blowFrom } from './strike'
import { weaponOf } from './reach'
import { roll } from './rng'

const M = MISSIONS['shift-change']!, SEATS = M.bench!.seats, CREW = ['her', 'blade', 'gun']
const wears = (id: string): Kit => ({ [id]: { left: 'shield' } })
type Player = (s: State) => Turn
function fight(player: Player, kit: Kit, seed = 7): Fight {
  let f = prepare('shift-change', seed, kit)
  while (!f.state.over && f.turns.length < 60) f = step(f, player(f.state))
  return f
}
const nearest = (s: State, to: Tile) => turnsOf(s).filter((t) => !t.strike && !t.open).reduce((a, b) => (distance(b.to, to) < distance(a.to, to) ? b : a))
const dock = (s: State) => unitOf(s, 'dockhand')
const waits: Player = (s) => ({ unit: s.acting!, to: at(unitOf(s, s.acting!)) })
const rushes: Player = (s) => {
  const o = openings(s, s.acting!)[0]
  if (o) return { unit: s.acting!, to: o.to, open: o.whom }
  return nearest(s, dock(s).held && !isGuest(s, s.acting!) ? behind(dock(s)) : [0, 4])
}
/** Strikes whoever's nearest, and never thinks about her. */
const brawls: Player = (s) => {
  const o = strikes(s, s.acting!).find((k) => k.target !== 'dockhand')
  return o ? { unit: s.acting!, to: o.to, strike: { target: o.target, arm: o.arm } } : nearest(s, isGuest(s, s.acting!) ? [0, 4] : at(unitOf(s, 'near')))
}
const good: Player = (s) => wayOut(s).turn

describe('shift change, by the six rules', () => {
  it.each(SEATS)('1 and 2. with the shield on %s, waiting loses, rushing loses, and so does brawling', (id) => {
    for (const player of [waits, rushes, brawls]) expect(fight(player, wears(id)).state.over).toMatchObject({ won: false })
  })
  it('3. a quarter of the board is off the ground, on two levels', () => {
    const levels = [...M.heights.join('')].map(Number)
    expect(levels.filter(Boolean).length / levels.length).toBeGreaterThanOrEqual(0.25)
    expect(new Set(levels).size).toBe(3)
  })
  it('4. the footbridge is worth the climb: the rifle hits half as hard again from it, over the crate', () => {
    const { state } = prepare('shift-change', 7), w = weaponOf(state, 'her', 'right')!, far = unitOf(state, 'far')
    const up = blowFrom(state, w, [4, 0], far, 'strike'), level = blowFrom(state, w, [4, 1], far, 'strike')
    expect([heightAt(M, [4, 0]), heightAt(M, [4, 1])]).toEqual([2, 0])
    expect(up.amount).toBeGreaterThanOrEqual(level.amount * 1.45)
  })
  it('5. in round three the next shift arrives, so the platform can’t be cleared before she’s walked out', () => {
    const late = M.units.filter((u) => u.arrives)
    expect(late).toHaveLength(2)
    for (const u of late) { expect(u.first).toBeGreaterThan(200); expect(u.first).toBeLessThan(300) }
    let { state } = prepare('shift-change', 7)
    expect(unitOf(state, 'relief').here).toBe(false)
    while (!state.over && state.time < 300) state = play(state, sideOf(state, state.acting!) === 'crew' ? waits(state) : foeTurn(state)).state
    expect(late.every((u) => unitOf(state, u.id).here)).toBe(true)
  })
  it('6. there’s a crate worth going out of the way for, and leaving it costs nothing', () => {
    const [prize] = M.prizes!, near = Math.min(...CREW.map((id) => distance(setupOf(M, id).at, prize!.at)))
    expect(near).toBeGreaterThan(8)
    const f = fight(good, wears('her'))
    expect(f.state.over).toEqual({ won: true })
    expect(f.state.found).toEqual([])
  })
})

describe('shift change', () => {
  it.each(SEATS)('can be won with the shield on %s, with everyone still standing', (id) => {
    const f = fight(good, wears(id))
    expect(f.state.over).toEqual({ won: true })
    // By walking out, with guards still on their feet.
    expect(f.turns.at(-1)!.unit).toBe('dockhand')
    expect(CREW.filter((c) => unitOf(f.state, c).kneels)).toEqual([])
    expect(f.turns.length).toBeGreaterThan(8)
    expect(f.turns.length).toBeLessThan(22)
    expect(replay('shift-change', 7, f.turns, wears(id)).state).toEqual(f.state)
  })
  it('starts with a guard at her back, so it can’t be opened on the first turn', () => {
    const { state } = prepare('shift-change', 7)
    expect(behind(dock(state))).toEqual(at(unitOf(state, 'near')))
    for (const id of CREW) expect(reachable(state, id).some((p) => distance(p.to, at(dock(state))) === 1 && fromSide(dock(state), p.to) === 'back')).toBe(false)
  })
  it('hands back who was freed, what it cost, and what was kept', () => {
    const f = fight(good, wears('gun')), report = result(f, { her: 'h1', blade: 'h2', gun: 'h3' })!
    expect(report).toMatchObject({ won: true, freed: ['dockhand'], barSpent: { h1: 10, h2: 10, h3: 10 } })
    expect(report.moments.some((m) => m.kind === 'opened')).toBe(true)
    // She's walked out, and whoever's nearest when she gets there walked her (definition §11, `carried`).
    expect(report.moments.some((m) => m.kind === 'carried')).toBe(true)
    expect(new Set(report.found.map((x) => x.id)).size).toBe(report.found.length)
  })
  it('only the seats at the bench can wear it', () => { expect(() => prepare('shift-change', 7, wears('watch'))).toThrow('has no bench') })
  it('is fair: random taps never win, and good choices mostly do', () => {
    const wins = (g: number, n: number) => {
      let won = 0
      for (let i = 0; i < n; i += 1) {
        const f = fight((s) => {
          if (roll('good', s.turns, 'player', 'choice', i) < g) return good(s)
          const all = turnsOf(s), hits = all.filter((t) => t.strike), pool = hits.length && roll('hit', s.turns, 'player', 'choice', i) < 0.7 ? hits : all
          return pool[Math.floor(roll('any', s.turns, 'player', 'choice', i) * pool.length)]!
        }, wears(SEATS[i % 3]!), i)
        if (f.state.over?.won) won += 1
      }
      return won / n
    }
    expect(wins(0, 60)).toBeLessThan(0.03)
    // Before anybody takes a turn back.
    expect(wins(0.85, 9)).toBeGreaterThan(0.5)
  }, 60_000)
})
