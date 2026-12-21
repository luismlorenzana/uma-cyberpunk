import { editionBridgeManifest, editionSortieResult, EDITION_RETURN_FUEL, EDITION_SHARED_CUTTER, type EditionBridgeRun,
  type EditionChapterPlan, type Mission, type Speaker } from '@cyber/domain'
import { scenePlaceName } from '../story/ScenePlayer'
import EditionBridge from './EditionBridge'
import { nameOf } from '../story/runner'
import { advanceEditionStation, editionBridgePairs, editionBridgeShortfall, editionCutter, issueEditionOrder, launchEditionBridge,
  orderEditionCutter, provisionEditionBridge, retryEditionBridge, settleEditionBridge } from './fleet'
import { editionUnderway } from './expeditions'
import type { LoadedEdition } from './load'
import { advanceEditionChapter, type EditionProgress, type EditionRun } from './progress'
import { editionBridgeReadiness } from './relationships'

export default function EditionBridgeScreen({ release, plan, progress, run, update, groundRun, close, canonical }: {
  canonical?: boolean
  release: LoadedEdition
  plan: EditionChapterPlan
  progress: EditionProgress
  run: EditionRun
  update: (change: (current: EditionProgress) => EditionProgress) => void
  groundRun: (run: EditionRun, mission: Mission, state: EditionProgress) => EditionRun
  close: () => void
}) {
  const bridge = run.bridge!
  const catalog = release.catalog
  const sortie = catalog.sorties?.[bridge.sortie]
  if (!sortie) return <main className="edition-panel" role="alert"><h1>Sortie unavailable</h1><button onClick={close}>Back to Operations</button></main>
  const pairs = sortie.scope === 'system' ? [] : editionBridgePairs(catalog, progress, plan, bridge.sortie)
  const chosen = bridge.pair ?? run.pair
  const vessel = bridge.vessel ?? (sortie.scope === 'system' ? EDITION_SHARED_CUTTER : chosen ?? '')
  const cutter = editionCutter(progress, vessel)
  const seats = editionBridgeManifest(catalog, plan, chosen)
  function edit(next: EditionBridgeRun) {
    update(state => {
      const active = state.runs[plan.id]
      return active?.bridge === bridge ? { ...state, runs: { ...state.runs, [plan.id]: { ...active, bridge: next } } } : state
    })
  }
  function settle() {
    update(state => {
      const saved = state.runs[plan.id]
      if (!saved?.bridge) return state
      const next = !saved.bridge.input && state.clearedApproaches?.includes(saved.bridge.sortie)
        ? { ...state, runs: { ...state.runs, [plan.id]: { ...saved, bridge: undefined } } }
        : settleEditionBridge(state, catalog, plan.id)
      if (next === state) return state
      const active = next.runs[plan.id]!
      const chapter = release.story.chapters[plan.id]!
      if (bridge.placement === 'completion') return advanceEditionChapter(next, active, chapter, plan)
      if (bridge.placement !== 'deployment') return next
      const mission = chapter.missions.find(row => row.id === bridge.mission)!
      return { ...next, runs: { ...next.runs, [plan.id]: groundRun(active, mission, next) } }
    })
  }
  if (!bridge.input && progress.clearedApproaches?.includes(bridge.sortie)) return <main className="edition-panel">
    <h1>Approach secured</h1><p>The earlier sortie opened this route.</p><button onClick={settle}>Continue operation</button>
  </main>
  const npcName = canonical ? (speaker: Speaker) => release.story.casting.minor.includes(String(speaker)) ? nameOf(release.story, speaker) : undefined : undefined
  return <EditionBridge npcName={npcName} run={bridge} sortie={sortie} seats={seats} catalog={catalog} baseArt={release.baseArt}
    relationshipReadiness={bridge.input ? bridge.readiness : editionBridgeReadiness(progress, seats, bridge.crew, !!catalog.social)}
    occupied={!bridge.input && (editionUnderway(progress) || Object.values(progress.runs).some(active => !!active.bridge?.input))}
    readiness={!cutter ? 'uncommissioned' : cutter.commissioned > progress.engineering.absoluteWatch ? 'building' : 'ready'}
    budget={editionBridgeShortfall(progress, vessel, sortie, bridge.relief) ?? undefined}
    pairs={pairs.map(entry => ({ id: entry.id, label: `Parties ${entry.parties.join(' and ')} · ${scenePlaceName(entry.system)}` }))}
    choosePair={pair => update(state => {
      const active = state.runs[plan.id]
      if (!active?.bridge || active.bridge.input || !pairs.some(entry => entry.id === pair)) return state
      return { ...state, runs: { ...state.runs, [plan.id]: { ...active,
        pair: plan.pair ? active.pair : pair, bridge: { ...active.bridge, pair, crew: {}, relief: undefined } } } }
    })}
    assign={(post, seat) => {
      if (!bridge.input && seats.some(entry => entry.id === seat)) {
        const crew = Object.fromEntries(Object.entries(bridge.crew ?? {}).filter(([, id]) => seat !== id))
        edit({ ...bridge, crew: { ...crew, [post]: seat } })
      }
    }}
    launch={() => update(state => launchEditionBridge(state, plan.id, vessel, seats, sortie, !!catalog.social))}
    provision={() => update(state => provisionEditionBridge(state, plan.id, vessel, sortie))}
    commission={() => update(state => orderEditionCutter(state, catalog, vessel))}
    advance={() => update(state => advanceEditionStation(state, catalog))}
    order={(turn, action) => edit(issueEditionOrder(bridge, turn, action))}
    retry={() => edit(retryEditionBridge(bridge))}
    withdraw={() => update(state => {
      const active = state.runs[plan.id]
      const spent = editionCutter(state, vessel)
      const result = active?.bridge && editionSortieResult(active.bridge)
      if (!active?.bridge?.input || !spent || result?.result !== 'lost') return state
      return { ...state, cutters: { ...state.cutters, [vessel]: { ...spent,
        integrity: result.hull, fuel: Math.max(0, spent.fuel - EDITION_RETURN_FUEL) } },
        runs: { ...state.runs, [plan.id]: { ...active, bridge: { ...active.bridge, vessel: undefined, input: undefined, actions: [], dialoguePhase: 'withdraw', withdrawnCast: active.bridge.input.presentation } } } }
    })}
    readCue={(id, count) => edit({ ...bridge, dialogue: { ...bridge.dialogue, [id]: count } })}
    settle={settle} close={close} />
}
