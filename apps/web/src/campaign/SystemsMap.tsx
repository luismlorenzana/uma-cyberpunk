import { CAPABILITY_NAME, developedPort, storesAt, type CampaignBook, type CampaignSupply, type Save, type SupplyPort } from '@cyber/domain'
import { useMemo, useState } from 'react'
import { CampaignThumbnail } from './CampaignThumbnail'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import type { LoadedCampaign } from './load'
import { mapPlaceName, mapPorts, operationPlace, portActivities, portRoute } from './map-navigation'
import { questComplete } from './quests'
import { flyStationJourney } from './station-travel'
import { TravelTiming } from './TravelTiming'
import { watchLabel } from './appointments'

function linksOf(points: readonly { id: string; x?: number; y?: number }[], links: readonly { from: string; to: string; open: boolean }[]) {
  const position = new Map(points.map(point => [point.id, point]))
  return links.flatMap(({ from, to, open }) => {
    const a = position.get(from), b = position.get(to)
    if (a?.x === undefined || a.y === undefined || b?.x === undefined || b.y === undefined) return []
    const dx = b.x - a.x, dy = (b.y - a.y) / 2
    return [<span aria-hidden="true" key={from + '-' + to} className="nav-chart-link" data-open={open}
      style={{ left: a.x + '%', top: a.y + '%', width: Math.hypot(dx, dy) + '%', transform: 'rotate(' + Math.atan2(dy, dx) + 'rad)' }} />]
  })
}

