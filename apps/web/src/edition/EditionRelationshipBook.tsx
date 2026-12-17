import { EDITION_LABELS } from '@cyber/domain'
import type { LoadedEdition } from './load'
import type { EditionProgress } from './progress'
import { editionActivities, editionActivityBlock, editionGroundReadiness, editionStanding, editionStandingLabel } from './relationships'

export default function EditionRelationshipBook({ loaded, progress, seat, busy, converse, replay }: {
  loaded: LoadedEdition
  progress: EditionProgress
  seat: string
  busy: boolean
  converse: (seat: string, chapter: string) => void
  replay: (memory: string) => void
}) {
  const rows = editionActivities(progress, loaded, seat)
  const pending = progress.relationshipRun
  const mine = pending?.seat === seat ? pending : undefined
  const plans = new Map(loaded.catalog.chapters.flatMap(plan => plan.member === seat || plan.duet?.members.includes(seat) ||
    plan.cast !== 'any' && plan.cast.includes(seat) ? [[plan.id, plan] as const] : []))
  const activities = new Map((loaded.catalog.relationships?.profiles[seat] ?? []).map(activity => [activity.chapter, activity]))
  const memories = Object.entries(progress.memories ?? {}).flatMap(([id, entry]) => {
    const plan = plans.get(entry.chapter)
    const title = entry.participants?.includes(seat) ? entry.title : activities.get(entry.chapter)?.title ?? (plan && EDITION_LABELS[plan.kind])
    return title ? [{ id, title, declined: entry.declined }] : []
  }).reverse()
  const readiness = editionGroundReadiness(progress, [seat])[seat]
  const bridge = progress.rest?.[seat]
  const bridgeRest = bridge && !bridge.bridge && bridge.untilDay >= Math.floor((progress.socialWatch ?? 0) / 3)
  const role = editionStanding(progress, seat)
  return <>
    <section aria-label="Bond" className="edition-housing">
      <h3>{editionStandingLabel[role]}</h3>
      {readiness?.core && <p>Bond support · +1 Core armor on the ground. Can add one shield when assigned to the bridge.</p>}
      {readiness?.charge && <p>Rested · +1 opening Charge on the next ground deployment.</p>}
      {bridgeRest && <p>Rested · eligible for an opening shield on the next assigned bridge sortie.</p>}
      {mine && <button disabled={busy} onClick={() => converse(seat, mine.chapter)}>Resume conversation</button>}
      {rows.map(activity => {
        const block = editionActivityBlock(progress, loaded, seat, activity)
        return <div className="edition-operation-row" key={activity.chapter}>
          <p>{activity.title}{block ? ' · ' + block : activity.kind !== 'talk' ? ' · Milestone ready' : ''}</p>
          {block !== 'Complete' && <button disabled={busy || !!block} onClick={() => converse(seat, activity.chapter)}>
            {activity.kind === 'talk' ? 'Talk' : 'Open milestone'}
          </button>}
        </div>
      })}
    </section>
    <section aria-label="Memories" className="edition-housing">
      <h3>Memories</h3>
      {memories.length === 0 && <p>Completed scenes will appear here.</p>}
      <ul className="edition-crew-list">{memories.map(memory => <li key={memory.id}>
        <button disabled={busy} onClick={() => replay(memory.id)}>Replay {memory.title}{memory.declined ? ' · Declined' : ''}</button>
      </li>)}</ul>
    </section>
  </>
}
