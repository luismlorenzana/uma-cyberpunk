// The ship's stores reach bonds (docs/ship.md, "The ship's stores"): the galley's table, the Workshop's hand and the cutter's pilot. Each
// store keeps its fight use, and Morale never depends on any of them.
import { launch, PICKET, type Crewed } from '@cyber/rules/battle'
import type { BattleReport, Library, World } from '@luismlorenzana/uma-engine'
import { STRANGER, type LifeState } from '@luismlorenzana/uma-life'
import { describe, expect, it } from 'vitest'
import { roster } from '../roster'
import { aboard, economy, rationOf, readiness, TABLE, tableSet, type Economy } from './economy'
import { lineFor, mendsTonight, SHIP_SAYS, shipLine, shipPiece } from './lines'
import { empty, type Ship } from './ship'
import { onDuty } from './watch'

const world = (more: Record<string, unknown> = {}) => ({ read: (id: string) => more[id], game: 'cyberpunk' }) as unknown as World
const start = (): Economy => economy.start(world())
const hear = (s: Economy, event: unknown, more: Record<string, unknown> = {}) => economy.hear!(s, event as never, world(more)) as Economy
const meal = (who: string[]) => ({ type: 'ship/meal', with: who })
const crew = Array.from({ length: 6 }, (_, i) => `crew-${i}`)
function lifeOf(): LifeState {
  const cast = Object.fromEntries(crew.map((id) => [id, { party: 1 }]))
  const bonds = Object.fromEntries(crew.map((id) => [id, { ...STRANGER, tier: 'friend' as const, aboard: true as const }]))
  return { ...roster.start({ game: 'cyberpunk', random: () => () => 0.3 } as unknown as World), cast, bonds }
}
const FIT: Crewed = { helm: 'thruster', guns: 'launcher', shields: 'bulwark', engineering: 'med' }

describe('the galley’s table', () => {
  it('eats one of the galley’s stores for a meal aboard when it holds more than the next day’s ration, and the next sortie has a Power more in its first round, once', () => {
    const s = start(), fed = hear(s, meal(['crew-0', 'crew-1']))
    expect(rationOf(s)).toBe(2)
    expect(fed.have.galley).toBe(s.have.galley! - TABLE)
    expect(fed.table).toEqual(['crew-0', 'crew-1'])
    // A second meal before it eats another, and whoever sat down is at the table once.
    expect(hear(fed, meal(['crew-1', 'crew-2'])).table).toEqual(['crew-0', 'crew-1', 'crew-2'])
    expect(aboard([], fed)).toContain('fed')
    expect(readiness(aboard([], fed))).toContain('a Power more in the first round')
    expect(launch(PICKET, FIT, aboard([], fed)).power).toBe(launch(PICKET, FIT, aboard([], s)).power + 1)
    // The sortie's had it: the next one has nothing more.
    const flown = hear(fed, { type: 'battle/done', report: { encounter: 'picket', won: true } as BattleReport })
    expect([flown.table, aboard([], flown)]).toEqual([undefined, []])
  })
  it('spends nothing and changes nothing when the galley holds no more than the next day’s ration', () => {
    const lean = { ...start(), have: { ...start().have, galley: 2 } }
    expect(tableSet(lean)).toBe(false)
    expect(hear(lean, meal(['crew-0']))).toEqual(lean)
    expect(tableSet({ ...lean, order: 'lean' })).toBe(true)
  })
  it('hears of a meal or a supper aboard from the roster, and the Morale from it is Life’s, the same with the galley full or bare', () => {
    const life = lifeOf(), free = crew.filter((id) => !onDuty(life, id)).slice(0, 2), second = { ...life, part: 'second' as const }
    const eat = (stores: Economy) => roster.apply(second, { type: 'life/visit', with: free, as: 'eat' }, world({ ship: empty, stores, life: second }))
    const full = eat(start()), bare = eat({ ...start(), have: { ...start().have, galley: 0 } })
    expect(full.events).toContainEqual({ type: 'ship/meal', with: free })
    expect(full.state.bonds).toEqual(bare.state.bonds)
    const talk = roster.apply(second, { type: 'life/visit', with: [free[0]!], as: 'talk' }, world({ ship: empty, stores: start(), life: second }))
    expect(talk.events ?? []).not.toContainEqual(expect.objectContaining({ type: 'ship/meal' }))
  })
})

describe('the Workshop’s hand and the cutter’s pilot', () => {
  const life = { ...lifeOf(), part: 'first' as const }, posted: Ship = { ...empty, posts: { workshop: { id: 'crew-0', since: life.day } } }
  it('gives the Workshop’s hand her line about the ship at her post on a day the parts mend the wear, and not otherwise', () => {
    const worn: Economy = { ...start(), worn: 2 }
    expect(mendsTonight(worn)).toBe(true)
    expect(lineFor('crew-0', life, posted, worn)).toBe('hand')
    expect(lineFor('crew-0', life, posted, start())).toBeUndefined()
    expect(lineFor('crew-0', life, posted, { ...worn, have: { ...worn.have, parts: 0 } })).toBeUndefined()
    expect(lineFor('crew-1', life, posted, worn)).toBeUndefined()
    expect(lineFor('crew-0', { ...life, part: 'second' }, posted, worn)).toBeUndefined()
  })
  it('gives the pilot her line about the run the day she brings the cutter home, and not the day after', () => {
    const out: Economy = { ...start(), away: [{ run: 'cutter', who: ['crew-3'], days: 3, fights: 0 }] }
    const back = economy.apply(out, { type: 'stores/gather' }, world({ life: { day: life.day + 1 } })).state
    expect(back.away).toEqual([])
    expect(back.home).toEqual({ day: life.day + 1, who: ['crew-3'] })
    expect(lineFor('crew-3', { ...life, day: life.day + 1, part: 'second' }, empty, back)).toBe('run')
    expect(lineFor('crew-3', { ...life, day: life.day + 2 }, empty, back)).toBeUndefined()
    expect(lineFor('crew-4', { ...life, day: life.day + 1 }, empty, back)).toBeUndefined()
  })
  it('reads her line from the pack where it has one, and says it in the game’s own words where it hasn’t', async () => {
    const library = { find: async (id: string) => (id === shipPiece('run', 'crew-3') ? { data: { steps: [{ narrate: 'The pack’s line.' }] } } : undefined) } as unknown as Library
    expect(await shipLine(library, 'run', 'crew-3')).toBe('The pack’s line.')
    expect(await shipLine(library, 'hand', 'crew-0')).toBe(SHIP_SAYS.hand)
  })
})
