// The Hangar (docs/rpg/definition.md §8): five rigs, five slots each, and what it all weighs. Every choice says what it does before you make
// it. Between missions (docs/operations.md), with what's come home from the fights before on the shelves.
import { carryOf, MISSIONS, rigged, setupOf, weigh, type Kit, type Rig, type SkillId } from '@cyber/rules/battle'
import { useMemo, useState } from 'react'
import { figureCanvas } from '../board/pixels'
import { useCast } from '../cast'
import { choices, fit, kitOf, rigsFrom, rigsOf, SLOTS, stockOf, type Growns, type Rigs, type Slot } from '../hangar'
import { CLASS, PART, SKILL, SLOT } from '../words'
import { Doll } from './doll'
import { Face } from './parts'
import './hangar.css'

/** What a seat's Heroine can carry in her Chip, once it's open (RG40): the skills she's learned in jobs that aren't hers, and which is in. */
export interface ChipChoice { options: readonly SkillId[]; on: SkillId | null; onPick: (skill: SkillId | null) => void }
export function Hangar({ encounter, kept, last, saved = {}, growns = {}, chips = {}, shelf = 0, onTry, onChange, onReady }: { encounter: string; kept: readonly string[]; /** What this briefing's put on them so far. */ last: Kit | undefined
  /** Each one's own rig, by seat: what she last went out in. Where this briefing's put nothing on her, she starts in it. */ saved?: Readonly<Record<string, Rig | undefined>>
  /** What each has grown into, by seat: her rig's weighed against her own carry, as the fight weighs it. */ growns?: Growns
  chips?: Readonly<Record<string, ChipChoice>>; /** The crew level's shelf steps. */ shelf?: number; onTry: () => void; /** Every change, as it's made, so it's saved. */ onChange?: (kit: Kit) => void; onReady: (kit: Kit) => void }) {
  const seatOf = useCast(), m = MISSIONS[encounter]!, stock = useMemo(() => stockOf(m, kept, shelf), [m, kept, shelf]), came = useMemo(() => rigsOf(m), [m])
  const [rigs, setRigs] = useState<Rigs>(() => last ? Object.fromEntries(Object.entries(came).map(([id, r]) => [id, { ...r, ...last[id] }])) : rigsFrom(m, stock, saved, growns))
  const [who, setWho] = useState(() => Object.keys(came)[0]!), [slot, setSlot] = useState<Slot>('right')
  const grown = growns[who], rig = rigs[who]!, load = weigh(rig, grown), most = carryOf(grown), base = setupOf(m, who), now = rigged(base, rig, grown), was = rigged(base, came[who]!, grown)
  // Her four blocks as she'd go out: Core, arms and Legs, at what this rig gives them (§15).
  const shown = useMemo(() => ({ ...m, units: m.units.map((u) => (u.id === who ? now : u)) }), [m, who, now])
  const put = (next: Rigs) => { onTry(); setRigs(next); onChange?.(kitOf(m, next)) }
  const picture = useMemo(() => figureCanvas({ cloth: seatOf(who).cloth, arms: { left: rig.left, right: rig.right }, broken: new Set(), face: 'S', pose: 'stand' }).toDataURL(), [who, rig.left, rig.right])
  const stat = (name: string, a: number, b: number) => <li key={name}><span>{name}</span><b data-up={a > b || undefined} data-down={a < b || undefined}>{a}</b></li>
  const changed = Object.keys(kitOf(m, rigs)).length > 0
  return <div className="rg-hangar">
    <nav aria-label="Who">{Object.keys(came).map((id) => <button key={id} type="button" aria-pressed={id === who} aria-label={seatOf(id).name} onClick={() => { onTry(); setWho(id) }}><Face id={id} /><small data-class={weigh(rigs[id]!, growns[id]).class}>{CLASS[weigh(rigs[id]!, growns[id]).class].name}</small></button>)}</nav>
    <section aria-label={seatOf(who).name}>
      <h2>{seatOf(who).name}</h2>
      <img src={picture} alt="" draggable={false} />
      <Doll mission={shown} id={who} hp={now.hp} />
      <div className="rg-load" data-class={load.class}><i style={{ width: `${Math.min(100, (load.weight / most) * 100)}%` }} /><em style={{ left: '60%' }} /><em style={{ left: '85%' }} /><b>{load.weight} of {most}</b></div>
      <p><b>{CLASS[load.class].name}.</b> {CLASS[load.class].does}</p>
      <ul>{stat('Core', now.hp.core, was.hp.core)}{stat('Legs', now.hp.legs, was.hp.legs)}{stat('Move', now.move, was.move)}{stat('Climbs', now.climb, was.climb)}<li><span>Turn</span><b data-up={now.every < was.every || undefined} data-down={now.every > was.every || undefined}>{now.every < 100 ? 'Sooner' : now.every > 100 ? 'Later' : 'On time'}</b></li></ul>
    </section>
    <section aria-label="Parts">
      <div className="rg-slots" role="tablist">{SLOTS.map((k) => { const on = rig[k]; return <button key={k} type="button" role="tab" aria-selected={k === slot} onClick={() => { onTry(); setSlot(k) }}><small>{SLOT[k]}</small><b>{on ? PART[on]!.name : 'Nothing'}</b></button> })}</div>
      <div className="rg-choices">{choices(stock, rigs, who, slot, growns).map((c) => <button key={c.part ?? 'none'} type="button" aria-pressed={c.on} disabled={!!c.no && !c.on} onClick={() => { const next = fit(stock, rigs, who, slot, c.part, growns); if (typeof next !== 'string') put(next) }}>
        <b>{c.part ? PART[c.part]!.name : 'Nothing'}</b><em>{c.weight || '–'}</em>
        <span>{c.part ? PART[c.part]!.does : 'Lighter, and nothing to lose there'}</span>
        <small>{c.on ? 'On her' : c.no ?? (c.from ? `Swap with ${seatOf(c.from).name}` : c.part ? `${c.free} spare` : '')}</small>
      </button>)}</div>
      {chips[who] && <div className="rg-chip" role="group" aria-label="Chip"><small>Chip</small>{[null, ...chips[who].options].map((k) => <button key={k ?? 'none'} type="button" aria-pressed={chips[who]!.on === k} onClick={() => { onTry(); chips[who]!.onPick(k) }}>
        <b>{k ? SKILL[k].name : 'Nothing'}</b><span>{k ? SKILL[k].does : 'Leave it empty'}</span></button>)}</div>}
      <footer>{changed && <button type="button" className="rg-act" data-quiet onClick={() => put(came)}>As they came</button>}<button type="button" className="rg-act" data-main onClick={() => onReady(kitOf(m, rigs))}>Go</button></footer>
    </section>
  </div>
}
