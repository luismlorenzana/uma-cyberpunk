import { useState } from 'react'
import { WATCHES_PER_DAY, type CampaignBook, type Save } from '@cyber/domain'
import { updateSave } from '../save/game'
import { nameOf } from '../story/runner'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import { cutterVisitFree, cutterVisitUnlocked, waitForCutterNight } from './cutter-visits'
import { nightVisitsLeft, watchesUntilNight } from './night-economy'

export function CutterQuarters({ book, save, complete, accept, route }: {
  book: CampaignBook; save: Save; complete: ReadonlySet<string>; accept: (quest: string, day: number) => void; route: () => void
}) {
  const [offer, setOffer] = useState<string>()
  const run = save.expedition!
  const name = book.fourAct?.duos.get(run.duo)?.expedition?.route?.name ?? 'Expedition cutter'
  const visits = [...book.cutterVisits?.values() ?? []].filter(visit => cutterVisitUnlocked(save, book, visit, complete))
  const untilNight = watchesUntilNight(save, book)
  const anyFree = !untilNight && visits.some(visit => cutterVisitFree(save, book, visit))
  return <section className="management-console" aria-label="Cutter quarters">
    <header className="management-header">
      <div><h1 className="campaign-screen-title">Cutter quarters</h1><p>{name}</p></div>
      <button type="button" className={campaignControl} onClick={route}>Expedition route</button>
    </header>
    <section aria-label="Night visits" className="management-detail">
      <div className="management-heading">
        <h2>Night visits</h2>
        {!untilNight && <p>{nightVisitsLeft(save)} visits left tonight</p>}
      </div>
      {visits.length === 0 && <p>Secure the first approach and complete the residence and relationship requirements to open a berth invitation.</p>}
      {visits.length > 0 && !anyFree && <button type="button" className={campaignControl}
        onClick={() => void updateSave(s => waitForCutterNight(s, book, run.ship))}>
        Wait for {untilNight ? 'Night' : 'the next Night'} · {untilNight || WATCHES_PER_DAY} watches
      </button>}
      <ul className="grid gap-2">{visits.map(visit => {
        const general = nameOf(book.story, visit.general)
        const lieutenant = nameOf(book.story, visit.lieutenant)
        const ready = !untilNight && cutterVisitFree(save, book, visit)
        return <li key={visit.quest} className="management-row">
          <div className="management-heading"><h3>{visit.friendship ? `Check in with ${lieutenant}` : `${general} and ${lieutenant}`}</h3>
            <span className="management-status" data-state={ready ? 'ready' : 'blocked'}>{ready ? 'Invitation' : untilNight ? 'Available at Night' : 'Crew unavailable tonight'}</span>
          </div>
          {offer === visit.quest && ready ? <div>
            <p>{visit.friendship ? `Check in with ${lieutenant}?` : `Join them in ${general}’s berth?`}</p>
            <div className="management-actions">
              <button type="button" className={campaignPrimary} onClick={() => { setOffer(undefined); accept(visit.quest, save.campaignDay.day) }}>Accept</button>
              <button type="button" className={campaignControl} onClick={() => setOffer(undefined)}>Defer</button>
            </div>
          </div> : ready && <button type="button" className={campaignControl} onClick={() => setOffer(visit.quest)}>Review invitation</button>}
        </li>
      })}</ul>
    </section>
  </section>
}
