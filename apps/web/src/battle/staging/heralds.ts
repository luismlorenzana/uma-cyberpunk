// Every pair's Herald on screen (docs/foes.md, "A Herald for every pair"): the nineteen beside the conductor. What's said is about
// her people's way and the two Lieutenants back beside her, never about who they are: names and lines come from the pack, by slot.
import { HERALDS, WAYS } from '@cyber/rules/battle'
import type { Staging } from './index'
import { WAY_LINE } from './last'
import { leadFight } from './leads'

/** Her stage, by which of the system's four it is. Its light and colours are her system's Reach (`board/places.ts`). */
const STAGE = { 'outer-1': 'The stage', 'outer-2': 'The towers', 'outer-3': 'The ramp', 'inner-1': 'The gallery' } as const
const COMMON: Staging['lines'] = {
  down: { who: 'her', says: 'I’m down, not hurt. Keep going.' }, late: { who: 'her', says: 'That might’ve cost us. Take it back?' },
  stopped: { who: 'her', says: 'That one’s not firing today.' }, cover: { who: 'gun', says: 'Got you. That’s what it’s for.' },
}

export const HERALD_STAGINGS: Readonly<Record<string, Staging>> = Object.fromEntries(HERALDS.filter((m) => m.id !== 'the-conductor').map((m, i) => {
  const [, system, side, n] = /^herald-([a-z-]+)-(outer|inner)-(\d)$/.exec(m.id)!, way = WAYS[`${system}.${side}`]!
  return [m.id, leadFight({
    title: STAGE[`${side}-${n}` as keyof typeof STAGE], intro: 'Both of them are back beside her. She lifts a hand, and hers move again.',
    dress: { seed: 301 + i }, want: 'Bring the Herald down', shot: 'Their cannon lands',
    lines: { ...COMMON, start: { who: 'her', says: WAY_LINE[way] }, again: { who: 'blade', says: 'That one’s just been! She’s sending her twice.' }, shed: { who: 'gun', says: 'Armour’s off. She’s quick now. Change of plan.' }, won: { who: 'net', says: 'Listen. Nobody’s singing.' } },
    says: (_, cues) => [...(cues.some((c) => c.kind === 'sheds') ? ['shed'] : []), ...(cues.some((c) => c.kind === 'conducts') ? ['again'] : [])],
    won: { title: 'It goes quiet.', text: 'Her hand comes down, and nobody moves to it. All three of them go home.' }, button: 'Bring them in', lost: 'She closes her hand, and they’re gone.',
  })]
}))
