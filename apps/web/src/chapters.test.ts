import { createRules, story as scenes, openLayer, openLibrary, readPointer, type Library, type Party, type StoryState } from '@luismlorenzana/uma-engine'
import { createSession, type Store } from '@luismlorenzana/uma-engine/device'
import { type LifeState } from '@luismlorenzana/uma-life'
import { it, expect } from 'vitest'
import { readFile } from 'node:fs/promises'
import { FIRST, intro, resume, routeFor, solo, type Entry } from './chapters'
import { boardsOf, encounterOf } from './battle/boards'
import { roster } from './roster'
import { arrivals } from './ship/ship'

// docs/story.md
const past = (...ids: string[]) => ({ played: ids.map(scene => ({ scene, heroine: 'a' })) } as StoryState)
it('keeps the first choice through both halves, even after a reload', async () => {
  const library = {} as Library
  expect(await resume(library, past(FIRST))).toEqual({ scene: solo('a', 1), heroine: 'a' })
  expect(await resume(library, past(FIRST, solo('a', 1)))).toEqual({ scene: solo('a', 2), heroine: 'a' })
  expect(await resume(library, past(solo('a', 2)))).toBeUndefined()
  expect(intro(past(solo('a', 1), solo('a', 2)), 'b')).toBe(solo('b', 1))
})

it('keeps a group together only after all five have finished', async () => {
  const party = { number: 1, members: ['a', 'b', 'c', 'd', 'e'] }
  const group = 'heroine/a/gathering'
  const library = { find: async (id: string) => id === 'party/1/chat' ?
    { data: { title: 'Five', after: [group], steps: [{ scene: 'party/1/chat/scene' }], cast: party.members } } : undefined } as unknown as Library
  const all = party.members.flatMap(id => [solo(id, 1), solo(id, 2)])
  expect((await routeFor(library, past(...all.slice(0, -1)), party))[0]?.next).toBeUndefined()
  expect((await routeFor(library, past(...all), party))[0]?.next?.scene).toBe(group)
  expect((await routeFor(library, past(...all), party))[1]?.next).toBeUndefined()
  expect((await routeFor(library, past(...all, group), party))[1]?.next?.scene).toBe('party/1/chat/scene')
})

it('maps both kinds of encounter to a board and leaves a direct one alone', () => {
  // docs/operations.md, "The first release's boards".
  expect(encounterOf('party/17/strike/road')).toBe('the-sweep')
  expect(encounterOf('party/17/freed/objective')).toBe('the-cage-car')
  expect(encounterOf('party/40/lieutenant/objective')).toBe('the-challenge')
  expect(encounterOf('party/40/lieutenant/objective', ['arclight.inner.lieutenant-4'])).toBe('the-last-way')
  expect(encounterOf('party/39/lieutenant/objective', ['virelai.outer.lieutenant-4'])).toBe('lieutenant-virelai-outer')
  expect(boardsOf('pair/3/expedition/objective')).toEqual(['the-approach', 'the-conductor'])
  expect(boardsOf('pair/8/expedition/objective', ['cindervale.outer.lieutenant-2', 'cindervale.inner.lieutenant-2', 'cindervale.outer.herald-2'])).toEqual(['the-approach', 'herald-cindervale-outer-2'])
  expect(encounterOf('last-lift')).toBe('last-lift')
})

it('reopens at the first unplayed step, and needs the other party too', async () => {
  const party = { number: 1, members: ['a'], pair: 1 }
  const one = 'party/1/lieutenant', two = 'party/2/lieutenant'
  const library = { find: async (id: string) => {
    if (id === 'party/1/chat') return { data: { after: ['heroine/a/gathering'], steps: [{ scene: 'talk' }], cast: ['a'] } }
    if (id === one || id === two) return { data: { after: ['talk'], steps: [{ scene: id + '/road' }, { scene: id + '/end' }], cast: ['a'] } }
    if (id === 'pair/1/boarding') return { data: { after: [one, two], steps: [{ scene: 'together' }], cast: ['a'] } }
  } } as unknown as Library
  const ran = [solo('a', 1), solo('a', 2), 'heroine/a/gathering', 'talk', one + '/road']
  expect((await resume(library, past(...ran)))?.scene).toBe(one + '/end')
  const first = [...ran, one + '/end']
  expect((await routeFor(library, past(...first), party)).at(-1)?.next).toBeUndefined()
  expect((await routeFor(library, past(...first, two + '/end'), party)).at(-1)?.next?.scene).toBe('together')
})

