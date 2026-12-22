// Her signature (§9): what it'll do before she does it, and the moment she does: her picture, her colour, her name for it.
import { setupOf, sideOf, type Cue, type Part, type State } from '@cyber/rpg'
import { useMemo } from 'react'
import { figureCanvas } from '../board/pixels'
import { seatOf } from '../cast'
import { nameOf, partName, SHAPE, signName, TWIST } from '../words'

const list = (ids: readonly string[]) => { const n = [...new Set(ids)].map(nameOf); return n.length > 2 ? `${n[0]} and ${n.length - 1} more` : n.join(' and ') }
/** Read off the turn itself, like every forecast: who it hits, and what its twist does to whom. */
export function SignPanel({ state, id, cues }: { state: State; id: string; cues: readonly Cue[] }) {
  const { shape, twist } = setupOf(state.mission, id).signature!, hurt = new Map<string, number>(), parts = new Map<string, Set<Part>>(), of = (kind: Cue['kind']) => cues.flatMap((c) => (c.kind === kind && 'unit' in c ? [c.unit] : []))
  for (const c of cues) if (c.kind === 'hit') { hurt.set(c.target, (hurt.get(c.target) ?? 0) + c.amount); parts.set(c.target, (parts.get(c.target) ?? new Set()).add(c.part)) }
  // One part hit is worth naming: it's usually why she's doing it.
  const where = (who: string) => { const p = [...parts.get(who)!]; return p.length === 1 && p[0] !== 'core' ? `, ${partName(state.mission, who, p[0]!).toLowerCase()}` : '' }
  const down = new Set(of('kneel')), breaks = cues.filter((c) => c.kind === 'break' && c.part !== 'core').length, later = of('later'), mends = of('mend'), marked = of('marked'), walls = cues.filter((c) => c.kind === 'walled').length
  const spilled = cues.flatMap((c) => (c.kind === 'charge' && c.why === 'spilled' && sideOf(state, c.unit) === 'foe' && !down.has(c.unit) ? [c.unit] : []))
  const nothing = !hurt.size && !marked.length && !later.length && !spilled.length && !mends.length && !walls
  return <section className="rg-preview" data-wins aria-label="What her signature does">
    <header>{signName(id)}</header>
    <ul>
      <li data-tone="soft">{SHAPE[shape]}. {TWIST[twist]}</li>
      {[...hurt].map(([who, n]) => <li key={who} data-tone={down.has(who) ? 'break' : undefined}>{nameOf(who)}{where(who)} −{n}{down.has(who) ? ', and she kneels' : ''}</li>)}
      {breaks > 0 && <li data-tone="break">Breaks {breaks === 1 ? 'a part' : `${breaks} parts`}</li>}
      {marked.length > 0 && <li>{list(marked)} takes half as much again, for a round</li>}
      {later.length > 0 && <li>{list(later)}: half a round later</li>}
      {spilled.length > 0 && <li>{list(spilled)}: no Charge left</li>}
      {mends.length > 0 && <li>Mends {list(mends)}</li>}
      {nothing && <li data-tone="dull">Nobody there it would do anything for</li>}
      {walls > 0 && <li>{walls === 1 ? 'A wall goes up' : `${walls} walls go up`}</li>}
    </ul>
  </section>
}
/** A second of her, across the whole screen. */
export function CutIn({ id }: { id: string }) {
  const { cloth } = seatOf(id), url = useMemo(() => figureCanvas({ cloth, arms: { left: null, right: null }, broken: new Set(), face: 'S', pose: 'stand' }).toDataURL(), [cloth])
  return <div className="rg-cut" style={{ '--hers': cloth.suit, '--glow': cloth.glow } as React.CSSProperties} role="status"><i /><img src={url} alt="" /><div><small>{nameOf(id)}</small><b>{signName(id)}</b></div></div>
}
