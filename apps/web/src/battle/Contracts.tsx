// Contracts from the ship (docs/rpg/definition.md §3, "Short"): optional boards you can take again and again, a new twist each time.
// The first party aboard takes them, in their own system's yard; what they bring home is whatever the board had worth fetching.
import { CONTRACTS, type RpgState } from '@cyber/rules/battle'
import type { HeroineId } from '@luismlorenzana/uma-engine'
import { useGame } from '@luismlorenzana/uma-engine/react'
import type { LifeState } from '@luismlorenzana/uma-life'
import { useState } from 'react'
import { STAGINGS } from './staging'
import StoryBattle from './StoryBattle'
import './ui/rpg.css'
import './ui/brief.css'

export default function Contracts() {
  const { state, person, go } = useGame()
  const rpg = state<RpgState>('rpg')!, life = state<LifeState>('life'), [taken, take] = useState<string | null>(null)
  // Whoever's aboard first leads; it's her party that goes.
  const lead = Object.keys(life?.bonds ?? {}).find((id) => life?.bonds[id]?.aboard && person(id)?.party) as HeroineId | undefined
  const on = rpg.fight && CONTRACTS.some((m) => m.id === rpg.fight!.encounter) ? rpg.fight.encounter : null
  const open = taken ?? on
  if (!lead) return <div className="rg rg-title"><div><h1>Contracts</h1><p>A party has to be aboard to take one.</p><div><button type="button" className="rg-act" onClick={() => go('home')}>Back</button></div></div></div>
  if (open) return <StoryBattle encounter={open} heroine={lead} onDone={() => take(null)} />
  return <div className="rg rg-title"><div className="rg-brief">
    <header><small>Contracts</small><h2>Work you can take</h2><p>Short jobs, and none of them has to be done. Take one again, and it won’t be quite the same.</p></header>
    <ul className="rg-left" aria-label="Contracts">{CONTRACTS.map((m) => {
      const n = rpg.won[m.id] ?? 0, of = m.variations?.length ?? 1
      return <li key={m.id}><button type="button" className="rg-act" data-contract={m.id} onClick={() => take(m.id)}>{STAGINGS[m.id]!.title}<small>{n ? `Done ${n === 1 ? 'once' : `${n} times`} · ` : ''}Twist {(n % of) + 1} of {of}</small></button></li>
    })}</ul>
    <footer><button type="button" className="rg-act" onClick={() => go('home')}>Back</button></footer>
  </div></div>
}
