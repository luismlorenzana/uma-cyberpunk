import { expect, it } from 'vitest'
import { DATE_LOOKS, type World } from '@luismlorenzana/uma-engine'
import { dateLook, life, STRANGER, nextWith, datesWith, seasonalLook, dateGroup, type LifeState } from '@luismlorenzana/uma-life'
const world = { game: 'cyberpunk', random: () => () => .32, read: () => undefined } as unknown as World

it('restores a fresh invitation in cyberpunk and counts each explicit decision once', () => {
  const her = 'one'
  const state: LifeState = {
    ...life.start(world), part: 'evening',
    cast: { [her]: { dates: [{ n: 1, kind: 'quiet', anyDay: true }] } },
    bonds: { [her]: { ...STRANGER, tier: 'dating', steps: 6, aboard: true } },
  }
  const begin = life.apply(state, { type: 'life/evening', as: 'date', with: [her], date: 1 }, world).state
  const played = (s: LifeState) => life.apply(s, { type: 'life/played' }, world).state
  const answer = (s: LifeState, reply: 'stay' | 'not-tonight') => life.apply(s, { type: 'life/answer', answer: reply }, world).state
  expect(() => answer(begin, 'stay')).toThrow()
  const active = played(begin)
  expect(() => answer(active, 'stay')).toThrow()
  const checkpoint = JSON.stringify(played(active))
  for (const reply of ['stay', 'not-tonight'] as const) {
    const branch = answer(JSON.parse(checkpoint) as LifeState, reply)
    expect(() => answer(branch, reply)).toThrow()
    const resume = JSON.parse(JSON.stringify(branch)) as LifeState
    expect(resume.bonds[her]?.dates).toBe(1)
    const dawn = life.apply(resume, { type: 'life/turn' }, world).state
    expect(dawn.morning).toEqual(reply === 'stay' ? { heroine: her, date: 1 } : undefined)
    expect(dawn.day).toBe(state.day + 1)
  }
})

it('opens only the ending that earned its condition and keeps ordinary company available', () => {
  const pair = ['one', 'two'], card = { n: 1, kind: 'quiet' as const, anyDay: true as const }
  const state: LifeState = {
    ...life.start(world),
    cast: Object.fromEntries(pair.map(id => [id, { dates: [card], ...(id === 'one' ? { endingAfter: 'event/one' } : {}) }])),
    bonds: Object.fromEntries(pair.map(id => [id, { ...STRANGER, tier: 'true-love' as const, aboard: true as const, steps: 7 }])),
  }
  const resume = JSON.parse(JSON.stringify(state)) as LifeState
  expect(nextWith(resume, 'cyberpunk', 'one')).toBeUndefined()
  expect(nextWith(resume, 'cyberpunk', 'two')?.step).toBe('ending')
  expect(datesWith(resume, 'cyberpunk', 'one').map(d => d.n)).toEqual([1])
  const beat = (before: LifeState, id: string) => life.hear!(before, {
    type: 'story/done', scene: 'world/event', source: 'stand-in', earned: [`fact/${id}`], again: false,
  }, world)
  const other = beat(resume, 'event/other')
  expect(nextWith(other, 'cyberpunk', 'one')).toBeUndefined()
  const home = beat(other, 'event/one')
  expect(nextWith(home, 'cyberpunk', 'one')?.step).toBe('ending')
  expect(beat(home, 'event/one')).toEqual(home)
  expect(home.bonds).toEqual(state.bonds)
  expect(home.day).toEqual(state.day)
  expect(home.part).toBe(state.part)
  for (const n of [1, 2, 3]) {
    const visit = life.hear!(home, {
      type: 'story/done', scene: `heroine/one/after/${n}`, heroine: 'one', source: 'stand-in', earned: [], again: false,
    }, world)
    expect(visit.bonds).toEqual(home.bonds)
    expect(visit.plans).toEqual(home.plans)
  }
})

