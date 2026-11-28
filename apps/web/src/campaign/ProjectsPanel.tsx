import {
  observeManagement, assignPost, awayMembers, campaignSupport, freePlace, fundPortProject, installedSystems,
  LEVEL3_RESEARCH, moduleAt, MODULES_BY_ID, placeModule, placeProblem, portProjectOpen, powerChoice,
  projectPort, PROJECTS_BY_ID, reactorPips, researchProblem, shipPosts, startResearch, startSupply, SUPPLY_KINDS,
  upgradeModule, upgradeProblem, type CampaignBook, type Cost, type ModuleId, type Save, type SupplyPort, type Wallet,
} from '@cyber/domain'
import { updateSave } from '../save/game'
import { nameOf } from '../story/runner'
import { cutterDriveBay } from './station-travel'
import { advanceStationWatches } from './watch'
import { campaignControl } from './CampaignQuestRow'

const refits = ['engines', 'engineering', 'hangar', 'quarters', 'sensors', 'battery', 'lab'] as const
const nights = (count: number) => count + (count === 1 ? ' night' : ' nights')
function costLabel(cost: Cost) {
  return [cost.credits && cost.credits + ' Credits', cost.alloy && cost.alloy + ' Ship Alloy', cost.data && cost.data + ' Data'].filter(Boolean).join(' · ')
}
function missingCost(wallet: Wallet, cost: Cost) {
  return costLabel({ credits: Math.max(0, cost.credits - wallet.credits), alloy: Math.max(0, cost.alloy - wallet.alloy), data: Math.max(0, cost.data - wallet.data) })
}

