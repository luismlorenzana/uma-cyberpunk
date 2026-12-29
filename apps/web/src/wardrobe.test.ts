import { expect, it } from 'vitest'
import { EXTENSIONS } from './settings.js'

it('uses the shared scene wardrobe on a saved date and restores the bystander’s season', () => {
  const tracks = EXTENSIONS.filter(track => track.wardrobe)
  expect(tracks).toHaveLength(1)
  const wardrobe = tracks[0]!.wardrobe!
  const evening = { as: 'date', with: ['a'], date: 2, stage: 'date' }
  const state = { day: 31, evening, cast: { a: { work: 'shop', dates: [
    { n: 1, place: 'shop' }, { n: 2, look: 'swimwear' }, { n: 3, kind: 'dance' },
  ] } } }
  expect(wardrobe(state, 'a')).toBe('swimwear')
  expect(wardrobe(state, 'b')).toBe('summer')
  evening.date = 1
  expect(wardrobe(state, 'a')).toBe('workwear')
  evening.date = 3
  expect(wardrobe(state, 'a')).toBe('outing')
  evening.stage = 'night'
  expect(wardrobe(state, 'a')).toBe('pajamas')
  evening.stage = 'done'
  expect(wardrobe(state, 'a')).toBe('summer')
})
