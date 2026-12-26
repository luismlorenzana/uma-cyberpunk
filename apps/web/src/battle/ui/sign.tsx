// Her signature (§9): what it'll do before she does it, and the moment she does: her picture, her colour, her name for it.
import { setupOf, type State } from '@cyber/rules/battle'
import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { figureCanvas } from '../board/pixels'
import { useCast } from '../cast'
import type { Told } from '../outcome'
import { SHAPE, signName, TWIST } from '../words'
import { Lines } from './parts'

/** What it is, and what it would do from there. */
export function SignPanel({ state, id, lines }: { state: State; id: string; lines: readonly Told[] }) {
  const seat = useCast()(id), { shape, twist } = setupOf(state.mission, id).signature!
  return <section className="rg-preview" data-wins aria-label="What her signature does">
    <header>{signName(seat, shape)}</header>
    <ul><li data-tone="soft">{SHAPE[shape]}. {TWIST[twist]}</li><Lines all={lines} /></ul>
  </section>
}
/** A second of her, across the whole screen. `picture` is her own, for somebody's Heroine. */
export function CutIn({ id, says, picture }: { id: string; says: string; picture?: ReactNode }) {
  const { cloth, name } = useCast()(id), url = useMemo(() => (picture ? '' : figureCanvas({ cloth, arms: { left: null, right: null }, broken: new Set(), face: 'S', pose: 'stand' }).toDataURL()), [cloth, picture])
  return <div className="rg-cut" style={{ '--hers': cloth.suit, '--glow': cloth.glow } as CSSProperties} role="status"><i />{picture ?? <img src={url} alt="" />}<div><small>{name}</small><b>{says}</b></div></div>
}
