import { CHARGE_MAX, isGuest, MEND, OPEN_COST, RAISE_SHARE, setupOf, showing, sideOf, unitOf, upcoming, WALL_HP, type Forecast, type Job, type Option, type Part, type State } from '@cyber/rules/battle'
import { emphasis } from '@luismlorenzana/uma-engine/react'
import { useMemo, type ReactNode } from 'react'
import { faceUrl, type Cloth } from '../board/pixels'
import { useCast } from '../cast'
import type { Line } from '../staging'
import { fromName, JOB, partName } from '../words'
import { Doll } from './doll'

const faces = new WeakMap<Cloth, string>()
export function Face({ id }: { id: string }) {
  const { cloth } = useCast()(id), url = useMemo(() => { let u = faces.get(cloth); if (!u) { u = faceUrl(cloth); faces.set(cloth, u) } return u }, [cloth])
  return <img src={url} alt="" className="rg-face" draggable={false} />
}

/** Who's next, with the big attack between them. */
export function Strip({ state, length, cancelled, cards = {} }: { state: State; length: number; cancelled: boolean; cards?: Readonly<Record<string, string>> | undefined }) {
  const cast = useCast(), next = upcoming(state, length + 30), shells = (id: string) => state.mission.changes?.some((c) => c.id === id && c.shells)
  const cut = next.findIndex((n) => n.kind === 'count'), rain = next.findIndex((n) => n.kind === 'change' && shells(n.id) && n.at - state.time <= 100)
  // A big attack is always on show, even when it's further off than the strip is long, and so is what's about to land on you.
  const late = [rain, cut].filter((i) => i >= length).sort((a, b) => a - b), shown = [...next.slice(0, length - late.length), ...late.map((i) => next[i]!)]
  return <ol className="rg-strip" aria-label="Turn order">
    {shown.map((n, i) => n.kind !== 'unit'
      ? <li key={n.id} className="rg-chip" data-count={n.kind} data-shells={shells(n.id) || undefined} data-off={(cancelled && n.kind === 'count') || undefined} aria-label={cards[n.id]}>{cut >= length && n.kind === 'count' && <i className="rg-gap" />}<b>{cards[n.id]}</b></li>
      : <li key={`${n.id}${n.at}`} className="rg-chip" data-side={sideOf(state, n.id)} data-held={unitOf(state, n.id).held || undefined} data-now={i === 0 || undefined} aria-label={cast(n.id).name}><Face id={n.id} /></li>)}
  </ol>
}

/** `close` when it's nearly too late: the frame throbs, so it can be seen without being heard. */
export function Goal({ want, now, close }: { want: string; now: string; close: boolean }) { return <div className="rg-goal" data-close={close || undefined}><b>{want}</b><span>{now}</span></div> }

export function Pips({ n, coming = 0, spend = 0, of = CHARGE_MAX }: { n: number; coming?: number; spend?: number; of?: number }) {
  return <span className="rg-pips" role="img" aria-label={`${n} Charge`}>{Array.from({ length: of }, (_, i) => <i key={i} data-on={i < n || undefined} data-coming={(i >= n && i < n + coming) || undefined} data-spend={(i < n && i >= n - spend) || undefined} />)}</span>
}

/** Whoever's turn it is. */
export function Card({ state, id, holding, harm, children }: { children?: ReactNode; state: State; id: string; holding: boolean; /** What an answer to her strike would do to her: drawn on her own rig. */ harm?: Forecast['answer'] | undefined }) {
  const cast = useCast(), u = unitOf(state, id), guest = isGuest(state, id)
  return <div className="rg-card" data-hurt={!!harm || undefined}>
    <Face id={id} />
    <div><b>{cast(id).name}</b><span className="rg-charge">{guest ? 'Get her to the way out' : <>Charge <Pips n={u.charge} coming={holding ? 1 : 0} /></>}</span></div>
    <Doll mission={state.mission} id={id} hp={u.hp} small changes={harm?.parts ?? []} />
    {children}
  </div>
}

/** An answer under this, that breaks nothing, is a price worth paying more often than not. */
const LIGHT = 8
/** What the strike will do. It isn't a guess: it's the turn itself, played ahead (RG3). */
export function Preview({ state, option, cast, held, onAim, onHold }: { state: State; option: Option; cast: Forecast; held: readonly string[]; onAim: (part: Part) => void; onHold: (id: string) => void }) {
  const who = useCast(), nameOf = (id: string) => who(id).name, m = state.mission, target = unitOf(state, option.target), fixed = !!setupOf(m, option.target).fixed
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

export const Says = ({ line }: { line: string }) => <>{emphasis(line).map((run, i) => (run.lean ? <em key={i}>{run.text}</em> : run.text))}</>
export function Radio({ line }: { line: Line | null }) {
  const cast = useCast()
  return <div className="rg-radio" aria-live="polite">{line && <p key={line.says}><Face id={line.who} /><span><b>{cast(line.who).name}</b><Says line={line.says} /></span></p>}</div>
}

/** Opening a Collar: what it takes, and what she is to you afterwards. */
export function Opening({ whom, charge }: { whom: string; charge: number }) {
  return <section className="rg-preview" data-wins aria-label="What this does">
    <header>Right behind her</header>
    <div className="rg-opening"><Face id={whom} /><i /></div>
    <ul><li data-tone="break">Her Collar opens</li><li><Pips n={charge} spend={OPEN_COST} /></li><li data-tone="soft">Then she’s yours to walk out, and they’ll all want her back</li></ul>
  </section>
}

/** What her job would do, before she does it: whose part, or whoever's under it. */
export function JobPanel({ state, job, hits, onPart }: { state: State; job: Job; hits: readonly { unit: string; amount: number; kneels: boolean }[]; onPart: (part: Part) => void }) {
  const cast = useCast(), nameOf = (id: string) => cast(id).name, m = state.mission, on = 'unit' in job ? unitOf(state, job.unit) : null, most = on && setupOf(m, on.id).hp
  return <section className="rg-preview" aria-label="What this does">
    <header>{JOB[job.kind].name}{on ? ` · ${nameOf(on.id)}` : ''}</header>
    {on && job.kind === 'mend' && <Doll mission={m} id={on.id} hp={on.hp} aim={(Object.keys(on.hp) as Part[]).filter((p) => on.hp[p] < most![p])} onAim={onPart} worn={job.part} />}
    <ul>
      {on && job.kind === 'mend' && <li data-tone="break">{partName(m, on.id, job.part)} {on.hp[job.part]} → {Math.min(most![job.part], on.hp[job.part] + MEND)}</li>}
      {on && job.kind === 'mend' && on.hp[job.part] === 0 && <li>It works again</li>}
      {on && job.kind === 'raise' && <li data-tone="break">She stands, Core at {Math.ceil(most!.core * RAISE_SHARE)}</li>}
      {on && job.kind === 'jam' && <li data-tone="break">Her Charge spills: {on.charge}</li>}
      {job.kind === 'wall' && <li>Halves what crosses it, for {WALL_HP}</li>}
      {job.kind === 'shell' && !hits.length && <li data-tone="soft">Nobody’s under it</li>}
      {job.kind === 'shell' && hits.map((h) => <li key={h.unit} data-tone={sideOf(state, h.unit) === 'crew' ? 'dull' : undefined}>{nameOf(h.unit)} −{h.amount}{h.kneels ? ', and she kneels' : ''}</li>)}
    </ul>
  </section>
}
