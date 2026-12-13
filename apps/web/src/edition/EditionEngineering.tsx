import { editionEngineeringAlloy, editionHabitatBuild, EDITION_HABITATS, stationDate, STATION_MODULES,
  type EditionEngineering as Engineering, type EditionHabitat } from '@cyber/domain'

function watchLabel(watch: number) {
  const date = stationDate(watch)
  return `${date.month} ${date.day} · ${date.phase} ${date.hour}`
}

export default function EditionEngineering({ engineering, boardedPairs, capacity, waiting, update }: {
  engineering: Engineering
  boardedPairs: number
  capacity: number
  waiting: number
  update: (room?: EditionHabitat) => void
}) {
  const builds = EDITION_HABITATS.map(room => ({ room, ...editionHabitatBuild(engineering, boardedPairs, room) }))
  const building = builds.some(row => row.status === 'building')
  const alloy = editionEngineeringAlloy(engineering, boardedPairs)

  return <section className="edition-engineering" aria-label="Engineering">
    <h2>Habitat construction</h2>
    <div className="edition-construction-status">
      <p><time>{watchLabel(engineering.absoluteWatch)}</time></p>
      <p aria-label="Construction stock"><strong>{alloy}</strong> Ship Alloy</p>
      <p><strong>{capacity}</strong> private cabins · <strong>{waiting}</strong> awaiting a room</p>
      <button type="button" disabled={!boardedPairs || !building} onClick={() => update()}>Advance watch</button>
    </div>
    <div className="edition-construction-projects">
      {builds.map(({ room, status, remaining, completesAt, capacity, blocks }) => {
        const habitat = STATION_MODULES[room]
        return <section key={room} aria-label={habitat.label}>
          <h2>{habitat.label}</h2>
          <p>{habitat.berths} private cabins{status === 'active' ? ' · Open' : ''}</p>
          {status !== 'active' && <p>{status === 'empty' ? `${habitat.cost} Ship Alloy · ${habitat.watches} watches`
            : `${remaining} ${remaining === 1 ? 'watch' : 'watches'} remaining`}</p>}
          {status === 'building' && <p role="status">Opens {watchLabel(completesAt)} · {capacity} cabins after completion</p>}
          {status === 'empty' && <>
            {blocks.length > 0 ? <p>{blocks.join(' ')}</p> : <p>{capacity} cabins after completion</p>}
            <button type="button" className="edition-primary" disabled={blocks.length > 0} onClick={() => update(room)}>Build {habitat.label}</button>
          </>}
        </section>
      })}
    </div>
    {builds.some(row => row.status !== 'active') && <p>Sister parties bring Ship Alloy when they board.</p>}
  </section>
}
