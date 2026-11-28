import { useMemo, useState } from 'react'
import { nameOf } from '../story/runner'
import { COMMAND_HULL, STARTER_CUTTER, startSupply, type CampaignBook, type CampaignQuest, type Save } from '@cyber/domain'
import { watchLabel } from './appointments'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import { campaignCargoShortfall, expeditionForQuest, expeditionPlan } from './expedition'
import { campaignQuestAccess, combatReadiness, operationObjective, type CampaignNavigation, type OperationBrowse } from './navigation'
import { beginCampaignEncounter } from './sortie'
import { stationJourney } from './station-travel'
import { agendaBookings } from './watch-agenda'
import { stationOf } from './watch'
import { CutterVisual } from './VesselVisuals'
import { WatchReview } from './WatchReview'

const types = ['All', 'Ship', 'Ground', 'Story'] as const
const typeNames = { All: 'All operations', Ship: 'Ship combat', Ground: 'Ground tactics', Story: 'Story' }
const pageSize = 5

type LaunchRow = {
  quest: CampaignQuest
  access: ReturnType<typeof campaignQuestAccess>
  kind: Exclude<typeof types[number], 'All'>
  cost?: { fuel: number; provisions: number }
  watches: number
  noSquad: boolean
  shortage: string
}

function launchRows(book: CampaignBook, save: Save, complete: ReadonlySet<string>, navigation: CampaignNavigation, port?: string): LaunchRow[] {
  const stock = save.expedition ?? save.campaignSupply ?? (book.supply && startSupply(book.supply))
  const plan = save.expedition && expeditionPlan(save, book, complete)
  const quests = plan ? plan.remaining : book.quests
  const signOns = new Set(book.recruits?.map(row => row.signOn))
  return quests.flatMap(quest => {
    if (complete.has(quest.id) || signOns.has(quest.id)) return []
    const access = campaignQuestAccess(quest, book, save, port, complete)
    if (!access.ready && !access.travels) return []
    const id = quest.encounter
    const command = id && book.commands.get(id)
    const encounter = id ? navigation.missions.get(id) : undefined
    const departure = !id && expeditionForQuest(book, quest.id)?.expedition?.route
    const cost = command ? command.cost : departure && departure.launch === quest.id ? departure.cargo : undefined
    const kind = command ? 'Ship' : id ? 'Ground' : 'Story'
    const watches = book.stationStory ? command ? book.stationStory.commandWatches?.get(command.id) ?? 1 : id || cost ? 1 : 0 : 0
    // The real encounter planner also validates the fallback squad for shared ground operations.
    const noSquad = kind === 'Ground' && access.ready && !!encounter
      && beginCampaignEncounter(save, book, quest, encounter.chapter, encounter.mission, [], port) === save
    return [{ quest, access, cost, kind, watches, noSquad, shortage: cost && stock ? campaignCargoShortfall(stock, cost) : '' }]
  })
}

