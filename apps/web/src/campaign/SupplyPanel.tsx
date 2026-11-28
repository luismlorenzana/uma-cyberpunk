import {
  CAPABILITY_NAME, jumpRoute, observeManagement, shipCapabilities, startSupply,
  type CampaignBook, type CampaignSupply, type Save, type SupplyNetwork, type SupplyPort, type World,
} from '@cyber/domain'
import { updateSave } from '../save/game'
import { campaignControl } from './CampaignQuestRow'
import { CargoPanel } from './CargoPanel'
import type { LoadedCampaign } from './load'
import { flyStationJourney } from './station-travel'
import { SystemsMap } from './SystemsMap'
import { advanceStationWatches, cutterArrival } from './watch'

const button = 'min-h-11 rounded-lg px-3 text-sm font-semibold text-white'

export function SupplyPanel({
  save, network, supply, port, worlds, upkeep, book, assets, open, locate, destination, selectDestination,
  browse, recruit, projects, watch, cargo, travel, engineering, showMap = true,
}: {
  save: Save; network: SupplyNetwork; supply: CampaignSupply; port: SupplyPort; worlds: Record<string, World>; upkeep: number
  selectDestination?: (id: string) => void; browse?: (port: string) => void; recruit?: (system: string) => void; projects?: () => void
  book: CampaignBook; assets?: LoadedCampaign['assets']; open?: (quest: string) => void; locate?: () => void; destination?: string; watch?: () => void
  cargo?: () => void; travel?: (port: string) => void; engineering?: () => void; showMap?: boolean
}) {
  const panel = <CargoPanel save={save} book={book} network={network} supply={supply} port={port}
    upkeep={upkeep} watch={watch} travel={travel} engineering={engineering} />
  if (!showMap) return panel

  const drives = shipCapabilities(save.ship)
  const flags = save.story.flags
  const strategic = !!book.fourAct && !!assets
  const mapped = network.ports.every(({ id }) => worlds[id]?.x !== undefined && worlds[id]?.y !== undefined)
  function change(action: (s: Save, stock: CampaignSupply) => Save) {
    void updateSave(current => {
      const stock = current.campaignSupply ?? startSupply(network)
      if (stock.port !== port.id || current.mission || current.expedition || current.campaignDay.pending || current.pairScene) return current
      return observeManagement(current, action(current, stock))
    })
  }
  return <section className="space-y-3 rounded-xl border border-white/15 bg-white/5 p-3" aria-label="Star map and supply">
    {strategic && <SystemsMap book={book} assets={assets} save={save} stock={supply} drives={drives} open={open} locate={locate} destination={destination}
      selectDestination={selectDestination} browse={browse} recruit={recruit} projects={projects}
      travel={destination => change(current => flyStationJourney(current, book, destination, true))} />}
    {!strategic && <ul className={mapped ? 'relative aspect-[2.3] rounded-lg bg-[#080c19]' : 'grid grid-cols-2 gap-2 sm:grid-cols-3'} aria-label="Landing ports">
      {mapped && network.routes.map((route) => {
        const from = worlds[route.from]!, to = worlds[route.to]!
        const dx = to.x! - from.x!, dy = (to.y! - from.y!) / 2.3
        const locked = (route.needs && !drives.includes(route.needs)) || (route.flag && !flags.includes(route.flag))
        return <li key={`${route.from}:${route.to}`} aria-hidden="true" className={`pointer-events-none absolute origin-left border-t ${locked ? 'border-dashed border-white/35' : 'border-cyan-200/40'}`}
          style={{ left: `${from.x}%`, top: `${from.y}%`, width: `${Math.hypot(dx, dy)}%`, transform: `rotate(${Math.atan2(dy, dx)}rad)` }} />
      })}
      {network.ports.map((destination) => {
        const route = network.routes.find(({ from, to }) => (from === port.id && to === destination.id) || (to === port.id && from === destination.id))
        const jump = route && jumpRoute(supply, route, drives, flags)
        const status = destination.id === port.id ? 'Docked' : !route ? 'Via another port'
          : route.flag && !flags.includes(route.flag) ? 'Awaiting clearance' : route.needs && !drives.includes(route.needs)
          ? `Needs ${CAPABILITY_NAME[route.needs]}` : `${supply.fuel < route.fuel ? 'Needs ' : ''}${route.fuel} fuel`
        return <li key={destination.id} className={mapped ? 'absolute -translate-x-1/2 -translate-y-1/2' : ''}
          style={mapped ? { left: `${worlds[destination.id]!.x}%`, top: `${worlds[destination.id]!.y}%` } : undefined}>
          <button type="button" className={`${button} w-full bg-[#18263b] py-1 text-left ring-1 ${destination.id === port.id ? 'ring-cyan-300' : 'ring-white/15 disabled:text-white/65'}`}
            disabled={!jump || jump === supply} onClick={() => {
            if (!route) return
            change((current, stock) => {
              const next = jumpRoute(stock, route, shipCapabilities(current.ship), current.story.flags)
              if (next === stock) return current
              const moved = { ...current, campaignSupply: next }
              return book ? advanceStationWatches(cutterArrival(moved, book), book, 1) : moved
            })
          }}><span className="block">{destination.name}</span><span className="block font-normal text-white/75">{status}</span></button>
        </li>
      })}
    </ul>}
    {strategic && cargo ? <button type="button" className={campaignControl} onClick={cargo}>Open Cargo</button> : panel}
  </section>
}
