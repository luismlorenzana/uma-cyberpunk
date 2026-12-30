// A fight in the save: kept by its turns, read back exactly, and handed to the story and to Life when it's over.
import { createRules, Refusal, story, viewBond, type GameEvent, type HeroineId, type Module } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { NEW_CREW, paceOf, playTurn, reopen, replay, rpg, seatsOf, unitOf, wayOut, type Fight, type RpgCommand, type RpgState } from './index'

/** Life, as far as a fight needs it: how close everybody is, and what it hears. */
const heard: GameEvent[] = []
let close = 60
const life: Module<null, { type: 'life/none' }> = { id: 'life', version: 1, start: () => null, apply: (state) => ({ state }), hear: (state, event) => { heard.push(event); return state }, bond: (_, her: HeroineId) => viewBond(her, { tier: 'trusted', bar: close }) }
const rules = createRules('cyberpunk', [story, life, rpg])
const begin = () => rules.begin({ owner: 'me', player: { name: 'Rook' }, packs: { standIn: { release: 'r1', sha256: 'a'.repeat(64) } }, id: 'save-0001', seed: 1, at: 0 })
type Save = ReturnType<typeof begin>
const send = (save: Save, ...commands: RpgCommand[]) => commands.reduce((now, c) => rules.send(now, c as never, 1), save)
const mine = (save: Save) => save.state.rpg as RpgState
const FIRST: RpgCommand = { type: 'rpg/begin', encounter: 'last-lift', terms: { opening: 'short' }, party: ['actor-1'] }
/** The best player there is, from wherever it stands. */
const finish = (from: Fight): Fight => { let f = from; while (!f.state.over) f = playTurn(f, wayOut(f.state).turn).fight; return f }
const idle = (from: Fight): Fight => { let f = from; while (!f.state.over) { const u = unitOf(f.state, f.state.acting!); f = playTurn(f, { unit: u.id, to: [u.x, u.z] }).fight } return f }
const turns = (f: Fight): RpgCommand[] => f.turns.map((turn) => ({ type: 'rpg/turn', turn }))

