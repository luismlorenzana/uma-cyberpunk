import { useMemo, useState, type ReactNode } from 'react'
import {
  buildStationRoom, cancelStationRoom, SECURE_WARD_BERTHS, stationBuildBlocks, stationPower, stationRoom,
  STATION_BUILD_SLOTS, STATION_MODULES, STATION_ROOMS, type CampaignBook, type Save, type StationModule,
} from '@cyber/domain'
import { updateSave } from '../save/game'
import { watchLabel } from './appointments'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import { stationBuildForecast } from './station-forecast'
import { advanceStationWatches, stationOf } from './watch'

export const engineeringSections = ['Construction', 'Cutter refits', 'Port projects'] as const
export type EngineeringSection = typeof engineeringSections[number]
export const hangarSections = ['Fleet', 'Workshop', 'Squads'] as const
export type HangarSection = typeof hangarSections[number]

export function ManagementTabs<T extends string>({ label, sections, active, select }: {
  label: string; sections: readonly T[]; active: T; select: (section: T) => void
}) {
  return <nav aria-label={label} className="management-tabs">
    {sections.map(section => <button key={section} type="button" className={campaignControl}
      aria-pressed={section === active} onClick={() => select(section)}>{section}</button>)}
  </nav>
}

const benefits: Partial<Record<StationModule, string>> = {
  'jump-ring': 'Moves Homestretch to Orla after Nacre’s capital settlement.',
  'secure-ward': 'Adds ' + SECURE_WARD_BERTHS + ' secure rooms for Generals in custody.',
  rehabilitation: 'Hosts General rehabilitation appointments aboard Homestretch.',
  infirmary: 'A staffed Duty watch reduces strain for a resident.',
  'reactor-bank': 'Raises station power from 4 to 10.',
  fabrication: 'Produces Ship Alloy and Data when staffed on Duty.',
  'life-support': 'Adds provisions to station reserves when staffed on Duty.',
  shipyard: 'Commissions Act III expedition cutters.',
}

const expandable = ['habitat-a', 'habitat-b', 'reactor-bank', 'fabrication', 'life-support',
  ...STATION_ROOMS.filter(room => STATION_MODULES[room].watches > 0 && STATION_MODULES[room].deck !== 'Engineering' && !STATION_MODULES[room].berths),
] as const
const busy = (save: Save) => !!(save.expedition || save.mission || save.campaignDay.pending || save.pairScene)
const watches = (count: number) => count + (count === 1 ? ' watch' : ' watches')

function roomCost(room: StationModule) {
  const { cost, watches: time, draw } = STATION_MODULES[room]
  return cost + ' Ship Alloy · ' + watches(time) + (draw ? ' · ' + draw + ' power' : '')
}

