import type { ReactNode } from 'react'
import { crewSpeaker, type CampaignBook, type Save } from '@cyber/domain'
import { nameOf } from '../story/runner'
import { questAvailable } from './quests'

import './combat.css'

export function SortieHeader({ mode, phase, title, objective, children }: {
  mode: 'Ship combat' | 'Ground tactics'; phase: string; title: string; objective?: string; children?: ReactNode
}) {
  return <header className="sortie-header">
    <div className="min-w-0">
      <p className="sortie-kicker">{mode} · {phase}</p>
      <h1>{title}</h1>
      {objective && <p className="sortie-objective">{objective}</p>}
    </div>
    {children}
  </header>
}

export function SortieFacts({ rows, label }: { rows: ReadonlyArray<readonly [string, ReactNode]>; label: string }) {
  return <dl className="sortie-facts" aria-label={label}>
    {rows.map(([name, content]) => <div key={name}><dt>{name}</dt><dd>{content}</dd></div>)}
  </dl>
}

export function campaignDebrief(book: CampaignBook, before: Save, after: Save, encounter: string) {
  const quests = book.quests.filter(quest => quest.encounter === encounter)
  const parents = new Set(quests.map(quest => quest.id))
  const port = after.campaignSupply?.port ?? book.supply?.start
  const following = book.quests.find(quest => [quest.after, ...quest.requires ?? [], ...quest.requiresAny ?? []]
    .some(id => id && parents.has(id)) && questAvailable(after, book, quest, quest.port ?? port))
  const gains = after.crew.flatMap(member => {
    const earned = member.xp - (before.crew.find(row => row.outfit === member.outfit)?.xp ?? member.xp)
    return earned > 0 ? [{ name: nameOf(book.story, crewSpeaker(member)), xp: earned }] : []
  })
  for (const [actor, xp] of Object.entries(after.expeditionXp ?? {})) {
    const earned = xp - (before.expeditionXp?.[actor] ?? 0)
    if (earned > 0) gains.push({ name: nameOf(book.story, actor), xp: earned })
  }
  return { next: following?.title, gains }
}

export function DebriefProgress({ review }: { review: ReturnType<typeof campaignDebrief> | undefined }) {
  if (!review?.gains.length && !review?.next) return null
  return <section className="sortie-card" aria-label="Campaign progress">
    {review.next && <p><strong>Next operation</strong> · {review.next}</p>}
    {review.gains.length > 0 && <details>
      <summary>Experience · {review.gains.length} {review.gains.length === 1 ? 'participant' : 'participants'}</summary>
      <ul>{review.gains.map(({ name, xp }, index) => <li key={index}>{name} · +{xp} XP</li>)}</ul>
    </details>}
  </section>
}
