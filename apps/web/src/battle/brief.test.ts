// The briefing's words (docs/operations.md, "Before and after").
import { CHAPTER_FIGHTS, MISSIONS } from '@cyber/rules/battle'
import { expect, it } from 'vitest'
import { landingsOf, leftBy, needsTime, OBJECTIVE, pieceOf } from './brief'
import { STAGINGS } from './staging'

const boards = [...new Set(Object.values(CHAPTER_FIGHTS).flatMap((b) => [b.road, b.objective].flat()))]

it('has a staging, an objective in the canon’s words and two ways down for every chapter’s board', () => {
  for (const id of boards) {
    expect(STAGINGS[id], id).toBeDefined()
    expect(OBJECTIVE[MISSIONS[id]!.goal.kind], id).toBeTruthy()
    const ways = landingsOf(MISSIONS[id]!)
    if (MISSIONS[id]!.landings) expect(new Set(ways).size, `${id}: ${ways.join(', ')}`).toBe(ways.length)
  }
})
it('reads the pack’s six briefs, and its four of the others, round the boards', () => {
  expect(pieceOf('brief', 'the-sweep')).toBe('brief/1')
  expect(new Set(boards.map((id) => pieceOf('brief', id)))).toEqual(new Set(['brief/1', 'brief/2', 'brief/3', 'brief/4', 'brief/5', 'brief/6']))
  expect(boards.every((id) => /^(board|hint)\/[1-4]$/.test(pieceOf('board', id)) && /^hint\/[1-4]$/.test(pieceOf('hint', id)))).toBe(true)
})
it('says who needs time aboard: under a third of her bar', () => {
  expect([needsTime(0), needsTime(32), needsTime(34), needsTime(100)]).toEqual([true, true, false, false])
})
it('says what the first five left the second board, and only that', () => {
  const far = MISSIONS['the-far-side']!, conductor = MISSIONS['the-conductor']!
  expect(leftBy(far, { won: true, used: ['lock', 'lights'], beaten: [], found: [] })).toEqual(['One of them went back to deal with the first five', 'The lights are out when you land'])
  expect(leftBy(far, { won: false, used: [], beaten: [], found: [] })).toEqual(['The first five didn’t make it. It’s all still here'])
  expect(leftBy(conductor, { won: true, used: ['cable'], beaten: [], found: [] })).toEqual(['Their second wave never comes', 'Everybody comes in with a Charge more'])
})