export function EngineeringPanel({ book, save, section, choose, selectedRoom, chooseRoom, duties, power, roomControls, schedule, children }: {
  book: CampaignBook; save: Save; section: EngineeringSection; choose: (section: EngineeringSection) => void
  selectedRoom: StationModule; chooseRoom: (room: StationModule) => void
  duties: () => void; power: () => void; roomControls: (room: StationModule) => void; schedule: () => void
  children?: ReactNode
}) {
  const station = stationOf(save, book)
  const energy = stationPower(station)
  const building = expandable.filter(room => stationRoom(station, room) === 'building').length
  const selected = STATION_MODULES[selectedRoom]
  const status = stationRoom(station, selectedRoom)
  const locked = busy(save)
  const blocks = status === 'empty' ? stationBuildBlocks(station, save.wallet, selectedRoom) : []
  const forecast = useMemo(() => section === 'Construction' && !locked && stationBuildForecast(save, book, selectedRoom), [save, book, selectedRoom, section, locked])
  const [filter, setFilter] = useState<'All' | 'Available' | 'Queued'>('All')
  const list = expandable.filter(room => filter === 'All' || (filter === 'Queued'
    ? stationRoom(station, room) === 'building' : !locked && stationBuildBlocks(station, save.wallet, room).length === 0))
  return <section className="management-console" aria-label="Engineering">
    <header className="management-header">
      <h1 className="campaign-screen-title">Engineering</h1>
      <dl className="management-metrics">
        <div><dt>Ship Alloy</dt><dd>{save.wallet.alloy}</dd></div>
        <div><dt>Station power</dt><dd>{energy.used}/{energy.supply}</dd></div>
        <div><dt>Build crews</dt><dd>{building}/{STATION_BUILD_SLOTS}</dd></div>
      </dl>
    </header>
    <div className="management-header">
      <ManagementTabs label="Engineering areas" sections={engineeringSections} active={section} select={choose} />
      {!save.expedition && <div className="management-actions">
        <button type="button" className={campaignControl} onClick={power}>Power allocation</button>
        <button type="button" className={campaignControl} onClick={duties}>Duty assignments</button>
      </div>}
    </div>
    {section === 'Construction' ? <div className="management-workspace">
      <section className="management-detail" aria-label="Room build review">
        <div className="management-heading">
          <div><h2>{selected.label}</h2><p>{selected.deck} deck</p></div>
          <strong className="management-status" data-state={status === 'off' || blocks.length || status === 'empty' && locked ? 'blocked' : status === 'building' ? 'neutral' : 'ready'}>
            {status === 'empty' ? blocks.length || locked ? 'Blocked' : 'Ready to build' : status === 'building' ? 'Building' : status === 'off' ? 'Power paused' : 'Operational'}
          </strong>
        </div>
        <p>{selected.berths ? 'Adds ' + selected.berths + ' permanent berths.' : benefits[selectedRoom]}</p>
        {status === 'empty' && <p className="font-semibold">{roomCost(selectedRoom)}</p>}
        {status === 'building' && <p className="font-semibold">{watches(station.rooms[selectedRoom] ?? 0)} left</p>}
        {(locked || blocks.length > 0) && status === 'empty' && <ul className="management-block">
          {locked && <li>{save.expedition ? 'Return or park the expedition to manage construction.' : 'Finish the current activity first.'}</li>}
          {blocks.map(block => <li key={block}>{block}</li>)}
        </ul>}
        <div className="management-actions">
          {status === 'empty' && <button type="button" className={campaignPrimary} disabled={locked || blocks.length > 0} onClick={() =>
            void updateSave(current => {
              const next = !busy(current) && buildStationRoom(stationOf(current, book), current.wallet, selectedRoom)
              return next ? { ...current, ...next } : current
            })}>Build {selected.label}</button>}
          {status === 'building' && <button type="button" className={campaignControl} disabled={locked} onClick={() =>
            void updateSave(current => {
              const next = !busy(current) && cancelStationRoom(stationOf(current, book), current.wallet, selectedRoom)
              return next ? { ...current, ...next } : current
            })}>Cancel · recover {Math.floor(selected.cost / 2)} Ship Alloy</button>}
          {status === 'empty' && selectedRoom === 'habitat-b' && stationRoom(station, 'habitat-a') !== 'active' &&
            <button type="button" className={campaignControl} onClick={() => chooseRoom('habitat-a')}>Review Habitat A</button>}
          {status === 'empty' && save.wallet.alloy < selected.cost && !locked &&
            <button type="button" className={campaignControl} onClick={duties}>Staff the Reactor</button>}
          {!locked && (status === 'off' || status === 'active') && <button type="button" className={campaignControl}
            onClick={() => roomControls(selectedRoom)}>Room controls</button>}
          {building > 0 && !locked && <button type="button" className={campaignControl}
            onClick={() => void updateSave(current => busy(current) ? current : advanceStationWatches(current, book, 1))}>Advance watch</button>}
          {building > 0 && !locked && <button type="button" className={campaignControl} onClick={schedule}>View schedule</button>}
        </div>
        {forecast && <div className="management-note" aria-label="Build forecast">
          <p>Completes {watchLabel(forecast.at)}</p>
          <p>After completion · Power {forecast.power.used}/{forecast.power.supply} · {forecast.berths} berths · {forecast.stock} Ship Alloy</p>
          {!forecast.powered && <p className="management-block">Opens with power paused. Build a Reactor Bank or free station power.</p>}
        </div>}

      </section>
      <section className="management-list" aria-label="Station modules">
        <label className="management-filter">Station modules
          <select value={filter} onChange={event => setFilter(event.currentTarget.value as typeof filter)}>
            <option>All</option><option>Available</option><option>Queued</option>
          </select>
        </label>
        {!list.length && <p>No {filter.toLowerCase()} builds.</p>}
        {list.map(room => {
          const state = stationRoom(station, room)
          const reason = state === 'empty' ? stationBuildBlocks(station, save.wallet, room)[0] : undefined
          return <button type="button" key={room} className="management-list-option" aria-pressed={room === selectedRoom}
            onClick={() => chooseRoom(room)}>
            <strong>{STATION_MODULES[room].label}</strong>
            <span>{state === 'empty' ? roomCost(room) : state === 'building' ? watches(station.rooms[room] ?? 0) + ' left' : state === 'off' ? 'Power paused' : 'Operational'}</span>
            {state === 'empty' && <span className={reason || locked ? 'management-block' : 'text-cyan-100'}>{reason ?? (locked ? 'Construction paused' : 'Ready to build')}</span>}
          </button>
        })}
      </section>
    </div> : children}
  </section>
}
