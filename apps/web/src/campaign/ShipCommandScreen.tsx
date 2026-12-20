import { cyberBaseActor } from '@cyber/domain'
import { CyberBaseBust } from '../content/base-art'
import {
  COMMAND_HULL, COMMAND_ORDERS, COMMAND_SHIELD, COMMAND_STATIONS, MAX_DRILLS, STARTER_CUTTER, commandActionError, commandFacts, commandTurn, resolvedCommand, resumeCommand,
  type CampaignSupply, type CampaignReleaseFile, type CommandAction, type CommandEncounter, type CommandInput, type CommandState, type CommandStation, type Mission, type Save,
} from '@cyber/domain'
import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { finishMission, toDeploy } from '../mission/director'
import { updateSave, useGame } from '../save/game'
import { closeCampaignBriefing } from './sortie'
import { assignOfficer, canLaunch, drillOfficer, issueCommand, launchCommand, missionOfficer, settleCommand } from './command'
import { missionAshore } from './call-up'
import { campaignImage, type LoadedCampaign } from './load'
import { CampaignScene } from './CampaignScene'
import { CommandCinematic } from './CommandCinematic'
import { acknowledgeEnemySignal, commandContextScene, freezeCommandCast, pendingEnemySignal, replayCommandCinema, retryCommand, savedCommandEvent } from './cinematics'
import { finaleBridgeAllies, finaleRun, retryCampaignAttempt, withdrawCampaignAttempt } from './cy90'
import { nameOf } from '../story/runner'
import { campaignCargoShortfall, expeditionOfficer, expeditionStations, setExpeditionOfficer } from './expedition'
import { campaignCommandFront, tuneCampaignCommand } from './command-tuning'
import { forecastStation } from './station-forecast'
import { CampaignThumbnail } from './CampaignThumbnail'
import type { CombatReadiness } from './navigation'
import { BattleHelp } from '../battle/BattleHelp'
import { battleHelp, orderTopics } from '../battle/help'
import { campaignDebrief, DebriefProgress, SortieFacts, SortieHeader } from './SortiePanels'
import { CutterVisual } from './VesselVisuals'

const button = 'min-h-11 rounded-lg bg-white/10 px-3 text-sm font-semibold text-white disabled:opacity-50'
const primary = 'min-h-11 rounded-lg bg-[#2ee6ff] px-3 text-sm font-bold text-[#0b0d17] disabled:opacity-50'
const insets = { margin: 'var(--inset-top) var(--inset-right) var(--inset-bottom) var(--inset-left)' }
const stations = { pilot: 'Pilot', shields: 'Shields', gunnery: 'Gunnery', engineering: 'Engineering' }
const orders = { evade: 'Evade', brace: 'Brace shields', fire: 'Fire guns', intercept: 'Intercept', strike: 'Fighter strike', reroute: 'Reroute power' }
const powerLabels = { shields: 'Shields', guns: 'Guns', fighters: 'Fighters' }

