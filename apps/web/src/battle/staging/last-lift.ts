// The first fight (docs/rpg/definition.md §5). The crane hand is from the port and isn't on any roster.
import { setupOf, strikes, unitOf, type State } from '@cyber/rules/battle'
import { buildPort } from '../board/port'
import type { Say, Staging } from './index'

/** How many more turns the player has before the count lands, if nobody stands still. */
export function turnsLeft(s: State, id: string): number {
  const count = s.counts.find((c) => c.id === id)
  if (!count) return 0
  return s.units.reduce((n, u) => {
    const setup = setupOf(s.mission, u.id)
    return u.kneels || setup.side !== 'crew' ? n : n + Math.max(0, Math.ceil((count.at - u.next) / setup.every))
  }, 0)
}

export const LAST_LIFT: Staging = {
  title: 'The last lift',
  intro: 'The end of her Errand. She’s opened a channel, and yours is the only voice that answers.',
  build: buildPort,
  // Close on the cannon, and along its barrel to the lift.
  reveal: { unit: 'machine', elevation: 14, azimuth: -16, distance: 9.5, from: [-1.4, 0.9, 0], drift: -0.7 },
  lines: {
    start: { who: 'her', says: 'Captain? It’s aiming at the lift.' },
    'first-look': { who: 'hand', says: 'Shield’s on her left. Not on her right.' },
    turned: { who: 'hand', says: 'She’s showing me her back.' },
    held: { who: 'her', says: 'Holding. I’ll come in on yours.' },
    both: { who: 'hand', says: 'Tough. It’ll take both of us.' },
    joins: { who: 'hand', says: 'Right behind you.' },
    'wrong-side': { who: 'her', says: 'All shield from here. Try round the side.' },
    answered: { who: 'her', says: 'She had one saved for that.' },
    late: { who: 'her', says: 'We won’t make it. Take that back?' },
    won: { who: 'her', says: 'So. Who are you?' },
  },
  // The lessons, in her own words when her story has them.
  pieces: { start: 'first-start', 'wrong-side': 'first-wrong-side', answered: 'first-answered', late: 'late', 'first-look': 'first-1', turned: 'first-2', held: 'first-3', both: 'first-4', joins: 'first-5', won: 'first-6' },
  onLook: (_, turn, cast) => (!cast ? [] : [...(turn.strike!.target === 'soldier' ? ['first-look'] : []), ...(cast.parts.some((p) => p.dull) ? ['wrong-side'] : []), ...(cast.joins.includes('hand') ? ['joins'] : [])]),
  onPlayed(played) {
    const out: Say[] = [], after = played.at(-1)!.state, mine = played[0]!, { cues } = mine
    if (cues.some((c) => c.kind === 'attack' && c.by === 'counter')) out.push('answered')
    if (cues.some((c) => c.kind === 'hit' && c.target === 'machine' && c.part === 'right' && c.now > 0 && c.amount > 6)) out.push('both')
    if (!mine.turn.strike && mine.turn.unit === 'her') out.push('held')
    // Her back is there for the taking this turn.
    if (after.acting === 'hand' && !unitOf(after, 'soldier').kneels && strikes(after, 'hand', 'soldier').some((o) => o.from === 'back')) out.unshift('turned')
    return out
  },
  goal(s, off) {
    const left = turnsLeft(s, 'cannon')
    // Won, the count needs no word: the lift's moving says it.
    return { want: 'Break the cannon arm', now: s.over?.won ? '' : off ? 'It’s stopped' : left > 1 ? `${left} turns left` : left === 1 ? 'Last turn' : 'It’s firing' }
  },
  tension(s) { const count = s.counts[0]; return !count ? 0 : 0.25 + 0.75 * Math.min(1, s.time / (s.mission.counts.find((c) => c.id === count.id)!.at * 0.85)) },
  hums: true,
  first: true,
  cards: { cannon: 'Fires' },
  won: { title: 'The lift’s moving.', text: 'Up, and the doors open. Nobody on the channel says anything for a second.' },
  last: { line: 'won', button: 'Answer her' },
  lost: () => ({ title: 'The lift drops a floor, and holds.', text: 'Nobody’s hurt.' }),
}
