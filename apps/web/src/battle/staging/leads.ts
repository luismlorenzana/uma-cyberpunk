// The first release's three lead fights (docs/foes.md): two Lieutenants and the Herald they answer to. Each is her people's way made into
// a board, so what's said is about that way, and the count's always on show. Who she is comes from the pack, by her slot.
import { openExits, setupOf, unitOf, type State } from '@cyber/rules/battle'
import { lookOf } from '../board/places'
import { buildYard, type Dress } from '../board/yard'
import type { Say, Staging } from './index'

const CREW = new Set(['her', 'blade', 'gun', 'net', 'med'])
const lead = (s: State) => (s.mission.goal.kind === 'beat' ? s.mission.goal : null)!
/** Rounds until then, the one under way included. */
const rounds = (s: State, time: number) => Math.max(1, Math.ceil((time - s.time) / 100))
const soon = (n: number) => (n === 1 ? 'this round' : `in ${n} rounds`)

export interface Told { title: string; intro: string; dress: Dress; /** Who the fight's about, when it isn't plain from `want`. */ lead?: string; names?: Staging['names']; want: string; /** What the count's called, on the strip and in the goal. */ shot: string; lines: Staging['lines']; now?: (s: State) => string | null; says: (s: State, cues: readonly { kind: string }[]) => Say[]; won: Staging['won']; button: string; lost: string }
export function leadFight(t: Told): Staging {
  const leader = t.lead ?? (t.want.includes('Herald') ? 'herald' : 'lieutenant')
  return {
    title: t.title, intro: t.intro, build: (m, system) => buildYard(m, t.dress, lookOf(m, system)), lines: t.lines, pieces: { late: 'late' },
    ...(t.names && { names: t.names }),
    reveal: { unit: leader, elevation: 17, azimuth: 10, distance: 9.4, from: [0, 0.9, 0.6], drift: -0.8 },
    onLook: (_, turn, cast) => (turn.strike && cast?.parts.some((p) => p.dull) && t.lines['dull'] ? ['dull'] : []),
    onPlayed(played) {
      const after = played.at(-1)!.state, cues = played.flatMap((p) => p.cues), out = t.says(after, cues)
      if (after.over) return out
      for (const c of cues) { if (c.kind === 'cover' && t.lines['cover']) out.push({ line: 'cover', who: c.unit }); if (c.kind === 'kneel' && CREW.has(c.unit)) out.push({ line: 'down', who: c.unit }); if (c.kind === 'cancel') out.push('stopped') }
      return out
    },
    goal(s, off) {
      const { unit, by = 0 } = lead(s), shot = s.counts[0]
      return { want: t.want, now: s.over ? (s.over.won ? 'She’s done' : 'She’s gone, and she’s won') : t.now?.(s) ?? (shot && !off ? `${t.shot} ${soon(rounds(s, shot.at))}` : `Core ${unitOf(s, unit).hp.core} · ${soon(rounds(s, by)).replace('in ', '')} left`) }
    },
    tension(s) { const { unit } = lead(s), shot = s.counts[0]; return s.over ? 0 : shot ? Math.min(1, 0.25 + 0.75 * (s.time / shot.at) ** 2) : 0.3 + 0.4 * (1 - unitOf(s, unit).hp.core / setupOf(s.mission, unit).hp.core) },
    cards: { blow: 'Fires', 'blow-2': 'Fires', 'blow-3': 'Fires', song: 'Sings', 'song-2': 'Sings', 'song-3': 'Sings', end: 'Gone', [leader]: 'Gone' },
    won: t.won, last: { line: 'won', button: t.button },
    lost: (e) => (e.why === 'count' ? { title: t.lost, text: 'Nobody’s hurt. But she’ll be back, and she’ll bring more.' } : { title: 'All five of you are down.', text: 'Nobody’s hurt. The ship has everybody.' }),
  }
}

