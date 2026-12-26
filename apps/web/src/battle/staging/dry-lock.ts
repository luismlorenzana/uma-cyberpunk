// The dry lock (docs/rpg/definition.md §5 and §17): all five, holding a hauler's gate while it fills. What it teaches: a
// shove can beat a cannon, the ground is yours to use, and the Captain has something to say.
import { aimedAt, at, same, setupOf, SIGN_COST, signHelps, signs, unitOf, type State } from '@cyber/rules/battle'
import { buildLock } from '../board/lock'
import type { Say, Staging } from './index'

const CREW = new Set(['her', 'blade', 'gun', 'net', 'med'])
const BOARDER = { name: 'Boarder', cloth: { suit: '#2f5f8c', trim: '#b0e0ff', skin: '#c9b4ad', hair: '#6b3a34', kin: false, glow: '#ff5a4d' } }
const gate = (s: State) => unitOf(s, 'gate').hp.core, share = (s: State) => gate(s) / setupOf(s.mission, 'gate').hp.core
/** Rounds until then, the one under way included. */
const rounds = (s: State, time: number) => Math.max(1, Math.ceil((time - s.time) / 100))
/** Shells on their way, close enough to matter to whoever's next. */
const falling = (s: State) => s.mission.changes!.some((k) => k.shells && !s.changed.includes(k.id) && k.at - s.time <= 75)
/** Whether her signature would do anything from where she's standing. */
const useful = (s: State, id: string) => { const here = at(unitOf(s, id)); return signs(s, id, here).some((a) => signHelps(s, id, here, a)) }
/** The cannon, while it's still running and still pointing at the gate. */
const cannon = (s: State) => s.counts.find((c) => aimedAt(s, c.id).some((t) => same(t, at(unitOf(s, 'gate')))))

export const DRY_LOCK: Staging = {
  title: 'The dry lock',
  intro: 'A hauler with its gate down, and half a port trying to get aboard. Hold it for five rounds. You’re close enough to be heard now, so say something.',
  names: { 'boat-1': BOARDER, 'boat-2': BOARDER, 'boat-3': BOARDER },
  build: buildLock,
  // On the arm that matters, and then down the line it's pointing.
  reveal: { unit: 'lieutenant', elevation: 21, azimuth: 34, distance: 12, from: [-1.6, 0.7, 0], drift: -4.6 },
  lines: {
    start: { who: 'gun', says: 'Gate stays up till they’re all aboard.' },
    aimed: { who: 'her', says: 'That arm’s pointed straight at the gate.' },
    order: { who: 'her', says: 'Captain? Tell her to hold that thought.' },
    launch: { who: 'med', says: 'I can knock her off that line.' },
    blast: { who: 'net', says: 'One Charge, and she’s a step back.' },
    pin: { who: 'her', says: 'One Charge, and she stays put.' },
    lunge: { who: 'blade', says: 'One Charge, and I’m past them.' },
    hose: { who: 'gun', says: 'One Charge gets me both of them.' },
    sign: { who: 'her', says: 'Three Charge. There’s something I’ve been saving.' },
    shells: { who: 'gun', says: 'Their ship’s firing. Off the marked tiles!' },
    flood: { who: 'blade', says: 'Water’s coming in. They’re behind us!' },
    cable: { who: 'net', says: 'Wet floor. That cable would do it.' },
    stopped: { who: 'her', says: 'She’s not firing that today.' },
    missed: { who: 'med', says: 'Missed the gate. Told you.' },
    left: { who: 'blade', says: 'She’s running. She’ll remember that arm.' },
    low: { who: 'med', says: 'The gate won’t take much more.' },
    cover: { who: 'gun', says: 'Got you. That’s what it’s for.' },
    down: { who: 'her', says: 'I’m down, not hurt. Keep going.' },
    late: { who: 'her', says: 'That might’ve cost us. Take it back?' },
    won: { who: 'med', says: 'A hundred and forty aboard. I counted.' },
  },
  opens: (s) => (falling(s) ? ['shells'] : []),
  pieces: { late: 'late' },
  onLook: (s, turn, cast) => (!turn.strike || !cast ? [] : [...(cast.charged ? [{ line: cast.charged, who: turn.unit }] : []), ...(turn.strike.target === 'lieutenant' && cannon(s) ? ['aimed'] : [])]),
  onPlayed(played) {
    const out: Say[] = [], after = played.at(-1)!.state, cues = played.flatMap((p) => p.cues), c = cannon(after)
    if (after.over) return out
    for (const q of cues) {
      if (q.kind === 'change') out.push(q.change === 'water' ? 'flood' : 'shells')
      if (q.kind === 'leave') out.push('left')
      if (q.kind === 'cancel') out.push('stopped')
      if (q.kind === 'blow') out.push('missed')
      if (q.kind === 'cover') out.push({ line: 'cover', who: q.unit })
      if (q.kind === 'kneel' && CREW.has(q.unit)) out.push({ line: 'down', who: q.unit })
    }
    if (c && after.orders > 0 && c.at - after.time <= 60) out.unshift('order')
    if (share(after) < 0.45) out.push('low')
    if (after.acting && CREW.has(after.acting) && unitOf(after, after.acting).charge >= SIGN_COST && useful(after, after.acting)) out.push({ line: 'sign', who: after.acting })
    if (falling(after)) out.unshift('shells')
    if (after.changed.includes('water') && !after.used.includes('cable')) out.push('cable')
    if (c) out.push('aimed')
    return out
  },
  goal(s) {
    const c = cannon(s), { goal } = s.mission, left = goal.kind === 'hold' ? rounds(s, goal.until) : 0
    const soon = (n: number) => (n === 1 ? 'this round' : `in ${n} rounds`)
    return { want: 'Keep the gate up', now: s.over ? (s.over.won ? 'They’re away' : 'It’s down') : `Gate ${gate(s)} · ${c ? `cannon ${soon(rounds(s, c.at))}` : `away ${soon(left)}`}` }
  },
  tension(s) { const c = cannon(s); return s.over ? 0 : Math.min(1, c ? 0.3 + 0.7 * (s.time / c.at) ** 2 : 0.35 + 0.6 * (1 - share(s))) },
  cards: { cannon: 'Fires', water: 'Water', gate: 'Away', landing: 'Shells', 'landing-2': 'Shells', 'way-out': 'Shells', 'way-out-2': 'Shells' },
  won: { title: 'The gate shuts on full decks.', text: 'The hauler lifts off the quay with its lights on. You stand in the wet and watch it go.' },
  last: { line: 'won', button: 'Bring them in' },
  lost: (e) => (e.why === 'fell' ? { title: 'The gate comes down.', text: 'Everyone gets back behind the wall. The hauler isn’t going tonight.' } : { title: 'All five of you are down.', text: 'Nobody’s hurt. But nobody’s left on the quay.' }),
}
