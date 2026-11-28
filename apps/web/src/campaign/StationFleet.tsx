import { COMMAND_HULL, expeditionReadiness, STARTER_CUTTER, startSupply, STATION_MODULES, stationPowerShortfall, stationRoom, type CampaignBook, type CampaignQuest, type Save } from '@cyber/domain'
import { updateSave } from '../save/game'
import { nameOf } from '../story/runner'
import { watchLabel } from './appointments'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import {
  campaignCargoShortfall, commissioningBlocks, COMMISSIONING_BERTHS, COMMISSIONING_WATCHES, commissionCutter, commissioningBerthsUsed,
  expeditionLaunchPrerequisite, expeditionPlan, expeditionQuestBlock, restoreParkedCutter, TENDER_ARMOR_ALLOY,
} from './expedition'
import { questAvailable, questComplete } from './quests'
import { stationJourney } from './station-travel'
import { advanceStationWatches, repairStarterCutter, starterCutterRepairCost, stationOf } from './watch'
import { CutterVisual } from './VesselVisuals'

const hullStatus = {
  commissioning: 'Commissioning', commissioned: 'Commissioned', parked: 'Parked at launch berth', returned: 'Returned',
}

export function StationFleet({ book, save, complete, navigation, yardRoom, inspect, reviewLaunch, selection, select, browseShip, browseRequirement, openSortie, cargo, operations = false }: {
  book: CampaignBook; save: Save; complete: ReadonlySet<string>; navigation: (port?: string) => void
  yardRoom: () => void; inspect?: (ship: string) => void; reviewLaunch: (quest: string) => void
  selection?: string; select: (id: string) => void; operations?: boolean
  browseRequirement: (title: string) => void; browseShip?: () => void; openSortie?: (quest: CampaignQuest) => void; cargo?: () => void
}) {
  const station = stationOf(save, book)
  const yard = stationRoom(station, 'shipyard')
  const catalog = book.fourAct!
  const stock = save.campaignSupply ?? (book.supply && startSupply(book.supply))
  const port = book.supply?.ports.find(row => row.id === stock?.port)
  const anchored = stock?.port === station.anchor
  const inUse = commissioningBerthsUsed(save)
  const busy = !!(save.expedition || save.mission || save.campaignDay.pending || save.pairScene)
  const cutters = [...catalog.duos.values()].flatMap(duo => {
    if (!duo.expedition?.route) return []
    return [{
      duo, route: duo.expedition.route, hull: save.fleet?.[duo.id],
      progress: expeditionReadiness(catalog, duo.id, complete),
      label: duo.umas.map(actor => nameOf(book.story, actor)).join(' and '),
    }]
  })
  const selected = cutters.find(row => row.duo.id === selection)
    ?? cutters.find(row => row.duo.id === save.expedition?.duo)
    ?? cutters.find(row => row.hull && row.hull.condition !== 'returned')
    ?? cutters.find(row => row.progress?.ready) ?? cutters[0]
  const sortie = !operations && !busy && book.quests.find(quest => quest.encounter && !complete.has(quest.id)
    && book.commands.has(quest.encounter) && questAvailable(save, book, quest, stock?.port))
  const sortieCost = sortie && sortie.encounter && book.commands.get(sortie.encounter)?.cost
  const sortieShort = sortieCost && stock && campaignCargoShortfall(stock, sortieCost)
  const repair = starterCutterRepairCost(save, book)
  const powerShort = stationPowerShortfall(station, 'shipyard')
  const yardBuild = STATION_MODULES.shipyard
  function workWatch() {
    void updateSave(current => current.expedition || current.mission || current.campaignDay.pending || current.pairScene
      ? current : advanceStationWatches(current, book, 1))
  }
  return <section className={operations ? "space-y-2" : "fleet-workspace"} aria-label="Station fleet">
    {!operations && <div className="space-y-2">
      <section className="management-detail" aria-label="Shared cutter">
        <div className="management-heading">
          <div><h2>{STARTER_CUTTER.name}</h2><p>{anchored ? 'Docked at Homestretch' : port ? 'Docked at ' + port.name : 'Shared cutter'}</p></div>
          <CutterVisual id={STARTER_CUTTER.id} name={STARTER_CUTTER.name} integrity={station.integrity} state="berthed" compact />
        </div>
        <p>{stock?.fuel ?? 0} fuel · {stock?.provisions ?? 0} provisions · Hull {station.integrity ?? COMMAND_HULL}/{COMMAND_HULL}</p>
        <div className="management-actions">
          <button type="button" className={campaignPrimary} onClick={() => navigation()}>
            {save.expedition ? 'Open active voyage' : 'Plot cutter route'}
          </button>
          {!save.expedition && browseShip && <button type="button" className={campaignControl} onClick={browseShip}>Ship operations</button>}
          {!anchored && !save.expedition && <button type="button" className={campaignControl} onClick={() => navigation(station.anchor)}>Plot return to Homestretch</button>}
          {repair !== undefined && <button type="button" className={campaignControl} disabled={save.wallet.alloy < repair}
            onClick={() => void updateSave(current => repairStarterCutter(current, book))}>Repair · 1 watch{repair ? ' · ' + repair + ' Ship Alloy' : ''}</button>}
        </div>
        {sortie && sortieCost && openSortie && <div className="management-note" aria-label="Ship operation in port">
          <p>{sortie.title} · {sortieCost.fuel} fuel · {sortieCost.provisions} provisions</p>
          {sortieShort && <p className="management-block">Load {sortieShort} before launch.</p>}
          {sortieShort && cargo ? <button type="button" className={campaignControl} onClick={cargo}>Open Cargo</button>
            : <button type="button" className={campaignControl} onClick={() => openSortie(sortie)}>Review sortie</button>}
        </div>}
        {repair !== undefined && save.wallet.alloy < repair && <p className="management-block">Need {repair - save.wallet.alloy} more Ship Alloy to repair here.</p>}
        {save.expedition && <p className="text-slate-300">Park or return the expedition to use the shared cutter.</p>}
      </section>
      <section className="management-detail" aria-label="Shipyard">
        <div className="management-heading">
          <div><h2>Shipyard</h2><p>{inUse}/{COMMISSIONING_BERTHS} commissioning berths in use</p></div>
          <strong className="management-status" data-state={yard === 'active' ? 'ready' : 'blocked'}>
            {yard === 'active' ? 'Operational' : yard === 'off' ? 'Power paused' : yard === 'building' ? 'Under construction' : 'Unbuilt'}
          </strong>
        </div>
        {yard === 'empty' && <p>{yardBuild.cost} Ship Alloy · {yardBuild.watches} watches · {yardBuild.draw} power</p>}
        {yard === 'building' && <p>Completes {watchLabel(station.absoluteWatch + (station.rooms.shipyard ?? 0))}</p>}
        {yard === 'off' && <p className="management-block">{powerShort ? 'Free ' + powerShort + ' more power or expand the Reactor Bank.' : 'Restore power in Shipyard controls.'}</p>}
        <div className="management-actions">
          {!save.expedition && <button type="button" className={campaignControl} onClick={yardRoom}>
            {yard === 'empty' ? 'Review Shipyard build' : 'Shipyard controls'}
          </button>}
          {!busy && (inUse > 0 && yard === 'active' || yard === 'building') &&
            <button type="button" className={campaignControl} onClick={workWatch}>Advance watch</button>}
        </div>
      </section>
    </div>}
    {selected && (() => {
      const { duo, route, hull, progress } = selected
      const origin = book.quests.find(row => row.id === route.launch)?.port
      const berth = book.supply?.ports.find(row => row.id === origin)
      const journey = origin && stationJourney(save, book, origin)
      const active = save.expedition?.duo === duo.id ? save.expedition : undefined
      const voyage = active ?? hull?.run
      const plan = active && expeditionPlan(save, book, complete)
      const readyHere = origin === stock?.port
      const restorable = hull?.condition === 'parked' && restoreParkedCutter(save, book, duo.id) !== save
      const blocks = !hull ? commissioningBlocks(save, book, duo, complete) : []
      const prerequisite = !active && hull?.condition !== 'returned' ? expeditionLaunchPrerequisite(book, route.launch, complete) : undefined
      const launchBlock = !active && hull?.condition === 'commissioned'
        ? expeditionQuestBlock(save, book, route.launch, duo, quest => complete.has(quest.id)) : null
      const status = active ? active.berthed ? 'At launch berth' : 'Underway' : hull ? hullStatus[hull.condition]
        : blocks.length ? 'Commissioning locked' : 'Ready to commission'
      const short = Math.max(0, TENDER_ARMOR_ALLOY - save.wallet.alloy)
      function commission(reinforced: boolean) {
        void updateSave(current => commissionCutter(current, book, duo,
          new Set(book.quests.filter(quest => questComplete(current, quest, book)).map(quest => quest.id)), reinforced))
      }
      return <section className="management-detail" aria-label="Expedition cutters">
        <div className="management-heading">
          <h2>Expedition cutters</h2>
          <span>{cutters.filter(row => row.hull && row.hull.condition !== 'commissioning').length}/{cutters.length} commissioned</span>
        </div>
        {operations && <div className="management-actions">
          <p className="self-center">Shipyard · {yard === 'active' ? 'Operational' : yard === 'off' ? 'Power paused' : yard === 'building' ? 'Building' : 'Unbuilt'} · {inUse}/{COMMISSIONING_BERTHS} berths</p>
          {!save.expedition && <button type="button" className={campaignControl} onClick={yardRoom}>Shipyard controls</button>}
          {!busy && yard === 'active' && inUse > 0 && <button type="button" className={campaignControl} onClick={workWatch}>Advance watch</button>}
        </div>}
        <label className="management-filter">Expedition formation
          <select value={duo.id} onChange={event => select(event.currentTarget.value)}>
            {cutters.map(entry => <option key={entry.duo.id} value={entry.duo.id}>
              {entry.label}{entry.duo.id === save.expedition?.duo ? ' · Active' : entry.hull ? ' · ' + hullStatus[entry.hull.condition]
                : entry.progress?.ready ? ' · Crew ready' : ''}
            </option>)}
          </select>
        </label>
        <article className="management-row">
          <div className="management-heading">
            <div><h3>{route.name}</h3><p>{selected.label}</p></div>
            <strong className="management-status" data-state={blocks.length || launchBlock || prerequisite ? 'blocked' : 'ready'}>{status}</strong>
          </div>
          {hull && <div className="management-heading">
            <CutterVisual id={hull.ship} name={route.name} integrity={voyage?.integrity ?? hull.integrity} reinforced={voyage?.reinforced ?? hull.reinforced}
              state={active && !active.berthed ? 'underway' : hull.condition === 'commissioning' ? 'commissioning' : 'berthed'} compact />
            {voyage ? <p>{voyage.fuel} fuel · {voyage.provisions} provisions · Hull {voyage.integrity ?? COMMAND_HULL}/{COMMAND_HULL}</p>
              : hull.reinforced && <p>Reinforced escort</p>}
          </div>}
          {berth && hull?.condition !== 'returned' && !active && <p>Launch berth · {berth.name}
            {journey && journey.watches > 0 && ' · ' + journey.fuel + ' fuel · ' + journey.watches + (journey.watches === 1 ? ' watch away' : ' watches away')}
            {!journey && ' · Route locked'}</p>}
          {!hull && <>
            <p>{progress?.capitals ?? 0}/5 capitals liberated · {progress?.returned ?? 0}/6 Lieutenants returned · {progress?.cleared ?? 0}/2 Generals cleared</p>
            {blocks.length > 0 && <ul className="management-block">{blocks.map(block => <li key={block}>{block}</li>)}</ul>}
            <div className="management-card-grid">
              <div className="management-note">
                <p>{COMMISSIONING_WATCHES} watches · No materials</p>
                <button type="button" className={campaignPrimary} disabled={!!blocks.length}
                  onClick={() => commission(false)}>Commission standard</button>
              </div>
              <div className="management-note">
                <p>{COMMISSIONING_WATCHES} watches · {TENDER_ARMOR_ALLOY} Ship Alloy · +1 integrity escort refit</p>
                {!!short && <p className="management-block">Need {short} more Ship Alloy.</p>}
                <button type="button" className={campaignControl} disabled={!!blocks.length || !!short}
                  onClick={() => commission(true)}>Commission reinforced</button>
              </div>
            </div>
          </>}
          {hull?.condition === 'commissioning' && <p>{yard === 'active'
            ? 'Ready ' + watchLabel(station.absoluteWatch + (hull.watches ?? 0)) : 'Restore Shipyard power to resume work.'}</p>}
          {plan?.remaining[0] && <p>Next · {plan.remaining[0].title}</p>}
          {!active && hull?.condition === 'commissioned' && <p>Load to depart · {route.cargo.fuel} fuel · {route.cargo.provisions} provisions</p>}
          {launchBlock && <p className="management-block">{launchBlock}.</p>}
          {prerequisite && <p className="management-block">Before launching · Finish {prerequisite.title}</p>}
          <div className="management-actions">
            {prerequisite && <button type="button" className={campaignControl} onClick={() => browseRequirement(prerequisite.title)}>View required operation</button>}
            {!hull && !busy && !anchored && <button type="button" className={campaignControl} onClick={() => navigation(station.anchor)}>Plot route to Homestretch</button>}
            {active && <button type="button" className={campaignPrimary} onClick={() => navigation()}>Open expedition route</button>}
            {hull?.condition === 'parked' && <button type="button" className={campaignPrimary} disabled={busy || !restorable && readyHere}
              onClick={() => restorable ? void updateSave(current => restoreParkedCutter(current, book, duo.id)).then(() => navigation()) : navigation(origin)}>
              {restorable ? 'Open parked voyage' : 'Plot course to parked cutter'}</button>}
            {!active && hull?.condition === 'commissioned' && <>
              <button type="button" className={campaignPrimary} disabled={busy} onClick={() => reviewLaunch(route.launch)}>Review launch budget</button>
              {origin && !readyHere && <button type="button" className={campaignControl} disabled={busy} onClick={() => navigation(origin)}>Plot launch berth</button>}
              {hull.ship === book.stationStory?.pilotShip && inspect &&
                <button type="button" className={campaignControl} disabled={busy} onClick={() => inspect(hull.ship)}>Inspect commissioned cutter</button>}
            </>}
          </div>
        </article>
      </section>
    })()}
  </section>
}
