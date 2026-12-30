// A capital's keel ship on screen (docs/bridge.md, "Keel ships"): she stays over the city and fights, and nobody boards her until her
// keel breaks. What's said is about the ship and the keel, and what each part of hers is to the five once they're down in the capital.
import { SHIP, type Approach, type Landing, type Ship, type ShipCue, type ShipPart } from '@cyber/rules/battle'
import type { Line, Say } from './index'
import { PARTS as PICKET_PARTS, REACH } from './picket'

/** What each part of hers is to the capital below. Sink her, and none of it's there. */
export const WARSHIP_PARTS: Readonly<Record<ShipPart, { name: string; below: string; gone: string }>> = {
  guns: { name: 'Bow guns', below: 'Shells on your landing', gone: 'No shells on your landing' },
  relay: { name: 'Relay', below: 'Two turrets, awake', gone: 'No turrets' },
  hangar: { name: 'Hangar', below: 'A second wave', gone: 'No second wave' },
  tail: { name: 'Stern guns', below: 'Shells on the way in', gone: 'No shells on the way in' },
  engines: { name: 'Engines', below: 'She holds over the city', gone: 'She can’t hold over the city' },
}
/** Her keel, the one part that ends it. */
export const KEEL = { name: 'Keel', below: 'Sink her, and none of it’s there', gone: 'She’s going down' } as const
/** The right part words for a ship: a picket's are about the dry lock, a keel ship's about her capital. */
export const partsOf = (keel: boolean) => (keel ? WARSHIP_PARTS : PICKET_PARTS)

export const WARSHIP_STAGE = {
  title: 'The keel ship',
  intro: 'Their ship holds over the city, and she won’t run. Nobody boards her while she’s whole: break her keel, and you’re aboard as she goes down.',
  lines: {
    start: { who: 'blade', says: 'She’s not running. Find the keel.' },
    aim: { who: 'her', says: 'Pick a part. I’ll take it off.' },
    relay: { who: 'net', says: 'Their relay’s aiming both guns.' },
    fighters: { who: 'med', says: 'Fighters. Shields won’t stop those.' },
    out: { who: 'gun', says: 'That got through. Somebody mend it.' },
    keel: { who: 'her', says: 'The keel’s cracking. Keep on it.' },
    broke: { who: 'her', says: 'That’s one gun fewer on us.' },
    low: { who: 'med', says: 'Much more of this and we’re done.' },
    last: { who: 'blade', says: 'Last round. Break her or lose her.' },
  } as Readonly<Record<string, Line>>,
  onRound(after: Ship, cues: readonly ShipCue[]): Say[] {
    const has = (k: ShipCue['kind']) => cues.some((c) => c.kind === k)
    if (after.over) return []
    return [
      ...(after.round === after.picket.rounds ? ['last'] : []), ...(has('out') ? ['out'] : []), ...(has('launch') ? ['fighters'] : []),
      ...(after.keel && after.keel <= (after.picket.keel ?? 0) / 2 ? ['keel'] : []), ...(has('broke') ? ['broke'] : []),
      ...(after.hull < SHIP.hull * 0.6 ? ['low'] : []), ...(after.hp.relay > 0 ? ['relay'] : []),
    ]
  },
  goal(s: Ship) {
    if (s.over) return { want: 'Break her keel', now: s.over.landed ? 'She’s going down' : 'Not today' }
    return { want: 'Break her keel', now: `Round ${s.round} of ${s.picket.rounds} · keel ${s.keel} · ${REACH[s.reach]}` }
  },
  landed(a: Approach) {
    return a.quick ? { title: 'She’s going down, and fast.', text: 'You’re aboard before she knows it. Nothing of hers is over the city now, and you can choose where they land.' }
      : { title: 'She’s going down.', text: 'You’re aboard as she goes. Nothing of hers is over the city now.' }
  },
  lost: (e: Extract<Landing, { landed: false }>) => (e.why === 'hull' ? { title: 'Your ship’s had enough.', text: 'She’ll fly, but not through any more of that.' } : { title: 'She held you off.', text: 'Her keel’s whole, and she’s still over the city.' }),
  anyway: 'She’ll be over the city with everything she has, and you’ll have one Order.',
} as const
