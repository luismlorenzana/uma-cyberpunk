import { editionReady, editionStores, stationDate } from '@cyber/domain'
import { useState } from 'react'
import { scenePlaceName } from '../story/ScenePlayer'
import { editionTravelBlock, EDITION_STATION_MOVE_FUEL } from './fleet'
import type { LoadedEdition } from './load'
import type { EditionProgress } from './progress'
import { editionPortServices } from './ports'

export default function EditionNavigation({ loaded, progress, travel, operations, portWork }: {
  loaded: LoadedEdition
  progress: EditionProgress
  travel: (world: string) => void
  operations: (region?: string, fleet?: boolean, act?: 'II' | 'III' | 'IV') => void
  portWork: (world: string) => void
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
  const services = editionPortServices(progress, catalog, region.world)
  const settlements = catalog.chapters.filter(plan => plan.kind === 'capital-settle' && progress.completed.includes(plan.id)).length
  const regionsOpen = catalog.chapters.filter(plan => plan.kind === 'homecoming' && progress.completed.includes(plan.id)).length
  const locations = loaded.story.worlds[region.world]?.locations ?? []
  const activePlaces = new Set(catalog.chapters.filter(plan => plan.world === region.world && editionReady(plan, catalog, progress.completed, progress.flags))
    .flatMap(plan => loaded.story.chapters[plan.id]?.scenes.map(scene => scene.place) ?? []))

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
      {block ? <p>{block}</p> : <p>{EDITION_STATION_MOVE_FUEL} fuel · 1 watch · arrives {progress.socialWatch === undefined ? arrival.month + ' ' + arrival.day + ' ' + arrival.hour : 'on Operations watch ' + (progress.engineering.absoluteWatch + 2)}</p>}
      <div className="edition-nav">
        <button disabled={!!block} onClick={() => travel(region.world)}>Move Homestretch</button>
        <button onClick={() => operations(region.system, false, 'II')}>Open system operations</button>
      </div>
    </section>
    {services && <section className="edition-housing" aria-label="Capital port services">
      <h3>Capital port</h3>
      <p>{services.remaining} local work {services.remaining === 1 ? 'order' : 'orders'} remaining · 1 watch each</p>
      <p>Receive {services.offer.materials} rig materials
        {services.offer.fuel > 0 ? ` · ${services.offer.fuel} fuel` : ''}
        {services.offer.provisions > 0 ? ` · ${services.offer.provisions} provisions` : ''}</p>
      {services.block && <p>{services.block}</p>}
      <button disabled={!!services.block} onClick={() => portWork(region.world)}>{services.offer.task}</button>
    </section>}
    {locations.length > 0 && <section aria-label="Planet locations">
      <h3>Surface locations</h3>
      <ul className="edition-location-list">{locations.map(location => <li key={location.id}>
        <strong>{scenePlaceName(location.id)}</strong><span> Threat {location.danger}{activePlaces.has(location.id) ? ' · Chapter ready' : ''}</span>
      </li>)}</ul>
    </section>}
    <section className="edition-housing" aria-label="Beyond the home systems">
      <h3>Beyond the home systems</h3>
      <div className="edition-construction-projects">
        <section><h4>Gate and expedition berths</h4><p>{settlements}/5 capitals settled. Clear the Gate and commission a cutter to reach the expedition lanes.</p>
          <button onClick={() => operations(undefined, false, 'III')}>Open expedition routes</button>
        </section>
        <section><h4>Concord, Hush and Lark</h4><p>{regionsOpen}/{catalog.pairs.length} expedition homecomings recorded.</p>
          <button onClick={() => operations(undefined, false, 'IV')}>Open finale routes</button>
        </section>
      </div>
    </section>
  </section>
}
