import { useMemo, useState } from 'react'
import {
  developedPort, earn, loadShipment, managementReceipt, moduleAt, MODULES_BY_ID, observeManagement, placeModule,
  requestRelief, shipmentAt, SHIP_CARGO_MAX, startSupply, STARTING_STATION_RESERVES, STATION_DELIVERY_SLOTS,
  STATION_RESERVE_MAX, storesAt, SUPPLY_KINDS, type CampaignBook, type CampaignSupply, type Save, type SupplyKind, type SupplyNetwork, type SupplyPort,
} from '@cyber/domain'
import { updateSave } from '../save/game'
import { watchLabel } from './appointments'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import { ManagementTabs } from './EngineeringPanel'
import { nextStationDawn } from './station-forecast'
import { dispatchStationDelivery, reviewStationDelivery } from './station-logistics'
import { cutterDriveBay } from './station-travel'
import { cutterRations, repairStarterCutter, starterCutterRepairCost, stationOf, stationRations, stationTransferAmount, transferStationStock } from './watch'

const sections = ['Port loading', 'Station transfer', 'Deliveries', 'Service'] as const
const cargoKinds = ['fuel', 'provisions'] as const
const label = { fuel: 'Fuel', provisions: 'Provisions', alloy: 'Alloy' }
const drive = MODULES_BY_ID.get('engines')!.levels[0]

