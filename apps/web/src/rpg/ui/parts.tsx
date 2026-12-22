import { CHARGE_MAX, setupOf, showing, unitOf, upcoming, type Forecast, type Option, type Part, type State } from '@cyber/rpg'
import { useMemo } from 'react'
import { faceUrl } from '../board/pixels'
import { seatOf } from '../cast'
import { fromName, nameOf, partName, turnsLeft, type Line } from '../words'
import { Doll } from './doll'

const faces = new Map<string, string>()
export function Face({ id }: { id: string }) {
  const url = useMemo(() => { let u = faces.get(id); if (!u) { u = faceUrl(seatOf(id).cloth); faces.set(id, u) } return u }, [id])
  return <img src={url} alt="" className="rg-face" draggable={false} />
}

/** Who's next, with the big attack between them. */
export function Strip({ state, length, cancelled }: { state: State; length: number; cancelled: boolean }) {
  const next = upcoming(state, length + 4), cut = next.findIndex((n) => n.kind === 'count')
  // The count is always on show, even when it's further off than the strip is long.
  const shown = cut >= length ? [...next.slice(0, length - 1), next[cut]!] : next.slice(0, length)
  return <ol className="rg-strip" aria-label="Turn order">
    {shown.map((n, i) => n.kind === 'count'
      ? <li key="count" className="rg-chip" data-count data-off={cancelled || undefined} aria-label="The cannon fires">{cut >= length && <i className="rg-gap" />}<b>Fires</b></li>
      : <li key={`${n.id}${n.at}`} className="rg-chip" data-side={setupOf(state.mission, n.id).side} data-now={i === 0 || undefined} aria-label={nameOf(n.id)}><Face id={n.id} /></li>)}
  </ol>
}

export function Goal({ state, cancelled }: { state: State; cancelled: boolean }) {
  const left = turnsLeft(state, 'cannon')
  return <div className="rg-goal">
    <b>Break the cannon arm</b>
    <span>{state.over?.won || cancelled ? 'It’s stopped' : left > 1 ? `It fires after ${left} more turns` : left === 1 ? 'It fires after this turn' : 'It’s firing'}</span>
  </div>
}

export function Pips({ n, coming = 0 }: { n: number; coming?: number }) {
  return <span className="rg-pips" role="img" aria-label={`${n} Charge`}>{Array.from({ length: CHARGE_MAX }, (_, i) => <i key={i} data-on={i < n || undefined} data-coming={(i >= n && i < n + coming) || undefined} />)}</span>
}

/** Whoever's turn it is. */
export function Card({ state, id, holding }: { state: State; id: string; holding: boolean }) {
  const u = unitOf(state, id)
  return <div className="rg-card">
    <Face id={id} />
    <div><b>{nameOf(id)}</b><span className="rg-charge">Charge <Pips n={u.charge} coming={holding ? 1 : 0} /></span></div>
    <Doll mission={state.mission} id={id} hp={u.hp} small />
  </div>
}

/** What the strike will do. It isn't a guess: it's the turn itself, played ahead (RG3). */
export function Preview({ state, option, cast, held, onAim, onHold }: { state: State; option: Option; cast: Forecast; held: readonly string[]; onAim: (part: Part) => void; onHold: (id: string) => void }) {
  const m = state.mission, target = unitOf(state, option.target), fixed = !!setupOf(m, option.target).fixed
  const main = cast.parts[0], dull = cast.parts.some((p) => p.dull)
  const could = [...new Set([...cast.joins, ...held])]
  return <section className="rg-preview" data-dull={dull || undefined} data-wins={cast.wins || undefined} aria-label="What this strike does">
    <header>{fromName(m, option.target, cast.from)}</header>
    <Doll mission={m} id={option.target} hp={target.hp} changes={cast.parts} aim={showing(target, option.from)} onAim={onAim} />
    <ul>
      {main && <li data-tone={cast.breaks.length ? 'break' : dull ? 'dull' : undefined}>
        {cast.kneels ? 'She kneels' : cast.breaks.length ? `${partName(m, option.target, cast.breaks[0]!)} ${cast.breaks[0] === 'legs' ? 'break' : 'breaks'}` : `${partName(m, option.target, main.part)} ${main.was} → ${main.now}`}
      </li>}
      {(option.from === 'left' || option.from === 'right') && target.hp[option.from] <= 0 && <li data-tone="soft">That side of her Core is open</li>}
      {dull && <li data-tone="dull">{fixed ? 'Its plate' : 'Her shield'} halves it</li>}
      {could.map((id) => { const n = cast.by.find((b) => b.unit === id)?.amount; return <li key={id}><button type="button" className="rg-join" aria-pressed={!held.includes(id)} onClick={() => onHold(id)}>{nameOf(id)} {held.includes(id) ? 'holds' : `joins −${n}`}</button></li> })}
      {cast.answer ? <li data-tone="warn">She answers: you take {cast.answer.parts.reduce((n, p) => n + p.was - p.now, 0)}</li>
        : !fixed && !cast.kneels && <li data-tone="soft">{cast.breaks.length && target.charge ? 'Her Charge spills: no answer' : cast.from === 'back' ? 'No answer from behind' : 'No Charge, no answer'}</li>}
      {cast.cancels && <li data-tone="break">The cannon stops</li>}
    </ul>
  </section>
}

export function Radio({ line }: { line: Line | null }) {
  return <div className="rg-radio" aria-live="polite">{line && <p key={line.says}><Face id={line.who} /><span><b>{nameOf(line.who)}</b>{line.says}</span></p>}</div>
}
