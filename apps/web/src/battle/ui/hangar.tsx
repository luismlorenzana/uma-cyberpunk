// The Hangar (docs/rpg/definition.md §8): five rigs, five slots each, and what it all weighs. Every choice says what it does before you make
// it. Between missions (docs/operations.md), with what's come home from the fights before on the shelves.
import { CARRY, MISSIONS, rigged, setupOf, weigh, type Kit, type SkillId } from '@cyber/rules/battle'
import { useMemo, useState } from 'react'
import { figureCanvas } from '../board/pixels'
import { useCast } from '../cast'
import { choices, fit, kitOf, rigsOf, SLOTS, stockOf, type Rigs, type Slot } from '../hangar'
import { CLASS, PART, SKILL, SLOT } from '../words'
import { Face } from './parts'
import './hangar.css'

/** What a seat's Heroine can carry in her Chip, once it's open (RG40): the skills she's learned in jobs that aren't hers, and which is in. */
export interface ChipChoice { options: readonly SkillId[]; on: SkillId | null; onPick: (skill: SkillId | null) => void }
export function Hangar({ encounter, kept, last, chips = {}, shelf = 0, onTry, onReady }: { encounter: string; kept: readonly string[]; /** What they wore last time. */ last: Kit | undefined; chips?: Readonly<Record<string, ChipChoice>>; /** The crew level's shelf steps. */ shelf?: number; onTry: () => void; onReady: (kit: Kit) => void }) {
  const seatOf = useCast(), m = MISSIONS[encounter]!, stock = useMemo(() => stockOf(m, kept, shelf), [m, kept, shelf]), came = useMemo(() => rigsOf(m), [m])
  const [rigs, setRigs] = useState<Rigs>(() => Object.fromEntries(Object.entries(came).map(([id, r]) => [id, { ...r, ...last?.[id] }])))
  const [who, setWho] = useState(() => Object.keys(came)[0]!), [slot, setSlot] = useState<Slot>('right')
  const rig = rigs[who]!, load = weigh(rig), base = setupOf(m, who), now = rigged(base, rig), was = rigged(base, came[who]!)
  const picture = useMemo(() => figureCanvas({ cloth: seatOf(who).cloth, arms: { left: rig.left, right: rig.right }, broken: new Set(), face: 'S', pose: 'stand' }).toDataURL(), [who, rig.left, rig.right])
  const stat = (name: string, a: number, b: number) => <li key={name}><span>{name}</span><b data-up={a > b || undefined} data-down={a < b || undefined}>{a}</b></li>
  const changed = Object.keys(kitOf(m, rigs)).length > 0
  return <div className="rg-hangar">
    <nav aria-label="Who">{Object.keys(came).map((id) => <button key={id} type="button" aria-pressed={id === who} aria-label={seatOf(id).name} onClick={() => { onTry(); setWho(id) }}><Face id={id} /><small data-class={weigh(rigs[id]!).class}>{CLASS[weigh(rigs[id]!).class].name}</small></button>)}</nav>
    <section aria-label={seatOf(who).name}>
      <h2>{seatOf(who).name}</h2>
      <img src={picture} alt="" draggable={false} />
      <div className="rg-load" data-class={load.class}><i style={{ width: `${Math.min(100, (load.weight / CARRY) * 100)}%` }} /><em style={{ left: '60%' }} /><em style={{ left: '85%' }} /><b>{load.weight} of {CARRY}</b></div>
      <p><b>{CLASS[load.class].name}.</b> {CLASS[load.class].does}</p>
      <ul>{stat('Core', now.hp.core, was.hp.core)}{stat('Legs', now.hp.legs, was.hp.legs)}{stat('Move', now.move, was.move)}{stat('Climbs', now.climb, was.climb)}<li><span>Turn</span><b data-up={now.every < was.every || undefined} data-down={now.every > was.every || undefined}>{now.every < 100 ? 'Sooner' : now.every > 100 ? 'Later' : 'On time'}</b></li></ul>
    </section>
    <section aria-label="Parts">
      <div className="rg-slots" role="tablist">{SLOTS.map((k) => { const on = rig[k]; return <button key={k} type="button" role="tab" aria-selected={k === slot} onClick={() => { onTry(); setSlot(k) }}><small>{SLOT[k]}</small><b>{on ? PART[on]!.name : 'Nothing'}</b></button> })}</div>
      <div className="rg-choices">{choices(stock, rigs, who, slot).map((c) => <button key={c.part ?? 'none'} type="button" aria-pressed={c.on} disabled={!!c.no && !c.on} onClick={() => { const next = fit(stock, rigs, who, slot, c.part); if (typeof next !== 'string') { onTry(); setRigs(next) } }}>
        <b>{c.part ? PART[c.part]!.name : 'Nothing'}</b><em>{c.weight || '–'}</em>
        <span>{c.part ? PART[c.part]!.does : 'Lighter, and nothing to lose there'}</span>
        <small>{c.on ? 'On her' : c.no ?? (c.from ? `Swap with ${seatOf(c.from).name}` : c.part ? `${c.free} spare` : '')}</small>
      </button>)}</div>
      {chips[who] && <div className="rg-chip" role="group" aria-label="Chip"><small>Chip</small>{[null, ...chips[who].options].map((k) => <button key={k ?? 'none'} type="button" aria-pressed={chips[who]!.on === k} onClick={() => { onTry(); chips[who]!.onPick(k) }}>
        <b>{k ? SKILL[k].name : 'Nothing'}</b><span>{k ? SKILL[k].does : 'Leave it empty'}</span></button>)}</div>}
      <footer>{changed && <button type="button" className="rg-act" data-quiet onClick={() => { onTry(); setRigs(came) }}>As they came</button>}<button type="button" className="rg-act" data-main onClick={() => onReady(kitOf(m, rigs))}>Go</button></footer>
    </section>
  </div>
}
