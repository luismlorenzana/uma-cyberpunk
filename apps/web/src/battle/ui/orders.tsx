// What the Captain can say (§12). An Order goes with whoever's turn it is, so it can be put on and taken off again until
// she moves, and the turn strip shows what it would do.
import { cantSay, CHARGE_MAX, setupOf, sideOf, standing, type Order, type State } from '@cyber/rules/battle'
import { Sheet } from '@luismlorenzana/uma-engine/react'
import { useState } from 'react'
import { useCast } from '../cast'
import { ORDER } from '../words'
import { Face } from './parts'

/** The Orders that want a place or a person on the board. */
export type Placing = 'strike-from-orbit' | 'drop-a-wall' | 'pull-her-out'
const PLACED: readonly Placing[] = ['strike-from-orbit', 'drop-a-wall', 'pull-her-out']

export function Orders({ state, given, placing, onGive, onPlace }: { state: State; given: readonly Order[]; /** The one that's waiting for a tap. */ placing: Placing | null; onGive: (orders: readonly Order[]) => void; onPlace: (kind: Placing | null) => void }) {
  const cast = useCast(), [open, setOpen] = useState(false), left = state.orders - given.length
  const crew = standing(state).filter((u) => sideOf(state, u.id) === 'crew' && !setupOf(state.mission, u.id).fixed && u.id !== state.acting)
  const off = (o: Order) => onGive(given.filter((x) => x !== o)), add = (o: Order) => { onGive([...given, o]); setOpen(false) }
  const count = state.counts[0], named = crew.filter((u) => !cantSay(state, { kind: 'call-her-name', unit: u.id })), rooms = PLACED.filter((k) => state.mission.calls?.includes(k) && (k !== 'pull-her-out' || state.units.some((u) => !cantSay(state, { kind: k, unit: u.id }))))
  const label = (o: Order) => ('unit' in o ? <>{cast(o.unit).name}{o.kind === 'go-now' ? ', go now' : o.kind === 'call-her-name' ? ', by name' : ', back up'}</> : ORDER[o.kind].name)
  if (placing) return <div className="rg-orders"><button type="button" className="rg-given" onClick={() => onPlace(null)}>{given.some((o) => o.kind === placing) ? 'That’s it' : ORDER[placing].name}<small>{given.some((o) => o.kind === placing) && placing !== 'drop-a-wall' ? 'Tap to go on' : ORDER[placing].ask}</small></button></div>
  const people = (kind: 'go-now' | 'call-her-name', who: typeof crew) => <div><b>{ORDER[kind].name}</b><small>{ORDER[kind].does}</small><p>{who.map((u) => <button key={u.id} type="button" aria-label={`${cast(u.id).name}, ${kind === 'go-now' ? 'go now' : 'by name'}`} disabled={given.some((o) => 'unit' in o && o.unit === u.id)} onClick={() => add({ kind, unit: u.id })}><Face id={u.id} /></button>)}</p></div>
  const list = <>
    {count && <button type="button" className="rg-act" onClick={() => add({ kind: 'hold-that-thought', count: count.id })}>{ORDER['hold-that-thought'].name}<small>{ORDER['hold-that-thought'].does}</small></button>}
    {rooms.map((k) => <button key={k} type="button" className="rg-act" onClick={() => { setOpen(false); onPlace(k) }}>{ORDER[k].name}<small>{ORDER[k].does}</small></button>)}
    {people('go-now', crew)}
    {named.length > 0 && people('call-her-name', named)}
  </>
  return <div className="rg-orders">
    <button type="button" className="rg-orders-open" aria-expanded={open} disabled={!left && !given.length} onClick={() => setOpen(!open)}><b>Orders</b><span className="rg-pips" role="img" aria-label={`${left} left`}>{Array.from({ length: Math.min(CHARGE_MAX, state.mission.orders ?? 0) }, (_, i) => <i key={i} data-on={i < left || undefined} />)}</span></button>
    {given.map((o, i) => <button key={i} type="button" className="rg-given" onClick={() => off(o)}>{label(o)}<small>Tap to take it back</small></button>)}
    {open && left > 0 && (rooms.length + named.length > 0 ? <Sheet title="Orders" wide onClose={() => setOpen(false)}><div className="rg-order-list" data-many>{list}</div></Sheet> : <div className="rg-order-list">{list}</div>)}
  </div>
}
