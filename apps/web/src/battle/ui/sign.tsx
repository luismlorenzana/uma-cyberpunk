// Her signature (§9): what it'll do before she does it, and the moment she does: her picture, her colour, her name for it.
import { at, foesBeside, setupOf, sideOf, unitOf, type Cue, type Part, type State, type Tile } from '@cyber/rules/battle'
import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { figureCanvas } from '../board/pixels'
import { useCast } from '../cast'
import { partName, SHAPE, signName, TWIST } from '../words'

/** Read off the turn itself, like every forecast: who it hits, and what its twist does to whom. */
export function SignPanel({ state, id, from, cues }: { state: State; id: string; /** Where she'd do it. */ from: Tile; cues: readonly Cue[] }) {
  const cast = useCast(), nameOf = (who: string) => cast(who).name, list = (ids: readonly string[]) => { const n = [...new Set(ids)].map(nameOf); return n.length > 2 ? `${n[0]} and ${n.length - 1} more` : n.join(' and ') }
  const { shape, twist } = setupOf(state.mission, id).signature!, hurt = new Map<string, number>(), parts = new Map<string, Set<Part>>(), of = (kind: Cue['kind']) => cues.flatMap((c) => (c.kind === kind && 'unit' in c ? [c.unit] : []))
  for (const c of cues) if (c.kind === 'hit') { hurt.set(c.target, (hurt.get(c.target) ?? 0) + c.amount); parts.set(c.target, (parts.get(c.target) ?? new Set()).add(c.part)) }
  // One part hit is worth naming: it's usually why she's doing it.
  const where = (who: string) => { const p = [...parts.get(who)!]; return p.length === 1 && p[0] !== 'core' ? `, ${partName(state.mission, who, p[0]!).toLowerCase()}` : '' }
  const down = new Set(of('kneel')), breaks = cues.filter((c) => c.kind === 'break' && c.part !== 'core').length, later = of('later'), mends = of('mend'), marked = of('marked'), walls = cues.filter((c) => c.kind === 'walled').length
  const spilled = cues.flatMap((c) => (c.kind === 'charge' && c.why === 'spilled' && sideOf(state, c.unit) === 'foe' && !down.has(c.unit) ? [c.unit] : []))
  // A swap is about where the two of them end up, so it says who'd be next to whom.
  const aim = cues.flatMap((c) => (c.kind === 'sign' && c.aim.kind === 'swap' ? [c.aim] : []))[0], beside = (t: Tile) => foesBeside(state, id, t).map((f) => nameOf(f).toLowerCase())[0]
  const there = aim && beside(at(unitOf(state, aim.unit))), here = aim && beside(from)
  return <section className="rg-preview" data-wins aria-label="What her signature does">
    <header>{signName(cast(id), shape)}</header>
    <ul>
      <li data-tone="soft">{SHAPE[shape]}. {TWIST[twist]}</li>
      {[...hurt].map(([who, n]) => <li key={who} data-tone={down.has(who) ? 'break' : undefined}>{nameOf(who)}{where(who)} −{n}{down.has(who) ? ', and she kneels' : ''}</li>)}
      {breaks > 0 && <li data-tone="break">Breaks {breaks === 1 ? 'a part' : `${breaks} parts`}</li>}
      {marked.length > 0 && <li>{list(marked)} takes half as much again, for a round</li>}
      {later.length > 0 && <li>{list(later)}: half a round later</li>}
      {spilled.length > 0 && <li>{list(spilled)}: no Charge left</li>}
      {mends.length > 0 && <li>Mends {list(mends)}</li>}
      {aim && <li>She takes {nameOf(aim.unit)}’s place{there ? `, beside the ${there}` : ''}</li>}
      {aim && here && <li data-tone="dull">{nameOf(aim.unit)} would be beside the {here}</li>}
      {walls > 0 && <li>{walls === 1 ? 'A wall goes up' : `${walls} walls go up`}</li>}
    </ul>
  </section>
}
/** A second of her, across the whole screen. `picture` is her own, for somebody's Heroine. */
export function CutIn({ id, says, picture }: { id: string; says: string; picture?: ReactNode }) {
  const { cloth, name } = useCast()(id), url = useMemo(() => (picture ? '' : figureCanvas({ cloth, arms: { left: null, right: null }, broken: new Set(), face: 'S', pose: 'stand' }).toDataURL()), [cloth, picture])
  return <div className="rg-cut" style={{ '--hers': cloth.suit, '--glow': cloth.glow } as CSSProperties} role="status"><i />{picture ?? <img src={url} alt="" />}<div><small>{name}</small><b>{says}</b></div></div>
}
