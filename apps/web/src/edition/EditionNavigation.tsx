import { editionStores, stationDate } from '@cyber/domain'
import { useState } from 'react'
import { scenePlaceName } from '../story/ScenePlayer'
import { editionTravelBlock, EDITION_STATION_MOVE_FUEL } from './fleet'
import type { LoadedEdition } from './load'
import type { EditionProgress } from './progress'

export default function EditionNavigation({ loaded, progress, travel, operations }: {
  loaded: LoadedEdition
  progress: EditionProgress
  travel: (world: string) => void
  operations: (region: string) => void
}) {
  const { catalog } = loaded
  const current = progress.anchor ?? catalog.parties[0]!.world
  const [world, setWorld] = useState(current)
  const systems = [...new Map(catalog.parties.map(party => [party.system, { world: party.world, system: party.system }])).values()]
  const region = systems.find(system => system.world === world) ?? systems[0]!
  const arrival = stationDate(progress.engineering.absoluteWatch + 1)
  const block = editionTravelBlock(progress, catalog, region.world)
  const localPairs = catalog.pairs.filter(pair => pair.system === region.system)
  const aboard = localPairs.filter(pair => progress.completed.includes(pair.aboard) && pair.flags.every(flag => progress.flags.includes(flag))).length
  const capital = catalog.chapters.find(plan => plan.world === region.world && plan.kind === 'capital-op')
  const settlement = catalog.chapters.find(plan => plan.world === region.world && plan.kind === 'capital-settle')
  const sortieId = capital && catalog.bridgeByChapter?.[capital.id]
  const sortie = sortieId ? catalog.sorties?.[sortieId] : undefined

  return <section aria-label="Navigation">
    <h2>Navigation</h2>
    <p>Homestretch orbit · {scenePlaceName(current)} · {editionStores(progress.engineering).fuel} station fuel</p>
    <nav className="edition-nav" aria-label="Star systems">{systems.map(destination =>
      <button key={destination.system} aria-pressed={world === destination.world} onClick={() => setWorld(destination.world)}>
        {scenePlaceName(destination.system)}{destination.world === current ? ' · Here' : ''}
      </button>)}</nav>
    <section className="edition-housing" aria-label="Destination">
      <h3>{scenePlaceName(region.world)}</h3>
      <p>{aboard} / {localPairs.length} sister pairs aboard · {settlement && progress.completed.includes(settlement.id) ? 'Capital settled'
        : capital && progress.completed.includes(capital.id) ? 'Capital approach secured'
        : aboard === localPairs.length ? 'Capital operation available' : 'Finish local boardings to open the capital operation'}</p>
      {sortie && !progress.clearedApproaches?.includes(sortie.encounter.id) &&
        <p>Capital cutter approach · {sortie.encounter.cost.fuel} fuel · {sortie.encounter.cost.provisions} provisions · 1 fuel held for return</p>}
      {block ? <p>{block}</p> : <p>{EDITION_STATION_MOVE_FUEL} fuel · 1 watch · arrives {arrival.month} {arrival.day} {arrival.hour}</p>}
      <div className="edition-nav">
        <button disabled={!!block} onClick={() => travel(region.world)}>Move Homestretch</button>
        <button onClick={() => operations(region.system)}>Open system operations</button>
      </div>
    </section>
  </section>
}
