import { editionProjectStatus, STATION_MODULES } from '@cyber/domain'
import type { EditionProgress } from './progress'

export default function EditionDecks({ progress, occupied, capacity, reserve, waiting, room, operations }: {
  progress: EditionProgress
  occupied: number
  capacity: number
  reserve: number
  waiting: number
  room: (view: 'roster' | 'quarters' | 'engineering' | 'calendar' | 'navigation' | 'workshop') => void
  operations: (fleet?: boolean) => void
}) {
  return <section aria-label="Homestretch decks">
    <h2>Homestretch decks</h2>
    <div className="edition-cutaway">
      <section><h3>Command</h3><div>
        <button onClick={() => operations()}><strong>Bridge</strong><span>Sorties and campaign orders</span></button>
        <button onClick={() => room('navigation')}><strong>Navigation</strong><span>Five systems and station travel</span></button>
        <button onClick={() => room('calendar')}><strong>Captain’s Calendar</strong><span>Watches and visits</span></button>
      </div></section>
      <section><h3>Habitation</h3><div>
        <button onClick={() => room('quarters')}><strong>Quarters</strong><span>{occupied} / {capacity} private cabins occupied</span></button>
        <button onClick={() => room('quarters')}><strong>Reserve berths</strong><span>{reserve} occupied · {waiting} awaiting a berth</span></button>
        <button onClick={() => room('engineering')}><strong>Infirmary</strong><span>Recovery after Rig Break</span></button>
      </div></section>
      <section><h3>Engineering</h3><div>
        <button onClick={() => room('engineering')}><strong>Reactor</strong><span>Power and duty shifts</span></button>
        {(['fabrication', 'life-support'] as const).map(key =>
          <button key={key} onClick={() => room(key === 'fabrication' ? 'workshop' : 'engineering')}><strong>{STATION_MODULES[key].label}</strong>
            <span>{editionProjectStatus(progress.engineering, key) === 'empty' ? 'Available through construction' :
              editionProjectStatus(progress.engineering, key) === 'building' ? 'Under construction' :
              editionProjectStatus(progress.engineering, key) === 'active' ? 'Online' : 'Power off'}</span>
          </button>)}
      </div></section>
      <section><h3>Flight</h3><div>
        <button onClick={() => operations(true)}><strong>Hangar</strong><span>Commission and stock cutters</span></button>
        <button onClick={() => operations(true)}><strong>Cargo</strong><span>Transfer fuel and provisions</span></button>
        <button onClick={() => room('engineering')}><strong>Shipyard</strong><span>Hull construction services</span></button>
      </div></section>
    </div>
  </section>
}
