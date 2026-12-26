// What the Captain can say (§12). An Order goes with whoever's turn it is, so it can be put on and taken off again until
// she moves, and the turn strip shows what it would do.
import { CHARGE_MAX, setupOf, sideOf, standing, type Order, type State } from '@cyber/rules/battle'
import { useState } from 'react'
import { useCast } from '../cast'
import { Face } from './parts'

export function Orders({ state, given, onGive }: { state: State; given: readonly Order[]; onGive: (orders: readonly Order[]) => void }) {
  const cast = useCast(), [open, setOpen] = useState(false), left = state.orders - given.length
  const crew = standing(state).filter((u) => sideOf(state, u.id) === 'crew' && !setupOf(state.mission, u.id).fixed && u.id !== state.acting)
  const count = state.counts[0], off = (o: Order) => onGive(given.filter((x) => x !== o)), add = (o: Order) => { onGive([...given, o]); setOpen(false) }
  return <div className="rg-orders">
    <button type="button" className="rg-orders-open" aria-expanded={open} disabled={!left && !given.length} onClick={() => setOpen(!open)}><b>Orders</b><span className="rg-pips" role="img" aria-label={`${left} left`}>{Array.from({ length: Math.min(CHARGE_MAX, state.mission.orders ?? 0) }, (_, i) => <i key={i} data-on={i < left || undefined} />)}</span></button>
    {given.map((o, i) => <button key={i} type="button" className="rg-given" onClick={() => off(o)}>{o.kind === 'go-now' ? <>{cast(o.unit).name}, go now</> : 'Hold that thought'}<small>Tap to take it back</small></button>)}
    {open && left > 0 && <div className="rg-order-list">
      {count && <button type="button" className="rg-act" onClick={() => add({ kind: 'hold-that-thought', count: count.id })}>Hold that thought<small>The big attack waits a round</small></button>}
      <div><b>Go now</b><small>Her turn comes next</small><p>{crew.map((u) => <button key={u.id} type="button" aria-label={`${cast(u.id).name}, go now`} disabled={given.some((o) => o.kind === 'go-now' && o.unit === u.id)} onClick={() => add({ kind: 'go-now', unit: u.id })}><Face id={u.id} /></button>)}</p></div>
    </div>}
  </div>
}
