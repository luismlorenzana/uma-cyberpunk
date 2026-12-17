import { editionReady, EDITION_LABELS, stationDate, type EditionChapterPlan } from '@cyber/domain'
import { useState } from 'react'
import { scenePlaceName } from '../story/ScenePlayer'
import {
  departEditionVoyage, dockEditionVoyage, editionExpedition, editionPassageChapterBlock, editionRecalledSeat, editionUnderway,
  editionVoyageBlock, editionVoyageQuote, editionVoyageShortfall, requestEditionPassageRelief, returnEditionVoyage, shuttleEditionCrew,
} from './expeditions'
import { advanceEditionStation, editionCommissionReady, orderEditionCutter } from './fleet'
import type { LoadedEdition } from './load'
import { editionBerthWork, editionRepairQuote, finishEditionBerthWork, repairEditionCutter } from './ports'
import type { EditionProgress } from './progress'

export default function EditionVoyage({ loaded, progress, pair, busy, open, update, back }: {
  loaded: LoadedEdition
  progress: EditionProgress
  pair: string
  busy: boolean
  open: (plan: EditionChapterPlan, pair?: string) => void
  update: (change: (state: EditionProgress) => EditionProgress) => void
  back: () => void
}) {
  const { catalog, story } = loaded
  const [seatChoice, setSeat] = useState('')
  const route = editionExpedition(catalog, pair)
  if (!route) return <section aria-label="Cutter itinerary"><p>Expedition unavailable.</p><button onClick={back}>Back to Operations</button></section>
  const { roster, reach, end, homecoming, outbound, inbound } = route
  const voyage = progress.voyages?.[pair]
  const cutter = progress.cutters?.[pair]
  const watch = progress.engineering.absoluteWatch
  const when = (at: number) => {
    if (progress.socialWatch !== undefined) return `on Operations watch ${at + 1}`
    const date = stationDate(at)
    return `${date.month} ${date.day} · ${date.hour}`
  }
  const underway = voyage?.phase === 'outbound' || voyage?.phase === 'inbound'
  const berthed = voyage?.phase === 'berthed'
  const building = cutter && cutter.commissioned > watch
  const finished = progress.completed.includes(homecoming.id)
  const completedEnd = progress.completed.includes(end.id)
  const quote = editionVoyageQuote(progress, catalog, pair)
  const block = editionVoyageBlock(progress, catalog, pair)
  const ready = quote && !editionVoyageShortfall(progress, pair, quote.gap)
  const repairs = editionRepairQuote(progress, catalog, pair)
  const berthWork = editionBerthWork(progress, catalog, pair)
  const recalled = voyage && editionRecalledSeat(voyage, watch)
  const movingCrew = voyage?.shuttle && voyage.shuttle.at > watch
  const crew = catalog.parties.filter(party => roster.parties.includes(party.number)).flatMap(party => party.seats)
  const canHandleCrew = !Object.values(progress.runs).some(run => !!run.bridge?.input || !!run.battle?.started)
  const stage = [reach, end, homecoming].find(plan => !progress.completed.includes(plan.id))
  const stageReady = stage && editionReady(stage, catalog, progress.completed, progress.flags) && !editionPassageChapterBlock(progress, catalog, stage)
  const port = story.chapters[reach.id]?.scenes[0]?.place
  const phase = voyage?.phase === 'outbound' ? 'Outbound' : voyage?.phase === 'inbound' ? 'Returning'
    : berthed ? 'At the expedition berth' : voyage?.phase === 'home' ? 'Docked at home port' : 'At Homestretch'
  const cargo = cutter ? `Hull ${cutter.integrity}/12 · ${cutter.fuel} unreserved fuel · ${cutter.provisions} unreserved provisions` : 'Cutter uncommissioned'
  return <section aria-label="Cutter itinerary">
    <div className="edition-header">
      <div><h2>Parties {roster.parties.join(' and ')} · {scenePlaceName(reach.world)}</h2><p>{phase} · {cargo}</p></div>
      <button onClick={back}>Back to Operations</button>
    </div>
    <ol aria-label="Travel legs">
      <li>Outbound · {scenePlaceName(reach.world)}{port ? ` · ${scenePlaceName(port)}` : ''} · {outbound.fuel} fuel · {outbound.provisions} provisions · {outbound.watches} {outbound.watches === 1 ? 'watch' : 'watches'}</li>
      <li>Return · {scenePlaceName(homecoming.world)} · {inbound.fuel} fuel · {inbound.provisions} provisions · {inbound.watches} {inbound.watches === 1 ? 'watch' : 'watches'}</li>
    </ol>
    <p>{crew.length} expedition seats. The return fuel and provisions are set aside when the cutter departs.</p>
    {finished && <p>Expedition complete. The parties have returned.</p>}
    {!finished && !underway && !berthed && !completedEnd && <>
      {block && <p>{block}</p>}
      {!cutter && <button disabled={!editionCommissionReady(progress, catalog, pair)} onClick={() => update(state => orderEditionCutter(state, catalog, pair))}>Commission cutter</button>}
      {building && <p>Commissioning finishes {when(cutter.commissioned)}.</p>}
      {!block && quote && !ready && <div className="edition-nav"><p>Shortfall · {quote.gap.fuel} fuel · {quote.gap.provisions} provisions · {quote.gap.repairs} hull</p>
        <button onClick={() => update(state => requestEditionPassageRelief(state, catalog, pair))}>Reserve berth support</button></div>}
      {!block && ready && <p>Expected arrival {when(watch + outbound.watches)}.</p>}
      {!!cutter && !building && <button className="edition-primary" disabled={!!block || !ready} onClick={() => update(state => departEditionVoyage(state, catalog, pair))}>Depart for expedition</button>}
    </>}
    {underway && <div className="edition-nav">
      <p>{voyage.arrival > watch ? `Docking window ${when(voyage.arrival)}` : 'Cleared to dock.'}</p>
      <button className="edition-primary" disabled={voyage.arrival > watch} onClick={() => update(state => dockEditionVoyage(state, pair))}>
        {voyage.phase === 'outbound' ? 'Dock at expedition berth' : 'Dock at home port'}
      </button>
    </div>}
    {berthed && <div>
      <h3>Berth services</h3>
      {berthWork && <div className="edition-nav">
        <button disabled={!!berthWork.block} onClick={() => update(state => finishEditionBerthWork(state, catalog, pair))}>{berthWork.title}</button>
        <p>{berthWork.block || <>+{berthWork.materials} rig materials · 1 unreserved provision · 1 watch</>}</p>
      </div>}
      {!!repairs && (repairs.gains > 0 || repairs.emergency) && <div className="edition-nav">
        <button disabled={!!repairs.block} onClick={() => update(state => repairEditionCutter(state, catalog, pair))}>Patch hull · +{repairs.gains} · 1 provision</button>
        {repairs.emergency && <button onClick={() => update(state => repairEditionCutter(state, catalog, pair, true))}>Request emergency hull patch</button>}
        {repairs.block && <small>{repairs.block}</small>}
      </div>}
      <div className="edition-nav">
        {movingCrew ? <p>Crew shuttle arrives {when(voyage.shuttle!.at)}.</p> : recalled ?
          <button disabled={!canHandleCrew} onClick={() => update(state => shuttleEditionCrew(state, pair, recalled))}>
            Rejoin berth · {crew.find(row => row.id === recalled)?.name}
          </button> : <>
            <label className="edition-field">Recall a crew member<select value={seatChoice} onChange={event => setSeat(event.target.value)}>
              <option value="">Choose a crew member</option>
              {crew.map(member => <option value={member.id} key={member.id}>{member.name}</option>)}
            </select></label>
            <button disabled={!seatChoice || !canHandleCrew} onClick={() => update(state => shuttleEditionCrew(state, pair, seatChoice))}>Send shuttle to Homestretch</button>
          </>}
      </div>
      <p>{completedEnd ? 'Return to play the homecoming.' : 'Returning early keeps any recorded operation results.'}</p>
      {cutter && cutter.integrity < 8 && <p>A berth tug adds one watch to the return.</p>}
      <button disabled={editionUnderway(progress) || !canHandleCrew} onClick={() => update(state => returnEditionVoyage(state, pair))}>Begin reserved return</button>
    </div>}
    <div className="edition-nav">
      {(building || underway && voyage.arrival > watch || movingCrew) &&
        <button onClick={() => update(state => advanceEditionStation(state, catalog))}>Advance voyage watch</button>}
      {stage && stageReady && story.chapters[stage.id] && <button className="edition-primary" disabled={busy} onClick={() => open(stage, pair)}>{EDITION_LABELS[stage.kind]}</button>}
    </div>
  </section>
}
