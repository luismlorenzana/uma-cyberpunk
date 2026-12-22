import { CHARGE_MAX, isGuest, OPEN_COST, setupOf, showing, sideOf, unitOf, upcoming, type Forecast, type Option, type Part, type State } from '@cyber/rpg'
import { useMemo } from 'react'
import { faceUrl } from '../board/pixels'
import { seatOf } from '../cast'
import type { Line } from '../staging'
import { fromName, nameOf, partName } from '../words'
import { Doll } from './doll'

const faces = new Map<string, string>()
export function Face({ id }: { id: string }) {
  const url = useMemo(() => { let u = faces.get(id); if (!u) { u = faceUrl(seatOf(id).cloth); faces.set(id, u) } return u }, [id])
  return <img src={url} alt="" className="rg-face" draggable={false} />
}

/** Who's next, with the big attack between them. */
export function Strip({ state, length, cancelled, cards = {} }: { state: State; length: number; cancelled: boolean; cards?: Readonly<Record<string, string>> | undefined }) {
  const next = upcoming(state, length + 30), cut = next.findIndex((n) => n.kind === 'count')
  // The count is always on show, even when it's further off than the strip is long.
  const shown = cut >= length ? [...next.slice(0, length - 1), next[cut]!] : next.slice(0, length)
  return <ol className="rg-strip" aria-label="Turn order">
    {shown.map((n, i) => n.kind !== 'unit'
      ? <li key={n.id} className="rg-chip" data-count={n.kind} data-off={(cancelled && n.kind === 'count') || undefined} aria-label={cards[n.id]}>{cut >= length && n.kind === 'count' && <i className="rg-gap" />}<b>{cards[n.id]}</b></li>
      : <li key={`${n.id}${n.at}`} className="rg-chip" data-side={sideOf(state, n.id)} data-held={unitOf(state, n.id).held || undefined} data-now={i === 0 || undefined} aria-label={nameOf(n.id)}><Face id={n.id} /></li>)}
  </ol>
}

/** `close` when it's nearly too late: the frame throbs, so it can be seen without being heard. */
export function Goal({ want, now, close }: { want: string; now: string; close: boolean }) { return <div className="rg-goal" data-close={close || undefined}><b>{want}</b><span>{now}</span></div> }

export function Pips({ n, coming = 0, spend = 0, of = CHARGE_MAX }: { n: number; coming?: number; spend?: number; of?: number }) {
  return <span className="rg-pips" role="img" aria-label={`${n} Charge`}>{Array.from({ length: of }, (_, i) => <i key={i} data-on={i < n || undefined} data-coming={(i >= n && i < n + coming) || undefined} data-spend={(i < n && i >= n - spend) || undefined} />)}</span>
}

/** Whoever's turn it is. */
export function Card({ state, id, holding, harm }: { state: State; id: string; holding: boolean; /** What an answer to her strike would do to her: drawn on her own rig. */ harm?: Forecast['answer'] | undefined }) {
  const u = unitOf(state, id), guest = isGuest(state, id)
  return <div className="rg-card" data-hurt={!!harm || undefined}>
    <Face id={id} />
    <div><b>{nameOf(id)}</b><span className="rg-charge">{guest ? 'Get her to the way out' : <>Charge <Pips n={u.charge} coming={holding ? 1 : 0} /></>}</span></div>
    <Doll mission={state.mission} id={id} hp={u.hp} small changes={harm?.parts ?? []} />
  </div>
}

