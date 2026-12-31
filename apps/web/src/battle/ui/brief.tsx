// The briefing before a chapter's fight (docs/operations.md, "Before and after"): the brief, who goes in which seat, and where they come
// down. On the second of two linked boards it says what the first five left it.
import { MISSIONS, seatsOf, setupOf, STOP_MENDS, type Difficulty, type Drop, type HabitId, type Managed, type Mission, type Part, type Worn } from '@cyber/rules/battle'

const DIFFICULTIES: readonly Difficulty[] = ['story', 'standard', 'hard']
import { useState } from 'react'
import { landingsOf, leftBy, needsTime, OBJECTIVE } from '../brief'
import { useCast } from '../cast'
import { stagingOf } from '../staging'
import { DIFFICULTY, HABIT, PART, partName } from '../words'
import { Face } from './parts'
import { LandingMap } from './landing'
import './brief.css'

export interface BriefProps {
  encounter: string
  /** The pack's line for it, when it has one. */
  line?: string | undefined
  /** Which five, on a pair's two boards. */
  five?: 'first' | 'second' | undefined
  /** Each seat's Morale. */
  bars: readonly number[]
  /** The crew's level, and each seat's habit from her sheet (docs/rpg/definition.md §9 and §10). */
  level?: number | undefined
  habits?: readonly (HabitId | undefined)[] | undefined
  /** Story, Standard or Hard (RG21): picked here, and kept for every fight after. */
  difficulty?: Difficulty | undefined
  onDifficulty?: ((d: Difficulty) => void) | undefined
  before?: Managed | undefined
  landing: number
  /** Where they come down (docs/rpg/definition.md §3, "Landing"): the board they land on, its marked tiles beyond the five, and where
   * each has been dropped. Without a board, only the landing's chosen. */
  board?: Mission | undefined
  extra?: number | undefined
  drop?: Drop | undefined
  onDrop?: ((drop: Drop) => void) | undefined
  onSwap: (a: number, b: number) => void
  onLanding: (n: number) => void
  onHangar?: (() => void) | undefined
  /** How the sortie over it left your own ship, and the Operation's one repair stop while it's still to take (docs/bridge.md). */
  ship?: { low: boolean; quick: boolean; repaired: boolean } | undefined
  onRepair?: (() => void) | undefined
  /** Inside an Operation, what its earlier board left each seat, and how its one stop went (docs/rpg/definition.md §3, "What carries"). */
  carried?: { worn: readonly (Worn | undefined)[]; stopped: boolean; full: boolean } | undefined
  /** The Operation's stop on the ground, while it's there: mend two parts, stand somebody up whole, or full Charge. By seat. */
  onStop?: ((c: SeatStop) => void) | undefined
  onGo: () => void
}
/** The ground's stop, by seat. */
export type SeatStop = { mend: readonly { i: number; part: Part }[] } | { stand: number } | { charge: true }
export function Brief({ encounter, line, five, bars, level, habits, difficulty, onDifficulty, before, landing, board, extra = 0, drop = {}, onDrop, onSwap, onLanding, onHangar, ship, onRepair, carried, onStop, onGo }: BriefProps) {
  const cast = useCast(), m = MISSIONS[encounter]!, staging = stagingOf(encounter), seats = seatsOf(encounter), [picked, pick] = useState<number | null>(null)
  // What broke before, in this Operation: arms and Legs to mend, and a Core that broke is somebody to stand up whole.
  const cracked = seats.flatMap((_, i) => (carried?.worn[i]?.broken ?? []).filter((p) => p !== 'core').map((part) => ({ i, part }))), knelt = seats.flatMap((_, i) => (carried?.worn[i]?.broken.includes('core') ? [i] : []))
  const [mending, setMending] = useState<readonly { i: number; part: Part }[] | null>(null), name = (i: number) => cast(seats[i]!).name
  const same = (a: { i: number; part: Part }, b: { i: number; part: Part }) => a.i === b.i && a.part === b.part
  const mend = (x: { i: number; part: Part }) => setMending((all) => (all!.some((y) => same(x, y)) ? all!.filter((y) => !same(x, y)) : all!.length < STOP_MENDS ? [...all!, x] : [...all!.slice(1), x]))
  const tap = (i: number) => { if (picked === null) pick(i); else { if (picked !== i) onSwap(picked, i); pick(null) } }
  return <div className="rg-brief">
    <header>
      {five && <small>{five === 'first' ? 'The first five' : 'The second five'}</small>}
      <h2>{staging.title}</h2>
      <p>{line ?? staging.intro}</p>
      <p className="rg-want"><b>{OBJECTIVE[m.goal.kind]}</b> · {m.bar ?? 0} Morale each, after{level ? ` · Crew level ${level}` : ''}</p>
    </header>
    {before && <ul className="rg-left" aria-label="What the first five left">{leftBy(m, before).map((said) => <li key={said}>{said}</li>)}</ul>}
    {ship && <ul className="rg-left" aria-label="How the ship came through">
      <li>{ship.repaired ? 'You stopped to repair: the hull’s mended' : ship.low ? 'Your hull’s badly hit: one Order fewer' : 'Your ship came through it'}</li>
      {ship.quick && <li>You were quick: there’s less of it left to hold</li>}
    </ul>}
    {carried && <ul className="rg-left" aria-label="From before, in this Operation">
      <li>{carried.full ? 'Everybody goes in with full Charge' : cracked.length || knelt.length ? `${cracked.length + knelt.length} ${cracked.length + knelt.length > 1 ? 'parts' : 'part'} cracked from before, and the Charge they had left` : 'Nobody came through it cracked'}</li>
    </ul>}
    {onStop && (mending ? <div className="rg-sites" role="group" aria-label={`Mend ${STOP_MENDS}`}>
      {cracked.map((x) => <button key={`${x.i}-${x.part}`} type="button" className="rg-act" data-order aria-pressed={mending.some((y) => same(x, y))} onClick={() => mend(x)}>{name(x.i)}<small>{partName(m, seats[x.i]!, x.part)}</small></button>)}
      <button type="button" className="rg-act" data-main disabled={!mending.length} onClick={() => { onStop({ mend: mending }); setMending(null) }}>Mend {mending.length > 1 ? 'both' : 'it'}</button>
      <button type="button" className="rg-act" data-quiet onClick={() => setMending(null)}>Back</button>
    </div> : <div className="rg-sites" role="group" aria-label="The Operation’s stop">
      {cracked.length > 0 && <button type="button" className="rg-act" data-quiet onClick={() => setMending([])}>{cracked.length > 1 ? `Mend ${STOP_MENDS} parts` : 'Mend that part'}<small>Whole again. Once an Operation</small></button>}
      {knelt.map((i) => <button key={i} type="button" className="rg-act" data-quiet onClick={() => onStop({ stand: i })}>Stand {name(i)} up<small>Her Core whole. Once an Operation</small></button>)}
      <button type="button" className="rg-act" data-quiet onClick={() => onStop({ charge: true })}>Full Charge<small>Everybody, this board. Once an Operation</small></button>
    </div>)}
    {ship && !ship.repaired && onRepair && <div className="rg-sites"><button type="button" className="rg-act" data-quiet onClick={onRepair}>Stop to repair<small>{ship.low ? 'Your Order back' : 'The hull mended'}{ship.quick ? ', but you’re not early any more' : ''}. Once an Operation</small></button></div>}
    <div className="rg-seats" aria-label={picked === null ? 'Who goes where. Tap two to swap them' : 'Tap who she swaps with'}>{seats.map((seat, i) => {
      const bar = bars[i] ?? 0, back = setupOf(m, seat).back
      return <button key={seat} type="button" className="rg-seat" aria-pressed={picked === i} onClick={() => tap(i)}>
        <Face id={seat} /><b>{cast(seat).name}</b><small>{back ? PART[back]!.name : ''} · {habits?.[i] ? HABIT[habits[i]!] : partName(m, seat, 'right')}</small>
        <span data-tired={needsTime(bar) || undefined}>Morale {bar}{needsTime(bar) ? ' · Needs time aboard' : ''}</span>
        {!!carried?.worn[i]?.broken.length && <span data-cracked>Cracked: {carried.worn[i]!.broken.map((p) => partName(m, seat, p)).join(', ')}</span>}
      </button>
    })}</div>
    <div className="rg-sites" role="radiogroup" aria-label="Where they come down">{landingsOf(board ?? m).map((name, i) => <button key={name + i} type="button" className="rg-act" role="radio" aria-checked={landing === i} aria-pressed={landing === i} onClick={() => onLanding(i)}>{name}</button>)}</div>
    {board && onDrop && <LandingMap board={board} landing={landing} extra={extra} drop={drop} onDrop={onDrop} />}
    {onDifficulty && <div className="rg-sites" role="radiogroup" aria-label="How hard">{DIFFICULTIES.map((d) => <button key={d} type="button" className="rg-act" data-quiet role="radio" aria-checked={difficulty === d} aria-pressed={difficulty === d} onClick={() => onDifficulty(d)}>{DIFFICULTY[d].name}<small>{DIFFICULTY[d].does}</small></button>)}</div>}
    <footer>{onHangar && <button type="button" className="rg-act" data-quiet onClick={onHangar}>Hangar</button>}<button type="button" className="rg-act" data-main onClick={onGo}>Go</button></footer>
  </div>
}