// docs/life.md. The same activity can be offered twice. Its number, never the menu
// position or outfit, selects the story, the answer and the following morning.
it('keeps two activities of one kind separate through the invitation and morning', () => {
  const cards = [7, 2].map(n => ({ n, kind: 'walk' as const, anyDay: true as const }))
  const save: LifeState = {
    ...life.start(world), part: 'evening',
    cast: { one: { dates: cards } },
    bonds: { one: { ...STRANGER, tier: 'dating', aboard: true, steps: 6 } },
  }
  for (const n of [2, 7]) {
    const state = JSON.parse(JSON.stringify(save)) as LifeState
    const selected = life.apply(state, { type: 'life/evening', as: 'date', with: ['one'], date: n }, world).state
    const play = (s: LifeState) => life.apply(s, { type: 'life/played' }, world).state
    const invitation = JSON.parse(JSON.stringify(play(play(selected)))) as LifeState
    expect(invitation.evening).toMatchObject({ date: n, stage: 'invite' })
    const night = life.apply(invitation, { type: 'life/answer', answer: 'stay' }, world).state
    expect(life.apply(night, { type: 'life/turn' }, world).state.morning).toEqual({ heroine: 'one', date: n })
  }
})

it('resumes an unbound saved card by subject and selector without counting a missing invitation', () => {
  const offer = { n: 7, kind: 'walk' as const, anyDay: true as const }
  const state: LifeState = {
    ...life.start(world), part: 'evening',
    cast: { one: { dates: [offer] } },
    bonds: { one: { ...STRANGER, tier: 'dating', aboard: true, steps: 6 } },
  }
  expect(dateGroup(offer)).toBeUndefined()
  const picked = life.apply(state, { type: 'life/evening', as: 'date', with: ['one'], date: 7 }, world).state
  const old = JSON.parse(JSON.stringify(picked)) as LifeState
  expect(old.evening?.dateLook).toBeUndefined()
  expect(seasonalLook(old, 'one')).toBe('outing')
  const play = (s: LifeState) => life.apply(s, { type: 'life/played' }, world).state
  const invite = play(play(old))
  expect(invite.evening).toMatchObject({ with: ['one'], date: 7, stage: 'invite' })
  const closed = life.apply(invite, { type: 'life/no-invite' }, world).state
  expect(closed.bonds.one?.dates).toBe(0)
  expect(life.apply(closed, { type: 'life/turn' }, world).state.morning).toBeUndefined()
})

it.each(DATE_LOOKS)('pins the offer and the invitation on a fresh %s start', group => {
  // The same selector on a different subject is a different offer.
  const bond: LifeState['bonds'][string] = { ...STRANGER, tier: 'dating', steps: 6, aboard: true }
  const walk = { kind: 'walk' as const, anyDay: true as const, n: 6 }
  const card = { ...walk, dateLook: group }
  const other = DATE_LOOKS.find(g => g !== group)!
  const fresh: LifeState = {
    ...life.start(world), part: 'second',
    cast: { a: { dates: [{ ...walk, dateLook: other }] }, b: { dates: [card] } },
    bonds: { a: bond, b: bond },
  }
  const start = (s: LifeState) => life.apply(s, {
    type: 'life/evening', as: 'date', with: ['b'], date: card.n, early: true,
  }, world).state
  expect(() => start({ ...fresh, visitsLeft: fresh.visitsLeft - 1 })).toThrow()
  expect(() => start({ ...fresh, part: 'first' })).toThrow()
  expect(() => start({ ...fresh, bonds: { b: STRANGER } })).toThrow()
  const picked = start(fresh)
  const saved = JSON.parse(JSON.stringify(picked)) as LifeState
  expect(saved.evening).toMatchObject({ with: ['b'], date: 6, dateLook: group })
  expect(seasonalLook(saved, 'b')).toBe(dateLook(card))
  expect(seasonalLook(saved, 'a')).toBe(seasonalLook(fresh, 'a'))
  const play = (s: LifeState) => life.apply(s, { type: 'life/played' }, world).state
  const invitation = play(play(saved))
  expect(invitation.bonds.b?.dates).toBe(0)
  expect(invitation.bonds.b?.night).toBeUndefined()
  for (const answer of ['stay', 'not-tonight'] as const) {
    const resumed = JSON.parse(JSON.stringify(invitation)) as LifeState
    const night = life.apply(resumed, { type: 'life/answer', answer }, world).state
    expect(night.bonds.b?.dates).toBe(1)
    expect(night.bonds.a?.dates).toBe(0)
    const dawn = life.apply(night, { type: 'life/turn' }, world).state
    expect(dawn.morning).toEqual(answer === 'stay' ? { heroine: 'b', date: card.n } : undefined)
  }
})
