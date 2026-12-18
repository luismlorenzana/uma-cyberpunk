import { editionEngineeringAlloy, editionHabitatBuild, editionProjectStatus, editionServiceBuild, editionStores, editionWatchForecast,
  EDITION_DUTIES, EDITION_HABITATS, EDITION_SERVICE_ROOMS, stationDate, STATION_MODULES,
  type EditionEngineering as Engineering, type EditionDuty, type EditionProject, type EditionServiceRoom } from '@cyber/domain'

function watchLabel(watch: number, separate: boolean) {
  if (separate) return `Operations watch ${watch + 1}`
  const date = stationDate(watch)
  return `${date.month} ${date.day} · ${date.phase} ${date.hour}`
}

export default function EditionEngineering({ engineering, boardedPairs, capacity, waiting, update, setDuty, setPower, setAutoStaff, crew, separate }: {
  separate: boolean
  engineering: Engineering
  boardedPairs: number
  capacity: number
  waiting: number
  update: (room?: EditionProject) => void
  setDuty: (room: EditionDuty, actor?: string) => void
  setPower: (room: EditionServiceRoom) => void
  setAutoStaff: (value: boolean) => void
  crew: { id: string; name: string }[]
}) {
  const builds = EDITION_HABITATS.map(room => ({ room, ...editionHabitatBuild(engineering, boardedPairs, room) }))
  const alloy = editionEngineeringAlloy(engineering, boardedPairs)
  const stores = editionStores(engineering)
  const forecast = editionWatchForecast(engineering, boardedPairs, crew.map(seat => seat.id))
  const power = EDITION_SERVICE_ROOMS.filter(room => editionProjectStatus(engineering, room) === 'active')
    .reduce((total, room) => total + STATION_MODULES[room].draw, 0)
  const capacityPips = editionProjectStatus(engineering, 'reactor-bank') === 'active' ? 10 : 4

  return <section className="edition-engineering" aria-label="Engineering">
    <h2>Habitat construction</h2>
    <div className="edition-construction-status">
      <p><time>{watchLabel(engineering.absoluteWatch, separate)}</time></p>
      <p aria-label="Construction stock"><strong>{alloy}</strong> Ship Alloy</p>
      <p><strong>{capacity}</strong> private cabins · <strong>{waiting}</strong> awaiting a room</p>
      <button type="button" disabled={!boardedPairs} onClick={() => update()}>Advance watch</button>
    </div>
    <div className="edition-construction-projects">
      {builds.map(({ room, status, remaining, completesAt, capacity, blocks }) => {
        const habitat = STATION_MODULES[room]
        return <section key={room} aria-label={habitat.label}>
          <h2>{habitat.label}</h2>
          <p>{habitat.berths} private cabins{status === 'active' ? ' · Open' : ''}</p>
          {status !== 'active' && <p>{status === 'empty' ? `${habitat.cost} Ship Alloy · ${habitat.watches} watches`
            : `${remaining} ${remaining === 1 ? 'watch' : 'watches'} remaining`}</p>}
          {status === 'building' && <p role="status">Opens {watchLabel(completesAt, separate)} · {capacity} cabins after completion</p>}
          {status === 'empty' && <>
            {blocks.length > 0 ? <p>{blocks.join(' ')}</p> : <p>{capacity} cabins after completion</p>}
            <button type="button" className="edition-primary" disabled={blocks.length > 0} onClick={() => update(room)}>Build {habitat.label}</button>
          </>}
        </section>
      })}
    </div>
    {builds.some(row => row.status !== 'active') && <p>Sister parties bring Ship Alloy when they board.</p>}
    <h2>Systems and duties</h2>
    <p>{power} / {capacityPips} power · {stores.fuel} fuel · {stores.provisions} provisions</p>
    <p>Next watch · +{forecast.fuel} fuel · +{forecast.provisions} provisions · +{forecast.salvage} alloy · {forecast.upkeep} ration upkeep</p>
    {!!engineering.report?.shortfall && <p role="status">Last watch was short {engineering.report.shortfall} rations. Bring a Life Support shift online or use stocked cutters for operations.</p>}
    <div className="edition-construction-projects">{EDITION_SERVICE_ROOMS.map(room => {
      const status = editionProjectStatus(engineering, room)
      const definition = STATION_MODULES[room]
      const blocks = status === 'empty' ? editionServiceBuild(engineering, boardedPairs, room) : []
      return <section key={room} aria-label={definition.label}>
        <h3>{definition.label}</h3>
        <p>{status === 'building' ? `${engineering.rooms[room]} watches remaining`
          : status === 'empty' ? `${definition.cost} Ship Alloy · ${definition.watches} watches` : status === 'off' ? 'Power off' : 'Online'}</p>
        {blocks.length > 0 && <p>{blocks.join(' ')}</p>}
        {status === 'empty' && <button disabled={blocks.length > 0} onClick={() => update(room)}>Build {definition.label}</button>}
        {definition.draw > 0 && (status === 'active' || status === 'off') &&
          <button onClick={() => setPower(room)} disabled={status === 'off' && power + definition.draw > capacityPips}>{status === 'off' ? 'Power on' : 'Power off'}</button>}
      </section>
    })}</div>
    <label><input type="checkbox" checked={engineering.autoStaff !== false} onChange={event => setAutoStaff(event.target.checked)} /> Fill unassigned duties</label>
    <div className="edition-nav">
      {EDITION_DUTIES.filter(room => editionProjectStatus(engineering, room) === 'active').map(room => <label className="edition-field" key={room}>
        {STATION_MODULES[room].label} duty
        <select value={engineering.duties?.[room] ?? ''} onChange={event => setDuty(room, event.target.value || undefined)}>
          <option value="">Unassigned</option>
          {crew.map(actor => <option value={actor.id} key={actor.id}>{actor.name}</option>)}
        </select>
      </label>)}
    </div>
  </section>
}
