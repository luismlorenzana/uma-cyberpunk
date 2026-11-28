import { useState } from 'react'
import {
  stationCapacity, stationRoom, STATION_MODULES, TEMPORARY_BERTHS, type CampaignBook, type CampaignReleaseFile, type Save, type Speaker,
} from '@cyber/domain'
import { updateSave } from '../save/game'
import { nameOf } from '../story/runner'
import { CampaignAvatar } from './CampaignThumbnail'
import { residentPortrait } from './menu-portraits'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import { moveHomeCabin, type homestretchCabins } from './homestretch'
import { ResidentVisit } from './ResidentVisit'
import { stationOf } from './watch'

const filters = ['All residents', 'Umas', 'Generals', 'Lieutenants', 'Aboard', 'Away', 'Reserve rooms'] as const
const pageSize = 8
const roomBlocks = ['quarters', 'habitat-a', 'habitat-b'] as const

export default function StationCabins({ cabins, book, save, open, assets, build, recruit, travel, visit, canVisit, calendar, selected, select }: {
  cabins: ReturnType<typeof homestretchCabins>; book: CampaignBook; save: Save; assets: ReadonlyMap<string, CampaignReleaseFile>; open: (actor: Speaker) => void
  build: (room: 'habitat-a' | 'habitat-b') => void; recruit: () => void; travel: (port: string) => void
  visit: (actor: Speaker) => void; canVisit: boolean; calendar: () => void
  selected?: Speaker; select: (actor?: Speaker) => void
}) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<typeof filters[number]>('All residents')
  const [page, setPage] = useState<number>()
  const [moving, setMoving] = useState(false)
  const [destination, setDestination] = useState(0)
  const [message, setMessage] = useState('')
  const station = stationOf(save, book)
  const capacity = stationCapacity(station)
  const occupied = new Set(cabins.flatMap(row => !row.temporary && row.berth !== undefined ? [row.berth] : []))
  const vacant = Array.from({ length: capacity }, (_, index) => index + 1).filter(berth => !occupied.has(berth))
  const busy = !!(save.mission || save.expedition || save.campaignDay.pending || save.pairScene)
  const query = search.trim().toLocaleLowerCase()
  const visible = cabins.map(row => {
    const name = nameOf(book.story, row.actor)
    const role = typeof row.actor === 'number' ? 'Uma' : row.outfit !== undefined ? 'General' : 'Lieutenant'
    const room = row.berth === undefined ? 'Awaiting a room' : row.temporary ? 'Reserve room ' + row.berth : 'Cabin ' + row.berth
    return { ...row, name, role, room }
  }).filter(row => {
    if (![row.name, row.room].some(value => value.toLocaleLowerCase().includes(query))) return false
    switch (filter) {
      case 'Umas': return row.role === 'Uma'
      case 'Generals': return row.role === 'General'
      case 'Lieutenants': return row.role === 'Lieutenant'
      case 'Aboard': return !row.away
      case 'Away': return row.away
      case 'Reserve rooms': return row.temporary
      default: return true
    }
  })
  const selectedIndex = visible.findIndex(row => row.actor === selected)
  const currentPage = Math.max(0, Math.min(page ?? Math.floor(selectedIndex / pageSize), Math.ceil(visible.length / pageSize) - 1))
  const shown = visible.slice(currentPage * pageSize, (currentPage + 1) * pageSize)
  const focus = shown.find(row => row.actor === selected) ?? shown[0]
  const reserve = cabins.filter(row => row.temporary && row.berth !== undefined).length
  const expansion = stationRoom(station, 'habitat-a') !== 'active' ? 'habitat-a'
    : stationRoom(station, 'habitat-b') !== 'active' ? 'habitat-b' : undefined
  function resetMove() { setDestination(0); setMoving(false); setMessage('') }
  return <div className="quarters-workspace">
    <section className="management-list resident-list" aria-label="Resident directory">
      <div className="management-heading"><h2>Residents</h2><span>{cabins.length} assigned</span></div>
      <label className="sr-only" htmlFor="resident-search">Find a resident</label>
      <input id="resident-search" className="management-input" type="search" placeholder="Name or cabin"
        value={search} onChange={event => { setSearch(event.currentTarget.value); setPage(0); resetMove() }} />
      <label className="management-filter">Show
        <select aria-label="Resident filter" value={filter} onChange={event => { setFilter(event.currentTarget.value as typeof filter); setPage(0); resetMove() }}>
          {filters.map(option => <option key={option}>{option}</option>)}
        </select>
      </label>
      {shown.length === 0 && <p>{cabins.length ? 'No matching residents.' : 'Invite crew aboard to assign their quarters.'}</p>}
      {shown.map(row => <button type="button" key={row.actor} className="management-list-option resident-option"
        aria-pressed={row.actor === focus?.actor} onClick={() => { select(row.actor); resetMove() }}>
        <CampaignAvatar asset={residentPortrait(book, assets, row.actor)} name={row.name} className="size-8 rounded" />
        <span><strong className="resident-name">{row.name}</strong><span>{row.role} · {row.room}{row.away ? ' · Away' : ''}</span></span>
      </button>)}
      {visible.length > pageSize && <div className="management-actions">
        <button type="button" className={campaignControl} disabled={!currentPage} aria-label="Previous residents"
          onClick={() => { setPage(currentPage - 1); select(undefined); resetMove() }}>Previous</button>
        <span>{currentPage * pageSize + 1}–{Math.min(visible.length, (currentPage + 1) * pageSize)} of {visible.length}</span>
        <button type="button" className={campaignControl} disabled={(currentPage + 1) * pageSize >= visible.length} aria-label="Next residents"
          onClick={() => { setPage(currentPage + 1); select(undefined); resetMove() }}>Next</button>
      </div>}
    </section>
    <section className="management-detail" aria-label="Cabin assignment">
      {focus ? <>
        <div className="management-heading">
          <div><h2>{focus.name}</h2><p>{focus.role} · {focus.room}</p></div>
          <strong className="management-status" data-state={focus.away ? 'blocked' : 'ready'}>{focus.away ? 'Away' : 'Aboard'}</strong>
        </div>
        <div className="management-actions">
          <button type="button" className={campaignControl} onClick={() => open(focus.actor)}>Open crew profile</button>
          {!moving && !busy && !focus.away && vacant.length > 0 && <button type="button" className={campaignControl} onClick={() => setMoving(true)}>
            {focus.temporary ? 'Assign permanent cabin' : 'Move cabin'}
          </button>}
        </div>
        {focus.away && <p className="management-block">Cabin moves open when she returns to Homestretch.</p>}
        {moving && <form className="management-actions" onSubmit={event => {
          event.preventDefault()
          let changed = false
          void updateSave(current => {
            const next = moveHomeCabin(current, book, focus.actor, destination)
            changed = next !== current
            return next
          }).then(() => {
            if (changed) { setMoving(false); setMessage('Cabin ' + destination + ' assigned.') }
            else setMessage('That cabin is unavailable. Choose another.')
          })
        }}>
          <label className="management-filter">Destination cabin
            <select aria-label="Destination cabin" value={destination} onChange={event => setDestination(Number(event.currentTarget.value))}>
              <option value={0}>Choose a vacant cabin</option>
              {roomBlocks.map((room, index) => {
                const first = 1 + roomBlocks.slice(0, index).reduce((sum, key) => sum + STATION_MODULES[key].berths, 0)
                const group = vacant.filter(berth => berth >= first && berth < first + STATION_MODULES[room].berths)
                return group.length > 0 && <optgroup key={room} label={STATION_MODULES[room].label}>
                  {group.map(berth => <option key={berth} value={berth}>Cabin {berth}</option>)}
                </optgroup>
              })}
            </select>
          </label>
          <button type="submit" className={campaignPrimary} disabled={busy || focus.away || !vacant.includes(destination)}>Confirm cabin</button>
          <button type="button" className={campaignControl} onClick={resetMove}>Cancel move</button>
        </form>}
        {message && <p role="status">{message}</p>}
        <ResidentVisit key={focus.actor} book={book} save={save} actor={focus.actor} outfit={focus.outfit} canVisit={canVisit}
          visit={visit} travel={travel} calendar={calendar} />
      </> : <div className="management-heading"><h2>Cabin assignment</h2>
        {!cabins.length && !busy && <button type="button" className={campaignPrimary} onClick={recruit}>Recruit crew</button>}
      </div>}
      <div className="management-note" aria-label="Cabin capacity">
        <p>{capacity - occupied.size} permanent cabins free · {reserve}/{TEMPORARY_BERTHS} reserve rooms used</p>
        {!vacant.length && <p className="management-block">All permanent cabins are assigned.</p>}
        {expansion && !busy && <button type="button" className={campaignControl} onClick={() => build(expansion)}>
          {stationRoom(station, expansion) === 'building' ? 'Review ' : 'Expand · '}{STATION_MODULES[expansion].label}
        </button>}
      </div>
    </section>
  </div>
}
