// The bench before a mission (§5): one arm, and who wears it. Everyone's rig is drawn as it would be with it on.
import { MISSIONS, setupOf, type ArmId, type Kit } from '@cyber/rules/battle'
import { useState } from 'react'
import { useCast } from '../cast'
import { FOUND, partName } from '../words'
import { Doll } from './doll'
import { Face } from './parts'

const COVERS = 'She can Cover: step in front of whoever’s beside her, for one Charge.'
export function Bench({ encounter, kept, onTry, onReady }: { encounter: string; /** It came home from the last fight. */ kept: boolean; onTry: () => void; onReady: (kit: Kit) => void }) {
  const cast = useCast(), m = MISSIONS[encounter]!, { arm, side, seats } = m.bench!, [on, setOn] = useState(seats.at(-1)!)
  const wears = (id: string) => ({ ...m, units: m.units.map((u) => (u.id === id ? { ...u, arms: { ...u.arms, [side]: arm as ArmId } } : u)) })
  return <div className="rg-bench">
    <header><h2>Who wears the {FOUND[`arm/${arm}`]!.toLowerCase()}?</h2><p>{kept ? 'The one you left whole.' : 'There’s a spare on the bench.'} {COVERS}</p></header>
    <div className="rg-seats">{seats.map((id) => <button key={id} type="button" className="rg-seat" aria-pressed={on === id} onClick={() => { onTry(); setOn(id) }}>
      <Face id={id} /><b>{cast(id).name}</b><small>{partName(m, id, side === 'left' ? 'right' : 'left')}{on === id ? `, ${FOUND[`arm/${arm}`]!.toLowerCase()}` : ''}</small>
      <Doll mission={on === id ? wears(id) : m} id={id} hp={setupOf(m, id).hp} small worn={on === id ? side : undefined} />
      <span>{cast(id).way}</span>
    </button>)}</div>
    <button type="button" className="rg-act" data-main onClick={() => onReady({ [on]: { [side]: arm } })}>Go</button>
  </div>
}
