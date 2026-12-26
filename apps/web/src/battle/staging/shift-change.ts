// Shift change (docs/rpg/definition.md §17): a Collared dockhand, marched to a cage car, and three of yours who mean to walk
// her out. What it teaches: a Charge can be saved, spent on a charged move, or held to Cover somebody.
import { at, distance, fromSide, isGuest, OPEN_COST, openings, reachable, same, setupOf, unitOf, type State } from '@cyber/rules/battle'
import { buildPlatform } from '../board/platform'
import type { Say, Staging } from './index'

const HER = 'dockhand', CREW = new Set(['her', 'blade', 'gun'])
const RELIEF = { name: 'Next shift', cloth: { suit: '#7d4bb0', trim: '#e2c8ff', skin: '#c9b4ad', hair: '#6b3a34', kin: false, glow: '#ff5a4d' } }
/** How far along she's been marched, and in how many of her turns she's on the car. */
function march(s: State): { share: number; turns: number } {
  const u = unitOf(s, HER), { route, march: pace } = setupOf(s.mission, HER).collar!, here = route.findIndex((t) => same(t, at(u))), left = route.length - 1 - here
  return { share: here / (route.length - 1), turns: Math.ceil(left / (u.hp.legs > 0 ? pace : 1)) + (u.pinned ? 1 : 0) }
}

export const SHIFT_CHANGE: Staging = {
  title: 'Shift change',
  intro: 'They change the guard at two. For a few minutes there are only four, and a dockhand in a Collar who never signed on for this.',
  names: { [HER]: { name: 'Dockhand', cloth: { suit: '#8a8f3c', trim: '#f4ffa8', skin: '#e2b48c', hair: '#4a3426', kin: true, glow: '#dfff7a' } }, near: { name: 'Escort' }, relief: RELIEF, 'relief-2': RELIEF },
  build: buildPlatform,
  reveal: { unit: HER, elevation: 15, azimuth: 8, distance: 8.6, from: [0, 0.9, 0], drift: 1.2 },
  lines: {
    start: { who: 'her', says: 'That red light’s a Collar. She’s not theirs.' },
    guarded: { who: 'blade', says: 'It opens at her back. Someone’s on it.' },
    save: { who: 'gun', says: 'Opening it takes two Charge. Save some.' },
    pin: { who: 'her', says: 'One Charge, and she stays put.' },
    lunge: { who: 'blade', says: 'One Charge, and I’m past them.' },
    hose: { who: 'gun', says: 'One Charge gets me both of them.' },
    behind: { who: 'her', says: 'I’m right behind her. Say when.' },
    cover: { who: 'gun', says: 'Got you. That’s what it’s for.' },
    opened: { who: HER, says: 'It’s off. It’s off! Which way?' },
    hunted: { who: 'gun', says: 'They want her back. Stay close to her.' },
    relief: { who: 'her', says: 'That’s the next shift. Time to go.' },
    near: { who: 'blade', says: 'One more march and she’s in that car.' },
    down: { who: 'her', says: 'I’m down, not hurt. Keep going.' },
    prize: { who: 'blade', says: 'Runners. These’ll fit somebody.' },
    late: { who: 'her', says: 'That might’ve cost us. Take it back?' },
    won: { who: HER, says: 'Nobody’s ever come back for one of us.' },
  },
  pieces: { late: 'late' },
  onLook(s, turn, cast) {
    if (turn.open) return [{ line: 'behind', who: turn.unit }]
    if (!turn.strike) return []
    const out: Say[] = cast?.charged ? [{ line: cast.charged, who: turn.unit }] : []
    if (turn.strike.target === HER) out.push('guarded')
    return out
  },
  onPlayed(played) {
    const out: Say[] = [], after = played.at(-1)!.state, cues = played.flatMap((p) => p.cues), left = march(after)
    if (cues.some((c) => c.kind === 'open')) out.push('opened')
    if (cues.some((c) => c.kind === 'arrive')) out.push('relief')
    for (const c of cues) {
      if (c.kind === 'cover') out.push({ line: 'cover', who: c.unit })
      if (c.kind === 'prize') out.push({ line: 'prize', who: c.unit })
      if (c.kind === 'kneel' && CREW.has(c.unit)) out.push({ line: 'down', who: c.unit })
    }
    if (isGuest(after, HER)) { if (cues.some((c) => c.kind === 'attack' && c.target === HER)) out.push('hunted') }
    else {
      if (left.turns === 1) out.push('near')
      if (after.acting && openings(after, after.acting).length) out.push({ line: 'behind', who: after.acting })
      // She could be at her back this turn, and she's one Charge short.
      const next = after.acting && unitOf(after, after.acting), u = unitOf(after, HER)
      if (next && next.charge < OPEN_COST && !setupOf(after.mission, next.id).collar && reachable(after, next.id).some((p) => distance(p.to, at(u)) === 1 && fromSide(u, p.to) === 'back')) out.push('save')
    }
    return out
  },
  goal(s) {
    if (isGuest(s, HER)) return { want: 'Walk her out', now: s.over?.won ? 'She’s out' : 'The skiff’s on the left' }
    const { turns } = march(s)
    return { want: 'Open her Collar', now: turns > 1 ? `She’s in the car in ${turns} of her turns` : turns === 1 ? 'Her next march ends in the car' : 'The car has her' }
  },
  tension(s) { return s.over ? 0 : isGuest(s, HER) ? 0.6 + 0.4 * (1 - unitOf(s, HER).hp.core / setupOf(s.mission, HER).hp.core) : march(s).turns <= 1 ? 1 : 0.3 + 0.5 * march(s).share },
  won: { title: 'She’s out.', text: 'The car leaves with nobody in it. She keeps touching her neck.' },
  last: { line: 'won', button: 'Take her home' },
  lost: (e) => (e.why === 'taken' ? { title: 'The gate shuts behind her.', text: 'She looks back once.' } : e.why === 'hurt' ? { title: 'She’s down.', text: 'She’ll mend. But she isn’t getting to the skiff tonight.' } : { title: 'All three of you are down.', text: 'Nobody’s hurt. But nobody’s getting her out like this.' }),
}
