// Every sheet checked before it plays (docs/rpg/definition.md §9): the pack's sheets go through `checkCast` once a library, a party whose
// sheets break a rule fights on its seats' own and the rule's told, and a party that passes plays its sheets. Everybody here is invented.
import type { Sheet } from '@cyber/rules/battle'
import { afterEach, expect, it, vi } from 'vitest'
import { checkedCast, sheetsFor } from './going'

type Data = Pick<Sheet, 'role' | 'stats' | 'habit' | 'signature'>
const ROLES = ['bulwark', 'thruster', 'launcher', 'deck', 'med'] as const
const SHAPES = ['line', 'cone', 'ring', 'leap', 'throw'] as const
const stats = { speed: 5, stamina: 1, power: 3, guts: 3, wit: 3 }
const five = (party: number): Record<string, Data> => Object.fromEntries(ROLES.map((role, i) => [`p${party}-${i}`, { role, stats, habit: 'patient', signature: { shape: SHAPES[i]!, twist: 'later' } }]))
function libraryOf(sheets: Record<string, Data>, parties: number[]) {
  const members = (n: number) => Object.keys(sheets).filter((id) => id.startsWith(`p${n}-`))
  return {
    find: vi.fn(async (id: string) => {
      const party = /^party\/(\d+)$/.exec(id)?.[1]
      if (party) return parties.includes(Number(party)) ? { data: { number: Number(party), members: members(Number(party)) } } : undefined
      const her = /^sheet\/(.+)$/.exec(id)?.[1]
      return her && sheets[her] ? { data: sheets[her] } : undefined
    }),
  } as never
}
const person = (id: string) => ({ name: id, party: Number(/^p(\d+)-/.exec(id)?.[1]) }) as never
afterEach(() => { vi.restoreAllMocks() })

it('plays a party’s sheets when they pass', async () => {
  const library = libraryOf(five(1), [1])
  const got = await sheetsFor(library, ['p1-0', 'p1-1'], person)
  expect(Object.keys(got)).toEqual(['p1-0', 'p1-1'])
  expect(got['p1-0']).toMatchObject({ role: 'bulwark', party: '1' })
})

it('falls back to the seats’ own for a party that fails, says which rule, and keeps the others', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const bad = five(2)
  bad['p2-1'] = { ...bad['p2-1']!, stats: { ...stats, wit: 5 } }
  const library = libraryOf({ ...five(1), ...bad }, [1, 2])
  expect(await sheetsFor(library, ['p2-0', 'p2-1'], person)).toEqual({})
  expect(Object.keys(await sheetsFor(library, ['p1-0'], person))).toEqual(['p1-0'])
  const { failing, problems } = await checkedCast(library, person)
  expect([...failing]).toEqual(['2'])
  expect(problems.map((p) => p.rule)).toContain('stats')
  expect(warn).toHaveBeenCalledWith(expect.stringContaining('p2-1'))
})

it('takes nobody out for a party still short of sheets: whoever has none fights on her seat’s own anyway', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const some = Object.fromEntries(Object.entries(five(3)).slice(0, 3))
  expect(Object.keys(await sheetsFor(libraryOf(some, [3]), ['p3-0', 'p3-1', 'p3-4'], person))).toEqual(['p3-0', 'p3-1'])
})

it('checks the cast once a library', async () => {
  const library = libraryOf(five(1), [1]) as { find: ReturnType<typeof vi.fn> }
  await sheetsFor(library as never, ['p1-0'], person)
  const asked = library.find.mock.calls.length
  await sheetsFor(library as never, ['p1-1'], person)
  expect(library.find.mock.calls.length).toBe(asked + 1)
})
