import { EDITION_LABELS, type EditionChapterPlan } from '@cyber/domain'
import EditionDateActions from './EditionDateActions'
import type { LoadedEdition } from './load'
import { editionChapterBlock, type EditionProgress } from './progress'
import { canonicalEditionRelationshipLabel, editionActivities, editionActivityBlock, editionGroundReadiness, editionMorale, editionMoraleTier, editionStanding, editionStandingLabel, EDITION_MORALE_MAX } from './relationships'

export default function EditionRelationshipBook({ loaded, progress, seat, aboard, busy, converse, replay, open, book }: {
  loaded: LoadedEdition
  progress: EditionProgress
  seat: string
  aboard?: boolean
  busy: boolean
  converse: (seat: string, chapter: string) => void
  replay: (memory: string) => void
  open: (plan: EditionChapterPlan, today?: boolean) => void
  book: (plan: EditionChapterPlan, watch: number) => void
}) {
  const rows = editionActivities(progress, loaded, seat)
  const pending = progress.relationshipRun
  const mine = pending?.seat === seat ? pending : undefined
  const plans = new Map(loaded.catalog.chapters.flatMap(plan => plan.member === seat || plan.duet?.members.includes(seat) ||
    plan.cast !== 'any' && plan.cast.includes(seat) ? [[plan.id, plan] as const] : []))
  const activities = new Map((loaded.catalog.relationships?.profiles[seat] ?? []).map(activity => [activity.chapter, activity]))
  const memories = Object.entries(progress.memories ?? {}).flatMap(([id, entry]) => {
    const plan = plans.get(entry.chapter)
    const title = entry.participants?.includes(seat) ? entry.title : activities.get(entry.chapter)?.title ?? (plan && (plan.date?.title ?? plan.ending?.title ?? EDITION_LABELS[plan.kind]))
    return title ? [{ id, title, declined: entry.declined, deferred: !!plan?.ending, outcome: entry.outcome }] : []
  }).reverse()
  const datePlans = [...plans.values()].filter(plan => plan.date?.seat === seat)
  const ending = [...plans.values()].find(plan => plan.member === seat && plan.ending?.standing === 'true-love')
  const endingBlock = ending && editionChapterBlock(loaded, progress, ending)
  const social = loaded.catalog.social
  const readiness = editionGroundReadiness(progress, [seat], !!social)[seat]
  const tier = editionMoraleTier(progress, seat)
  const perk = social?.perks[seat]?.[tier]
  const morale = editionMorale(progress, seat)
  const bridge = progress.rest?.[seat]
  const bridgeRest = bridge && !bridge.bridge && bridge.untilDay >= Math.floor((progress.socialWatch ?? 0) / 3)
  const role = editionStanding(progress, seat)
  return <>
    <section aria-label="Bond" className="edition-housing">
      <h3>{progress.captain ? canonicalEditionRelationshipLabel(progress, loaded, seat, !!aboard) : editionStandingLabel[role]}</h3>
      {social && <>
        <p>Morale {morale}/{EDITION_MORALE_MAX}</p>
        <meter aria-label="Morale" min={0} max={EDITION_MORALE_MAX} value={morale} />
        {perk && <p>{perk}</p>}
      </>}
      {!social && readiness?.core && <p>Bond support · +1 Core armor on the ground. Can add one shield when assigned to the bridge.</p>}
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
    {!!datePlans.length && <section aria-label="Dates" className="edition-housing">
      <h3>Dates</h3>
      {datePlans.map(plan => <EditionDateActions key={plan.id} loaded={loaded} progress={progress} plan={plan}
        busy={busy} open={open} book={book} />)}
    </section>}
    {ending && <section aria-label="Personal ending" className="edition-housing">
      <h3>{ending.ending?.title}</h3>
      {endingBlock && <p>{endingBlock}</p>}
      {endingBlock !== 'Complete' && <button disabled={busy || !!endingBlock} onClick={() => open(ending)}>
        {progress.runs[ending.id] ? 'Resume ending' : 'Open ending'}
      </button>}
    </section>}
    <section aria-label="Memories" className="edition-housing">
      <h3>Memories</h3>
      {memories.length === 0 && <p>Completed scenes will appear here.</p>}
      <ul className="edition-crew-list">{memories.map(memory => <li key={memory.id}>
        <button disabled={busy} onClick={() => replay(memory.id)}>Replay {memory.title}{memory.declined ? memory.deferred ? ' · Deferred' : ' · Declined' : memory.outcome ? ' · Stayed' : ''}</button>
      </li>)}</ul>
    </section>
  </>
}
