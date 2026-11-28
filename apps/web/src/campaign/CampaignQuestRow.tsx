
import type { CampaignBook, CampaignQuest, Save } from '@cyber/domain'
import { campaignQuestAccess, combatReadiness, describeCampaignQuest, operationObjective, type CampaignNavigation } from './navigation'

export const campaignControl = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-white/10 bg-white/8 px-3 text-sm font-semibold text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-cyan-200'
export const campaignPrimary = 'inline-flex min-h-11 items-center justify-center rounded-lg bg-cyan-200 px-4 text-sm font-bold text-slate-950 hover:bg-cyan-100 focus-visible:outline-2 focus-visible:outline-white'

export function CampaignQuestRow({ quest, book, save, port, complete, navigation, open, travel, title, access, subject, showRoute = true }: {
  quest: CampaignQuest; book: CampaignBook; save: Save; port?: string
  complete: ReadonlySet<string>; navigation: CampaignNavigation
  open: (quest: CampaignQuest) => void; travel: (destination?: string, quest?: CampaignQuest) => void; title?: string; subject?: string; showRoute?: boolean
  access?: ReturnType<typeof campaignQuestAccess>
}) {
  const status = describeCampaignQuest(quest, book, save, port, complete, navigation, access)
  const ship = quest.encounter ? book.commands.get(quest.encounter) : undefined
  const objective = operationObjective(book, save, quest, navigation)
  const readiness = combatReadiness(book, navigation, quest)
  return <li className="campaign-quest-row" data-operation-status={status.state}>
    <div className="campaign-quest-main">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h3 className="break-words font-semibold">{quest.title}</h3>
        {status.state !== 'Locked' && <span className="campaign-quest-status">{status.state === 'Ready' ? 'Ready here' : status.state === 'Travel' ? 'Travel required' : 'Completed'}</span>}
      </div>
      <p className="text-xs text-slate-300">
        {quest.encounter ? (ship ? 'Ship battle' : 'Ground battle') : 'Story'}
        {subject && ' · ' + subject}
        {status.destination && ' · ' + status.destination.name}
        {ship && ' · ' + ship.cost.fuel + ' fuel · ' + ship.cost.provisions + ' provisions'}
        {readiness && ` · Recommended Lv ${readiness.minimum}–${readiness.maximum}`}
      </p>
      {objective && <p className="mt-1 text-sm text-slate-300">{objective}</p>}
      {status.travels && status.nextPort && status.nextPort.id !== status.destination?.id &&
        <p className="mt-1 text-sm text-slate-300">Next stop · {status.nextPort.name}</p>}
      {status.reason && <p className="mt-1 text-sm text-slate-300">{status.reason}</p>}
    </div>
    {status.ready && <button type="button" className={campaignPrimary} onClick={() => open(quest)}>{title ?? 'Open'}</button>}
    {showRoute && (status.travels || status.remote) && <button type="button" className={campaignControl}
      onClick={() => travel(status.destination?.id, quest)}>{status.travels ? 'Plot route' : 'View passage'}</button>}
    {status.state === 'Locked' && <span className="campaign-quest-status">Locked</span>}
  </li>
}