export default function ShipCommandScreen({ save, mission, encounter, supply, names, backdrop, objectiveArt, objectiveLabel, ashore, homeDefense, finale, emitterRoute, qualifications, portraits, requiredLead, loaded, readiness, backToRoute, cargo: openCargo }: {
  loaded: LoadedCampaign
  save: Save; mission: Mission; encounter: CommandEncounter; supply: CampaignSupply; names: ReadonlyMap<number, string>; backdrop?: CampaignReleaseFile
  objectiveArt?: CampaignReleaseFile; objectiveLabel?: string
  ashore: ReadonlySet<number>; homeDefense?: { name: string; relay: number }
  finale?: { allies: number; preparation: { alloy: number; integrity: number }; contributions?: string[] }
  requiredLead?: number
  qualifications?: ReadonlyMap<number, CommandStation>
  portraits?: ReadonlyMap<number | string, CampaignReleaseFile>
  emitterRoute?: string
  readiness?: CombatReadiness
  backToRoute: () => void
  cargo: () => void
}) {
  const [background, setBackground] = useState<string | null>(null)
  const [reinforce, setReinforce] = useState(false)
  const [action, setAction] = useState<CommandAction>({ order: 'fire', shields: 1, guns: 1, fighters: 1 })
  const [context, setContext] = useState<string | null>(null)
  const reports = loaded.book.fourActFinale?.reports.get(mission.id)
  const withdrawn = save.finaleProgress?.withdrawn === mission.id
  const [showRetry, setShowRetry] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [signalError, setSignalError] = useState<string | null>(null)
  useEffect(() => {
    setBackground(null)
    if (!backdrop) return
    let live = true
    let image: string | undefined
    void campaignImage(backdrop).then((url) => {
      if (!live) { URL.revokeObjectURL(url); return }
      image = url
      setBackground(url)
    }, () => { if (live) setBackground(null) })
    return () => { live = false; if (image) URL.revokeObjectURL(image) }
  }, [backdrop])
  const state = save.mission
  if (!state) return null
  const expedition = save.expedition
  const finaleBridge = readiness?.act === 4
  const clearedAllies = (current: Save) => finaleBridge ? finaleBridgeAllies(current, loaded.book) : undefined
  const currentAllies = clearedAllies(save)
  const fourAct = loaded.book.fourAct
  const prepared = fourAct ? tuneCampaignCommand(encounter, campaignCommandFront(loaded.book, save, encounter.id)) : encounter
  const cargo = expedition ? { ...supply, fuel: expedition.fuel, provisions: expedition.provisions } : supply
  const station = loaded.book.stationStory
  const rationShort = state.step === 'deploy' && station && !expedition && canLaunch(cargo, prepared)
    ? [...forecastStation({ ...save, mission: null, campaignSupply: { ...cargo, provisions: cargo.provisions - prepared.cost.provisions } },
      loaded.book, station.commandWatches?.get(encounter.id) ?? 1).dawns.values()].find(row => row.cutterShort)?.cutterShort
    : undefined
  const run = state.battle ? resumeCommand(state.battle.input, state.battle.actions) : null
  const assigned = expedition ?? (finale ? finaleRun(save, loaded.book) : undefined)
  const namedCutter = assigned && loaded.book.fourAct?.duos.get(assigned.duo)?.expedition?.route?.name
  const vessel = run?.input.vessel ?? (fourAct ? {
    id: assigned?.ship ?? STARTER_CUTTER.id,
    name: namedCutter ?? assigned?.ship ?? STARTER_CUTTER.name,
    integrity: Math.max(1, assigned ? assigned.integrity ?? save.fleet?.[assigned.duo]?.integrity ?? save.fleet?.[assigned.duo]?.run?.integrity
      ?? COMMAND_HULL : save.station?.integrity ?? COMMAND_HULL),
  } : undefined)
  const assault = run ? run.input.version !== 1 : !!encounter.assault
  const preparation = reinforce ? finale?.preparation : undefined
  const contextButtons = (['alarm', 'preparation', 'victory', 'withdrawal', 'retry', 'disabled'] as const).flatMap(kind => {
    if (reports && (kind === 'withdrawal' || kind === 'retry')) return []
    const scene = commandContextScene(save, loaded.book, kind)
    return scene ? [<button key={kind} type="button" className={button} onClick={() => setContext(scene)}>{kind === 'alarm' ? 'Initial alarm' : kind === 'preparation' ? 'Mission context' : kind === 'retry' ? 'Retry briefing' : kind === 'disabled' ? 'Emitter report' : 'Crew report'}</button>] : []
  })
  const heading = loaded.book.quests.find(quest => quest.encounter === encounter.id)?.title
    ?? (assault ? finale ? 'Gate approach' : 'Station approach' : homeDefense ? 'Defend ' + homeDefense.name : 'Convoy defense')
  const signal = pendingEnemySignal(save, loaded.book)
  if (signal && signalError) return <main className="absolute inset-0 bg-[#0b1020] p-4 text-white" style={insets}>
    <p role="alert">{signalError}</p>
    <button type="button" className={button} onClick={() => setSignalError(null)}>Retry enemy channel</button>
  </main>
  if (signal) return <CampaignScene key={loaded.release.release + ':' + signal.scene} loaded={loaded} sceneId={signal.scene} heading={{ title: heading, chapter: 'Ship combat' }} squad={state.squad}
    finish={() => void updateSave(s => acknowledgeEnemySignal(s, loaded.book, encounter.id, signal)).catch(() => setSignalError('Could not save the enemy transmission.'))}
    fail={setSignalError} />
  if (context && loaded.book.scenes.has(context)) return <CampaignScene key={loaded.release.release + ':' + context} loaded={loaded} sceneId={context} heading={{ title: heading, chapter: 'Ship combat' }} squad={state.squad}
    finish={() => setContext(null)} fail={message => { setError(message); setContext(null) }} onExit={() => setContext(null)} exitLabel="Back to bridge" />
  const shortage = campaignCargoShortfall(cargo, prepared.cost)
  const missingLead = requiredLead !== undefined && (!names.has(requiredLead) || state.squad[0] !== requiredLead)
  const watches = station ? station.commandWatches?.get(encounter.id) ?? 1 : 0
  const objective = run?.input.presentation?.objective ?? objectiveLabel ?? (assault ? 'Boarding shuttle' : homeDefense ? 'Relay' : 'Transport')
  const briefingGoal = prepared.assault?.emitterRequired ? 'Disable the emitter and defeat the patrol. Keep the shuttle afloat.'
    : assault ? 'Defeat the patrol before the final wave. Protect the boarding shuttle.'
      : 'Protect the ' + objective.toLowerCase() + ' through the last wave, or defeat the raider.'
  const outcome = assault ? state.won ? 'Approach secured' : 'Approach withdrawn'
    : homeDefense ? state.won ? 'Relay secured' : 'Defense lost' : state.won ? 'Convoy secured' : 'Defense lost'
  const progression = loaded.book.fourAct ? { requiredLead, book: loaded.book, act: readiness?.act } : undefined
  const settled = state.step === 'results' && state.won && !save.commandCinema.pending ? settleCommand(save, encounter.id, progression) : undefined
  const debrief = settled && settled !== save ? campaignDebrief(loaded.book, save, settled, encounter.id) : undefined
  const lastEvent = run?.state.last ? savedCommandEvent(save, run.state.turn) : undefined
  const board = run ? <CommandBoard encounter={encounter} relay={!!homeDefense} {...run}
    actions={state.battle!.actions as CommandAction[]} portraits={portraits} loaded={loaded} cinema={save.commandCinema} action={action} setAction={setAction}
    objectiveArt={objectiveArt} objectiveLabel={objectiveLabel} finished={state.step === 'results'} allowAllySplash={!!expedition || finaleBridge} /> : null
  const preparing = state.step === 'briefing' || state.step === 'deploy'
  function leaveBriefing(destination?: () => void) {
    void updateSave(s => closeCampaignBriefing(s, encounter.id)).then(() => {
      if (!useGame.getState().save?.mission) destination?.()
    }, () => setError('Could not leave the briefing. Try again.'))
  }
  const launchPlan = <section className="sortie-card" aria-label="Launch plan">
    <div className="sortie-card-heading"><h2>{vessel?.name ?? 'Cutter'}{expedition ? ' · 10 aboard' : ''}</h2><BattleHelp topic="supplies" /></div>
    <SortieFacts label="Departure budget" rows={[
      ['Fuel', prepared.cost.fuel + ' of ' + cargo.fuel + ' aboard'],
      ['Provisions', prepared.cost.provisions + ' of ' + cargo.provisions + ' aboard'],
      ['Hull', (vessel?.integrity ?? COMMAND_HULL) + '/' + COMMAND_HULL],
      ['Threats', prepared.threats.length + ' waves'],
      ...(station ? [['Debrief', watches + (watches === 1 ? ' watch' : ' watches')] as const] : []),
    ]} />
    {shortage ? <p className="text-amber-200">Load {shortage} before departure.{expedition && ' Return to the launch berth to resupply.'}</p>
      : <p>After launch · {cargo.fuel - prepared.cost.fuel} fuel · {cargo.provisions - prepared.cost.provisions} provisions</p>}
    {!!rationShort && <p className="text-amber-200">After launch · Cutter short {rationShort} provisions at dawn</p>}
  </section>
  return <main className="sortie-shell bg-cover bg-center" data-ship-phase={state.step}
    style={{ ...insets, ...(background ? { backgroundImage: `linear-gradient(#080d1af0, #080d1ade), url(${background})` } : {}) }}>
    <div className="sortie-frame">
      <SortieHeader mode="Ship combat" phase={state.step === 'briefing' ? 'Briefing' : state.step === 'deploy' ? 'Deployment' : state.step === 'results' ? 'Debrief' : 'In battle'}
        title={state.step === 'results' ? outcome : heading}
        objective={state.step === 'results' ? heading : state.step !== 'battle' ? briefingGoal : vessel?.name}>
        {vessel && state.step !== 'battle' && <CutterVisual id={vessel.id} name={vessel.name} integrity={run?.state.hull ?? vessel.integrity}
          reinforced={assigned?.reinforced ?? (assigned && save.fleet?.[assigned.duo]?.reinforced)}
          state={run ? 'underway' : 'berthed'} compact />}
      </SortieHeader>
      {error && <p role="alert">{error}</p>}
      {state.step === 'briefing' && <>
        <div className="sortie-grid">
          <section className="sortie-card" aria-label="Mission briefing"><p>{mission.brief}</p></section>
          {launchPlan}
        </div>
        <div className="sortie-footer"><button type="button" className={primary} onClick={() => void updateSave(toDeploy)}>Prepare ship</button><BattleHelp /></div>
      </>}
      {state.step === 'deploy' && <>
        <div className="sortie-grid ship-deployment-grid">
        <section className="sortie-card" aria-label="Bridge stations">
          <div className="sortie-card-heading"><h2>Bridge stations</h2><BattleHelp topic="bridge" /></div>
        {expedition && <div className="command-stations" aria-label="Expedition bridge stations">
          {COMMAND_STATIONS.map(station => <label key={station} className="command-station">{stations[station]}
            <select aria-label={stations[station]} className="min-h-11 rounded-lg bg-[#182238] px-2 text-sm" value={expeditionStations(expedition)[station]}
              onChange={event => { const member = Number(event.currentTarget.value); void updateSave(s => setExpeditionOfficer(s, station, member)) }}>
              {expedition.members.map((member, i) => <option key={i} value={i}>{nameOf(loaded.book.story, member.role === 'uma' ? member.outfit : member.heroine)}</option>)}
            </select><span className="command-drill-value">Drill {expeditionOfficer(expedition, station).drills}</span>
          </label>)}
          {expedition.reinforced && <p className="text-sm text-cyan-200">Escort refit · +1 integrity</p>}
        </div>}
        {!expedition && <div className="command-stations">
          {COMMAND_STATIONS.map((station) => {
            const officer = missionOfficer(save, station)
            const assigned = officer && names.has(officer.outfit) ? officer : undefined
            const canDrill = assigned && !currentAllies?.has(assigned.outfit) && assigned.drills < MAX_DRILLS && assigned.trainedDay !== save.campaignDay.day
            return <div key={station} className="command-station">
              <label>{stations[station]}
                <select aria-label={stations[station]} className="min-h-11 rounded-lg bg-[#182238] px-2 text-sm" value={assigned?.outfit ?? ''}
                  onChange={(event) => { const value = event.currentTarget.value; void updateSave((s) => assignOfficer(s, station, value ? Number(value) : null, missionAshore(loaded.book, s), clearedAllies(s))) }}>
                  <option value="">Watch officer</option>
                  {[...names].map(([id, name]) => <option key={id} value={id}>{name}{qualifications?.get(id) === station ? ' · Qualified' : ''}</option>)}
                </select>
              </label>
              <p className="command-drill-value">Drill {assigned ? Math.min(MAX_DRILLS, assigned.drills + Number(qualifications?.get(assigned.outfit) === station)) : 0}</p>
              {assigned && !state.callUp && <button type="button" className={`${button} mt-2`} disabled={!canDrill} onClick={() => void updateSave((s) => drillOfficer(s, station, ashore))}>
                Drill {stations[station].toLowerCase()} · {assigned.drills}/{MAX_DRILLS}
              </button>}
            </div>
          })}
        </div>}
        </section>
        {launchPlan}
        </div>
        {readiness && <div className="flex items-center text-sm">Recommended Lv {readiness.minimum}–{readiness.maximum}
          {!!readiness.bridge && ` · Bridge drills ${readiness.bridge}+`}<BattleHelp topic="readiness" /></div>}
        <details className="text-sm"><summary className="min-h-11 cursor-pointer py-2">Threat forecast · {prepared.threats.length} waves</summary>
          <ol className="list-decimal space-y-1 pl-5">{prepared.threats.map((wave, i) => <li key={i}>{wave.section === 'fore' ? 'Fore' : 'Aft'} · {wave.power} incoming power · {wave.fighters} fighters</li>)}</ol>
        </details>
        {!!homeDefense?.relay && <p className="text-sm text-cyan-200">Local shield bank · +{homeDefense.relay} relay integrity</p>}
        {!!finale?.allies && <p className="text-sm text-cyan-200">Homeworld escort · +{finale.allies} shuttle integrity</p>}
        {!!finale?.contributions?.length && <details className="text-sm"><summary className="min-h-11 cursor-pointer py-2">Fleet contributions · {finale.contributions.length}</summary>
          <ul className="space-y-1">{finale.contributions.map((entry) => <li key={entry}>{entry}</li>)}</ul>
        </details>}
        {finale && <button type="button" className={button} aria-pressed={reinforce}
          disabled={!reinforce && save.wallet.alloy < finale.preparation.alloy} onClick={() => setReinforce(!reinforce)}>
          Reinforce shuttle · {finale.preparation.alloy} alloy · +{finale.preparation.integrity} integrity
        </button>}
        {missingLead && <p className="text-amber-200">Muster the required mission lead before launch.</p>}
        <div className="sortie-footer">
        <button type="button" className={primary} disabled={!!shortage || missingLead || save.wallet.alloy < (preparation?.alloy ?? 0)}
          onClick={() => void updateSave(s => {
            const allies = clearedAllies(s)
            const voyage = s.expedition
            const objective = objectiveLabel ?? (encounter.assault ? 'Boarding shuttle' : homeDefense ? 'Relay integrity' : 'Transport')
            const cast = voyage ? (() => {
              const present = voyage.members.map(member => {
                const speaker = member.role === 'uma' ? member.outfit : member.heroine
                return { speaker, name: nameOf(loaded.book.story, speaker) }
              })
              const crew = Object.fromEntries(COMMAND_STATIONS.map(station => [station, present[expeditionStations(voyage)[station]]]))
              return { present, crew, objective: objectiveLabel ?? 'Expedition escort' }
            })() : freezeCommandCast(s, loaded.book, encounter.id, objective, allies)
            return launchCommand(s, s.campaignSupply ?? supply, prepared, {
              ashore: missionAshore(loaded.book, s), relay: homeDefense?.relay ?? finale?.allies ?? 0, preparation,
              qualifications, requiredLead, vessel, clearedAllies: allies, contributions: finale?.contributions, cast,
            })
          })}>
          Launch · {encounter.cost.fuel} fuel · {encounter.cost.provisions} provisions
        </button></div>
      </>}
      {state.step === 'battle' && (board ?? <p role="alert">The saved battle can’t resume.</p>)}
      {state.step === 'results' && (save.commandCinema.pending ? board : <>
        {run && <section className="sortie-card" aria-label="Battle outcome">
          <h2>Battle outcome</h2>
          <SortieFacts label="Final readings" rows={[
            ['Hull', run.state.hull + '/' + COMMAND_HULL], [objective, run.state.transport + '/' + run.input.transport],
            ['Waves resolved', run.state.turn + '/' + run.input.threats.length], ['Enemy hull', run.state.enemy + '/' + run.input.enemy],
          ]} />
          {lastEvent && <p>{commandFacts(lastEvent)}</p>}
          {run.state.emitter === 0 && <p>Emitter disabled{state.won && emitterRoute && ' · ' + emitterRoute}</p>}
        </section>}
        <DebriefProgress review={debrief} />
        <section className="sortie-card" aria-label="After the battle">
          <h2>{state.won ? 'On debrief' : 'Next decision'}</h2>
          {state.won ? <p>Record the victory{station ? ', carry forward hull damage and advance ' + watches + (watches === 1 ? ' watch' : ' watches') : ''}.</p>
            : <p>Retry this frozen attempt with the same crew and committed supplies.</p>}
        </section>
        <div className="sortie-footer">
          {state.won ? <button type="button" className={primary} onClick={() => void updateSave(s => settleCommand(s, encounter.id, progression))}>Debrief</button>
            : <button type="button" className={primary} onClick={() => {
              if (reports) { setShowRetry(true); setContext(reports.retry) }
              else void updateSave(retryCommand)
            }}>{assault ? 'Retry approach' : 'Retry defense'}</button>}
          {!state.won && reports && <button type="button" className={button}
            onClick={() => setContext(withdrawn ? reports.withdrawal : reports.failure)}>Crew report</button>}
          {showRetry && !context && <button type="button" className={primary} onClick={() => void updateSave(retryCampaignAttempt)}>Resume with the same crew</button>}
          <BattleHelp topic="results" />
        </div>
        {board && <details className="sortie-card"><summary>Battle log and readings</summary>{board}</details>}
      </>)}
      {reports && state.step === 'battle' && !save.commandCinema.pending && <button type="button" className={button}
        onClick={() => void updateSave(s => withdrawCampaignAttempt(s, encounter.id))}>Withdraw</button>}
      <div className="flex flex-wrap gap-2">{contextButtons}</div>
      {preparing && <div className="sortie-footer">
        <button type="button" className={button} onClick={() => leaveBriefing(expedition ? backToRoute : undefined)}>
          {expedition ? 'Back to expedition route' : 'Back to campaign'}
        </button>
        {!expedition && shortage && <button type="button" className={button} onClick={() => leaveBriefing(openCargo)}>Open Cargo</button>}
      </div>}
      {!preparing && !expedition && (state.step !== 'battle' || !run) && !state.won && !save.commandCinema.pending && <button type="button" className={button} onClick={() => void updateSave(finishMission)}>Return to port</button>}
    </div>
  </main>
}