export function CargoPanel({ save, book, network, supply, port, upkeep, watch, travel, engineering }: {
  book: CampaignBook; save: Save; network: SupplyNetwork; supply: CampaignSupply; port: SupplyPort; upkeep: number
  watch?: () => void; travel?: (port: string) => void; engineering?: () => void
}) {
  const [section, setSection] = useState<typeof sections[number]>('Port loading')
  const station = stationOf(save, book)
  const homestretch = !!book.stationStory
  const anchored = homestretch && station.anchor === port.id
  const busy = !!(save.mission || save.expedition || save.pairScene || save.campaignDay.pending)
  const reserves = station.reserves ?? STARTING_STATION_RESERVES
  const stock = storesAt(supply, port)
  const batch = book.fourAct ? 8 : undefined
  const dawn = useMemo(() => homestretch ? nextStationDawn(save, book) : undefined, [book, homestretch, save])
  const shipUpkeep = homestretch ? cutterRations(save, book) : upkeep
  const relief = requestRelief(supply, save.campaignDay.day)
  const incoming = station.deliveries ?? []

  function change(action: (current: Save, cargo: CampaignSupply) => Save) {
    void updateSave(current => {
      const cargo = current.campaignSupply ?? startSupply(network)
      if (cargo.port !== port.id || current.mission || current.expedition || current.pairScene || current.campaignDay.pending) return current
      return observeManagement(current, action(current, cargo))
    })
  }
  function load(kind: SupplyKind, capacity?: number) {
    change((current, cargo) => {
      const original = network.ports.find(row => row.id === port.id)
      if (!original) return current
      const dock = developedPort(book, current, original)
      const loaded = loadShipment(cargo, dock, kind, capacity)
      if (!loaded) return current
      const amount = kind === 'alloy' ? loaded.alloy : loaded.supply[kind] - cargo[kind]
      return managementReceipt({ ...current, campaignSupply: loaded.supply, wallet: earn(current.wallet, { alloy: loaded.alloy }) },
        { kind: 'shipment', subject: kind, destination: 'ship', amount })
    })
  }

  return <section className="management-console" aria-label="Cargo">
    <header className="management-header">
      <div><h1 className="campaign-screen-title">Cargo</h1><p className="text-sm text-slate-300">{port.name}{anchored ? ' · Docked at Homestretch' : ''}</p></div>
      <dl className="management-metrics" aria-label="Cutter cargo">
        <div><dt>Fuel</dt><dd>{supply.fuel}/{SHIP_CARGO_MAX}</dd></div>
        <div><dt>Provisions</dt><dd>{supply.provisions}/{SHIP_CARGO_MAX}</dd></div>
        <div><dt>Ship Alloy</dt><dd>{save.wallet.alloy}</dd></div>
      </dl>
    </header>
    <ManagementTabs label="Cargo areas" sections={homestretch ? sections : ['Port loading', 'Service']} active={section} select={setSection} />
    {section === 'Port loading' && <div className="cargo-workspace">
      <section className="management-detail" aria-label="Port stock">
        <div className="management-heading"><h2>Load from port</h2><span className="text-xs text-slate-300">Restocks at dawn</span></div>
        {SUPPLY_KINDS.map(kind => {
          const amount = shipmentAt(supply, port, kind, batch)
          const max = shipmentAt(supply, port, kind, SHIP_CARGO_MAX)
          const held = Math.min(stock[kind], port.reserve[kind] + port.upkeep[kind])
          const resource = label[kind].toLowerCase()
          return <div className="cargo-stock-row" key={kind}>
            <div>
              <h3 className="font-semibold">{label[kind]}</h3>
              <p>{stock[kind]} at port · {held} held for local use</p>
              {!amount && <p className="management-block">{kind !== 'alloy' && supply[kind] >= SHIP_CARGO_MAX ? 'Cutter storage full.' : 'No stock available to load.'}</p>}
              {kind === 'alloy' && amount > 0 && <p className="text-slate-300">Adds to Ship Alloy.</p>}
            </div>
            {!!amount && <div className="management-actions">
              <button type="button" className={campaignPrimary} disabled={busy} onClick={() => load(kind, batch)}>Load {amount} {resource}</button>
              {homestretch && max > amount && <button type="button" className={campaignControl} disabled={busy}
                aria-label={'Load ' + max + ' ' + resource} onClick={() => load(kind, SHIP_CARGO_MAX)}>Max · {max}</button>}
            </div>}
          </div>
        })}
      </section>
      <section className="management-detail" aria-label="Dawn supply forecast">
        <div className="management-heading"><h2>Next dawn</h2></div>
        <p>Cutter · {shipUpkeep} provisions due</p>
        {dawn && <>
          <p className={dawn.cutterShort ? 'management-block' : undefined}>{dawn.cutterShort ? 'Cutter short ' + dawn.cutterShort : dawn.cutterStock + ' provisions left aboard cutter'}</p>
          <p className={dawn.short ? 'management-block' : undefined}>Homestretch · {dawn.short ? 'Short ' + dawn.short : dawn.reserves + ' provisions in reserve'}</p>
        </>}
        {supply.shortfall > 0 && <p className="management-block">Last dawn · Cutter short {supply.shortfall}</p>}
        <div className="management-actions">
          {watch && <button type="button" className={campaignControl} disabled={busy} onClick={watch}>Advance supply watch</button>}
          {relief !== supply && <button type="button" className={campaignControl} disabled={busy} onClick={() => change((current, cargo) => {
            const next = requestRelief(cargo, current.campaignDay.day)
            return next === cargo ? current : managementReceipt({ ...current, campaignSupply: next },
              { kind: 'relief', subject: 'supplies', destination: 'ship', amount: next.fuel - cargo.fuel + next.provisions - cargo.provisions })
          })}>Request relief</button>}
        </div>
        {relief !== supply && <p>Relief adds {relief.fuel - supply.fuel} fuel and {relief.provisions - supply.provisions} provisions.</p>}
        {relief === supply && supply.reliefDay === save.campaignDay.day && <p>Relief used today.</p>}
      </section>
    </div>}
    {section === 'Station transfer' && <section className="management-detail" aria-label="Homestretch reserves">
      <div className="management-heading"><h2>Homestretch reserves</h2><span>{stationRations(save, book)} provisions due at dawn</span></div>
      {!anchored && <div className="management-actions">
        <p className="management-block">Dock at Homestretch to transfer reserves.</p>
        {travel && <button type="button" className={campaignControl} onClick={() => travel(station.anchor)}>Plot return to Homestretch</button>}
      </div>}
      {cargoKinds.map(kind => {
        const toCutter = stationTransferAmount(save, book, kind, true)
        const toStation = stationTransferAmount(save, book, kind, false)
        const resource = label[kind].toLowerCase()
        return <div className="cargo-stock-row" key={kind}>
          <div><h3 className="font-semibold">{label[kind]}</h3>
            <p>Station {reserves[kind]}/{STATION_RESERVE_MAX} · Cutter {supply[kind]}/{SHIP_CARGO_MAX}</p>
          </div>
          {anchored && <div className="management-actions">
            <button type="button" className={campaignControl} disabled={!toCutter || busy}
              onClick={() => change(current => transferStationStock(current, book, kind, true))}>
              {toCutter ? 'Transfer ' + toCutter + ' ' + resource + ' to cutter' : reserves[kind] ? 'Cutter full' : 'Station empty'}
            </button>
            <button type="button" className={campaignControl} disabled={!toStation || busy}
              onClick={() => change(current => transferStationStock(current, book, kind, false))}>
              {toStation ? 'Store ' + toStation + ' ' + resource + ' aboard station' : supply[kind] ? 'Station full' : 'Cutter empty'}
            </button>
          </div>}
        </div>
      })}
      {dawn && <p className={dawn.short ? 'management-block' : undefined}>Next dawn · {dawn.short ? 'Homestretch short ' + dawn.short : dawn.reserves + ' provisions in reserve'}</p>}
      {!!station.rationShortfall && <p className="management-block">Last dawn was short by {station.rationShortfall}. Optional fabrication and shipyard duty output is paused.</p>}
      {anchored && <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" checked={station.automaticRations !== false} disabled={busy}
          onChange={event => {
            const automaticRations = event.currentTarget.checked
            change(current => ({ ...current, station: { ...stationOf(current, book), automaticRations } }))
          }} /> Draw station rations from port surplus
      </label>}
    </section>}
    {section === 'Deliveries' && <div className="cargo-workspace">
      <section className="management-detail" aria-label="Dispatch to Homestretch">
        <div className="management-heading"><h2>Dispatch to Homestretch</h2></div>
        {cargoKinds.map(kind => {
          const { order, reason } = reviewStationDelivery(save, book, kind)
          return <div className="cargo-stock-row" key={kind}>
            <div><h3 className="font-semibold">{label[kind]}</h3><p className={order ? undefined : 'management-block'}>
              {order ? 'Arrives ' + watchLabel(order.at) : reason}
            </p></div>
            {order && <button type="button" className={campaignPrimary} disabled={busy}
              onClick={() => change(current => dispatchStationDelivery(current, book, kind))}>Send {order.amount} {kind}</button>}
          </div>
        })}
      </section>
      <section className="management-detail" aria-label="Station deliveries">
        <div className="management-heading"><h2>Incoming</h2><span>{incoming.length}/{STATION_DELIVERY_SLOTS}</span></div>
        {!incoming.length && <p>No deliveries en route.</p>}
        {incoming.map((order, index) => <p key={index}>{order.amount} {order.kind} · {network.ports.find(row => row.id === order.from)?.name}
          {' · '}{order.at <= station.absoluteWatch ? 'Waiting for storage' : watchLabel(order.at)}
        </p>)}
      </section>
    </div>}
    {section === 'Service' && <section className="management-detail" aria-label="Cutter service">
      <div className="management-heading"><h2>Cutter service</h2></div>
      {(() => {
        const repair = starterCutterRepairCost(save, book)
        const engine = moduleAt(save.ship, 'engines')
        const bay = cutterDriveBay(save)
        return <>
          {repair === undefined ? <p>No hull repairs due.</p>
            : <div className="cargo-stock-row"><div>
              <p>Repair hull · 1 watch{repair > 0 ? ' · ' + repair + ' Ship Alloy' : ' · No materials'}</p>
              {repair > save.wallet.alloy && <p className="management-block">Need {repair - save.wallet.alloy} more Ship Alloy.</p>}
            </div><button type="button" className={campaignControl} disabled={busy || repair > save.wallet.alloy}
              onClick={() => change(current => repairStarterCutter(current, book))}>Repair cutter</button></div>}
          <div className="cargo-stock-row"><div>
            <h3 className="font-semibold">Long-range drive</h3>
            <p>{engine ? engine.building ? engine.building.left + ' nights left' : 'Fitted'
              : drive.cost.credits + ' Credits · ' + drive.cost.alloy + ' Ship Alloy · ' + drive.cost.data + ' Data'}</p>
            {!engine && bay.problem && <p className="management-block">{bay.problem}</p>}
          </div>
          {engineering ? <button type="button" className={campaignControl} onClick={engineering}>Review cutter refits</button>
            : !engine && <button type="button" className={campaignControl} disabled={busy || !!bay.problem} onClick={() => change((current, cargo) => {
              const { ship, location } = cutterDriveBay(current)
              const built = location && placeModule(ship, current.wallet, 'engines', location.deck, location.slot)
              return built ? { ...current, ...built, campaignSupply: cargo } : current
            })}>Fit drive</button>}
          </div>
        </>
      })()}
    </section>}
  </section>
}
