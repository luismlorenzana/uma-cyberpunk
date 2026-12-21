import { EDITION_LABELS, type CaptainIdentity } from '@cyber/domain'
import { AppearanceCard } from '@luismlorenzana/uma-kit/places'
import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { scenePlaceName } from '../story/ScenePlayer'
import { CanonicalSaveStatus, CaptainForm, type CanonicalSaveState } from './CanonicalEntry'
import type { LoadedEdition } from './load'
import type { EditionProgress } from './progress'

const names = { menu: 'Menu', journal: 'Journal', profile: 'Profile', settings: 'Settings' } as const
export type CanonicalMenuPage = keyof typeof names
const order = ['journal', 'profile', 'settings'] as const
const groups = { memories: 'Memories', chapters: 'Chapters', operations: 'Operations' } as const
type JournalGroup = keyof typeof groups
interface JournalRow { key: string; title: string; detail: string }

export function canonicalJournal(loaded: LoadedEdition, progress: EditionProgress, group: JournalGroup): JournalRow[] {
  const seats = new Map(loaded.catalog.parties.flatMap(party => party.seats.map(seat => [seat.id, seat.name] as const)))
  if (group === 'memories') {
    const plans = new Map(loaded.catalog.chapters.map(plan => [plan.id, plan]))
    return Object.entries(progress.memories ?? {}).reverse().map(([key, memory]) => {
      const plan = plans.get(memory.chapter)
      const date = plan?.date
      const participants = (memory.participants ?? (date ? [date.seat] : [])).flatMap(id => {
        const name = seats.get(id)
        return name ? [name] : []
      })
      const outcome = memory.declined ? plan?.ending ? 'Deferred' : 'Declined' : memory.outcome ? 'Stayed' : ''
      return { key, title: memory.title ?? date?.title ?? 'Recorded memory', detail: [...participants, outcome].filter(Boolean).join(' · ') }
    })
  }
  if (group === 'chapters') {
    const plans = new Map(loaded.catalog.chapters.map(plan => [plan.id, plan]))
    return [...new Set(progress.completed)].reverse().map(key => {
      const plan = plans.get(key)
      return { key, title: plan ? plan.date?.title ?? plan.ending?.title ?? EDITION_LABELS[plan.kind] : 'Archived chapter',
        detail: plan && ((plan.member && seats.get(plan.member)) || scenePlaceName(plan.world)) || 'Completed' }
    })
  }
  const missions = new Map(Object.values(loaded.story.chapters).flatMap(chapter => chapter.missions.map(mission => [mission.id, mission.place] as const)))
  return [
    ...[...new Set(progress.clearedApproaches)].reverse().map(key => ({
      key: 'bridge:' + key, title: loaded.catalog.sorties?.[key]?.title ?? 'Archived approach', detail: 'Bridge cleared',
    })),
    ...[...new Set(progress.groundWins)].reverse().map(key => ({
      key: 'ground:' + key, title: missions.has(key) ? scenePlaceName(missions.get(key)!) : 'Archived ground operation', detail: 'Ground victory',
    })),
  ]
}

function Journal({ loaded, progress, busy, replay, notice }: {
  loaded: LoadedEdition
  progress: EditionProgress
  busy: boolean
  replay: (id: string) => void
  notice: string
}) {
  const [group, setGroup] = useState<JournalGroup>('memories')
  const [limit, setLimit] = useState(12)
  const entries = canonicalJournal(loaded, progress, group)
  return <>
    <nav className="edition-nav" aria-label="Journal sections">
      {(Object.keys(groups) as JournalGroup[]).map(id => <button type="button" key={id} aria-pressed={id === group}
        onClick={() => { setGroup(id); setLimit(12) }}>{groups[id]}</button>)}
    </nav>
    {notice && <p role="status">{notice}</p>}
    {entries.length === 0 ? <p>No settled {groups[group].toLowerCase()} yet.</p>
      : <ul className="canonical-journal">
        {entries.slice(0, limit).map(row => <li key={row.key}>
          <div><strong>{row.title}</strong>{row.detail && <p>{row.detail}</p>}</div>
          {group === 'memories' && <button type="button" disabled={busy}
            aria-label={'Replay ' + row.title} onClick={() => replay(row.key)}>Replay</button>}
        </li>)}
      </ul>}
    {entries.length > limit && <button type="button" onClick={() => setLimit(limit + 12)}>Show more</button>}
  </>
}

export function CanonicalMenu({ page, select, close, title, saveProfile, save, progress, loaded, busy, replay, notice, menuButton }: {
  page: CanonicalMenuPage
  select: (page: CanonicalMenuPage) => void
  close: () => void
  title: () => void
  saveProfile: (captain: CaptainIdentity) => void
  save: CanonicalSaveState
  progress: EditionProgress
  loaded: LoadedEdition
  busy: boolean
  replay: (id: string) => void
  notice: string
  menuButton?: RefObject<HTMLButtonElement | null>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const label = useId()
  useEffect(() => {
    const panel = dialog.current
    if (!panel) return
    const previous = menuButton?.current ?? document.activeElement
    panel.showModal()
    return () => {
      panel.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [menuButton])
  useEffect(() => { heading.current?.focus() }, [page])
  return <dialog ref={dialog} className="edition-panel canonical-menu" aria-labelledby={label}
    onCancel={event => { event.preventDefault(); close() }}>
    <header className="edition-header canonical-menu-heading">
      <h1 ref={heading} tabIndex={-1} id={label}>{names[page]}</h1>
      <button type="button" onClick={page === 'menu' ? close : () => select('menu')}>{page === 'menu' ? 'Close menu' : 'Back to menu'}</button>
    </header>
    {page === 'menu' && <nav className="edition-nav canonical-menu-entries" aria-label="Menu entries">
      {order.map(entry => <button type="button" key={entry} onClick={() => select(entry)}>{names[entry]}</button>)}
      <button type="button" disabled={busy} onClick={title}>Title</button>
    </nav>}
    {page === 'journal' && <Journal loaded={loaded} progress={progress} replay={replay} notice={notice} busy={busy} />}
    {page === 'profile' && progress.captain && <CaptainForm initial={progress.captain} save={captain => { saveProfile(captain); select('menu') }} />}
    {page === 'settings' && <>
      <AppearanceCard />
      <details><summary>Save &amp; Sync</summary><CanonicalSaveStatus {...save} /></details>
    </>}
  </dialog>
}
