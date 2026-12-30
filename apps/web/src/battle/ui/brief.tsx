// The briefing before a chapter's fight (docs/operations.md, "Before and after"): the brief, who goes in which seat, and where they come
// down. On the second of two linked boards it says what the first five left it.
import { MISSIONS, seatsOf, setupOf, type Difficulty, type HabitId, type Managed } from '@cyber/rules/battle'

const DIFFICULTIES: readonly Difficulty[] = ['story', 'standard', 'hard']
import { useState } from 'react'
import { landingsOf, leftBy, needsTime, OBJECTIVE } from '../brief'
import { useCast } from '../cast'
import { stagingOf } from '../staging'
import { DIFFICULTY, HABIT, PART, partName } from '../words'
import { Face } from './parts'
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
  onSwap: (a: number, b: number) => void
  onLanding: (n: number) => void
  onHangar?: (() => void) | undefined
  /** How the sortie over it left your own ship, and the Operation's one repair stop while it's still to take (docs/bridge.md). */
  ship?: { low: boolean; quick: boolean; repaired: boolean } | undefined
  onRepair?: (() => void) | undefined
  onGo: () => void
}
export function Brief({ encounter, line, five, bars, level, habits, difficulty, onDifficulty, before, landing, onSwap, onLanding, onHangar, ship, onRepair, onGo }: BriefProps) {
  const cast = useCast(), m = MISSIONS[encounter]!, staging = stagingOf(encounter), seats = seatsOf(encounter), [picked, pick] = useState<number | null>(null)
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
    {ship && !ship.repaired && onRepair && <div className="rg-sites"><button type="button" className="rg-act" data-quiet onClick={onRepair}>Stop to repair<small>{ship.low ? 'Your Order back' : 'The hull mended'}{ship.quick ? ', but you’re not early any more' : ''}. Once an Operation</small></button></div>}
    <div className="rg-seats" aria-label={picked === null ? 'Who goes where. Tap two to swap them' : 'Tap who she swaps with'}>{seats.map((seat, i) => {
      const bar = bars[i] ?? 0, back = setupOf(m, seat).back
      return <button key={seat} type="button" className="rg-seat" aria-pressed={picked === i} onClick={() => tap(i)}>
        <Face id={seat} /><b>{cast(seat).name}</b><small>{back ? PART[back]!.name : ''} · {habits?.[i] ? HABIT[habits[i]!] : partName(m, seat, 'right')}</small>
        <span data-tired={needsTime(bar) || undefined}>Morale {bar}{needsTime(bar) ? ' · Needs time aboard' : ''}</span>
      </button>
    })}</div>
    {landingsOf(m).length > 1 && <div className="rg-sites" role="radiogroup" aria-label="Where they come down">{landingsOf(m).map((name, i) => <button key={name + i} type="button" className="rg-act" role="radio" aria-checked={landing === i} aria-pressed={landing === i} onClick={() => onLanding(i)}>{name}</button>)}</div>}
    {onDifficulty && <div className="rg-sites" role="radiogroup" aria-label="How hard">{DIFFICULTIES.map((d) => <button key={d} type="button" className="rg-act" data-quiet role="radio" aria-checked={difficulty === d} aria-pressed={difficulty === d} onClick={() => onDifficulty(d)}>{DIFFICULTY[d].name}<small>{DIFFICULTY[d].does}</small></button>)}</div>}
    <footer>{onHangar && <button type="button" className="rg-act" data-quiet onClick={onHangar}>Hangar</button>}<button type="button" className="rg-act" data-main onClick={onGo}>Go</button></footer>
  </div>
}