/** An answer under this, that breaks nothing, is a price worth paying more often than not. */
const LIGHT = 8
/** What the strike will do. It isn't a guess: it's the turn itself, played ahead (RG3). */
export function Preview({ state, option, cast, held, onAim, onHold }: { state: State; option: Option; cast: Forecast; held: readonly string[]; onAim: (part: Part) => void; onHold: (id: string) => void }) {
  const m = state.mission, target = unitOf(state, option.target), fixed = !!setupOf(m, option.target).fixed
  const main = cast.parts[0], dull = cast.parts.some((p) => p.dull)
  const could = [...new Set([...cast.joins, ...held])], sum = (all: readonly { was: number; now: number }[]) => all.reduce((n, p) => n + p.was - p.now, 0)
  return <section className="rg-preview" data-answered={!!cast.answer || undefined} data-dull={dull || undefined} data-wins={cast.wins || undefined} aria-label="What this strike does">
    <header>{fromName(m, option.target, cast.from)}</header>
    <Doll mission={m} id={option.target} hp={target.hp} changes={cast.parts} aim={showing(target, option.from)} onAim={onAim} />
    {cast.answer && <p className="rg-answer" data-kneels={cast.answer.kneels || undefined} data-light={(sum(cast.answer.parts) < LIGHT && !cast.answer.breaks.length) || undefined}><span>She answers</span><b>−{sum(cast.answer.parts)}</b>
      <small>{cast.answer.kneels ? `${nameOf(state.acting!)} would kneel` : cast.answer.breaks.length ? `${nameOf(state.acting!)}’s ${cast.answer.breaks.map((p) => partName(m, state.acting!, p).toLowerCase()).join(' and ')} ${cast.answer.breaks.length > 1 || cast.answer.breaks[0] === 'legs' ? 'break' : 'breaks'}` : `to ${nameOf(state.acting!)}`}</small></p>}
    <ul>
      {cast.covers && <li data-tone="dull">{nameOf(cast.covers.unit)} steps in: −{sum(cast.covers.parts)}</li>}
      {main && <li data-tone={cast.breaks.length ? 'break' : dull ? 'dull' : undefined}>
        {cast.kneels ? 'She kneels' : cast.breaks.length ? `${partName(m, option.target, cast.breaks[0]!)} ${cast.breaks[0] === 'legs' ? 'break' : 'breaks'}` : `${partName(m, option.target, main.part)} ${main.was} → ${main.now}`}{dull ? `, halved by ${cast.behind ? `the ${cast.behind}` : fixed ? 'its plate' : 'her shield'}` : ''}
      </li>}
      {(option.from === 'left' || option.from === 'right') && target.hp[option.from] <= 0 && <li data-tone="soft">That side of her Core is open</li>}
      {cast.also && <li>{nameOf(cast.also.unit)} too: −{sum(cast.also.parts)}{cast.also.kneels ? ', and she kneels' : cast.also.breaks.length ? `, ${partName(m, cast.also.unit, cast.also.breaks[0]!).toLowerCase()} breaks` : ''}</li>}
      {cast.pushes && <li>{cast.pushes.tiles ? `Shoved ${cast.pushes.tiles === 1 ? 'a tile' : `${cast.pushes.tiles} tiles`}${cast.pushes.fell ? ', off the ledge' : ''}` : 'Nowhere to shove her'}{cast.pushes.into ? ` into the ${nameOf(cast.pushes.into).toLowerCase()}` : ''}</li>}
      {cast.spares && <li data-tone="break">The cannon would miss the gate</li>}
      {target.held && <li data-tone="soft">{cast.from === 'back' && unitOf(state, state.acting!).charge < OPEN_COST ? 'Opening her Collar takes two Charge' : 'Her Core is never a target'}</li>}
      {could.length > 0 && <li className="rg-joins">{could.map((id) => { const n = cast.by.find((b) => b.unit === id)?.amount; return <button key={id} type="button" className="rg-join" aria-pressed={!held.includes(id)} aria-label={`${nameOf(id)} ${held.includes(id) ? 'holds her Charge' : `joins, ${n} more`}`} onClick={() => onHold(id)}><Face id={id} /><span>{held.includes(id) ? 'holds' : `joins −${n}`}</span></button> })}</li>}
      {!cast.answer && !fixed && !cast.kneels && !target.held && !cast.covers && <li data-tone="soft">{cast.breaks.length && target.charge ? 'Her Charge spills: no answer' : cast.from === 'back' ? 'No answer from behind' : 'No Charge, no answer'}</li>}
      {cast.cancels && <li data-tone="break">The cannon stops</li>}
    </ul>
  </section>
}

export function Radio({ line }: { line: Line | null }) {
  return <div className="rg-radio" aria-live="polite">{line && <p key={line.says}><Face id={line.who} /><span><b>{nameOf(line.who)}</b>{line.says}</span></p>}</div>
}

/** Opening a Collar: what it takes, and what she is to you afterwards. */
export function Opening({ whom, charge }: { whom: string; charge: number }) {
  return <section className="rg-preview" data-wins aria-label="What this does">
    <header>Right behind her</header>
    <div className="rg-opening"><Face id={whom} /><i /></div>
    <ul><li data-tone="break">Her Collar opens</li><li><Pips n={charge} spend={OPEN_COST} /></li><li data-tone="soft">Then she’s yours to walk out, and they’ll all want her back</li></ul>
  </section>
}