export default function BridgePanel({ book, save, port, complete, navigation, open, travel, navigate, operations, cargo, roster, calendar, recruit }: {
  book: CampaignBook; save: Save; port?: string; complete: ReadonlySet<string>; navigation: CampaignNavigation
  open: (quest: CampaignQuest) => void; travel: (port?: string, quest?: CampaignQuest) => void; navigate: () => void
  operations: (type: OperationBrowse['type'], state: OperationBrowse['state']) => void
  cargo: () => void; roster: () => void; calendar: () => void; recruit: () => void
}) {
  const [type, setType] = useState<typeof types[number]>('All')
  const [area, setArea] = useState<'Here' | 'Elsewhere'>('Here')
  const [page, setPage] = useState(0)
  const station = stationOf(save, book)
  const voyage = save.expedition
  const plan = voyage && expeditionPlan(save, book, complete)
  const vessel = plan?.route.name ?? STARTER_CUTTER.name
  const stock = voyage ?? save.campaignSupply ?? (book.supply && startSupply(book.supply))
  const dock = book.supply?.ports.find(row => row.id === port)?.name
  const rows = useMemo(() => launchRows(book, save, complete, navigation, port), [book, save, complete, navigation, port])
  const matching = rows.filter(row => type === 'All' || row.kind === type)
  const ready = matching.filter(row => row.access.ready && !row.shortage && !row.noSquad).length
  const short = matching.filter(row => row.access.ready && !!row.shortage).length
  const away = matching.filter(row => row.access.travels).length
  const selected = matching.filter(row => area === 'Here' ? row.access.ready : row.access.travels)
    .sort((a, b) => Number(!!a.shortage || a.noSquad) - Number(!!b.shortage || b.noSquad))
  const lastPage = Math.max(0, Math.ceil(selected.length / pageSize) - 1)
  const current = Math.min(page, lastPage)
  const appointments = useMemo(() => agendaBookings(save, book), [book, save])
  const later = appointments.find(row => row.row.at > station.absoluteWatch + 1 && row.state !== 'completed')

  return <section className="management-console" aria-label="Bridge command">
    <header className="management-header">
      <div><h1 className="campaign-screen-title">Bridge</h1><p className="text-sm text-slate-300">{vessel} · {voyage && !voyage.berthed
        ? 'Underway' : dock ? 'Docked at ' + dock : 'At berth'}</p></div>
      <dl className="management-metrics" aria-label="Launch stores">
        <div><dt>Fuel</dt><dd>{stock?.fuel ?? 0}</dd></div>
        <div><dt>Provisions</dt><dd>{stock?.provisions ?? 0}</dd></div>
        <div><dt>Hull</dt><dd>{(voyage ? voyage.integrity : station.integrity) ?? COMMAND_HULL}/{COMMAND_HULL}</dd></div>
      </dl>
      <CutterVisual id={voyage?.ship ?? STARTER_CUTTER.id} name={vessel} state={voyage && !voyage.berthed ? 'underway' : 'berthed'}
        integrity={voyage ? voyage.integrity : station.integrity} reinforced={voyage?.reinforced} compact />
    </header>
    <nav className="management-actions" aria-label="Bridge shortcuts">
      <button type="button" className={campaignControl} onClick={navigate}>{voyage ? 'Expedition route' : 'Plot a route'}</button>
      <button type="button" className={campaignControl} onClick={cargo}>Open Cargo</button>
      <button type="button" className={campaignControl} onClick={calendar}>Captain’s Calendar</button>
      {!!book.recruits?.length && !voyage && <button type="button" className={campaignControl} onClick={recruit}>Recruit crew</button>}
    </nav>
    <div className="bridge-workspace">
      <section className="management-detail" aria-label="Launch board">
        <div className="management-heading">
          <h2>Launch board</h2><p>{ready} ready here{short > 0 && ' · ' + short + ' need supplies'}</p>
        </div>
        <div className="bridge-filters">
          {!voyage && <div className="management-tabs">
            <button type="button" className={campaignControl} aria-pressed={area === 'Here'} onClick={() => { setArea('Here'); setPage(0) }}>Here</button>
            <button type="button" className={campaignControl} aria-pressed={area === 'Elsewhere'}
              onClick={() => { setArea('Elsewhere'); setPage(0) }}>Elsewhere · {away}</button>
          </div>}
          <label className="management-filter"><span className="sr-only">Operation type</span>
            <select aria-label="Operation type" value={type} onChange={event => { setType(event.currentTarget.value as typeof type); setPage(0) }}>
              {types.map(option => <option key={option} value={option}>{typeNames[option]}</option>)}
            </select>
          </label>
        </div>
        {voyage?.berthed && <p className="management-block">Resume the expedition from its berth to launch the next operation.</p>}
        {!selected.length && !voyage?.berthed && <p className="text-slate-300">
          {area === 'Here' ? 'No matching operations are ready here.' : 'No matching operations can be reached by travel.'}
        </p>}
        {selected.slice(current * pageSize, (current + 1) * pageSize).map(({ quest, access, kind, cost, shortage, watches, noSquad }) => {
          const readiness = combatReadiness(book, navigation, quest)
          const objective = operationObjective(book, save, quest, navigation)
          const trip = access.travels && access.destination ? stationJourney(save, book, access.destination.id) : undefined
          const overlap = access.ready ? appointments.filter(row => row.row.at >= station.absoluteWatch
            && row.row.at < station.absoluteWatch + watches && row.state !== 'completed') : []
          const actor = navigation.operationActors.get(quest.id)
          const status = access.travels ? 'Travel required' : shortage ? 'Needs supplies' : noSquad ? 'Needs crew' : 'Ready'
          return <article key={quest.id} className="management-row">
            <div className="management-heading">
              <h3>{quest.title}</h3><strong className="management-status" data-state={status === 'Ready' ? 'ready' : 'blocked'}>{status}</strong>
            </div>
            <p className="text-slate-300">{typeNames[kind]}{actor !== undefined && ' · ' + nameOf(book.story, actor)}{access.destination && ' · ' + access.destination.name}
              {cost && ' · ' + cost.fuel + ' fuel · ' + cost.provisions + ' provisions'}
              {(quest.encounter || cost) && ' · ' + watches + (watches === 1 ? ' watch' : ' watches')}
              {readiness && ' · Suggested Lv ' + readiness.minimum + '–' + readiness.maximum}</p>
            {objective && <p>{objective}</p>}
            {trip && <p>Trip · {trip.fuel} fuel · {trip.watches} {trip.watches === 1 ? 'watch' : 'watches'}</p>}
            {access.ready && shortage && <p className="management-block">Load {shortage} to launch.</p>}
            {noSquad && <p className="management-block">Muster an available ground squad.</p>}
            {overlap.length > 0 && <p className="management-block">Overlaps {overlap.map(row => row.title + ' · ' + watchLabel(row.row.at)).join(', ')}</p>}
            <div className="management-actions">
              {access.travels ? <button type="button" className={campaignControl} onClick={() => travel(access.destination?.id, quest)}>Plot route</button>
                : shortage ? <button type="button" className={campaignControl} onClick={cargo}>Load supplies</button>
                  : noSquad ? <button type="button" className={campaignControl} onClick={roster}>Open roster</button>
                    : <button type="button" className={campaignPrimary} onClick={() => open(quest)}>
                      {kind === 'Ship' ? 'Review sortie' : kind === 'Ground' ? 'Review deployment' : cost ? 'Review launch' : 'Open scene'}
                    </button>}
            </div>
          </article>
        })}
        <div className="management-actions">
          {current > 0 && <button type="button" className={campaignControl} onClick={() => setPage(current - 1)}>Previous operations</button>}
          {current < lastPage && <button type="button" className={campaignControl} onClick={() => setPage(current + 1)}>More operations</button>}
          <button type="button" className={campaignControl} onClick={() => operations(type, area === 'Here' ? 'Ready' : 'Travel')}>Browse Operations</button>
        </div>
      </section>
      <div className="min-w-0 space-y-2">
        <WatchReview book={book} save={save} calendar={calendar} />
        {later && <div className="management-note" aria-label="Upcoming booking">
          <strong>Upcoming booking</strong><p>{later.title} · {watchLabel(later.row.at)} · {later.where}</p>
        </div>}
      </div>
    </div>
  </section>
}
