import { expect, it } from 'vitest'
import { advanceEditionWorkshop, cancelEditionPart, editionPartAvailable, orderEditionPart, parseEditionWorkshop } from './edition-workshop'

it('pays once, pauses without staff, survives reload and unlocks the design once', () => {
  const initial = { materials: 12, owned: [] }
  const blocked = orderEditionPart(initial, 'hand-arc-axe', true, false)
  expect(blocked).toBe(initial)
  const queued = orderEditionPart(initial, 'hand-arc-axe', true, true)
  expect(queued.materials).toBe(0)
  expect(editionPartAvailable('hand-arc-axe', queued)).toBe(false)
  expect(orderEditionPart(queued, 'hand-arc-axe', true, true)).toBe(queued)
  expect(advanceEditionWorkshop(queued, false)).toBe(queued)
  const resumed = parseEditionWorkshop(JSON.parse(JSON.stringify(advanceEditionWorkshop(queued, true))))
  expect(resumed.work?.remaining).toBe(1)
  const finished = advanceEditionWorkshop(resumed, true)
  expect(finished.owned).toEqual(['hand-arc-axe'])
  expect(editionPartAvailable('hand-arc-axe', finished)).toBe(true)
  expect(advanceEditionWorkshop(finished, true)).toBe(finished)
  expect(cancelEditionPart(queued)).toEqual({ ...initial, work: undefined })
  expect(editionPartAvailable('hand-rifle', initial)).toBe(true)
})
