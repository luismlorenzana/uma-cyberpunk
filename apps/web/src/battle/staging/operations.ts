// The first release's Operations boards (docs/operations.md): one staging for each, built on the yard. What's said is about the
// objective, so one maker does them all. Who's there comes from the pack, by seat.
import { goalUnit, sideOf, unitOf, type Cue, type State } from '@cyber/rules/battle'
import { lookOf } from '../board/places'
import { buildYard, type Dress } from '../board/yard'
import type { Say, Staging } from './index'

const CREW = new Set(['her', 'blade', 'gun', 'net', 'med'])
/** Rounds until then, the one under way included. */
const rounds = (s: State, time: number) => Math.max(1, Math.ceil((time - s.time) / 100))
const left = (n: number) => (n === 1 ? 'this round' : `${n} rounds`)
const by = (s: State): number => { const { goal } = s.mission; return 'by' in goal && goal.by ? goal.by : goal.kind === 'hold' ? goal.until : 0 }
/** Theirs still up, and still to come. */
const theirs = (s: State) => s.units.filter((u) => !u.kneels && !u.left && sideOf(s, u.id) === 'foe' && !s.mission.units.find((x) => x.id === u.id)!.fixed).length


/** What the goal says, by the objective. */
function wanted(s: State): { want: string; now: string } {
  const { goal } = s.mission, time = left(rounds(s, by(s)))
  if (goal.kind === 'clear') { const n = theirs(s); return { want: 'Clear them all', now: `${n === 1 ? 'One left' : `${n} left`} · ${time}` } }
  if (goal.kind === 'reach') return { want: 'Take the mast', now: `Nobody of theirs beside you there · ${time}` }
  if (goal.kind === 'hack') return { want: 'Work the terminal', now: `${s.worked} of ${goal.needs} done · ${time}` }
  if (goal.kind === 'escort') return { want: 'Bring her through', now: `Core ${unitOf(s, goal.unit).hp.core} · ${time}` }
  if (goal.kind === 'rescue') return unitOf(s, goal.unit).held ? { want: 'Open her Collar', now: 'From right behind her, two Charge' } : { want: 'Walk her out', now: 'The way out’s on the left' }
  return { want: 'Hold', now: time }
}

interface Told {
  title: string
  intro: string
  dress: Dress
  /** Who the camera finds first. */
  first: string
  names?: Staging['names']
  won: Staging['won']
  button: string
  lost: string
  /** What's said the first time something matters, beside the lines every board has. */
  lines?: Staging['lines']
  says?: (s: State, cues: readonly Cue[]) => Say[]
}
const COMMON: Staging['lines'] = {
  start: { who: 'her', says: 'Eyes on the goal. Not the nearest one.' },
  down: { who: 'her', says: 'I’m down, not hurt. Keep going.' },
  late: { who: 'her', says: 'That might’ve cost us. Take it back?' },
  cover: { who: 'gun', says: 'Got you. That’s what it’s for.' },
  stopped: { who: 'net', says: 'Gun’s gone. That shell isn’t coming.' },
  won: { who: 'med', says: 'That’s it. Everybody out, slowly.' },
}
function operation(t: Told): Staging {
  return {
    title: t.title, intro: t.intro, build: (m, system) => buildYard(m, t.dress, lookOf(m, system)), lines: { ...COMMON, ...t.lines }, pieces: { late: 'late' }, ...(t.names && { names: t.names }),
    reveal: { unit: t.first, elevation: 17, azimuth: 10, distance: 9.4, from: [0, 0.9, 0.6], drift: -0.8 },
    onLook: () => [],
    onPlayed(played) {
      const after = played.at(-1)!.state, cues = played.flatMap((p) => p.cues), out: Say[] = [...(t.says?.(after, cues) ?? [])]
      if (after.over) return out
      for (const c of cues) { if (c.kind === 'cover') out.push({ line: 'cover', who: c.unit }); if (c.kind === 'kneel' && CREW.has(c.unit)) out.push({ line: 'down', who: c.unit }); if (c.kind === 'cancel') out.push('stopped') }
      return out
    },
    goal: (s) => (s.over ? { want: wanted(s).want, now: s.over.won ? 'Done' : 'Too late' } : wanted(s)),
    tension(s) {
      if (s.over) return 0
      const end = by(s), shot = s.counts[0], kept = goalUnit(s.mission), hurt = kept && sideOf(s, kept) === 'crew' ? 1 - unitOf(s, kept).hp.core / s.mission.units.find((u) => u.id === kept)!.hp.core : 0
      return Math.min(1, Math.max(end ? 0.2 + 0.8 * (s.time / end) ** 2 : 0.3, shot ? 0.25 + 0.75 * (s.time / shot.at) ** 2 : 0, 0.4 + 0.6 * hurt))
    },
    cards: { end: 'Too late', ward: 'Too late', shell: 'Shell lands', 'shell-2': 'Shell lands' },
    won: t.won, last: { line: 'won', button: t.button },
    lost: (e) => (e.why === 'all-down' ? { title: 'All five of you are down.', text: 'Nobody’s hurt. The ship has everybody.' } : e.why === 'hurt' ? { title: 'She’s down.', text: 'She’ll mend. But she isn’t getting through tonight.' } : { title: t.lost, text: 'Nobody’s hurt. You can go back in.' }),
  }
}

