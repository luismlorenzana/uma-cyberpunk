// The first fight shows only what it teaches, and plays its end as a tap would hurry it (docs/rpg/definition.md §5, #381).
import { MIRRORED_LIFT, MISSIONS, prepare, reportOf, salvage, step, strikes, forecast, same, type Turn } from '@cyber/rules/battle'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { holdNote } from './Battle'
import { castOf, CastContext } from './cast'
import { endingSpeed } from './director'
import { STAGINGS } from './staging'
import { Preview } from './ui/parts'
import { LAST_LIFT } from './staging/last-lift'
import { stagingOf } from './staging'

describe('the first fight', () => {
  it('is the one staging marked first, so only it leaves out what later fights teach', () => {
    expect([LAST_LIFT.first, stagingOf('dry-lock').first]).toEqual([true, undefined])
  })
  it('keeps its objective and its count, and says nothing more of the count once it’s won', () => {
    const s = prepare('last-lift', 1, {}, undefined, undefined, { opening: 'short' }).state
    expect(LAST_LIFT.goal(s, false)).toMatchObject({ want: 'Break the cannon arm', now: expect.stringMatching(/turns left|Last turn/) })
    expect(LAST_LIFT.goal({ ...s, over: { won: true } } as typeof s, false).now).toBe('')
    expect(LAST_LIFT.goal(s, true).now).toBe('It’s stopped')
  })
})

describe('what the first fight leaves out (definition §5)', () => {
  const s = prepare('last-lift', 7, {}, undefined, undefined, { opening: 'short' }).state
  const turn: Turn & { strike: NonNullable<Turn['strike']> } = { unit: 'her', to: [1, 3], strike: { target: 'soldier', arm: 'right', part: 'right' } }
  const option = strikes(s, 'her', 'soldier').find((o) => same(o.to, turn.to))!, cast = forecast(s, turn), none = () => {}
  const page = (first: boolean) => renderToStaticMarkup(<CastContext.Provider value={castOf(MISSIONS['last-lift']!, STAGINGS['last-lift']!.names)}><Preview state={s} option={option} cast={cast} held={[]} onAim={none} onHold={none} first={first} /></CastContext.Provider>)
  it('the no-answer line and a joiner’s number', () => {
    const later = page(false), first = page(true)
    expect(later).toMatch(/No Charge, no answer|Her Charge spills|No answer from behind/)
    expect(first).not.toMatch(/No Charge, no answer|Her Charge spills|No answer from behind/)
    expect(first).not.toMatch(/joins −\d/)
  })
  it('Hold’s small print', () => {
    expect(holdNote(true, false, true, false)).toBeNull()
    expect(holdNote(false, false, true, false)).toBe('here, one more Charge')
  })
  it('plays the winning turn’s end hurried, and no other fight’s', () => {
    expect([endingSpeed(LAST_LIFT, 1), endingSpeed(stagingOf('dry-lock'), 1)]).toEqual([6, 1])
  })
})

describe('after the first fight', () => {
  it('needs no pickup screen on the short route: nothing’s left whole to take, so her line plays at once', () => {
    let f = prepare('last-lift', 7, {}, undefined, undefined, { opening: 'short' })
    for (const t of [{ unit: 'her', to: [1, 3], strike: { target: 'soldier', arm: 'right', part: 'right' } }, { unit: 'hand', to: [3, 1], strike: { target: 'machine', arm: 'right', part: 'right' } }] as Turn[]) f = step(f, t)
    expect(f.state.over).toEqual({ won: true })
    expect([salvage(f.state), reportOf(f, { her: 'h1', hand: 'dock' })?.found]).toEqual([[], []])
  })
  it('plays the turned-over opening on the same staging, with its own board', () => {
    expect(prepare('last-lift', 7, {}, undefined, undefined, { opening: 'mirrored' }).state.mission.blocked).toEqual(MIRRORED_LIFT.blocked)
  })
})
