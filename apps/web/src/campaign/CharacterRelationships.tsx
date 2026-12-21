import { BOND_TUNING, catchUpFactor, stationCapacity, type CampaignBook, type CampaignQuest, type Save, type Speaker } from '@cyber/domain'
import { gateOpenFor } from '../bonds/bonds'
import { updateSave } from '../save/game'
import { nameOf } from '../story/runner'
import { cabinChatRapport, canStay, sharedConsentOffer } from './cabins'
import { campaignControl, campaignPrimary, CampaignQuestRow } from './CampaignQuestRow'
import { dateAvailable, dateEntryRequirements, dateVisitTitle, rapportToRank } from './dates'
import { expeditionWatchScene } from './expedition'
import { homestretchCabins, setLieutenantResidence } from './homestretch'
import { canBookNightContact } from './night-economy'
import type { CampaignNavigation, RosterEntry } from './navigation'
import { formationRoleName } from './player-labels'
import { questComplete, questScene } from './quests'
import { ResidentVisit } from './ResidentVisit'
import { stationOf, voyageCrew } from './watch'

import './relationships.css'

export interface RelationshipActions {
  canVisit: boolean
  visit: (actor: Speaker) => void
  shared: (actor: Speaker) => (() => void) | undefined
  discuss: (actor: Speaker) => void
  report: (scene: string) => void
  calendar: () => void
  dates: (actor: Speaker) => void
  quarters: () => void
}

