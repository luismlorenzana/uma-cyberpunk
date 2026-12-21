import { cyberBaseActor, COMMAND_ORDERS, COMMAND_STATIONS, commandActionError, editionBridgeCrew, editionBridgeHasFormation, editionSortieResult,
  type CyberBaseArt, type EditionBridgeReadiness, type CommandAction, type CommandOrder, type EditionCatalog, type EditionBridgeArtCue, type EditionBridgeStoryPhase, type CommandStation, type EditionBridgeRun, type EditionSeat, type EditionSortie, type Speaker } from '@cyber/domain'
import { useState } from 'react'
import { scenePlaceName } from '../story/ScenePlayer'
import { CyberBaseBust } from '../content/base-art'
import { useEditionBridgeArt } from './looks'

const orderLabel: Record<CommandOrder, string> = {
  evade: 'Evade', brace: 'Brace', fire: 'Fire', intercept: 'Intercept', strike: 'Strike', reroute: 'Reroute',
}
const allocations = ['shields', 'guns', 'fighters'] as const
const defaultAction: CommandAction = { order: 'intercept', shields: 1, guns: 0, fighters: 2 }

export default function EditionBridge({ run, sortie, seats, readiness, budget, pairs, choosePair,
  assign, launch, provision, commission, advance, order, retry, withdraw, settle, close, occupied, catalog, baseArt, readCue, relationshipReadiness, npcName }: {
  run: EditionBridgeRun
  sortie: EditionSortie
  seats: EditionSeat[]
  catalog: EditionCatalog
  npcName?: (speaker: Speaker) => string | undefined
  baseArt?: CyberBaseArt
  relationshipReadiness?: EditionBridgeReadiness
  readCue: (id: string, count: number) => void
  readiness: 'ready' | 'uncommissioned' | 'building'
  occupied: boolean
  budget?: { fuel: number; provisions: number; repairs: number }
  pairs: { id: string; label: string }[]
  choosePair: (pair: string) => void
  assign: (post: CommandStation, seat: string) => void
  launch: () => void
  provision: () => void
  commission: () => void
  advance: () => void
  order: (turn: number, action: CommandAction) => void
  retry: () => void
  withdraw: () => void
  settle: () => void
  close: () => void
}) {
  const [action, setAction] = useState(defaultAction)
  const input = run.input
  const state = editionSortieResult(run)
  const cue: EditionBridgeArtCue = state?.result === 'won' ? 'secured' : state?.result === 'lost' ? 'lost' :
    input && input.version !== 1 && state?.emitter === 0 && state.last?.emitterHit ? 'emitter-disabled' : state?.last?.order ?? 'entry'
  const cinematic = useEditionBridgeArt(catalog, sortie.encounter.id, cue)
  const pending: EditionBridgeStoryPhase[] = []
  if (run.dialoguePhase) pending.push(run.dialoguePhase)
  if (state && !state.turn && !run.dialoguePhase) pending.push('start')
  if (state?.emitter === 0 && state.last?.emitterHit) pending.push('emitter-disabled')
  if (state?.result) pending.push(state.result)
  const speech = pending.map(phase => sortie.dialogue?.[phase]).find(row => row && (run.dialogue?.[row.id] ?? 0) < row.lines.length)
  const line = speech?.lines[run.dialogue?.[speech.id] ?? 0]
  const cast = run.input?.presentation ?? run.withdrawnCast
  const actor = line?.station ? cast?.crew[line.station] :
    line?.speaker === 'captain' ? { name: 'Captain' } : cast?.present.find(actor => actor.speaker === line?.speaker)
  const npc = !line?.station && line?.speaker !== undefined ? npcName?.(line.speaker) : undefined
  const officer = !npc && actor && 'speaker' in actor ? seats.find(seat => seat.speaker === actor.speaker) : undefined
  const standard = officer && cyberBaseActor(baseArt, 'edition', officer.id)
  const issue = state && commandActionError(state, action, input)
  const threat = input?.threats[state?.turn ?? 0]
  const assigned = editionBridgeCrew(seats, run.crew)
  const needsSupplies = budget && !!(budget.fuel || budget.provisions || budget.repairs)
  const terminalOrder = input && input.version !== 1 && (input.version === 3 ? 'strike' : 'fire')
  return <main className="edition-panel">
    <header className="edition-header">
      <div><h1>{sortie.title}</h1><p>Protect {sortie.protectedObjective.toLowerCase()} · {sortie.encounter.assault ? 'Disable the emitter and drive off the opposition' : 'Hold through the incoming waves'}</p></div>
      <button onClick={close}>Pause bridge</button>
    </header>
    {cinematic && <img className="edition-bridge-cut" src={cinematic} alt="" data-bridge-cue={cue} />}
    {speech && line ? <section aria-label="Bridge dialogue" className="edition-housing">
      {standard && standard.board === officer?.board && <CyberBaseBust file={standard.outfits.pilot} className="size-12 rounded-md" fallback={null} />}
      <h2>{npc ?? actor?.name ?? 'Bridge log'}</h2>
      <p>{(line.station || line.speaker !== undefined) && !actor && !npc ? line.fallback : line.text}</p>
      <div className="edition-nav">
        <button className="edition-primary" onClick={() => readCue(speech.id, (run.dialogue?.[speech.id] ?? 0) + 1)}>Continue dialogue</button>
        <button onClick={() => readCue(speech.id, speech.lines.length)}>Skip dialogue</button>
      </div>
    </section> : <>
    {(relationshipReadiness?.bond || relationshipReadiness?.rest || relationshipReadiness?.morale) && <section aria-label="Relationship readiness">
      {relationshipReadiness.bond && <p>{relationshipReadiness.bond.name} · Bond support · +1 {relationshipReadiness.bond.section} shield at launch</p>}
      {relationshipReadiness.morale && <p>{relationshipReadiness.morale.name} · Morale {relationshipReadiness.morale.spent} · +{relationshipReadiness.morale.shields} {relationshipReadiness.morale.section} shield at launch</p>}
      {relationshipReadiness.rest && <p>{relationshipReadiness.rest.name} · Rested · +1 {relationshipReadiness.rest.section} shield at launch</p>}
    </section>}
    {!input && <>
      {pairs.length > 0 && <div className="edition-field"><label htmlFor="edition-bridge-pair">Cutter crew</label>
        <select id="edition-bridge-pair" value={run.pair ?? ''} onChange={event => choosePair(event.target.value)}>
          {pairs.map(pair => <option key={pair.id} value={pair.id}>{pair.label}</option>)}
        </select>
      </div>}
      <p>{sortie.encounter.cost.fuel} fuel · {sortie.encounter.cost.provisions} provisions · 1 fuel held for safe return</p>
      <section className="edition-routes" aria-label="Bridge assignments">{COMMAND_STATIONS.map(station =>
        <div className="edition-field" key={station}><label htmlFor={station}>{scenePlaceName(station)}</label>
          <select id={station} value={assigned[station]?.id ?? ''} onChange={event => assign(station, event.target.value)}>
            {seats.map(seat => <option key={seat.id} value={seat.id}>{seat.name} · {scenePlaceName(seat.job)}</option>)}
          </select>
        </div>)}</section>
      {readiness === 'uncommissioned' && <><p>Commission a cutter at the yard. The baseline hull needs two watches.</p><button onClick={commission}>Commission cutter</button></>}
      {readiness === 'building' && <><p>The yard is preparing the cutter.</p><button onClick={advance}>Advance watch</button></>}
      {needsSupplies && <><p>Need {budget.fuel} fuel, {budget.provisions} provisions and {budget.repairs} hull repair for this departure.</p><button onClick={provision}>Request berth support</button></>}
      {occupied && <p>Resume or return the active sortie before launching another.</p>}
      <button className="edition-primary" disabled={readiness !== 'ready' || occupied || needsSupplies || !editionBridgeHasFormation(sortie, seats.length)} onClick={launch}>Launch sortie</button>
    </>}
    {input && state && <>
      <div className="edition-construction-status" aria-label="Bridge status">
        <p>Hull {state.hull}</p><p>Protected craft {state.transport}</p><p>Opposition {state.enemy}</p>
        {state.emitter !== null && <p>Emitter {state.emitter}</p>}
        <p>Fore {state.shields.fore} · Aft {state.shields.aft}</p><p>Power {state.power}</p>
      </div>
      {state.last && <p role="status">Confirmed {orderLabel[state.last.order]} · {state.last.blocked} blocked · {state.last.intercepted} intercepted · {state.last.hit} opposing hull damage{state.last.emitterHit > 0 ? ` · ${state.last.emitterHit} emitter damage` : ''}</p>}
      {state.result ? <section aria-label="Bridge result">
        <h2>{state.result === 'won' ? 'Approach secured' : 'Sortie failed'}</h2>
        {state.result === 'won' ? <button className="edition-primary" onClick={settle}>Settle sortie</button> :
          <div className="edition-nav"><button onClick={retry}>Retry paid sortie</button><button onClick={withdraw}>Return to berth</button></div>}
      </section> : <>
        {threat && <p>Wave {state.turn + 1} of {input.threats.length} · {threat.section} fire {threat.power} · {threat.fighters} fighters</p>}
        <div className="edition-nav" aria-label="Bridge orders">{COMMAND_ORDERS.map(value =>
          <button aria-pressed={action.order === value} key={value} onClick={() => setAction({ ...action, order: value, target: undefined })}>{orderLabel[value]}</button>)}</div>
        <div className="edition-nav">{allocations.map(key => <div className="edition-field" key={key}>
          <label htmlFor={`bridge-${key}`}>{scenePlaceName(key)}</label>
          <select id={`bridge-${key}`} value={action[key]} onChange={event => setAction({ ...action, [key]: Number(event.target.value) })}>
            {Array.from({ length: Math.max(state.power, action[key]) + 1 }, (_, value) => <option key={value}>{value}</option>)}
          </select>
        </div>)}
          {state.emitter && terminalOrder === action.order ? <label>
            <input type="checkbox" checked={action.target === 'emitter'} onChange={event => setAction({ ...action, target: event.target.checked ? 'emitter' : undefined })} /> Target emitter
          </label> : null}
        </div>
        {issue && <p>{issue}</p>}
        <button className="edition-primary" disabled={!!issue} onClick={() => { order(state.turn, action); if (action.target) setAction({ ...action, target: undefined }) }}>Execute order</button>
      </>}
    </>}
    </>}
  </main>
}