export function ProjectsPanel({ book, save, port, onlyProject, mode, showReport }: {
  book: CampaignBook; save: Save; port: SupplyPort; onlyProject?: string; mode?: 'projects' | 'refits'
  showReport?: (scene: string) => void
}) {
  const projects = book.projects?.filter(project => mode !== 'refits' && (!onlyProject || onlyProject === project.id)
    && (mode === 'projects' ? projectPort(book, project) === port.id : portProjectOpen(book, save, project, port.id))) ?? []
  const ashore = campaignSupport(book, save).ashore
  const crew = save.crew.filter(member => !member.expeditionOnly && !ashore.has(member.outfit))
  const away = new Set(awayMembers(save.operations, save.squads))
  const posts = shipPosts(save.ship).filter(({ module }) => module === 'engineering' || module === 'hangar' || module === 'log')
  const locked = !!(save.expedition || save.mission || save.pairScene || save.campaignDay.pending)
  const researchIds = new Set<string>(save.ship.research.current ? [save.ship.research.current.id] : [])
  for (const id of refits) {
    const module = moduleAt(save.ship, id)
    const definition = MODULES_BY_ID.get(id)!
    if (module && module.level > 0 && module.level < 3) researchIds.add(LEVEL3_RESEARCH[definition.family])
  }

  function change(action: (save: Save) => Save) {
    void updateSave(current => {
      const stock = current.campaignSupply ?? (book.supply ? startSupply(book.supply) : undefined)
      if (!stock || stock.port !== port.id || current.expedition || current.mission || current.pairScene || current.campaignDay.pending) return current
      const selected = action(current)
      return selected === current ? current : observeManagement(current, { ...selected, campaignSupply: selected.campaignSupply ?? stock })
    })
  }

  const pending = mode === 'projects' ? projects.some(project => (save.campaignProjects[project.id] ?? 0) > 0)
    : mode === 'refits' && (save.ship.modules.some(module => !!module.building) || !!save.ship.research.current)

  return <section aria-label={mode === 'projects' ? 'Port projects' : mode === 'refits' ? 'Cutter refits' : 'Projects and refits'}
    className="management-detail">
    {pending && book.fourAct && <div className="management-actions">
      <button type="button" className={campaignControl} disabled={locked} onClick={() =>
        change(current => advanceStationWatches(current, book, 1))}>Advance watch</button>
      <p>Project and refit timers tick at dawn.</p>
    </div>}
    {locked && <p className="management-block">Finish the current activity before starting work.</p>}
    {mode === 'projects' && <div className="management-heading"><h2>{port.name}</h2><span>Local projects</span></div>}
    {mode === 'projects' && !projects.length && <p>No projects are listed at this port.</p>}
    {projects.length > 0 && <div className="management-card-grid">
      {projects.map(project => {
        const left = save.campaignProjects[project.id]
        const open = portProjectOpen(book, save, project, port.id)
        const quest = project.base && book.quests.find(row => row.id === project.base?.quest)
        const requirement = quest ? 'Complete ' + quest.title + '.' : project.base ? 'Establish the liberation base.' : 'Appoint the local sector officer.'
        const short = Math.max(0, project.alloy - save.wallet.alloy)
        const report = project.base?.scenes[left === 0 ? (save.story.seen.includes(project.base.scenes.open) ? 'visit' : 'open')
          : left === undefined ? (short ? 'shortfall' : 'look') : 'funded']
        const canHear = report && (left === undefined || left === 0 || left === project.days)
          && book.scenes.get(report)?.cast.every(({ outfit }) => outfit === undefined || crew.some(member => member.outfit === outfit) && !away.has(outfit))
        return <article key={project.id} className="management-row">
          <h3>{project.title}</h3>
          <p>{SUPPLY_KINDS.flatMap(kind => project.production[kind] || project.upkeep[kind]
            ? [kind + ' +' + project.production[kind] + ' · upkeep ' + project.upkeep[kind]] : []).join(' / ')} per night</p>
          {left === undefined ? <>
            <p className="font-semibold">{project.alloy} Ship Alloy · {nights(project.days)}</p>
            {!open && <p className="management-block">{requirement}</p>}
            {open && short > 0 && <p className="management-block">Need {short} more Ship Alloy.</p>}
            <button type="button" className={campaignControl} disabled={locked || !open || short > 0}
              onClick={() => change(current => fundPortProject(current, book, project))}>Fund project</button>
          </> : <p>{left ? nights(left) + ' left' : 'Operating'}</p>}
          {open && report && canHear && showReport &&
            <button type="button" className={campaignControl} onClick={() => showReport(report)}>Project report</button>}
        </article>
      })}
    </div>}
    {!onlyProject && mode !== 'projects' && <details open={mode === 'refits' || undefined}>
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">Cutter equipment and duties</summary>
      <div className="space-y-2">
        {mode === 'refits' && <dl className="management-metrics">
          <div><dt>Credits</dt><dd>{save.wallet.credits}</dd></div>
          <div><dt>Ship Alloy</dt><dd>{save.wallet.alloy}</dd></div>
          <div><dt>Data</dt><dd>{save.wallet.data}</dd></div>
        </dl>}
        {!pending && <p>Refit and research timers tick at dawn.</p>}
        <div className="management-card-grid">{refits.map(id => {
          const module = moduleAt(save.ship, id)
          const definition = MODULES_BY_ID.get(id)!
          const next = definition.levels[module?.level ?? 0]
          const drive = id === 'engines' && !module ? cutterDriveBay(save) : null
          const slot = !module ? freePlace(save.ship, id) : null
          const problem = module ? upgradeProblem(save.ship, save.wallet, id) : drive ? drive.problem
            : slot ? placeProblem(save.ship, save.wallet, id, slot.deck, slot.slot) : 'No free module slot.'
          const reason = next && problem === 'Not enough in the wallet' ? 'Need ' + missingCost(save.wallet, next.cost) + '.' : problem
          function refit(current: Save, target: ModuleId) {
            const installed = moduleAt(current.ship, target)
            if (!!module !== !!installed || module?.level !== installed?.level) return current
            const hull = target === 'engines' && !installed ? cutterDriveBay(current).ship : current.ship
            const free = !installed && freePlace(hull, target)
            const result = installed ? upgradeModule(current.ship, current.wallet, target)
              : free && placeModule(hull, current.wallet, target, free.deck, free.slot)
            return result ? { ...current, ...result } : current
          }
          return <article key={id} className="management-row">
            <div className="management-heading">
              <h3>{definition.name}</h3>
              <span>{module?.building ? 'In progress' : module ? 'Lv ' + module.level : 'Uninstalled'}</span>
            </div>
            {module?.building ? <p>Lv {module.building.level} · {nights(module.building.left)} left</p>
              : next ? <>
                <p>{id === 'quarters' && book.fourAct ? 'Cutter quarters. Build Habitats for permanent station berths.' : next.adds}</p>
                <p className="font-semibold">{costLabel(next.cost)} · {nights(next.watches)}</p>
                {reason && <p className="management-block">{reason}</p>}
                <button type="button" className={campaignControl} disabled={locked || !!reason}
                  onClick={() => change(current => refit(current, id))}>{module ? 'Upgrade to Lv ' + (module.level + 1) : 'Install ' + definition.name}</button>
              </> : <p>Maximum level</p>}
          </article>
        })}</div>
        {researchIds.size > 0 && <details>
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">Refit research</summary>
          {!moduleAt(save.ship, 'lab') && <p className="management-block">Install the Lab above to start research.</p>}
          <div className="management-card-grid">{[...researchIds].map(id => {
            const project = PROJECTS_BY_ID.get(id)!
            const current = save.ship.research.current
            const left = current?.id === id ? current.left : undefined
            const done = save.ship.research.done.includes(id)
            const problem = researchProblem(save.ship, save.wallet, id)
            const duration = project.watches - Number((moduleAt(save.ship, 'lab')?.level ?? 0) >= 2 && project.watches >= 2)
            return <article className="management-row" key={id}>
              <h3>{project.name}</h3><p>{project.does}</p>
              {done ? <p>Complete</p> : left !== undefined ? <p>{nights(left)} left</p> : <>
                <p>{project.data} Data · {nights(duration)}</p>
                {problem && <p className="management-block">{problem === 'Not enough Data' ? 'Need ' + (project.data - save.wallet.data) + ' more Data.' : problem}</p>}
                <button type="button" className={campaignControl} disabled={locked || !!problem} onClick={() =>
                  change(currentSave => { const result = startResearch(currentSave.ship, currentSave.wallet, id); return result ? { ...currentSave, ...result } : currentSave })
                }>Research {project.name}</button>
              </>}
            </article>
          })}</div>
        </details>}
        <h3 className="font-semibold">Battle systems · {reactorPips(save.ship)} pips available</h3>
        <div className="management-actions">
          {installedSystems(save.ship).map(id => {
            const running = save.ship.powered.includes(id)
            const canPower = running || !!powerChoice(save.ship, [...save.ship.powered, id])
            return <div className="space-y-1" key={id}>
              <button type="button" className={campaignControl} aria-pressed={running} disabled={locked || !canPower}
                onClick={() => change(current => {
                  const active = current.ship.powered
                  const powered = powerChoice(current.ship, active.includes(id) ? active.filter(system => system !== id) : [...active, id])
                  return powered ? { ...current, ship: { ...current.ship, powered } } : current
                })}>{MODULES_BY_ID.get(id)!.name} · {running ? 'Powered' : 'Off'}</button>
              {!canPower && <p className="management-block">Free reactor power or upgrade cutter Engineering.</p>}
            </div>
          })}
        </div>
        {!!posts.length && !crew.length && <p>Invite crew aboard to fill cutter posts.</p>}
        {posts.map(post => {
          const held = crew.find(({ post: assignment }) => assignment?.module === post.module && assignment.index === post.index)
          return <label key={post.module + ':' + post.index} className="management-filter capitalize">
            {post.kind}
            <select value={held?.outfit ?? ''} disabled={locked || !crew.length} onChange={event => {
              const selection = Number(event.currentTarget.value)
              change(current => {
                if (!selection) {
                  const holder = current.crew.find(({ post: assigned }) => assigned?.module === post.module && assigned.index === post.index)
                  return holder ? assignPost(current, holder.outfit, null) : current
                }
                return current.crew.some(({ outfit }) => outfit === selection) && !campaignSupport(book, current).ashore.has(selection)
                  ? assignPost(current, selection, post) : current
              })
            }}>
              <option value="">Unassigned</option>
              {crew.map(({ outfit }) => <option key={outfit} value={outfit}>{nameOf(book.story, outfit)}</option>)}
            </select>
          </label>
        })}
      </div>
    </details>}
  </section>
}