const COMMON: Staging['lines'] = {
  down: { who: 'her', says: 'I’m down, not hurt. Keep going.' }, late: { who: 'her', says: 'That might’ve cost us. Take it back?' }, stopped: { who: 'her', says: 'She’s not firing that today.' }, cover: { who: 'gun', says: 'Got you. That’s what it’s for.' },
}
export const CHALLENGE = leadFight({
  title: 'The challenge', intro: 'She doesn’t want all of you. She wants one, and she’ll choose.', dress: { seed: 47 }, want: 'Bring the Lieutenant down', shot: 'Her shot lands',
  lines: { ...COMMON, start: { who: 'her', says: 'Whoever’s nearest her when she moves. Careful.' }, picked: { who: 'gun', says: 'She’s picked. The rest of us hit half.' }, keep: { who: 'med', says: 'Get away from whoever she’s aiming at!' }, won: { who: 'blade', says: 'She said thank you. Then she ran.' } },
  says: (s, cues) => [...(cues.some((c) => c.kind === 'challenge') ? ['picked'] : []), ...(s.counts[0] && s.counts[0].at - s.time <= 100 ? ['keep'] : [])],
  won: { title: 'She lowers it first.', text: 'She’s the one who asked for this, and she knows it’s over. The others stop when she does.' }, button: 'Bring them in', lost: 'She’s had enough of you.',
})
export const LAST_WAY = leadFight({
  title: 'The last way', intro: 'Three ways through that wall. She’s already shutting the first.', dress: { seed: 53 }, want: 'Bring the Lieutenant down', shot: 'She fires on the last way',
  now: (s) => { const open = openExits(s).length, shot = s.counts[0]; return shot ? `${open === 1 ? 'One way left' : `${open} ways left`} · fires ${soon(rounds(s, shot.at))}` : null },
  lines: { ...COMMON, start: { who: 'net', says: 'She’ll shut whichever we’re nearest. Go now.' }, shut: { who: 'gun', says: 'That’s one. Hit it, it isn’t a wall.' }, last: { who: 'her', says: 'She’s aiming at the only way left.' }, won: { who: 'med', says: 'Leave that one open behind us.' } },
  says: (s, cues) => [...(openExits(s).length === 1 && s.counts.length ? ['last'] : []), ...(cues.some((c) => c.kind === 'sealed') ? ['shut'] : [])],
  won: { title: 'The doors come up.', text: 'All three, one after the other. There’s a draught, and everybody stands in it.' }, button: 'Bring them in', lost: 'The last way shuts.',
})
export const CONDUCTOR = leadFight({
  title: 'The conductor', intro: 'She doesn’t shout. She lifts a hand, and one of them goes again.', dress: { seed: 59 }, want: 'Bring the Herald down', shot: 'The cannon lands',
  lines: { ...COMMON, start: { who: 'her', says: 'That arm again. It’s been mended. Badly.' }, again: { who: 'blade', says: 'That one’s just been! She’s sending her twice.' }, shed: { who: 'gun', says: 'Armour’s off. She’s quick now. Change of plan.' }, won: { who: 'net', says: 'Listen. Nobody’s singing.' } },
  says: (_, cues) => [...(cues.some((c) => c.kind === 'sheds') ? ['shed'] : []), ...(cues.some((c) => c.kind === 'conducts') ? ['again'] : [])],
  won: { title: 'It goes quiet.', text: 'Her hand comes down, and nobody moves to it. One by one they put down what they’re holding.' }, button: 'Bring them in', lost: 'She closes her hand, and they’re gone.',
})
/** A contract (docs/rpg/definition.md §3): the cargo hold, with its airlock. */
export const HOLD = leadFight({
  title: 'The cargo hold', intro: 'Their quartermaster, two Mutes keeping by her, and an airlock at the far end that pulls everything in its line.', dress: { seed: 403 }, lead: 'quartermaster', want: 'Bring the quartermaster down', shot: 'It lands',
  names: { 'mute-1': { name: 'Mute' }, 'mute-2': { name: 'Mute' } },
  lines: { ...COMMON, start: { who: 'net', says: 'Airlock on the left. Mind the line.' }, pulled: { who: 'gun', says: 'Everything in that line just moved!' }, won: { who: 'med', says: 'Hold’s ours. Let’s see what’s in it.' } },
  says: (s, cues) => (cues.some((c) => c.kind === 'use') && s.used.includes('airlock') ? ['pulled'] : []),
  won: { title: 'The hold’s yours.', text: 'Whatever was worth having is yours.' }, button: 'Back aboard', lost: 'She’s kept her hold.',
})