const worked = (s: State, cues: readonly Cue[]): Say[] => (cues.some((c) => c.kind === 'use') && s.mission.goal.kind === 'hack' && s.worked === 1 ? ['working'] : [])
const HACK: Staging['lines'] = { working: { who: 'net', says: 'I’m in. Keep them off me.' } }

export const SWEEP = operation({
  title: 'The sweep', intro: 'A yard on three levels, and they’re all over it. Find the one who sings.', dress: { seed: 61 }, first: 'voice',
  lines: { voice: { who: 'gun', says: 'Her! Break any part of her.' } },
  says: (_, cues) => (cues.some((c) => c.kind === 'break' && c.target === 'voice') ? ['voice'] : []),
  won: { title: 'The yard goes quiet.', text: 'Whatever they were waiting for here, it won’t come now.' }, button: 'On we go', lost: 'They’ve still got the yard.',
})
export const SWEEP_3 = operation({ title: 'The far yard', intro: 'The same kind of yard, a long way from home. They’re better here.', dress: { seed: 67 }, first: 'voice',
  won: { title: 'The yard goes quiet.', text: 'Ten of you, and the first stretch done.' }, button: 'On we go', lost: 'They’ve still got the yard.' })
export const ROOFS = operation({
  title: 'The roofs', intro: 'Get somebody to the mast. The stair’s shut, and the long way’s guarded.', dress: { seed: 71 }, first: 'mast',
  lines: { door: { who: 'net', says: 'Stair’s open. That’s the short way.' } },
  says: (_, cues) => (cues.some((c) => c.kind === 'use') ? ['door'] : []),
  won: { title: 'The mast is yours.', text: 'Up there you can see the whole district, and it can see you.' }, button: 'Come down', lost: 'They’ve still got the mast.',
})
export const CAGE_CAR = operation({
  title: 'The cage car', intro: 'Same platform, later hour, more of them. All five of you this time.', dress: { seed: 73 }, first: 'dockhand',
  names: { dockhand: { name: 'Dockhand' } },
  lines: { open: { who: 'her', says: 'She’s free. Walk her to the left.' } },
  says: (_, cues) => (cues.some((c) => c.kind === 'open') ? ['open'] : []),
  won: { title: 'She’s off the platform.', text: 'She doesn’t look back at the car. She looks at her hands.' }, button: 'Take her home', lost: 'The car door shuts.',
})
export const RELAY = operation({
  title: 'The relay', intro: 'One terminal, four goes at it, and only a Deck can do it.', dress: { seed: 79 }, first: 'heavy',
  lines: HACK, says: worked,
  won: { title: 'The relay’s ours.', text: 'Every screen in the district flickers once, and comes back with something else on it.' }, button: 'Pull out', lost: 'The relay’s still theirs.',
})
export const RELAY_3 = operation({ title: 'The deep relay', intro: 'Another terminal, further out. They keep coming here.', dress: { seed: 83 }, first: 'heavy',
  lines: HACK, says: worked, won: { title: 'The relay’s ours.', text: 'Ten of you, and the first stretch done.' }, button: 'On we go', lost: 'The relay’s still theirs.' })
