// docs/ending.md
import { createRules, openLayer, openLibrary, readPointer, story, type StoryState } from '@luismlorenzana/uma-engine'
import { createSession, type Store } from '@luismlorenzana/uma-engine/device'
import { mayTake, nextWith, STEPS, STRANGER, type LifeState, type LifeCommand } from '@luismlorenzana/uma-life'
import { it, expect } from 'vitest'
import { readFile } from 'node:fs/promises'
import { roster } from './roster'
import { choiceAtHome, ending, homePieces, logbook, logOf, wedding, type Log } from './homeLife'

it('never mistakes a declined scene, a tier alone, or another page for a wedding', () => {
  const state = { bonds: { a: { tier: 'true-love', aboard: true } }, cast: { a: {} } } as unknown as LifeState
  const row = { scene: wedding('a'), earned: [] as string[], heroine: 'a' }
  const past = (...rows: typeof row[]) => ({ played: rows } as StoryState)
  expect(logOf(state, past(row), 'a')).toBeUndefined()
  expect(logOf(state, past({ ...row, heroine: 'b', earned: ['tier/true-love'] }), 'a')).toBeUndefined()
  expect(logOf(state, past({ ...row, earned: ['tier/true-love'] }), 'a')?.vow).toBe(0)
})

it('keeps the log available while waiting and only replays an earned ending', () => {
  const state = { bonds: { a: { tier: 'true-love', steps: 7, aboard: true } }, cast: { a: { endingAfter: 'arrival' } } } as unknown as LifeState
  const story = { played: [{ scene: wedding('a'), heroine: 'a', earned: ['tier/true-love'] },
    { scene: ending('a'), heroine: 'a', earned: [] }] } as unknown as StoryState
  expect(logOf(state, story, 'a')).toMatchObject({ held: true, available: false, last: -1 })
  expect(choiceAtHome(state, story, 'a', [])).toBeUndefined()
  expect(choiceAtHome({ ...state, milestones: ['arrival'] }, story, 'a', [])).toBe(ending('a'))
})

it.skipIf(!process.env.CYBER_PACK)('keeps two independent roads through the week and reopens each exact reading', async () => {
  const read = async (key: string) => readFile(`${process.env.CYBER_PACK}/${key}`)
  const golden = (await readPointer(read, 'stand-in'))!, accepted = await readPointer(read, 'authored').catch(() => undefined)
  const library = openLibrary(await openLayer(golden, read, 'cyberpunk'), accepted && await openLayer(accepted, read, 'cyberpunk'))
  await library.meet()
  const [a, b] = library.released()
  const crew = [a!, b!]
  const rules = createRules('cyberpunk', [story, { ...roster, start(world) {
    const life = roster.start(world)
    for (const id of crew) {
      life.cast[id] = { dates: [{ n: 1, kind: 'walk' }] }
      life.bonds[id] = { ...STRANGER, tier: 'dating', steps: STEPS.indexOf('true-love'), aboard: true }
    }
    return life
  } }, logbook])
  const store = { load: async () => undefined, write: async () => {}, keepPiece: async () => {} } as unknown as Store
  const session = createSession({ rules, store, owner: 'test', device: 'phone', library, pins: { standIn: golden, ...(accepted && { authored: accepted }) } })
  const saved = () => session.view().save!.state
  const life = () => saved()['life'] as LifeState
  const readBack = () => saved()['story'] as StoryState
  function act(command: LifeCommand) { expect(session.send(command).ok).toBe(true) }
  async function play(piece: string, her: string, decline = false) {
    expect((await session.play(piece, her)).ok).toBe(true)
    const view = (await session.running())!
    for (let n = 0; readBack().run && n < 300; n++) {
      const line = view.reading()?.beats[readBack().run!.at]
      if (line?.kind === 'choice' && !line.picked) {
        const answer = decline ? line.options.at(-1) : line.options[0]
        expect(view.answer(answer!.id).ok).toBe(true)
      } else expect(view.next().ok).toBe(true)
    }
    expect(!!readBack().run).toBe(false)
  }
  async function date(id: string) {
    act({ type: 'life/turn' })
    act({ type: 'life/turn' })
    act({ type: 'life/evening', as: 'date', with: [id], date: 1 })
    act({ type: 'life/played' })
    act({ type: 'life/played' })
    act({ type: 'life/answer', answer: 'not-tonight' })
    act({ type: 'life/turn' })
  }
  try {
    await session.open()
    expect(session.begin({ name: 'Test' }).ok).toBe(true)
    for (const id of crew) {
      for (let i = 0; i < 5; i++) {
        expect(nextWith(life(), 'cyberpunk', id)?.ready).toBe(false)
        await date(id)
      }
      expect(nextWith(life(), 'cyberpunk', id)?.ready).toBe(true)
      if (id === a) {
        await play(wedding(id), id, true)
        expect(logOf(life(), readBack(), id)).toBeUndefined()
        expect(nextWith(life(), 'cyberpunk', id)?.ready).toBe(true)
      }
      const today = life().day
      await play(wedding(id), id)
      expect((saved()['logbook'] as Log)[id]?.day).toBe(today)
      expect(choiceAtHome(life(), readBack(), id, []) === ending(id)).toBe(true)
      await play(ending(id), id)
      const history = logOf(life(), readBack(), id)!
      expect(history.last).toBeGreaterThan(history.vow)
      const entry = readBack().played[history.last]!
      const replay = await session.played(entry)
      expect(replay?.piece.id === ending(id)).toBe(true)
      expect(readBack().played).toHaveLength(history.last + 1)
      const atHome = await homePieces(library, id)
      expect(atHome.length).toBeGreaterThan(0)
      for (const scene of atHome) {
        expect(choiceAtHome(life(), readBack(), id, atHome) === scene).toBe(true)
        await play(scene, id)
      }
      expect(choiceAtHome(life(), readBack(), id, atHome)).toBeUndefined()
      for (let i = 0; i < 7; i++) await date(id)
      expect(life().day).toBe(today + 7)
    }
    expect(Object.keys(saved()['logbook'] as Log)).toHaveLength(2)
    for (const id of crew) {
      expect(mayTake(life(), id, 'date')).toBe(true)
      expect(logOf(life(), readBack(), id)?.last).toBeGreaterThanOrEqual(0)
    }
  } finally { session.close() }
}, 60_000)