function CommandBoard({ encounter, input, state, relay, actions, portraits, objectiveArt, objectiveLabel, loaded, cinema, action, setAction, allowAllySplash, finished }: {
  encounter: CommandEncounter; input: CommandInput; state: CommandState; relay: boolean; actions: readonly CommandAction[];
  loaded: LoadedCampaign; cinema: Save['commandCinema']; action: CommandAction; setAction: Dispatch<SetStateAction<CommandAction>>; portraits?: ReadonlyMap<number | string, CampaignReleaseFile>
  objectiveArt?: CampaignReleaseFile; objectiveLabel?: string; allowAllySplash: boolean; finished: boolean
}) {
  const [pending, setPending] = useState(false)
  const resolved = !!state.result || finished
  const threat = resolved ? undefined : input.threats[state.turn]
  const spent = action.shields + action.guns + action.fighters
  const problem = commandActionError(state, action, input)
  const forecast = !resolved && threat && !problem ? commandTurn(input, state, action) : undefined
  const event = state.last ? resolvedCommand(input, actions, state.turn) : null
  const officer = event?.actor
  const objective = input.presentation?.objective ?? objectiveLabel ?? (input.version !== 1 ? 'Boarding shuttle' : relay ? 'Relay integrity' : 'Transport')
  const log = actions.flatMap((_, index) => {
    const entry = resolvedCommand(input, actions, index + 1)
    return entry ? [`${entry.actor?.name ?? 'Watch officer'} · ${orders[entry.action.order]} · ${commandFacts(entry)}`] : []
  })
  return <div className="command-deck">
    <section className="sortie-card" aria-label="Tactical display">
      <div className="flex flex-wrap justify-between gap-1 text-sm font-bold">
        <span>{resolved ? `Resolved · ${state.turn} orders` : `Wave ${state.turn + 1}/${input.threats.length}`}</span><span>{resolved ? `Reactor ${state.power}` : `Reactor ${spent}/${state.power}`}</span>
      </div>
      <div className="command-threat flex items-center font-semibold">{threat ? `${threat.section === 'fore' ? 'Fore' : 'Aft'} incoming · ${threat.power} fire · ${threat.fighters} fighters` : 'Encounter resolved'} <BattleHelp topic="shipThreat" disabled={!!cinema.pending} /></div>
      {objectiveArt && <div className="flex min-h-14 items-center gap-3 rounded-lg bg-[#24314a] px-2" data-command-objective>
        <CampaignThumbnail asset={objectiveArt} className="h-14 w-24 shrink-0 object-contain" />
        <div className="min-w-0 flex-1 text-sm">
          <div className="flex flex-wrap justify-between gap-x-2 font-semibold"><span>{objective}</span><span>{state.transport}/{input.transport}</span></div>
          <progress className="block h-1.5 w-full accent-cyan-300" aria-label={objective} value={state.transport} max={input.transport} />
        </div>
      </div>}
      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-sm">
        {([
          ['Fore shield', state.shields.fore, COMMAND_SHIELD], ['Aft shield', state.shields.aft, COMMAND_SHIELD],
          ['Hull', state.hull, COMMAND_HULL],
          ...(objectiveArt ? [] : [[objective, state.transport, input.transport] as const]),
          [input.version !== 1 ? 'Patrol ship' : 'Raider', state.enemy, input.enemy],
          ...(input.version !== 1 ? [['Shield emitter', state.emitter ?? 0, input.assault.emitter] as const] : []),
        ] as const).map(([label, value, max]) => <div key={label}><span>{label} {value}/{max}</span>
          <progress className="block h-1.5 w-full accent-cyan-300" aria-label={label} value={value} max={max} /></div>)}
      </div>
      {!resolved && !cinema.pending && <div className="command-power-panel">
        <h2>Allocate power</h2>
        <div className="command-power" role="group" aria-label="Reactor allocation">
          {(['shields', 'guns', 'fighters'] as const).map(system => <div key={system}>
            <p>{powerLabels[system]} {action[system]}</p>
            <div className="command-power-controls">
              <button type="button" className={button} aria-label={'Less ' + powerLabels[system].toLowerCase()} disabled={action[system] === 0}
                onClick={() => setAction(a => ({ ...a, [system]: a[system] - 1 }))}>−</button>
              <button type="button" className={button} aria-label={'More ' + powerLabels[system].toLowerCase()} disabled={spent >= state.power}
                onClick={() => setAction(a => ({ ...a, [system]: a[system] + 1 }))}>+</button>
            </div>
          </div>)}
        </div>
      </div>}
      {state.last && <div role="status" className="text-sm" key={state.turn}>
        <CyberBaseBust file={officer ? cyberBaseActor(loaded.baseArt, 'ranked', officer.speaker)?.outfits.pilot : undefined}
          className="float-right h-16 w-14 rounded-md" fallback={<CampaignThumbnail asset={officer ? portraits?.get(officer.speaker) : undefined}
            className="float-right h-16 w-14 rounded-md object-cover object-top" />} />
        <p className="text-xs font-semibold text-cyan-200">{officer?.name ?? 'Watch officer'}</p>
        <p>{orders[state.last.order]}{event?.disabled ? ' · Emitter disabled' : state.last.emitterHit ? ' · Emitter hit' : ''}</p>
        <p className="text-white/70">{state.last.blocked} blocked · {state.last.intercepted} intercepted · {state.last.emitterHit || state.last.hit} {state.last.emitterHit ? 'emitter' : 'enemy'} damage · {state.last.hullDamage + state.last.transportDamage} friendly damage</p>
      </div>}
      {log.length > 0 && <details className="text-sm"><summary className="min-h-11 cursor-pointer py-2">Order log · {log.length}</summary>
        <ol className="list-decimal space-y-1 pl-5">{log.map((entry, index) => <li key={index}>{entry}</li>)}</ol>
      </details>}
      {input.version === 3 && input.contributions.length > 0 && <details className="text-sm"><summary className="min-h-11 cursor-pointer py-2">Fleet on station</summary>
        <ul className="space-y-1">{input.contributions.map((entry) => <li key={entry}>{entry}</li>)}</ul>
      </details>}
    </section>
    <section className="sortie-card" aria-label="Commands">
      {cinema.pending && event ? <CommandCinematic event={event} encounter={encounter.id} loaded={loaded} beat={cinema.pending.beat} fast={cinema.fast} allowAllySplash={allowAllySplash} />
        : resolved ? state.last && <button type="button" className={button} onClick={() => void updateSave(replayCommandCinema)}>Replay last order</button> : <>
        <div className="sortie-card-heading"><h2>Choose an order</h2></div>
        <div className="command-orders">
          {COMMAND_ORDERS.map(order => <button key={order} type="button" className={button + ' aria-pressed:ring-2 aria-pressed:ring-cyan-300'}
            aria-pressed={action.order === order && !action.target}
            onClick={() => setAction(a => ({ ...a, order, target: undefined }))}>{orders[order]}</button>)}
          {!!state.emitter && <button type="button" className={button + ' aria-pressed:ring-2 aria-pressed:ring-cyan-300'}
            aria-pressed={action.target === 'emitter'} onClick={() => setAction(a => ({ ...a, order: input.version === 3 ? 'strike' : 'fire', target: 'emitter' }))}>
            {input.version === 3 ? 'Fighters · emitter' : 'Target emitter'}
          </button>}
        </div>
        <div className="command-order-note"><p>{battleHelp[action.target === 'emitter' ? 'emitter' : orderTopics[action.order]][1]}</p>
          <div className="flex"><BattleHelp topic={action.target === 'emitter' ? 'emitter' : orderTopics[action.order]} /><BattleHelp topic="shipPower" /></div></div>
        {forecast && <section className="sortie-card" aria-label="Order forecast">
          <h2>Order forecast</h2>
          <SortieFacts label="Projected readings" rows={[
            ['Hull', state.hull + ' → ' + forecast.hull], [objective, state.transport + ' → ' + forecast.transport],
            ...(threat ? [[threat.section === 'fore' ? 'Fore shield' : 'Aft shield', state.shields[threat.section] + ' → ' + forecast.shields[threat.section]] as const] : []),
            ...(action.target === 'emitter' ? [['Emitter', (state.emitter ?? 0) + ' → ' + (forecast.emitter ?? 0)] as const]
              : [['Enemy hull', state.enemy + ' → ' + forecast.enemy] as const]),
          ]} />
          {forecast.result && <p>{forecast.result === 'won' ? 'Projected victory' : 'Projected defeat'}</p>}
          {forecast.power !== state.power && <p>Reactor next wave · {forecast.power}</p>}
        </section>}
        {problem && <p className="text-sm text-amber-200" role="status">{problem}</p>}
        <div className="sortie-footer">
          <button type="button" className={primary} disabled={!!problem || pending} onClick={() => {
            setPending(true)
            void updateSave(s => issueCommand(s, encounter.id, state.turn, action)).finally(() => setPending(false))
            if (action.target) setAction(a => ({ ...a, target: undefined }))
          }}>Execute order</button>
        </div>
      </>}
      {!cinema.pending && !resolved && <button type="button" className={button} aria-pressed={cinema.fast} onClick={() => void updateSave(s => ({
        ...s, commandCinema: { ...s.commandCinema, fast: !s.commandCinema.fast },
      }))}>Fast orders</button>}
    </section>
  </div>
}
