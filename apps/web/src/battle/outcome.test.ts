// What a turn would do, in words: read off the turn, short, and never the same thing twice.
import { begin, SHAPES, signs, take, TWISTS, type Job, type Mission, type State, type UnitSetup } from '@cyber/rules/battle'
import { describe, expect, it } from 'vitest'
import { castOf } from './cast'
import { groundTold, told } from './outcome'

const HP = { core: 30, left: 12, right: 12, legs: 14 }
const on = (her: Partial<UnitSetup>, foe: Partial<UnitSetup> = {}, field: Partial<Mission> = {}): State => begin({
  id: 'x', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1,
  units: [
    { id: 'her', side: 'crew', at: [3, 4], face: 'N', hp: HP, arms: { left: null, right: 'machine-gun' }, charge: 3, move: 4, climb: 1, every: 100, first: 0, reactions: [], ...her },
    { id: 'soldier', side: 'foe', at: [3, 3], face: 'S', hp: HP, arms: { left: 'shield', right: 'machine-gun' }, charge: 2, move: 3, climb: 1, every: 100, first: 50, reactions: [], ...foe },
  ], ...field,
}, 1).state
const cast = castOf(on({}).mission), says = (all: readonly { text: string }[]) => all.map((l) => l.text)

describe('what a turn would do', () => {
  it('says what’s off, whose it is now, and who won’t answer', () => {
    const deck = on({ skills: ['jam', 'lock', 'blackout'] }), of = (s: State, job: Job) => says(told(s, take(s, { unit: 'her', to: [3, 4], job }).cues, cast))
    expect(of(deck, { kind: 'lock', unit: 'soldier', arm: 'right' })).toEqual(['Soldier: gun arm off until her next turn'])
    expect(of(deck, { kind: 'jam', unit: 'soldier' })).toEqual(['Soldier: no Charge left'])
    expect(of(deck, { kind: 'blackout' })).toEqual(['None of them answer for a round'])
    expect(of(on({ skills: ['take-over'] }, { machine: true, move: 0 }), { kind: 'take-over', unit: 'soldier' })).toEqual(['It’s yours from now on'])
  })
  it('says what spills, how far, and what it makes live', () => {
    const s = on({}, {}, { cover: [{ id: 'barrel', at: [1, 4], hp: 2, holds: 'oil' }] }), { cues } = take(s, { unit: 'her', to: [3, 4], smash: { prop: 'barrel', arm: 'right' } })
    expect(says(groundTold(s, cues, 0))).toEqual(['The barrel breaks open', 'Oil on 5 tiles'])
    expect(says(groundTold(s, [], 3))).toEqual(['3 tiles live, for a round'])
  })
  it('has words for all hundred signatures, and says nothing twice', () => {
    for (const shape of SHAPES) for (const twist of TWISTS) {
      const s = on({ signature: { shape, twist } })
      for (const sign of signs(s, 'her').slice(0, 3)) {
        const all = says(told(s, take(s, { unit: 'her', to: [3, 4], sign }).cues, cast))
        expect(new Set(all).size, `${shape} and ${twist}: ${all.join(', ')}`).toBe(all.length)
        expect(all.join(), `${shape} and ${twist}`).not.toMatch(/undefined|NaN/)
      }
    }
  })
})
