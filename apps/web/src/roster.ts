import { life, STRANGER, type LifeState } from '@luismlorenzana/uma-life'
import { tuneMorale } from './morale'
import { arrivals, type Ship } from './ship/ship'
import { canSee } from './ship/watch'
import { refuse, type StoryState } from '@luismlorenzana/uma-engine'

/** docs/story.md. The pack's forty parties are numbered in adjacent pairs. Life keeps the personal road. */
export function rosterAt(state: LifeState, aboard: ReadonlySet<number>) {
  const bonds = { ...state.bonds }
  for (const [id, entry] of Object.entries(state.cast)) {
    if (!entry.party || !aboard.has(Math.ceil(entry.party / 2))) continue
    bonds[id] = { ...(bonds[id] ?? STRANGER), aboard: true }
  }
  return { ...state, bonds }
}

// Life plays our Morale from the moment this module loads, before the first day (docs/life.md, "Morale aboard").
tuneMorale()

export const roster: typeof life = {
  ...life,
  apply(state, order, world) {
    if (order.type === 'life/visit' && order.with.some(id => !canSee(state, id, world.read<Ship>('ship')?.exchange)))
      return refuse('She’s on watch. Try later.')
    if (order.type !== 'life/cast') return life.apply(state, order, world)
    const cast = Object.fromEntries(Object.entries(order.cast).map(([id, entry]) =>
      [id, entry.party ? { ...entry, waits: true as const } : entry]))
    const reply = life.apply(state, { ...order, cast }, world)
    return { ...reply, state: rosterAt(reply.state, arrivals(world.read<StoryState>('story'))) }
  },
  hear(state, event, world) {
    const next = life.hear!(state, event, world)
    if (event.type !== 'story/done') return next
    const pair = /^pair\/(\d+)\/boarding\/scene$/.exec(event.scene)
    return pair ? rosterAt(next, new Set([Number(pair[1])])) : next
  },
}
