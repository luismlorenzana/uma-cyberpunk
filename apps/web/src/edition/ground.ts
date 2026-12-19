import { validateEditionOperation, type EditionCatalog, type EditionChapterPlan, type Mission } from '@cyber/domain'
import type { EditionProgress, EditionRun } from './progress'
import { applyEditionGroundReadiness, consumeEditionRest, editionGroundReadiness, spendEditionMorale } from './relationships'

export function prepareEditionGround(catalog: EditionCatalog, plan: EditionChapterPlan, mission: Mission,
  progress: EditionProgress, run: EditionRun): EditionRun {
  const input = validateEditionOperation(catalog, plan, mission, catalog.scenarios[mission.id], run.pair, {
    roles: progress.roles, xp: progress.xp, rigs: progress.rigs, workshop: progress.workshop, recovery: progress.recovery,
  })
  const readiness = editionGroundReadiness(progress, input.units.flatMap(unit => unit.side === 'squad' && unit.ref ? [unit.ref.id] : []), !!catalog.social)
  const units = input.units.map(unit => unit.side === 'squad' && unit.ref ? applyEditionGroundReadiness(unit, readiness[unit.ref.id]) : unit)
  return { ...run, battle: { mission: mission.id, input: { ...input, units }, actions: [], readiness } }
}

export function commitEditionGround(progress: EditionProgress, catalog: EditionCatalog, plan: EditionChapterPlan, mission: Mission) {
  const current = progress.runs[plan.id]
  if (current?.battle?.mission !== mission.id || current.battle.started) return progress
  const prepared = current.battle.locked ? current : prepareEditionGround(catalog, plan, mission, progress, current)
  const ready = prepared.battle!
  let next = progress
  if (!ready.locked) {
    const bonuses = Object.entries(ready.readiness ?? {})
    next = spendEditionMorale(consumeEditionRest(progress, bonuses.flatMap(([seat, boost]) => boost.charge ? [seat] : []), 'ground'),
      bonuses.flatMap(([seat, boost]) => boost.morale ? [[seat, boost.morale]] : []))
  }
  return { ...next, runs: { ...next.runs, [plan.id]: { ...prepared, battle: { ...ready, started: true, locked: true } } } }
}

export function retryEditionGround(run: EditionRun) {
  return run.battle ? { ...run, battle: { ...run.battle, actions: [], result: undefined, started: false } } : run
}