export function SystemsMap({ book, assets, save, stock, drives, travel, open, locate, destination, selectDestination, browse, recruit, projects }: {
  book: CampaignBook; assets: LoadedCampaign['assets']; save: Save; stock: CampaignSupply; drives: readonly string[]
  travel: (destination: string) => void; open?: (quest: string) => void; locate?: () => void; destination?: string
  selectDestination?: (port: string) => void; browse?: (port: string) => void; recruit?: (system: string) => void; projects?: () => void
}) {
  const network = book.supply!
  const groups = useMemo(() => mapPorts(book), [book])
  const [filter, setFilter] = useState(false)
  const [localPort, setLocalPort] = useState<string>()
  const [panel, setPanel] = useState<'route' | 'landing'>('route')
  const [district, setDistrict] = useState<{ port: string; id: string }>()
  const routes = useMemo(() => new Map(network.ports.map(port => [port.id, portRoute(book, save, port, stock.port, stock.fuel, drives)])),
    [book, network, save, stock.port, stock.fuel, drives])
  const port = network.ports.find(port => port.id === (selectDestination ? destination : localPort ?? destination))
    ?? network.ports.find(port => port.id === stock.port)
  if (!port) return null
  const group = groups.find(row => row.ports.some(candidate => candidate.id === port.id))!
  const route = routes.get(port.id)!
  const label = (id: string) => network.ports.find(row => row.id === id)?.name ?? 'Landing port'
  const local = route.state === 'docked'
  const reachable = (id: string) => routes.get(id)?.state === 'open' || routes.get(id)?.state === 'docked'
  const landings = group.ports.filter(port => !filter || reachable(port.id))
  const here = (id: string) => {
    if (!reachable(id)) setFilter(false)
    setDistrict(undefined)
    setLocalPort(id)
    selectDestination?.(id)
  }
  const scene = book.art.find(row => row.scene === port.scene)?.backdrop
  const art = scene ? assets.get(scene) : undefined
  const available = portActivities(book, save, port.id)
  const stocked = storesAt(stock, developedPort(book, save, port))
  const capital = group.capital && book.quests.find(quest => quest.id === group.capital?.settlement)
  const points = network.ports.map(port => ({ id: port.id, x: book.story.worlds[port.id]?.x, y: book.story.worlds[port.id]?.y }))
  const world = book.story.worlds[port.id]
  const districts = world?.locations ?? []
  const place = district?.port === port.id ? district.id : undefined
  const nearby = place ? available.ready.filter(quest => operationPlace(book, quest) === place) : available.ready
  const forecast = route.state === 'open' ? flyStationJourney(save, book, port.id, true).campaignSupply : undefined
  const charted = points.filter(point => point.x !== undefined && point.y !== undefined)
  const frontier = new Set(groups.find(row => row.id === 'frontier')?.ports.map(row => row.id))
  const connections = network.routes.filter(row => row.from === port.id || row.to === port.id)
  return <div className="nav-workspace" aria-label="Campaign navigation map">
    <aside className="nav-browser" aria-label="Systems and landing ports">
      <div className="nav-selector">
        <label>System
          <select aria-label="System" className="campaign-field" value={group.id} onChange={event => {
            const selected = groups.find(row => row.id === event.currentTarget.value)
            const first = selected?.ports.find(row => reachable(row.id)) ?? selected?.ports[0]
            if (first) here(first.id)
          }}>{groups.map(row => <option key={row.id} value={row.id} disabled={!row.ports.length}>{row.name}</option>)}</select>
        </label>
        <button type="button" className={campaignControl} aria-pressed={filter} onClick={() => setFilter(value => !value)}>Reachable only</button>
      </div>
      <ul className="nav-port-list" aria-label="Landing ports">
        {landings.map(candidate => {
          const option = routes.get(candidate.id)!
          return <li key={candidate.id}><button type="button" className="nav-port" aria-pressed={candidate.id === port.id}
            data-port-state={option.state} onClick={() => here(candidate.id)}>
            <strong>{candidate.name}</strong><small>{option.text}</small>
          </button></li>
        })}
        {!landings.length && <li className="p-2 text-sm text-slate-300">No jumps available in this system.</li>}
      </ul>
      <div className="nav-chart" aria-label="Sector chart">
        {linksOf(points, network.routes.map(({ from, to, flag, needs }) => ({ from, to,
          open: (!flag || save.story.flags.includes(flag)) && (!needs || drives.includes(needs)) })))}
        {charted.map(point => {
          const style = { left: point.x + '%', top: point.y + '%' }
          return frontier.has(point.id) ? <span key={point.id} className="nav-chart-beacon" title={label(point.id)} style={style} />
            : <button type="button" key={point.id} aria-label={'Chart · ' + label(point.id)} aria-pressed={point.id === port.id}
              className="nav-chart-point" data-state={routes.get(point.id)?.state}
              style={style} onClick={() => here(point.id)}><span /></button>
        })}
      </div>
    </aside>
    <article className="nav-destination" aria-label="Destination review" data-nav-port={port.id}>
      <header className="nav-destination-head">
        <div><p>{group.name}</p><h3>{port.name}</h3></div>
        <span data-port-state={route.state}>{local ? 'Docked here' : route.state === 'open' ? 'Route open' : route.text}</span>
      </header>
      <div className="nav-detail-tabs" aria-label="Destination views">
        <button type="button" className={campaignControl} aria-pressed={panel === 'route'} onClick={() => setPanel('route')}>Trip plan</button>
        <button type="button" className={campaignControl} aria-pressed={panel === 'landing'} onClick={() => setPanel('landing')}>Local map</button>
      </div>
      {panel === 'route' ? <div className="nav-detail-body">
        {local ? <>
          <p className="text-sm text-slate-200">You’re docked at this port.</p>
          {locate && <button type="button" className={campaignPrimary} onClick={locate}>Inspect landing</button>}
        </> : route.journey && route.stop ? <>
          <dl className="nav-trip-totals" aria-label="Trip cost">
            <div><dt>Route fuel</dt><dd>{route.journey.fuel}</dd></div>
            <div><dt>Fuel aboard</dt><dd>{stock.fuel}</dd></div>
            <div><dt>Travel time</dt><dd>{route.journey.watches} {route.journey.watches === 1 ? 'watch' : 'watches'}</dd></div>
          </dl>
          <div className="nav-jump">
            <p className="text-sm">Next jump to <strong>{label(route.stop.port)}</strong> · {route.stop.route.fuel} fuel · 1 watch</p>
            <button type="button" className={campaignPrimary + ' disabled:opacity-50'} disabled={route.state !== 'open'}
              onClick={() => travel(port.id)}>Jump to {label(route.stop.port)}</button>
          </div>
          <TravelTiming save={save} book={book} departure={route.journey.departure} arrival={route.journey.departure + 1} destination={route.stop.port} />
          {forecast && <p className="text-sm text-slate-300">After this jump · {forecast.fuel} fuel · {forecast.provisions} provisions
            {forecast.shortfall > 0 && <span className="text-amber-200"> · Short {forecast.shortfall} provisions at dawn</span>}</p>}
          {!route.journey.affordable && route.state === 'open' && <p className="text-sm text-amber-200">Refuel en route · {route.journey.fuel - stock.fuel} more fuel needed for the full trip.</p>}
          {route.journey.watches > 1 && <details>
            <summary className="min-h-11 cursor-pointer py-2 text-sm">All stops · Final arrival {watchLabel(route.journey.arrival)} if you continue each watch</summary>
            <ol className="space-y-1 text-sm">{route.journey.stops.map(stop => <li key={stop.port}>{label(stop.port)} · {stop.route.fuel} fuel</li>)}</ol>
          </details>}
        </> : <p className="text-sm text-amber-200">{route.reason}</p>}
        <div className="nav-port-summary">
          {available.ready.length > 0 && <span>{available.ready.length} operations ready {local ? 'here' : 'on arrival'}</span>}
          {available.recruits > 0 && <span>{available.recruits} recruits</span>}
          {available.projects.length > 0 && <span>{available.projects.length} projects</span>}
          <button type="button" className={campaignControl} onClick={() => setPanel('landing')}>What’s at this port</button>
        </div>
        {connections.length > 0 && <details>
          <summary className="min-h-11 cursor-pointer py-2 text-sm">Route connections</summary>
          <ul className="space-y-1 text-sm">{connections.map(connection => {
            const next = connection.from === port.id ? connection.to : connection.from
            const restricted = connection.flag && !save.story.flags.includes(connection.flag) ? 'Clearance required'
              : connection.needs && !drives.includes(connection.needs) ? CAPABILITY_NAME[connection.needs] ?? 'Drive upgrade required' : undefined
            return <li key={next}>{label(next)} · {connection.fuel} fuel{restricted && ' · ' + restricted}</li>
          })}</ul>
        </details>}
      </div> : <div className="nav-detail-body" aria-label="Planetary map">
        {capital && <p className="text-sm text-slate-200">{questComplete(save, capital, book) ? 'Capital liberated' : 'Capital contested'}</p>}
        <div className={districts.length ? 'nav-planet-grid' : 'w-full'}>
        {districts.length > 0 && <div className="nav-world-points">
          <div className="nav-chart local-chart" aria-label="District chart">
            {linksOf(districts, districts.flatMap(row => row.links.filter(to => row.id < to).map(to => ({ from: row.id, to, open: true }))))}
            {districts.filter(row => row.x !== undefined && row.y !== undefined).map(row => <button type="button" key={row.id}
              aria-label={mapPlaceName(row.id)} className="nav-chart-point" aria-pressed={place === row.id}
              style={{ left: row.x + '%', top: row.y + '%' }} onClick={() => setDistrict({ port: port.id, id: row.id })}><span /></button>)}
          </div>
          <label className="nav-district-select">District
            <select aria-label="District" className="campaign-field" value={place ?? ''} onChange={event => setDistrict(event.currentTarget.value
              ? { port: port.id, id: event.currentTarget.value } : undefined)}>
              <option value="">All districts</option>
              {districts.map(row => <option key={row.id} value={row.id}>{mapPlaceName(row.id)}</option>)}
            </select>
          </label>
        </div>}
        <section className="nav-activity" aria-label="Destination activities">
          <h4>{local ? 'Available here' : 'Available on arrival'}</h4>
          {nearby.length > 0 ? <ul>{nearby.slice(0, 8).map(quest => <li key={quest.id}>
            <span>{quest.title}</span>{local && open && <button type="button" className={campaignControl} onClick={() => open(quest.id)}>Open</button>}
          </li>)}</ul> : <p className="text-sm text-slate-300">{place ? 'No operations are ready in this district.' : 'No operations are ready at this port.'}</p>}
          {browse && available.pending > 0 && <button type="button" className={campaignControl} onClick={() => browse(port.name)}>View port operations</button>}
          {!place && available.recruits > 0 && <p className="flex flex-wrap items-center gap-2 text-sm">
            {available.recruits} available {available.recruits === 1 ? 'recruit' : 'recruits'}
            {recruit && <button type="button" className={campaignControl} onClick={() => recruit(group.id)}>Browse recruits</button>}
          </p>}
          {!place && available.projects.length > 0 && <div className="space-y-1 text-sm">
            <h4>Local projects</h4>
            {available.projects.map(project => {
              const left = save.campaignProjects[project.id]
              return <p key={project.id}>{project.title} · {left === 0 ? 'Operating' : left === undefined
                ? project.alloy + ' Alloy · ' + project.days + (project.days === 1 ? ' day' : ' days') : left + (left === 1 ? ' day left' : ' days left')}</p>
            })}
            {local && projects && <button type="button" className={campaignControl} onClick={projects}>Manage projects</button>}
          </div>}
        </section>
        </div>
        <p className="text-sm text-slate-300">Port stock · {stocked.fuel} fuel · {stocked.provisions} provisions · {stocked.alloy} alloy</p>
        {local && locate && <button type="button" className={campaignControl} onClick={locate}>Inspect landing</button>}
        {art && <CampaignThumbnail asset={art} className="nav-landing-art" />}
      </div>}
    </article>
  </div>
}
