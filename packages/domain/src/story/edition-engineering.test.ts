import { expect, it } from 'vitest'
import { advanceEditionEngineering, editionEngineeringAlloy, editionHabitatBuild, editionInstalledHabitats,
  parseEditionEngineering, startEditionHabitat } from './edition-engineering'

it('builds both habitats with the first five pairs’ alloy and opens only on the completion watch', () => {
  let state = parseEditionEngineering(null)
  expect(startEditionHabitat(state, 0, 'habitat-a')).toBe(state)
  expect(editionEngineeringAlloy(state, 1)).toBe(30)
  expect(startEditionHabitat(state, 5, 'habitat-b')).toBe(state)
  state = startEditionHabitat(state, 1, 'habitat-a')
  expect(editionEngineeringAlloy(state, 1)).toBe(12)
  expect(startEditionHabitat(state, 5, 'habitat-a')).toBe(state)
  expect(editionHabitatBuild(state, 5, 'habitat-a')).toMatchObject({ completesAt: 2, capacity: 120, remaining: 2 })
  state = advanceEditionEngineering(state, 5)
  expect(editionInstalledHabitats(state)).toEqual([])
  state = advanceEditionEngineering(parseEditionEngineering(state), 5)
  expect(editionInstalledHabitats(state)).toEqual(['habitat-a'])
  expect(startEditionHabitat(state, 4, 'habitat-b')).toBe(state)
  expect(editionEngineeringAlloy(state, 5)).toBe(60)
  state = startEditionHabitat(state, 5, 'habitat-b')
  expect(editionHabitatBuild(state, 5, 'habitat-b')).toMatchObject({ completesAt: 7, capacity: 280, remaining: 5 })
  expect(editionEngineeringAlloy(state, 5)).toBe(5)
  for (let i = 0; i < 4; i++) state = advanceEditionEngineering(state, 5)
  expect(editionInstalledHabitats(state)).toEqual(['habitat-a'])
  state = advanceEditionEngineering(state, 5)
  expect(editionInstalledHabitats(state)).toEqual(['habitat-a', 'habitat-b'])
  expect(advanceEditionEngineering(state, 5)).toBe(state)
})

it('keeps existing installed habitats when upgrading a housing-only save', () => {
  expect(parseEditionEngineering(undefined, ['habitat-a'])).toEqual({ absoluteWatch: 0, rooms: { 'habitat-a': 0 } })
  expect(parseEditionEngineering({ absoluteWatch: 3, rooms: { 'habitat-a': 1 } }, ['habitat-a']))
    .toEqual({ absoluteWatch: 3, rooms: { 'habitat-a': 1 } })
})
