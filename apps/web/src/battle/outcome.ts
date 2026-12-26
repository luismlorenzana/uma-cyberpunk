// What a turn would do, in a few short lines, read off the turn itself like every forecast (docs/rpg/definition.md §4). One place says
// it for her job, her signature, a switch and a barrel, and adds what a strike's own panel doesn't draw.
import { at, foesBeside, setupOf, sideOf, unitOf, type Cue, type GroundKind, type Part, type State } from '@cyber/rules/battle'
import type { Cast } from './cast'
import { partName } from './words'

export interface Told { text: string; tone?: 'break' | 'dull' | 'soft' }
const GROUND: Readonly<Record<GroundKind, string>> = { oil: 'Oil', fire: 'Fire', water: 'Water', smoke: 'Smoke', ice: 'Ice' }
const tiles = (n: number) => (n === 1 ? 'a tile' : `${n} tiles`)

/** The ground, once it's done: what's spilled, lit or frozen, and what's broken open. */
export function groundTold(s: State, cues: readonly Cue[], live: number): Told[] {
  const lies = new Map<string, GroundKind | null>(), open = cues.flatMap((c) => (c.kind === 'cover-gone' ? [s.cover.find((k) => k.id === c.cover)] : []))
  for (const c of cues) if (c.kind === 'ground') for (const t of c.tiles) lies.set(t.at.join(), t.kind)
  const count = (kind: GroundKind) => [...lies.values()].filter((k) => k === kind).length
  return [
    ...open.flatMap((c): Told[] => (c?.holds ? [{ text: c.holds === 'oil' ? 'The barrel breaks open' : 'The pipe breaks open', tone: 'break' }] : c?.shut ? [{ text: 'That way’s open again', tone: 'break' }] : [])),
    ...(Object.keys(GROUND) as GroundKind[]).flatMap((kind): Told[] => (count(kind) ? [{ text: `${GROUND[kind]} on ${tiles(count(kind))}` }] : [])),
    ...(live ? [{ text: `${live === 1 ? 'A tile' : `${live} tiles`} live, for a round`, tone: 'break' as const }] : []),
  ]
}

/** Everything a turn does to anybody, the most important first. `live` is how many more tiles would be. */
export function told(s: State, cues: readonly Cue[], cast: Cast, live = 0): Told[] {
  const name = (id: string) => cast(id).name, crew = (id: string) => sideOf(s, id) === 'crew', of = (kind: Cue['kind']) => [...new Set(cues.flatMap((c) => (c.kind === kind && 'unit' in c ? [c.unit] : [])))]
  const list = (ids: readonly string[]) => { const n = [...new Set(ids)].map(name); return n.length > 2 ? `${n[0]} and ${n.length - 1} more` : n.join(' and ') }
  const hurt = new Map<string, { sum: number; parts: Set<Part> }>(), down = new Set(of('kneel')), broken = new Map<string, Part[]>()
  for (const c of cues) {
    if (c.kind === 'hit') { const h = hurt.get(c.target) ?? { sum: 0, parts: new Set<Part>() }; h.sum += c.amount; h.parts.add(c.part); hurt.set(c.target, h) }
    if (c.kind === 'break' && c.part !== 'core') broken.set(c.target, [...(broken.get(c.target) ?? []), c.part])
  }
  const out: Told[] = [...hurt].map(([id, { sum, parts }]) => {
    const [only] = parts, where = parts.size === 1 && only !== 'core' ? `, ${partName(s.mission, id, only!).toLowerCase()}` : '', gone = broken.get(id) ?? []
    return { text: `${name(id)}${where} −${sum}${down.has(id) ? ', and she kneels' : gone.length ? `, and ${gone.length > 1 ? `${gone.length} parts break` : where ? 'it breaks' : `her ${partName(s.mission, id, gone[0]!).toLowerCase()} ${gone[0] === 'legs' ? 'break' : 'breaks'}`}` : ''}`, ...(crew(id) ? { tone: 'dull' as const } : down.has(id) || gone.length ? { tone: 'break' as const } : {}) }
  })
  for (const c of cues) {
    if (c.kind === 'cancel') out.push({ text: 'The big attack stops', tone: 'break' })
    if (c.kind === 'push') out.push({ text: `${name(c.unit)} ${c.path.length > 1 ? `goes ${tiles(c.path.length - 1)}${c.fell ? ', and off the ledge' : ''}` : 'has nowhere to go'}${c.into ? `, into the ${name(c.into).toLowerCase()}` : ''}` })
    if (c.kind === 'locked') out.push({ text: `${name(c.unit)}: ${partName(s.mission, c.unit, c.arm).toLowerCase()} off until her next turn`, tone: 'break' })
    if (c.kind === 'taken') out.push({ text: setupOf(s.mission, c.unit).move ? 'It’s yours for its next turn' : 'It’s yours from now on', tone: 'break' })
    if (c.kind === 'quiet') out.push({ text: 'None of them answer for a round', tone: 'break' })
    if (c.kind === 'rise') out.push({ text: `${name(c.unit)} stands up` })
    if (c.kind === 'mend' && cues.filter((k) => k.kind === 'mend').length === 1) out.push({ text: `${partName(s.mission, c.unit, c.part)} ${c.was} → ${c.now}${c.was === 0 ? ', and it works again' : ''}`, tone: 'break' })
  }
  if (cues.filter((c) => c.kind === 'mend').length > 1) out.push({ text: `Mends ${list(of('mend'))}` })
  const spilled = cues.flatMap((c) => (c.kind === 'charge' && c.why === 'spilled' && !crew(c.unit) && !down.has(c.unit) ? [c.unit] : []))
  if (of('marked').length) out.push({ text: `${list(of('marked'))} takes half as much again, for a round` })
  if (of('bared').length) out.push({ text: `${list(of('bared'))}: no shield or cover, for a round` })
  if (of('pinned').length) out.push({ text: `${list(of('pinned'))} can’t move next turn` })
  if (of('later').length) out.push({ text: `${list(of('later'))}: half a round later` })
  if (of('sooner').length) out.push({ text: `${list(of('sooner'))}: half a round sooner` })
  if (spilled.length) out.push({ text: `${list(spilled)}: no Charge left` })
  const given = cues.flatMap((c) => (c.kind === 'charge' && c.why === 'given' ? [c.unit] : []))
  if (given.length) out.push({ text: `${list(given)}: one more Charge` })
  const walls = cues.filter((c) => c.kind === 'walled').length
  if (walls) out.push({ text: walls === 1 ? 'A wall goes up' : `${walls} walls go up` })
  // A swap is about where the two of them end up, so it says who'd be next to whom.
  const swap = cues.flatMap((c) => (c.kind === 'sign' && c.aim.kind === 'swap' ? [{ by: c.unit, whom: c.aim.unit }] : []))[0]
  if (swap) {
    const last = cues.flatMap((c) => (c.kind === 'move' && c.unit === swap.by ? [c.path.at(-1)!] : [])).at(-1) ?? at(unitOf(s, swap.by)), beside = (spot: readonly [number, number]) => foesBeside(s, swap.by, spot).map((f) => name(f).toLowerCase())[0]
    const there = beside(at(unitOf(s, swap.whom))), here = beside(last)
    out.push({ text: `She takes ${name(swap.whom)}’s place${there ? `, beside the ${there}` : ''}` })
    if (here) out.push({ text: `${name(swap.whom)} would be beside the ${here}`, tone: 'dull' })
  }
  return [...out, ...groundTold(s, cues, live)]
}
