import { life, PORT, STRANGER, type LifeState } from '@luismlorenzana/uma-life'
import { tuneMorale } from './morale'
import { arrivals, type Ship } from './ship/ship'
import { canSee, location } from './ship/watch'
import { awayOf, type Economy } from './ship/economy'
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
    // Watches and ports (docs/life.md, "Watches and ports"): on watch, the one visit is a hand at her post; and going somewhere with her,
    // on a ship, is going ashore, on a port day.
    if (order.type === 'life/visit') {
      const trade = world.read<Ship>('ship')?.exchange
      if (order.as !== 'hand' && order.with.some(id => !canSee(state, id, trade))) return refuse('She’s on watch. Lend her a hand at her post, or try later.')
      if (order.as === 'outing' && order.with.some(id => location(state, id, trade).area !== PORT)) return refuse('Going somewhere with her is going ashore, on a port day.')
      // Out on a cutter, she isn't aboard to see (docs/ship.md, "The cutters").
      if (order.with.some(id => awayOf(world.read<Economy>('stores')).includes(id))) return refuse('She’s out on a cutter.')
    }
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