// Local only. The save and all words stay in memory. Report only counts and positions when something is missing.
it.skipIf(!process.env.CYBER_PACK)('plays a pair from the local pack through boarding', async () => {
  const read = async (id: string) => readFile(`${process.env.CYBER_PACK}/${id}`)
  const ref = (await readPointer(read, 'stand-in'))!
  const authored = await readPointer(read, 'authored').catch(() => undefined)
  const library = openLibrary(await openLayer(ref, read, 'cyberpunk'), authored && await openLayer(authored, read, 'cyberpunk'))
  await library.meet()
  expect(library.released()).toHaveLength(10)
  const ids = library.heroines()
  expect(ids).toHaveLength(200)
  for (const id of ids) {
    expect(!!await library.find(solo(id, 1), 'scene')).toBe(true)
    expect((await library.find(solo(id, 2), 'scene'))?.data.steps.some(step => 'battle' in step)).toBe(true)
  }
  const rules = createRules('cyberpunk', [scenes, roster])
  const store = { load: async () => undefined, write: async () => {}, keepPiece: async () => {} } as unknown as Store
  const game = createSession({ rules, store, owner: 'test', device: 'phone', library, pins: { standIn: ref } })
  await game.open()
  expect(game.begin({ name: 'Test' }).ok).toBe(true)
  const cast = Object.fromEntries(await Promise.all(ids.map(async id => [id, { party: (await library.person(id))?.party }])))
  const assemble = { type: 'life/cast', cast } as const
  expect(game.send(assemble).ok).toBe(true)
  const story = () => game.view().save!.state['story'] as StoryState
  const aboard = () => Object.values((game.view().save!.state['life'] as LifeState).bonds).filter(b => b.aboard).length
  let fights = 0
  async function run(first: Entry) {
    let entry: Entry | undefined = first
    while (entry) {
      const started = await game.play(entry.scene, entry.heroine)
      if (!started.ok) throw new Error('start ' + started.code)
      const view = (await game.running())!
      for (let n = 0; story().run && n < 180; n++) {
        const line = view.reading()?.beats[story().run!.at]
        if (line?.kind === 'choice' && !line.picked) expect(view.answer(line.options[0]!.id).ok).toBe(true)
        else if (line?.kind === 'battle' && !line.outcome) {
          const actual = encounterOf(line.encounter)
          expect(actual === 'opening' || actual !== line.encounter).toBe(true)
          expect(view.fought({ encounter: line.encounter, won: true, fought: [entry.heroine], barSpent: {}, moments: [] }).ok).toBe(true)
          fights++
        } else {
          const ahead = view.next()
          if (!ahead.ok) throw new Error('next ' + line?.kind + ' ' + ahead.code)
        }
      }
      expect(!!story().run).toBe(false)
      entry = await resume(library, story())
    }
  }
  const party = async (n: number): Promise<Party> => (await library.find(`party/${n}`, 'party'))!.data
  try {
    const one = await party(1), two = await party(2)
    await run({ scene: FIRST, heroine: one.members[0]! })
    for (const p of [one, two]) {
      for (const heroine of p.members) {
        const scene = intro(story(), heroine)
        if (scene) await run({ scene, heroine })
      }
      for (let i = 0; i < 5; i++) {
        const row = (await routeFor(library, story(), p))[i]!
        expect(!!row.next).toBe(true)
        await run(row.next!)
      }
      expect(aboard()).toBe(0)
      expect(!!(await routeFor(library, story(), p))[5]?.next).toBe(p.number === 2)
    }
    await run((await routeFor(library, story(), one))[5]!.next!)
    expect(aboard()).toBe(10)
    expect(arrivals(story()).size).toBe(1)
    expect(fights).toBe(22)
  } finally { game.close() }
}, 60_000)
