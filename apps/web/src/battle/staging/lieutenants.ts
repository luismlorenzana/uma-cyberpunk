// Every people's Lieutenant on screen (docs/foes.md, "A board for every way"): the eight boards beside the first release's two. What's
// said is about her people's way and the count, never about who she is: her name and her lines come from the pack, by her slot.
import { LIEUTENANTS, WAYS, type Way } from '@cyber/rules/battle'
import type { Dress } from '../board/yard'
import type { Staging } from './index'
import { WAY_LINE } from './last'
import { leadFight } from './leads'

const COMMON: Staging['lines'] = {
  down: { who: 'her', says: 'I’m down, not hurt. Keep going.' }, late: { who: 'her', says: 'That might’ve cost us. Take it back?' },
  stopped: { who: 'her', says: 'She’s not firing that today.' }, cover: { who: 'gun', says: 'Got you. That’s what it’s for.' },
}
/** Each board's look, what it's called, and how it ends. */
const TOLD: Readonly<Partial<Record<Way, { title: string; intro: string; dress: Dress; shot: string; won: string }>>> = {
  flood: { title: 'The cistern', intro: 'There’s a cut cable down there. The water’s rising towards it.', shot: 'Her shot lands', won: 'She lets the water go, and walks out of it.',
    dress: { seed: 211 } },
  decoy: { title: 'The gantry', intro: 'She keeps to the gantry, and the first of her isn’t her.', shot: 'Her shot lands', won: 'She steps down off the gantry, and keeps walking.',
    dress: { seed: 223 } },
  burn: { title: 'The furnace', intro: 'Oil on the floor, and wherever they hit, it catches.', shot: 'Her line fires', won: 'The fires gutter out behind her as she goes.',
    dress: { seed: 227 } },
  shrug: { title: 'The plates', intro: 'Whatever you break on her, break it twice.', shot: 'Her shot lands', won: 'She sets the plates down one by one.',
    dress: { seed: 229 } },
  unseen: { title: 'The pillars', intro: 'You won’t see her from back here. Get close.', shot: 'Her shot lands', won: 'She steps out from the pillars, and lets you see her go.',
    dress: { seed: 233 } },
  freeze: { title: 'The long hall', intro: 'Wherever they charge in a line, it ices over.', shot: 'Her line fires', won: 'The ice cracks under her as she goes.',
    dress: { seed: 239 } },
  pack: { title: 'The pens', intro: 'Three of them round one of us strike as one.', shot: 'Her shot lands', won: 'The three of them scatter, and so does she.',
    dress: { seed: 241 } },
  unlit: { title: 'The dark side', intro: 'She lights one side of you and comes in from the other.', shot: 'Her shot lands', won: 'The lights come up on both sides, and she’s gone.',
    dress: { seed: 251, shade: true } },
}

export const LIEUTENANT_STAGINGS: Readonly<Record<string, Staging>> = Object.fromEntries(LIEUTENANTS.map((m) => {
  const way = WAYS[m.units.find((u) => u.id === 'lieutenant')!.slot!.split('.').slice(0, 2).join('.')]!, told = TOLD[way]!
  return [m.id, leadFight({
    title: told.title, intro: told.intro, dress: told.dress, want: 'Bring the Lieutenant down', shot: told.shot,
    lines: { ...COMMON, start: { who: 'her', says: WAY_LINE[way] }, keep: { who: 'med', says: 'Her shot’s coming. Out of the way!' }, won: { who: 'net', says: 'She’s gone home. Let her.' } },
    says: (s) => (s.counts[0] && s.counts[0].at - s.time <= 100 ? ['keep'] : []),
    won: { title: 'She’s had enough.', text: told.won }, button: 'Bring them in', lost: 'She’s had enough of you.',
  })]
}))
