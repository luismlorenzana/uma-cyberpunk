// The picket on screen (docs/rpg/definition.md §13): who's at which station, what's said, and what each part of hers means
// for the dry lock below.
import { SHIP, type Approach, type Flank, type Landing, type Ship, type ShipCue, type ShipPart, type Station } from '@cyber/rules/battle'
import type { Line, Say } from './index'

export const CREWED: Readonly<Record<Station, string>> = { helm: 'blade', guns: 'her', shields: 'gun', engineering: 'net' }
export const STATION: Readonly<Record<Station, string>> = { helm: 'Helm', guns: 'Guns', shields: 'Shields', engineering: 'Engineering' }
export const FLANK: Readonly<Record<Flank, string>> = { port: 'Port', bow: 'Bow', starboard: 'Starboard' }
export const REACH = ['far', 'near', 'alongside'] as const
/** What each part is, what it does up here, and what it is to the five once they're down. */
export const PARTS: Readonly<Record<ShipPart, { name: string; below: string; gone: string }>> = {
  guns: { name: 'Bow guns', below: 'Shells on your landing', gone: 'No shells on your landing' },
  relay: { name: 'Relay', below: 'Two turrets, awake', gone: 'No turrets' },
  hangar: { name: 'Hangar', below: 'A second wave', gone: 'No second wave' },
  tail: { name: 'Stern guns', below: 'Shells on the gate', gone: 'No shells on the gate' },
  engines: { name: 'Engines', below: 'The Lieutenant can leave', gone: 'The Lieutenant stays' },
}
export const PICKET_STAGE = {
  title: 'The picket',
  intro: 'The ship’s here, and so is theirs: one patrol ship over the dry lock. You can’t break all of it in five rounds. What you do break won’t be waiting when the five of them go down.',
  lines: {
    start: { who: 'blade', says: 'So this is what a bridge looks like.' },
    aim: { who: 'her', says: 'Pick a part. I’ll take it off.' },
    relay: { who: 'net', says: 'Their relay’s aiming both guns.' },
    fighters: { who: 'med', says: 'Fighters. Shields won’t stop those.' },
    out: { who: 'gun', says: 'That got through. Somebody mend it.' },
    run: { who: 'blade', says: 'She’ll run this round. Engines, or patience.' },
    broke: { who: 'her', says: 'One less thing waiting down there.' },
    near: { who: 'blade', says: 'One more step and we’re under her.' },
    low: { who: 'med', says: 'Much more of this and we land rough.' },
    last: { who: 'blade', says: 'Last round. Now or never.' },
  } as Readonly<Record<string, Line>>,
  onRound(after: Ship, cues: readonly ShipCue[]): Say[] {
    const has = (k: ShipCue['kind']) => cues.some((c) => c.kind === k)
    if (after.over) return []
    return [
      ...(after.round === after.picket.rounds && after.reach < 2 ? ['last'] : []), ...(has('out') ? ['out'] : []), ...(has('launch') ? ['fighters'] : []), ...(has('broke') ? ['broke'] : []),
      ...(after.hp.engines > 0 && after.picket.runs.includes(after.round) ? ['run'] : []), ...(after.hull < SHIP.hull * 0.6 ? ['low'] : []), ...(after.reach === 1 ? ['near'] : []), ...(after.hp.relay > 0 ? ['relay'] : []), 'aim',
    ]
  },
  goal(s: Ship) {
    if (s.over) return { want: 'Get under her', now: s.over.landed ? 'You’re there' : 'Not today' }
    const left = 2 - s.reach
    return { want: 'Get under her', now: `Round ${s.round} of ${s.picket.rounds} · ${REACH[s.reach]}, ${left === 1 ? 'a step' : 'two steps'} to go` }
  },
  landed(a: Approach) {
    if (a.quick) return { title: 'Under her before she knew it.', text: 'There’s less of it left to hold down there, and you can choose where they land.' }
    return a.hard ? { title: 'You have to jump for it.', text: 'Not close enough for a landing, so the five of them drop. Nobody has any Charge when they hit the quay.' } : { title: 'You’re under her.', text: 'The hatch is open and the lock’s right below.' }
  },
  lost: (e: Extract<Landing, { landed: false }>) => (e.why === 'ward' ? { title: 'It didn’t get through.', text: 'What you were out there for is lost.' } : e.why === 'hull' ? { title: 'Your ship’s had enough.', text: 'She’ll fly, but not through any more of that.' } : { title: 'She’s slipped off.', text: 'You never got near enough to go down.' }),
  /** Going down anyway: they've had time to put it all back. */
  anyway: 'They’ll have mended everything, and you’ll have one Order.',
} as const
