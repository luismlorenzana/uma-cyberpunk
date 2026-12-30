// Every pair's Herald on screen (docs/foes.md, "A Herald for every pair"): the nineteen beside the conductor. What's said is about
// her people's way and the two Lieutenants back beside her, never about who they are: names and lines come from the pack, by slot.
import { HERALDS, WAYS } from '@cyber/rules/battle'
import type { Dress } from '../board/yard'
import type { Staging } from './index'
import { WAY_LINE } from './last'
import { leadFight } from './leads'

const light = (sky: readonly [string, string, string, string], fog: string, rim: string): Dress['light'] => ({ sky: [...sky], fog: { colour: fog, density: 0.012 }, rim: { strength: 1, dir: [-0.6, 0.8], colour: rim } })
/** Each system's colour, so its four stages are one place's. */
const SKY: Readonly<Record<string, { light: Dress['light']; wall: string; lamps: readonly [string, string] }>> = {
  arclight: { light: light(['#12060a', '#33101c', '#6a2434', '#c07a4a'], '#2a1420', '#ffd9a8'), wall: '#7a4a4a', lamps: ['#ffcf83', '#ff9fb8'] },
  nacre: { light: light(['#03101a', '#0a2a3a', '#1a4a5a', '#5a8a90'], '#0a2230', '#b8f4ff'), wall: '#3a5a6a', lamps: ['#8de8ff', '#ffd9a0'] },
  cindervale: { light: light(['#140604', '#3a1208', '#7a3010', '#d08040'], '#2a1008', '#ffc890'), wall: '#7a4a3a', lamps: ['#ff9a4a', '#ffd070'] },
  'far-meridian': { light: light(['#040a14', '#0e2238', '#22486a', '#8ab0d0'], '#0e1e30', '#e0f4ff'), wall: '#5a7a90', lamps: ['#a8e0ff', '#ffffff'] },
  virelai: { light: light(['#0a0806', '#241a10', '#4a3a20', '#9a8050'], '#1a1408', '#ffe8b0'), wall: '#6a5a3a', lamps: ['#ffe8b0', '#5a5aff'] },
}
/** Her stage, by which of the system's four it is. */
const STAGE = { 'outer-1': 'The stage', 'outer-2': 'The towers', 'outer-3': 'The ramp', 'inner-1': 'The gallery' } as const
const COMMON: Staging['lines'] = {
  down: { who: 'her', says: 'I’m down, not hurt. Keep going.' }, late: { who: 'her', says: 'That might’ve cost us. Take it back?' },
  stopped: { who: 'her', says: 'That one’s not firing today.' }, cover: { who: 'gun', says: 'Got you. That’s what it’s for.' },
}

export const HERALD_STAGINGS: Readonly<Record<string, Staging>> = Object.fromEntries(HERALDS.filter((m) => m.id !== 'the-conductor').map((m, i) => {
  const [, system, side, n] = /^herald-([a-z-]+)-(outer|inner)-(\d)$/.exec(m.id)!, way = WAYS[`${system}.${side}`]!, sky = SKY[system!]!
  return [m.id, leadFight({
    title: STAGE[`${side}-${n}` as keyof typeof STAGE], intro: 'Both of them are back beside her. She lifts a hand, and hers move again.',
    dress: { seed: 301 + i, light: sky.light, lamps: sky.lamps, wall: sky.wall }, want: 'Bring the Herald down', shot: 'Their cannon lands',
    lines: { ...COMMON, start: { who: 'her', says: WAY_LINE[way] }, again: { who: 'blade', says: 'That one’s just been! She’s sending her twice.' }, shed: { who: 'gun', says: 'Armour’s off. She’s quick now. Change of plan.' }, won: { who: 'net', says: 'Listen. Nobody’s singing.' } },
    says: (_, cues) => [...(cues.some((c) => c.kind === 'sheds') ? ['shed'] : []), ...(cues.some((c) => c.kind === 'conducts') ? ['again'] : [])],
    won: { title: 'It goes quiet.', text: 'Her hand comes down, and nobody moves to it. All three of them go home.' }, button: 'Bring them in', lost: 'She closes her hand, and they’re gone.',
  })]
}))
