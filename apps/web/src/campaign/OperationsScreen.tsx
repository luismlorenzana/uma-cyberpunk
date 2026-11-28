
import { useMemo, useState } from 'react'
import { PARTS_BY_ID, type CampaignBook, type CampaignQuest, type Save } from '@cyber/domain'
import { campaignControl, CampaignQuestRow } from './CampaignQuestRow'
import { campaignActs, campaignQuestAccess, operationTypes, operationStates, type CampaignNavigation, type OperationBrowse } from './navigation'
import { salvageBlock, salvageCrew, salvageOptions, type SalvageContract } from './salvage'
import { nameOf } from '../story/runner'

const option = 'campaign-field'
const stateNames = { Ready: 'Ready here', Travel: 'Travel required', All: 'All statuses', Completed: 'Completed', Locked: 'Locked' } as const
const stateOrder = { Ready: 0, Travel: 1, Locked: 2, Completed: 3 } as const
const pageSize = 16

export default function OperationsScreen({ book, save, port, complete, navigation, open, travel, browse, onBrowse, startSalvage, expeditions, finale }: {
  book: CampaignBook; save: Save; port?: string; complete: ReadonlySet<string>; navigation: CampaignNavigation
  open: (quest: CampaignQuest) => void; travel: (destination?: string) => void
  browse: OperationBrowse; onBrowse: (state: OperationBrowse) => void
  startSalvage?: (contract: SalvageContract, outfit: number) => void
  expeditions?: () => void; finale?: () => void
}) {
  const [selectedLead, setSelectedLead] = useState<number>()
  const { type, act, state, search, page } = browse
  const ports = useMemo(() => new Map(book.supply?.ports.map(row => [row.id, row.name])), [book])
  const exclude = useMemo(() => new Set([
    ...book.recruits?.map(recruit => recruit.signOn) ?? [],
    ...book.cutterVisits?.keys() ?? [],
    ...book.allies?.flatMap(ally => ally.pairConsent ?? []) ?? [],
  ]), [book])
  const inventory = useMemo(() => book.quests.filter(quest => !exclude.has(quest.id)).map(quest => {
    const actor = navigation.operationActors.get(quest.id)
    const subject = actor === undefined ? undefined : nameOf(book.story, actor)
    const access = campaignQuestAccess(quest, book, save, port, complete)
    const act = navigation.acts.get(quest.id) ?? 'Shared'
    return {
      quest, subject, access, act,
      kind: quest.encounter ? book.commands.has(quest.encounter) ? 'Ship' : 'Ground' : 'Story',
      search: [quest.title, subject, access.destination?.name, act].filter(Boolean).join(' ').toLocaleLowerCase(),
    }
  }), [book, complete, exclude, navigation, port, save])
  const query = search.trim().toLocaleLowerCase()
  const scope = inventory.filter(row => (type === 'All' || type === row.kind) && (act === 'All acts' || act === row.act) && row.search.includes(query))
  const counts = { Ready: 0, Travel: 0, Completed: 0, Locked: 0, All: scope.length }
  for (const row of scope) counts[row.access.state]++
  const matching = state === 'All' ? [...scope].sort((a, b) => stateOrder[a.access.state] - stateOrder[b.access.state])
    : scope.filter(row => row.access.state === state)
  const current = Math.min(page, Math.max(Math.ceil(matching.length / pageSize) - 1, 0))
  const leads = type === 'Salvage' ? salvageCrew(save, book) : []
  const lead = selectedLead !== undefined && leads.includes(selectedLead) ? selectedLead : leads[0]
  const contracts = type === 'Salvage' ? salvageOptions(save, book).filter(row => row.title.toLocaleLowerCase().includes(query)) : []
  const blocker = contracts.length ? salvageBlock(save, book, lead) : undefined
  return <section aria-labelledby="operations-title" className="space-y-3">
    <header className="operations-head">
      <div><h1 id="operations-title" className="campaign-screen-title">Operations</h1>
        {port && ports.has(port) && <p className="text-xs text-slate-300">{ports.get(port)}</p>}</div>
      {type !== 'Salvage' && <div className="operations-summary" aria-label="Operation status counts">
        <span><strong>{counts.Ready}</strong> ready here</span>
        <span><strong>{counts.Travel}</strong> reachable by travel</span>
        <span><strong>{counts.Completed}</strong> completed</span>
      </div>}
    </header>
    {(expeditions || finale) && <div className="operations-links" aria-label="Campaign planning">
      {expeditions && <button type="button" className={campaignControl} onClick={expeditions}>Expeditions</button>}
      {finale && <button type="button" className={campaignControl} onClick={finale}>Finale</button>}
    </div>}
    <div className="campaign-filters operations-filters">
      <label className="grid gap-1 text-xs"><span id="operation-type">Type</span><select aria-labelledby="operation-type" className={option} value={type} onChange={e => onBrowse({ ...browse, type: e.currentTarget.value as typeof type, page: 0 })}>
        {operationTypes.filter(value => value !== 'Salvage' || book.fourAct).map(value => <option key={value}>{value}</option>)}</select></label>
      {type !== 'Salvage' && <><label className="grid gap-1 text-xs"><span id="operation-act">Act</span><select aria-labelledby="operation-act" className={option} value={act} onChange={e => onBrowse({ ...browse, act: e.currentTarget.value as typeof act, page: 0 })}>
        {['All acts', ...campaignActs].map(value => <option key={value}>{value}</option>)}</select></label>
      <label className="grid gap-1 text-xs"><span id="operation-status">Status</span><select aria-labelledby="operation-status" className={option} value={state} onChange={e => onBrowse({ ...browse, state: e.currentTarget.value as typeof state, page: 0 })}>
        {operationStates.map(value => <option key={value} value={value}>{stateNames[value]} · {counts[value]}</option>)}</select></label></>}
      <label className="operations-search grid gap-1 text-xs">Search
        <input className={option} placeholder="Operation, character or port" aria-label="Search operations"
          type="search" value={search} onChange={e => onBrowse({ ...browse, search: e.currentTarget.value, page: 0 })} />
      </label>
    </div>
    {type === 'Salvage' ? <>
      {lead !== undefined && <label className="flex flex-wrap items-center gap-2 text-sm">Sortie lead
        <select className={option} value={lead} onChange={event => setSelectedLead(Number(event.currentTarget.value))}>
          {leads.map(outfit => <option key={outfit} value={outfit}>{nameOf(book.story, outfit)}</option>)}
        </select>
      </label>}
      {!contracts.length && <p className="text-sm text-slate-300">Clear a ground battle, then dock at Homestretch or an operating base.</p>}
      {blocker && <p className="text-sm text-amber-200">{blocker}</p>}
      {contracts.map(row => <article key={row.key} className="rounded-xl border border-white/10 bg-[#101b2d] p-3">
        <h2 className="font-semibold">{row.title}</h2>
        <p className="text-sm">1 watch · {row.reward} Hangar Alloy on victory</p>
        {row.recipe && !save.salvage?.clears[row.key] && <p className="text-sm">First clear · {PARTS_BY_ID.get(row.recipe.part)?.name} recipe</p>}
        {!row.reward && <p className="text-sm">Spend Hangar Alloy before launching.</p>}
        <button type="button" className={campaignControl + ' disabled:opacity-40'}
          disabled={!!blocker || !row.reward}
          onClick={() => { if (lead !== undefined) startSalvage?.(row.key, lead) }}>Launch salvage</button>
      </article>)}
    </> : <>
    <ol className="operations-list" aria-label="Matching operations">
      {matching.slice(current * pageSize, (current + 1) * pageSize).map(({ quest, access, subject }) => <CampaignQuestRow key={quest.id}
        quest={quest} book={book} save={save} port={port} complete={complete} navigation={navigation} open={open} travel={travel} access={access} subject={subject} />)}
      {matching.length === 0 && <li className="flex flex-wrap items-center gap-2 p-3 text-sm text-slate-300">
        <p>{state === 'Ready' && !query ? 'No operations are ready at this port.' : 'No operations match these filters.'}</p>
        {state === 'Ready' && counts.Travel > 0 && <button type="button" className={campaignControl}
          onClick={() => onBrowse({ ...browse, state: 'Travel', page: 0 })}>Show operations requiring travel</button>}
        {(state !== 'All' || act !== 'All acts' || type !== 'All' || query) && <button type="button" className={campaignControl}
          onClick={() => onBrowse({ type: 'All', act: 'All acts', state: 'All', search: '', page: 0 })}>Reset filters</button>}
      </li>}
    </ol>
    {matching.length > pageSize && <div className="flex gap-2">
      <button type="button" className={campaignControl + ' disabled:opacity-35'} disabled={current === 0} onClick={() => onBrowse({ ...browse, page: current - 1 })}>Previous</button>
      <p className="self-center text-xs text-slate-300">{current * pageSize + 1}–{Math.min((current + 1) * pageSize, matching.length)} of {matching.length}</p>
      <button type="button" className={campaignControl + ' disabled:opacity-35'} disabled={(current + 1) * pageSize >= matching.length}
        onClick={() => onBrowse({ ...browse, page: current + 1 })}>Next</button>
    </div>}</>}
  </section>
}
