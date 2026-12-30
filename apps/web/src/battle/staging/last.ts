// The last foes on screen (docs/foes.md): each capital's Herald, and each Queen. One maker does all fifteen, because what's said is about
// the rank and the way, never about who she is: her name and her lines come from the pack, by her slot.
import { SYSTEMS, WAYS, type Way } from '@cyber/rules/battle'
import type { Dress } from '../board/yard'
import type { Staging } from './index'
import { leadFight } from './leads'

const COMMON: Staging['lines'] = {
  down: { who: 'her', says: 'I’m down, not hurt. Keep going.' }, late: { who: 'her', says: 'That might’ve cost us. Take it back?' },
  stopped: { who: 'her', says: 'That’s one thing she won’t do.' }, cover: { who: 'gun', says: 'Got you. That’s what it’s for.' },
}
/** What somebody says about her people's way, the first time it shows. */
export const WAY_LINE: Readonly<Record<Way, string>> = {
  duel: 'She’s picked one of us. Keep off.', seal: 'She’s shutting the ways out. Move.', flood: 'Water’s coming up. Get high.', decoy: 'That one wasn’t her. Look again.',
  burn: 'Floor’s alight under whoever she hits.', shrug: 'Didn’t break. Hit it again.', unseen: 'Can’t see her. Stand close.', freeze: 'Ice behind her. Don’t step in it.',
  pack: 'Three of them together. Split them.', unlit: 'Watch the dark side. That’s hers.',
}

export const CAPITALS: Readonly<Record<string, Staging>> = Object.fromEntries(SYSTEMS.map((system, i) => {
  const way = WAYS[`${system}.inner`]!
  return [`capital-${system}`, leadFight({
    title: 'The capital', intro: 'The Herald holds it, and her Chorus moves when she lifts a hand. Five of you came to take it back.', dress: { seed: 107 + i }, want: 'Bring the Herald down', shot: 'Her attack lands',
    lines: { ...COMMON, start: { who: 'her', says: WAY_LINE[way] }, shed: { who: 'gun', says: 'Armour’s off. She’s quick now.' }, won: { who: 'net', says: 'Listen. The city’s quiet.' } },
    says: (_, cues) => (cues.some((c) => c.kind === 'sheds') ? ['shed'] : []),
    won: { title: 'The capital’s yours.', text: 'She lowers her hand, and nobody moves to it. Then she goes home.' }, button: 'Bring them in', lost: 'She keeps the city tonight.',
  })]
}))

/** A Queen's fight: at her node or in the Concord, and an outer Queen again in the Hush, where her body sleeps (the game's last fight). */
const queenFight = (people: string, seed: number, hushed = false): Staging => {
  const way = WAYS[people]!
  return leadFight({
    title: 'The Queen', intro: hushed ? 'This is where she sleeps, and she wakes for you. Break a piece of her, climb it, and reach her Core.' : 'She’s part of the place. Break a piece of her, climb it, and reach her Core.', dress: { seed }, lead: 'queen',
    want: 'Bring the Queen down', shot: 'Her song lands',
    names: { left: { name: 'Her left arm' }, right: { name: 'Her right arm' }, legs: { name: 'Her Legs' } },
    lines: { ...COMMON, start: { who: 'her', says: WAY_LINE[way] }, broke: { who: 'blade', says: 'That piece is down. Climb it!' }, won: { who: 'med', says: 'She’s gone into light. Don’t look.' } },
    says: (s, cues) => (cues.some((c) => c.kind === 'kneel' && s.mission.units.find((u) => u.id === (c as { unit?: string }).unit)?.limb) ? ['broke'] : []),
    won: { title: 'She comes apart into light.', text: 'Nobody cheers. It’s very quiet, and then it isn’t.' }, button: 'Bring them in', lost: 'She’s still singing.',
  })
}
export const QUEENS: Readonly<Record<string, Staging>> = Object.fromEntries(SYSTEMS.flatMap((system) => ['outer', 'inner'].map((side, i) => [`queen-${system}-${side}`, queenFight(`${system}.${side}`, 131 + i + SYSTEMS.indexOf(system) * 2)])))
export const HUSHES: Readonly<Record<string, Staging>> = Object.fromEntries(SYSTEMS.map((system) => [`hush-${system}`, queenFight(`${system}.outer`, 151 + SYSTEMS.indexOf(system), true)]))
