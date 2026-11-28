import { useEffect, useMemo, useRef, useState } from 'react'
import type { CampaignBook, Save, Speaker } from '@cyber/domain'
import { updateSave } from '../save/game'
import { watchLabel } from './appointments'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import { advanceAgendaWatch, provisionsLabel, reviewNextWatch } from './watch-agenda'

export function WatchReview({ save, book, calendar, openVisit, openCare, watchEvent, travel, quarters }: {
  save: Save; book: CampaignBook; calendar?: () => void
  openVisit?: (actor: Speaker) => void; openCare?: (quest: string, missed: boolean) => void
  watchEvent?: (scene: string, flag: string) => void; travel?: (port: string) => void; quarters?: () => void
}) {
  const [confirmation, setConfirmation] = useState<string>()
  const confirmationButton = useRef<HTMLButtonElement>(null)
  const agenda = useMemo(() => reviewNextWatch(save, book), [save, book])
  const { now, next, blocked, due, coming, observances, dawn, duty, completions, notices } = agenda
  const shortfall = dawn && (dawn.short > 0 || dawn.cutterShort > 0)
  const snapshot = JSON.stringify([now, notices, dawn?.short, dawn?.cutterShort])
  const confirming = confirmation === snapshot
  useEffect(() => { if (confirming) confirmationButton.current?.focus() }, [confirming])

  function advance() {
    setConfirmation(undefined)
    void updateSave(current => {
      const latest = current === save ? agenda : reviewNextWatch(current, book)
      if (latest.now !== now || latest.blocked) return current
      const changed = JSON.stringify([latest.now, latest.notices, latest.dawn?.short, latest.dawn?.cutterShort]) !== snapshot
      if (changed && (latest.notices.length > 0 || latest.dawn?.short || latest.dawn?.cutterShort)) return current
      return advanceAgendaWatch(current, book)
    })
  }

  return <section className="management-detail watch-review" aria-label="Next watch">
    <div className="management-heading"><div><h2>Next watch</h2><p>{watchLabel(next)}</p></div>
      {!blocked && !confirming && <button type="button" className={campaignPrimary} onClick={() =>
        notices.length || shortfall ? setConfirmation(snapshot) : advance()}>Advance watch</button>}
    </div>
    {blocked && <p className="management-block">{blocked}</p>}
    {notices.length > 0 && <div className="watch-alert">
      <h3 className="font-semibold">This watch ends</h3>
      <ul>{notices.map((notice, index) => <li key={index}>{notice}</li>)}</ul>
      {due.length > 0 && <p>Unfinished bookings can be rescheduled.</p>}
      <div className="management-actions">
        {calendar && <button type="button" className={campaignControl} onClick={calendar}>Open calendar</button>}
        {!blocked && !save.expedition && openVisit && openCare && due.map(({ row, key, title, state, venue }) => state === 'ready'
          ? <button key={key} type="button" className={campaignControl} onClick={() => 'actor' in row ? openVisit(row.actor) : openCare(row.quest, false)}>
            {'actor' in row ? 'Visit ' + title : 'Open care appointment'}</button>
          : state === 'travel' && travel && <button key={key} type="button" className={campaignControl} onClick={() => travel(venue)}>Plot course</button>)}
        {!blocked && watchEvent && observances.map(row => <button key={row.flag} type="button" className={campaignControl}
          onClick={() => watchEvent(row.scene, row.flag)}>{row.label}</button>)}
        {!blocked && quarters && notices.length > due.length + observances.length &&
          <button type="button" className={campaignControl} onClick={quarters}>Open evening visits</button>}
      </div>
    </div>}
    {dawn && <div aria-label="Dawn effects">
      <p className={dawn.short ? 'management-block' : undefined}>Dawn · Homestretch {dawn.short ? 'short ' + provisionsLabel(dawn.short) : provisionsLabel(dawn.reserves) + ' in reserve'}</p>
      {dawn.short > 0 && <p className="text-slate-300">Fabrication and Shipyard duty output pause.</p>}
      {dawn.cutterDue > 0 && <p className={dawn.cutterShort ? 'management-block' : undefined}>
        Cutter · {dawn.cutterShort ? 'Short ' + provisionsLabel(dawn.cutterShort) : provisionsLabel(dawn.cutterStock) + ' left'}
      </p>}
    </div>}
    {duty && duty.workers.length > 0 && <p>Duty · {duty.workers.length} crew · +{duty.alloy} Ship Alloy · +{duty.data} Data
      {!!duty.provisions && ' · +' + duty.provisions + ' provisions'}</p>}
    {completions.length > 0 && <ul aria-label="Ready next watch">{completions.map((note, index) => <li key={index}>{note}</li>)}</ul>}
    {coming.length > 0 && <div aria-label="Bookings next watch">
      <p className="font-semibold">Booked next watch</p>
      {coming.map(row => <p key={row.key}>{row.title} · {row.where}</p>)}
    </div>}
    {confirming && <div className="management-actions" role="group" aria-label="Confirm watch advance">
      <button ref={confirmationButton} type="button" className={campaignPrimary} onClick={advance}>Advance anyway</button>
      <button type="button" className={campaignControl} onClick={() => setConfirmation(undefined)}>Keep this watch</button>
    </div>}
  </section>
}
