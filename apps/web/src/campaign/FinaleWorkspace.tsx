import type { CampaignBook, CampaignQuest, Save, Speaker } from '@cyber/domain'
import { nameOf } from '../story/runner'
import { campaignControl, campaignPrimary, CampaignQuestRow } from './CampaignQuestRow'
import { finaleActivities, finaleFormations, finaleReadiness, finaleVoices } from './cy90'
import { campaignQuestAccess, type CampaignNavigation } from './navigation'
import { systemName } from './player-labels'

export function FinaleWorkspace({ book, save, port, complete, navigation, open, travel, expeditions, liberation, formation, voice, report }: {
  book: CampaignBook; save: Save; port?: string; complete: ReadonlySet<string>; navigation: CampaignNavigation
  open: (quest: CampaignQuest) => void; travel: (destination?: string) => void
  expeditions: (duo?: string) => void; liberation: (title: string) => void
  formation: (duo: string) => void; voice: (actor: Speaker) => void; report: (scene: string) => void
}) {
  const finale = book.fourActFinale
  const readiness = finaleReadiness(save, book)
  if (!finale || !readiness) return null

  const start = navigation.quests.get(finale.start)!
  const started = complete.has(start.id)
  const restored = save.story.flags.includes(finale.returnToPlay)
  const lockedIn = save.finaleProgress?.witnesses
  const traced = readiness.courts.filter(row => row.witness).length
  const duos = [...book.fourAct?.duos.values() ?? []]
  const eligible = readiness.ready && !started && !save.expedition ? finaleFormations(save, book) : []
  const selected = duos.find(row => row.id === save.finaleProgress?.duo)
  const selectedAvailable = selected && eligible.includes(selected)
  const voices = started && !save.expedition ? finaleVoices(save, book) : []
  const activities = started ? finaleActivities(save, book) : []
  const channelScenes = new Set(readiness.courts.flatMap(court => court.witnesses.map(witness => witness.scene)))
  const channels = activities.filter(activity => channelScenes.has(activity.scene))
  const endings = activities.filter(activity => activity.scene === finale.credits || activity.scene === finale.trueCredits.scene)
  const reports = activities.filter(activity => !channelScenes.has(activity.scene) && !endings.includes(activity))
  const systems = [...book.fourAct?.systems.values() ?? []]
  const capitals = finale.capitals.map(id => ({
    id, title: navigation.quests.get(id)?.title ?? 'Capital settlement',
    system: systems.find(row => row.capital?.settlement === id),
  })).sort((a, b) => Number(complete.has(a.id)) - Number(complete.has(b.id)))
  const courts = [...readiness.courts].sort((a, b) => Number(!!a.witness) - Number(!!b.witness))
  const skippedCrossings = save.story.flags.includes(finale.harbor.flag) ? new Set(finale.harbor.crossings) : new Set<string>()
  const mainRoute = started && !restored ? book.quests.filter(quest => navigation.acts.get(quest.id) === 'Act IV'
    && !complete.has(quest.id) && !skippedCrossings.has(quest.id)) : []
  const next = !started ? [] : mainRoute.flatMap(quest => {
    const access = campaignQuestAccess(quest, book, save, port, complete)
    return access.ready || access.travels ? [{ quest, access }] : []
  })
  const checklist = <section aria-label="Requirements for Act IV" className="management-detail">
      <div className="management-heading"><h2>Act IV readiness</h2>
        <strong className="management-status" data-state={readiness.ready ? 'ready' : 'blocked'}>
          {restored ? 'Lark reached' : started ? 'Underway' : readiness.ready ? 'Requirements met' : 'Locked'}
        </strong>
      </div>
      <div className="management-card-grid">
        <section aria-label="Capital settlements" className="management-note">
          <h3 className="font-semibold">{readiness.capitals}/{capitals.length} capitals liberated</h3>
          <dl className="campaign-checklist">{capitals.map(({ id, title, system }) => <div key={id}>
            <dt>{system ? systemName(system.id) : title}</dt>
            <dd>{complete.has(id) ? <span data-state="ready">Liberated</span>
              : <button type="button" className={campaignControl} onClick={() => liberation(title)}>View settlement</button>}</dd>
          </div>)}</dl>
        </section>
        <section aria-label="Seraine courts" className="management-note">
          <h3 className="font-semibold">{traced}/{readiness.courts.length} court endings recorded</h3>
          {traced < readiness.courts.length && <p>End one Seraine in each court.</p>}
          <ul className="space-y-1">{courts.map(court => {
            const witness = lockedIn ? court.witnesses.find(row => lockedIn.includes(row.flag)) : court.witness
            const title = witness && navigation.quests.get(witness.release)?.title
            return <li key={court.name}>
              <div className="management-heading"><strong>{court.name}</strong>
                <span className="management-status" data-state={witness ? 'ready' : 'blocked'}>{witness ? 'Ending recorded' : 'Ending needed'}</span></div>
              {title && <p className="text-slate-300">{title}</p>}
              {!witness && <details>
                <summary className="min-h-11 cursor-pointer py-2 font-semibold">Expeditions for {court.name}</summary>
                <ul className="grid gap-1">{court.witnesses.map(row => {
                  const quest = navigation.quests.get(row.release)
                  const duo = duos.find(candidate => candidate.expedition?.route?.stops.includes(row.release))
                  return quest && duo ? <li key={row.flag}><button type="button" className={campaignControl + ' w-full !justify-start text-left'}
                    onClick={() => expeditions(duo.id)}>{quest.title}</button></li> : null
                })}</ul>
              </details>}
            </li>
          })}</ul>
        </section>
      </div>
    </section>

  return <div className="space-y-3">
    {restored && <section className="management-detail" aria-label="Homecoming">
      <h2>{save.story.seen.includes(finale.credits) ? 'Campaign complete' : 'Homecoming at Lark Anchorage'}</h2>
      <p>{save.story.seen.includes(finale.credits) ? 'Travel and crew visits are open.' : 'Play the ending to close out Act IV.'}</p>
      {endings.length > 0 && <div className="management-actions">
        {endings.map(activity => <button key={activity.scene} type="button" className={campaignPrimary}
          onClick={() => report(activity.scene)}>{activity.title}</button>)}
      </div>}
    </section>}
    {!started && !readiness.ready && checklist}
    {save.expedition ? <section className="management-detail" aria-label="Return to Homestretch">
      <p className="management-block">Return to Homestretch or park the active cutter before continuing the finale.</p>
      <button type="button" className={campaignControl} onClick={() => expeditions(save.expedition?.duo)}>Open active expedition</button>
    </section> : readiness.ready && !started ? <section className="management-detail" aria-label="Finale formation">
      <h2>Choose the ten-person formation</h2>
      {lockedIn && selectedAvailable ? <p>Formation · {selected.umas.map(actor => nameOf(book.story, actor)).join(' and ')}</p>
        : eligible.length ? <label className="grid gap-1">
        <span>Available formations</span>
        <select className="campaign-field" value={selectedAvailable ? selected.id : ''}
          onChange={event => formation(event.currentTarget.value)}>
          <option value="" disabled>Choose a duo</option>
          {eligible.map(duo => <option key={duo.id} value={duo.id}>{duo.umas.map(actor => nameOf(book.story, actor)).join(' and ')}</option>)}
        </select>
      </label> : <p className="management-block">Bring one complete formation aboard. Both Umas and both cleared Generals must be available and rested.</p>}
      {selectedAvailable && <ol>
        <CampaignQuestRow quest={start} book={book} save={save} port={port} complete={complete} navigation={navigation}
          open={open} travel={travel} title="Begin Act IV" />
      </ol>}
    </section> : started && !restored && <section className="management-detail" aria-label="Finale operations">
      <h2>Continue Act IV</h2>
      {selected && <p>Formation · {selected.umas.map(actor => nameOf(book.story, actor)).join(' and ')}</p>}
      {channels.length > 0 && <div className="management-actions">
        {channels.map(activity => <button key={activity.scene} type="button" className={campaignControl}
          onClick={() => report(activity.scene)}>{activity.title}</button>)}
      </div>}
      {voices.length > 0 && <div className="management-actions" aria-label="Choose who speaks at the berth">
        {voices.map(({ actor }) => <button key={actor} type="button" className={campaignControl} onClick={() => voice(actor)}>
          {actor === 'captain' ? 'Speak from the bridge' : 'Ask ' + nameOf(book.story, actor) + ' to speak'}
        </button>)}
      </div>}
      {next.length > 0 && <ol className="space-y-1">{next.map(({ quest, access }) => <CampaignQuestRow key={quest.id} quest={quest}
        book={book} save={save} port={port} complete={complete} navigation={navigation} access={access}
        open={open} travel={travel} title={quest.encounter ? 'Review operation' : 'Continue finale'} />)}</ol>}
      {!next.length && !channels.length && !voices.length && <p>Check Act IV operations for the next destination or requirement.</p>}
    </section>}
    {(started || readiness.ready) && checklist}
    {reports.length > 0 && <details className="management-detail">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">{restored ? 'Homecoming and visits' : 'Reports and scenes'}</summary>
      <div className="management-actions">{reports.map(activity => <button key={activity.scene} type="button" className={campaignControl}
        onClick={() => report(activity.scene)}>{activity.title}</button>)}</div>
    </details>}
  </div>
}