describe('a fight in the save', () => {
  it('starts with whoever’s going, and nobody from the port among them', () => {
    expect(seatsOf('last-lift')).toEqual(['her'])
    const { fight } = mine(send(begin(), FIRST))
    expect(fight).toMatchObject({ encounter: 'last-lift', who: { her: 'actor-1' }, turns: [], rewinds: 0 })
    expect(fight!.crew!.her!.perks).toEqual({ friend: true, trusted: true, dating: false, trueLove: false })
  })
  it('keeps the original board for unversioned commands and mid-fight saves', () => {
    const save = send(begin(), { type: 'rpg/begin', encounter: 'last-lift', party: ['actor-1'] })
    const started = reopen(mine(save).fight!)
    const midway = send(save, ...turns(idle(started)).slice(0, 5))
    const fight = reopen(mine(midway).fight!)
    expect(fight.state.counts[0]!.at).toBe(299)
    expect(unitOf(fight.state, 'machine').hp.right).toBe(35)
    expect(fight.state.over).toBeNull()
    expect(rules.replay(midway)).toEqual(midway.state)
    expect(reopen(mine(send(begin(), FIRST)).fight!).state.counts[0]!.at).toBe(199)
  })
  it('comes back at the same turn after the game’s been closed', () => {
    const save = send(begin(), FIRST), opened = reopen(mine(save).fight!), one = playTurn(opened, wayOut(opened.state).turn).fight
    const again = reopen(mine(JSON.parse(JSON.stringify(send(save, ...turns(one)))) as Save).fight!)
    expect(again.state).toEqual(one.state)
  })
  it('won, it leaves the guard standing on the short route, and Life hears of it once', () => {
    heard.length = 0
    const save = send(begin(), FIRST), done = send(save, ...turns(finish(reopen(mine(save).fight!))), { type: 'rpg/finish' })
    expect(mine(done)).toMatchObject({ bag: {}, won: { 'last-lift': 1 }, last: { encounter: 'last-lift', managed: { won: true } } })
    expect(heard.filter((e) => e.type === 'battle/done')).toMatchObject([{ report: { encounter: 'last-lift', won: true, fought: ['actor-1'], barSpent: {} } }])
    expect(rules.replay(done)).toEqual(done.state)
  })
  it('lost, it takes nothing that was there before', () => {
    const save = send(begin(), FIRST), lost = send(save, ...turns(idle(reopen(mine(save).fight!))), { type: 'rpg/finish' })
    // What the five managed is kept, for a board linked to it (docs/operations.md), and nothing else.
    expect(mine(lost)).toEqual({ bag: {}, won: {}, last: { encounter: 'last-lift', managed: { won: false, used: [], beaten: [], found: [] } }, crew: NEW_CREW })
  })
  it('takes a turn back, a few times a fight, and starts over with all of them', () => {
    const save = send(begin(), FIRST), lost = send(save, ...turns(idle(reopen(mine(save).fight!)))), back = send(lost, { type: 'rpg/back', to: 1 }), { fight } = mine(back)
    expect([fight!.turns.length, fight!.rewinds, reopen(fight!).state.over]).toEqual([1, 1, null])
    expect(mine(send(back, { type: 'rpg/again' })).fight).toMatchObject({ turns: [], rewinds: 0 })
  })
  it('five go in with their own rigs, and a bar that moves afterwards changes nothing', () => {
    const party = ['actor-1', 'actor-2', 'actor-3', 'actor-4', 'actor-5']
    close = 60
    const save = send(begin(), { type: 'rpg/begin', encounter: 'dry-lock', party, kit: { her: { core: 'light' } } }), before = reopen(mine(save).fight!)
    close = 0
    expect(reopen(mine(save).fight!).state).toEqual(before.state)
    expect(before.state.mission.units.find((u) => u.id === 'her')!.rig!.core).toBe('light')
    close = 60
  })
  it('plays all of it the first time, quicker after a win, and as asked from then on', () => {
    const save = send(begin(), FIRST), won = send(save, ...turns(finish(reopen(mine(save).fight!))), { type: 'rpg/finish' })
    expect([save, won, send(won, { type: 'rpg/pace', pace: 'off' })].map((s) => paceOf(mine(s)))).toEqual(['full', 'quick', 'off'])
  })
  it('says no in words a player can read, and changes nothing', () => {
    const save = begin(), no = (now: Save, c: RpgCommand) => { try { send(now, c); return null } catch (e) { return e instanceof Refusal ? e.message : e } }
    expect(no(save, { type: 'rpg/finish' })).toBe('There’s no fight on.')
    expect(no(send(save, FIRST), { type: 'rpg/finish' })).toBe('It isn’t over yet.')
    expect(no(send(save, FIRST), { type: 'rpg/turn', turn: { unit: 'her', to: [9, 9] } })).toBe('She can’t get there.')
    expect(no(send(save, FIRST), { type: 'rpg/back', to: 0 })).toBe('There’s no such turn.')
    expect(no(save, { type: 'rpg/begin', encounter: 'shift-change', party: ['actor-1'] })).toBe('That takes 3, and 1 is going.')
  })
  it('is read back quickly enough to open on a phone', () => {
    const party = ['actor-1', 'actor-2', 'actor-3', 'actor-4', 'actor-5'], { seed, kit, crew } = mine(send(begin(), { type: 'rpg/begin', encounter: 'dry-lock', party })).fight!
    // Standing still till it's lost takes as many turns as playing it well, and there's nothing to work out.
    const whole = idle(replay('dry-lock', seed, [], kit, undefined, crew)), from = process.hrtime.bigint()
    reopen({ encounter: 'dry-lock', seed, who: {}, kit, crew: crew!, turns: whole.turns, rewinds: 0 })
    const ms = Number(process.hrtime.bigint() - from) / 1e6
    expect(ms).toBeLessThan(2000)
  })
})

it('opens an older profile with the same name, day and game progress', () => {
  const current = begin()
  const saved = { ...current, player: { name: current.player.name, pronouns: 'they' } }
  const opened = rules.open(saved)
  expect(opened.changed).toBe(true)
  expect(opened.save).toEqual(current)
  expect(opened.save.player).toStrictEqual({ name: current.player.name })
  expect(rules.open(opened.save).changed).toBe(false)
})