export const GATE = operation({
  title: 'The gate', intro: 'The first five work the lock. The other five are waiting on the far side.', dress: { seed: 89 }, first: 'heavy',
  lines: { ...HACK, lights: { who: 'net', says: 'Lights out over there too. Go.' } },
  says: (s, cues) => [...worked(s, cues), ...(s.used.includes('lights') && cues.some((c) => c.kind === 'use') ? ['lights'] : [])],
  won: { title: 'The lock gives.', text: 'Half their garrison goes running back to it. On the far side, the others hear it.' }, button: 'Over to them', lost: 'The lock holds.',
})
export const FAR_SIDE = operation({
  title: 'The far side', intro: 'Bring her through the gate in the wall, and out on the right. She only walks.', dress: { seed: 97 }, first: 'ward',
  names: { ward: { name: 'Pilot' } },
  lines: { gate: { who: 'net', says: 'Gate’s open. Walk her, don’t run her.' } },
  says: (_, cues) => (cues.some((c) => c.kind === 'use') ? ['gate'] : []),
  won: { title: 'She’s through.', text: 'All ten of you, and her, on the far side of it.' }, button: 'Bring them in', lost: 'She doesn’t get through.',
})
export const APPROACH = operation({
  title: 'The approach', intro: 'Clear the way in. Whoever’s left here goes to the Herald.', dress: { seed: 101 }, first: 'voice',
  lines: { live: { who: 'net', says: 'Gantry’s live. Stay off the grating.' } },
  says: (_, cues) => (cues.some((c) => c.kind === 'use') ? ['live'] : []),
  won: { title: 'The way in is clear.', text: 'Nobody’s going to reach the Herald now. The other five go in.' }, button: 'Over to them', lost: 'They’re still in the way.',
})

// --- Contracts (docs/rpg/definition.md §3): short, optional, and a new twist each time

/** A Mute is what it does: it says nothing, and its name is its order. */
const MUTES: Staging['names'] = { 'mute-1': { name: 'Mute' }, 'mute-2': { name: 'Mute' }, 'mute-3': { name: 'Mute' } }
export const SCRAPYARD = operation({
  title: 'The scrapyard', intro: 'Oil on the ground, a cut cable in it, and two Mutes walking the same loop. Clear the yard.', dress: { seed: 401 }, first: 'mute-1', names: MUTES,
  lines: { beat: { who: 'gun', says: 'That Mute walks the same loop. Use it.' }, lift: { who: 'blade', says: 'Lift’s up. I can see everything.' } },
  says: (s, cues) => [...(s.turns < 2 ? ['beat'] : []), ...(cues.some((c) => c.kind === 'use') && s.used.includes('lift') ? ['lift'] : [])],
  won: { title: 'The yard’s clear.', text: 'Whatever was worth having is yours.' }, button: 'Back aboard', lost: 'They’ve still got the yard.',
})
export const TANKS = operation({
  title: 'The tank farm', intro: 'Water on the low ground, grating that carries current, and a switch that puts it live.', dress: { seed: 409 }, first: 'mute-1', names: MUTES,
  lines: { live: { who: 'net', says: 'Current’s on. Stay out of the wet.' } },
  says: (_, cues) => (cues.some((c) => c.kind === 'use') ? ['live'] : []),
  won: { title: 'The tanks are quiet.', text: 'Whatever was worth having is yours.' }, button: 'Back aboard', lost: 'They’ve still got the tanks.',
})