export function CharacterRelationships({ book, save, entry, port, complete, navigation, open, travel, actions }: {
  book: CampaignBook; save: Save; entry: RosterEntry; port?: string; complete: ReadonlySet<string>
  navigation: CampaignNavigation; open: (quest: CampaignQuest) => void; travel: (destination?: string) => void
  actions?: RelationshipActions
}) {
  const actor = entry.speaker
  const chapters = entry.quests.flatMap(id => navigation.quests.get(id) ?? [])
  const nextChapter = chapters.find(quest => !complete.has(quest.id))
  const isComplete = (id: string) => {
    const quest = navigation.quests.get(id)
    return !!quest && questComplete(save, quest, book)
  }
  const guide = (quest: CampaignQuest) => <ul className="relationship-quest">
    <CampaignQuestRow quest={quest} book={book} save={save} port={port} complete={complete} navigation={navigation}
      open={open} travel={travel} title="Open chapter" />
  </ul>
  const visit = (outfit?: number) => actions && <><button type="button" className={campaignControl} onClick={() => actions.dates(actor)}>Dates</button><ResidentVisit book={book} save={save} actor={actor} outfit={outfit}
    canVisit={actions.canVisit} visit={actions.visit} travel={travel} calendar={actions.calendar} /></>

  if (entry.kind === 'Lieutenant' && typeof actor === 'string') {
    const duo = [...book.fourAct?.duos.values() ?? []].find(row => row.returns.some(person => person.heroine === actor))
    const assignment = duo?.expedition?.members.find(row => row.role !== 'uma' && row.heroine === actor)
    const returned = chapters.length > 0 && !nextChapter
    const station = stationOf(save, book)
    const resident = station.lieutenantResidents?.includes(actor)
    const room = !!book.stationStory && homestretchCabins(book, save).length < stationCapacity(station)
    const away = voyageCrew(save).has(actor)
    const busy = !!(save.expedition || save.mission || save.pairScene || save.campaignDay.pending || away)
    const posedWatch = returned && save.expedition?.duo === duo?.id ? expeditionWatchScene(save, book, complete) : null
    const present = (scene: string) => book.scenes.get(scene)?.cast.some(({ heroine }) => heroine === actor)
    const watch = posedWatch && present(posedWatch.scene) ? posedWatch : undefined
    const lastConversation = returned ? chapters.map(quest => questScene(save, quest)).findLast(scene => save.story.seen.includes(scene) && present(scene)) : undefined
    return <div className="relationships-pane">
      <div className="relationship-grid">
        <section className="relationship-card" aria-label="Crew relationship">
          <h3>Crew relationship</h3>
          <p className="relationship-highlight">{!returned ? 'Return pending' : away ? 'Expedition crew' : resident ? 'Resident on Homestretch' : 'Rejoined the local crew'}</p>
          {entry.lead !== undefined && <p className="relationship-muted">Home front · {nameOf(book.story, entry.lead)}</p>}
          {assignment && <p>{formationRoleName[assignment.role]}{duo?.expedition?.route && ' · ' + duo.expedition.route.name}</p>}
        </section>
        <section className="relationship-card" aria-label="Next milestone">
          <p className="relationship-muted">Next milestone</p>
          <h3>{!returned ? 'Return to the crew' : !resident ? 'Settle into quarters' : 'Crew check-ins'}</h3>
          {!returned ? nextChapter && guide(nextChapter) : !resident ? <>
            <p>{away ? 'Assign quarters after the expedition returns.' : busy ? 'Finish the current activity to assign quarters.'
              : room ? 'Assign a permanent cabin to open evening check-ins.' : 'Free a permanent cabin or build more quarters.'}</p>
            {!busy && room && <button type="button" className={campaignPrimary} onClick={() =>
              void updateSave(current => setLieutenantResidence(current, book, actor, true))}>Assign quarters aboard</button>}
            {!busy && !room && actions && <button type="button" className={campaignControl} onClick={actions.quarters}>Open Quarters</button>}
          </> : <p>Meet at Homestretch at Night. A check-in contributes one provision on the next Duty watch.</p>}
        </section>
      </div>
      {returned && resident && visit()}
      {returned && (lastConversation || watch || resident && !busy) && <section className="relationship-card" aria-label="Crew conversations">
        <h3>Crew conversations</h3>
        <div className="management-actions">
          {watch && actions && <button type="button" className={campaignPrimary} onClick={() => actions.report(watch.scene)}>
            {watch.shortfall ? 'Join supply report' : 'Join off-duty watch'}</button>}
          {lastConversation && actions && <button type="button" className={campaignControl} onClick={() => actions.report(lastConversation)}>
            Revisit the return conversation</button>}
          {resident && !busy && <button type="button" className={campaignControl} onClick={() =>
            void updateSave(current => setLieutenantResidence(current, book, actor, false))}>Return to the local base</button>}
        </div>
      </section>}
    </div>
  }

  const ally = book.allies?.find(row => row.heroine === actor || row.partner === actor)
  const companion = entry.kind === 'General' ? ally?.member : actor
  const date = book.dates?.find(row => row.companion === companion)
  const member = save.crew.find(row => row.outfit === companion)
  const bond = member?.bond
  const trail = date && book.cabinEvenings?.find(row => 'companion' in row.source && row.source.companion === date.companion)
  const required = date && dateEntryRequirements(book, date).find(id => !isComplete(id))
  const upcoming = date?.milestones.find(row => !save.story.seen.includes(row.scene))
  const after = upcoming?.after && !isComplete(upcoming.after) ? upcoming.after : undefined
  const gate = required ?? after
  const quest = gate ? navigation.quests.get(gate) : undefined
  const progressQuest = required ? nextChapter ?? quest : quest
  const threshold = bond && BOND_TUNING.toRank[bond.rank + 1]
  const rankShortfall = bond && upcoming ? rapportToRank(bond, upcoming.rank) : 0
  const rankGate = bond && upcoming && upcoming.rank > bond.rank
    ? Array.from({ length: upcoming.rank - bond.rank }, (_, index) => bond.rank + index + 1)
      .find(rank => !gateOpenFor(book.story, save)(rank))
    : undefined
  const venue = upcoming?.port && book.supply?.ports.find(row => row.id === upcoming.port)
  const met = !!(bond && upcoming && !gate && bond.rank >= upcoming.rank)
  const credit = date?.awards.find(row => !isComplete(row.quest))
  const creditQuest = credit && navigation.quests.get(credit.quest)
  const chat = trail && bond ? cabinChatRapport(book, trail) * catchUpFactor(bond.rank, save.crew.map(row => row.bond.rank)) : 0
  const overnightRank = date?.overnightRank ?? 10
  const stay = trail && canStay(save, book, trail)
  const completed = date?.milestones.filter(row => save.story.seen.includes(row.scene)) ?? []
  const consent = ally && actions?.canVisit && sharedConsentOffer(save, book, ally)
  const shared = actions?.shared(actor)
  const sharedActor = ally && (actor === ally.partner ? ally.heroine : ally.partner)
  const sharedCabin = ally && book.cabinEvenings?.some(row => 'trio' in row.source && row.source.trio === ally.heroine)
  return <div className="relationships-pane">
    <div className="relationship-grid">
      <section className="relationship-card" aria-label="Current rapport">
        <h3>Captain’s rapport</h3>
        {bond ? <>
          <p className="relationship-highlight">Rank {bond.rank} · {bond.path === 'heart' ? 'Dating' : bond.path === 'trust' ? 'Friends' : 'Building trust'}</p>
          {threshold ? <>
            <p>{bond.rapport.toLocaleString()} / {threshold} rapport to Rank {bond.rank + 1}</p>
            <progress aria-label={'Rapport toward Rank ' + (bond.rank + 1)} className="relationship-progress"
              max={threshold} value={Math.min(threshold, bond.rapport)} />
          </> : <p>Maximum rapport rank</p>}
        </> : <p>{entry.kind === 'General' ? 'Rapport opens after release and the quarters settlement.' : 'Recruit this Uma to begin earning rapport.'}</p>}
      </section>
      <section className="relationship-card relationship-next" aria-label="Next milestone">
        <p className="relationship-muted">Next milestone</p>
        <h3>{required ? entry.kind === 'General' ? 'Unlock personal visits' : 'Start the relationship' : upcoming ? dateVisitTitle(upcoming) : date ? 'Milestones complete' : 'Personal visits pending'}</h3>
        {quest && <p>Complete “{quest.title}”.</p>}
        {progressQuest && guide(progressQuest)}
        {!required && upcoming && <>
          <p className="relationship-highlight">{met ? 'Rank reached' : 'Rank ' + upcoming.rank}
            {!met && !!rankShortfall && ' · ' + rankShortfall.toLocaleString() + ' more rapport'}</p>
          {!met && !!rankShortfall && !!chat && <p className="relationship-muted">Cabin chats grant {chat} rapport at this rank.</p>}
          {rankGate !== undefined && <p>Rank {rankGate} also requires story progress.</p>}
          {venue && <p>Meet at {venue.name}.</p>}
          {met && <p>{venue && venue.id !== port ? 'Travel to the meeting port to play this milestone.' : 'Play this milestone on the next visit.'}</p>}
        </>}
        {!date && nextChapter && guide(nextChapter)}
      </section>
    </div>
    {date && !required && (book.stationStory ? visit(date.companion)
      : actions?.canVisit && dateAvailable(save, book, date) && canBookNightContact(save, book, [actor])
        && <button type="button" className={campaignPrimary} onClick={() => actions.visit(date.companion)}>Visit this evening</button>)}
    {trail && bond?.path === 'heart' && !required && save.captain.romance !== 'friends' && <p className="relationship-muted">
      {stay ? 'An overnight stay can be offered during a cabin visit.'
        : bond.rank < overnightRank ? 'Overnight visits open at Rank ' + overnightRank + '.' : 'The overnight option is offered on eligible cabin visits.'}
    </p>}
    {bond && (!!chat && threshold || creditQuest && credit || completed.length > 0) && <section className="relationship-card" aria-label="Rapport history">
      <details>
        <summary>Rapport sources and completed milestones</summary>
        {!!chat && threshold && <p>Cabin chats grant {chat} rapport at the current rank.</p>}
        {creditQuest && credit && threshold && <p>“{creditQuest.title}” grants {credit.rapport} base rapport.</p>}
        {completed.length > 0 && <ul className="relationship-history">
          {completed.map(row => <li key={row.scene}>{dateVisitTitle(row)}</li>)}
        </ul>}
      </details>
    </section>}
    {sharedCabin && sharedActor !== undefined && (consent || shared || !required && bond?.path === 'heart') &&
      <section className="relationship-card" aria-label="Shared evenings">
        <h3>Shared evenings</h3>
        <p>With {nameOf(book.story, sharedActor)}</p>
        {consent && actions ? <button type="button" className={campaignControl} onClick={() => actions.discuss(actor)}>Discuss a shared evening</button>
          : shared ? <button type="button" className={campaignControl} onClick={shared}>Invite both to an evening</button>
            : <p className="relationship-muted">{ally?.pairFlag && save.story.flags.includes(ally.pairFlag)
              ? 'Both partners must be available together with a visit left tonight.'
              : 'Reach each partner’s overnight rank and finish any ready personal milestones to discuss an invitation.'}</p>}
      </section>}
  </div>
}
