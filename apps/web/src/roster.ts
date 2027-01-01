import { life, PORT, portOn, SHIP, STRANGER, type LifeState } from '@luismlorenzana/uma-life'
import type { RpgState } from '@cyber/rules/battle'
import { tuneMorale } from './morale'
import { arrivals, capitalEnding, shoreLeave, type Ship } from './ship/ship'
import { canSee, localDay, location } from './ship/watch'
import { awayOf, type Economy } from './ship/economy'
import { keepWhereabouts, within } from './ship/whereabouts'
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

// Life plays our Morale from the moment this module loads, before the first day (docs/life.md, "Morale aboard"), and places the crew
// where the ship has them (docs/life.md, "Watches and ports").
tuneMorale()
keepWhereabouts()

const NO_LEAVE = 'Shore leave is in a freed capital, and there’s none to put in at today.'
const ashoreToday = (state: LifeState) => state.part === 'second' && !!portOn('cyberpunk', state.day)

export const roster: typeof life = {
  ...life,
  // Whatever Life places inside a rule, it places by this command's ship and story.
  apply: (state, order, world) => within(world, () => applied(state, order, world)),
  hear: (state, event, world) => within(world, () => heard(state, event, world)),
}

function applied(...[state, order, world]: Parameters<typeof life.apply>): ReturnType<typeof life.apply> {
  // Watches and ports (docs/life.md, "Watches and ports"): on watch, the one visit is a hand at her post; and going somewhere with her,
  // on a ship, is going ashore, on a port day.
  // A hand is for her watch, wherever the ship has her: at her post, covering a swap, or on Life's own rotation.
  if (order.type === 'life/visit') {
    const bill = world.read<Ship>('ship'), shore = shoreLeave(state, world.read<StoryState>('story'))
    const at = (id: string) => location(state, id, bill, shore)
    if (order.as === 'hand' && order.with.some(id => at(id).doing !== 'work')) return refuse('A hand is for her watch, at her post.')
    if (order.as !== 'hand' && order.with.some(id => !canSee(state, id, bill))) return refuse('She’s on watch. Lend her a hand at her post, or try later.')
    if (order.as === 'outing' && order.with.some(id => at(id).area !== PORT)) return refuse(ashoreToday(state) ? NO_LEAVE : 'Going somewhere with her is going ashore, on a port day.')
    // Out on a cutter, she isn't aboard to see (docs/ship.md, "The cutters").
    if (order.with.some(id => awayOf(world.read<Economy>('stores')).includes(id))) return refuse('She’s out on a cutter.')
  }
  // A date (docs/life.md, "Dates aboard"): never on an operation, and ashore only on shore leave.
  if (order.type === 'life/evening' && order.as === 'date') {
    const rpg = world.read<RpgState>('rpg')
    if (rpg?.fight || rpg?.sortie || world.read<StoryState>('story')?.run) return refuse('Not on an operation. After it’s over.')
    const venues = order.with.map(id => state.cast[id]?.dates?.find(d => d.n === order.date)?.availability?.venue)
    if (venues.includes('port') && !shoreLeave(state, world.read<StoryState>('story'))) return refuse(NO_LEAVE)
  }
  if (order.type !== 'life/cast') {
    const reply = life.apply(state, order, world)
    // A meal aboard, or supper: the ship's stores hear who sat down (docs/ship.md, "The ship's stores"). What it gives her is Life's.
    const sat = order.type === 'life/visit' && order.as === 'eat' && order.with.every(id => location(state, id, world.read<Ship>('ship'), shoreLeave(state, world.read<StoryState>('story'))).area === SHIP) ? order.with
      : order.type === 'life/evening' && order.as === 'supper' ? [...order.with, ...(order.guest ? [order.guest] : [])] : undefined
    return sat?.length ? { ...reply, events: [...(reply.events ?? []), { type: 'ship/meal', with: sat }] } : reply
  }
  const cast = Object.fromEntries(Object.entries(order.cast).map(([id, entry]) =>
    [id, entry.party ? { ...entry, waits: true as const } : entry]))
  const reply = life.apply(state, { ...order, cast }, world)
  return { ...reply, state: rosterAt(reply.state, arrivals(world.read<StoryState>('story'))) }
}

function heard(...[state, event, world]: Parameters<NonNullable<typeof life.hear>>): LifeState {
  let next = life.hear!(state, event, world)
  if (event.type !== 'story/done') return next
  // A freed capital's Free Day is kept the day its chapter ends, wherever the player is (docs/life.md, "The Captain's own days").
  const capital = capitalEnding(event.scene), festival = capital && localDay(next, capital.id, capital.name)
  if (festival) { try { next = life.apply(next, { type: 'life/keep-day', festival }, world).state } catch { /* Life keeps no day it can't */ } }
  const pair = /^pair\/(\d+)\/boarding\/scene$/.exec(event.scene)
  return pair ? rosterAt(next, new Set([Number(pair[1])])) : next
}
