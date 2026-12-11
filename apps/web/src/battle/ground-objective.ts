import { objectiveProgress as engineProgress, type BattleState, type Objective, type UnitInput } from '@cyber/battle'

export function groundObjective(objective: Objective, units: readonly UnitInput[]) {
  switch (objective.kind) {
    case 'defeatAll': return 'Clear the opposition'
    case 'defeatLeader': return 'Subdue the commander'
    case 'reach': return 'Reach the marked zone'
    case 'hold': return 'Hold for ' + objective.rounds + (objective.rounds === 1 ? ' round' : ' rounds')
    case 'escort': return 'Escort ' + (units.find(unit => unit.id === objective.unit)?.label ?? 'the protected unit') + ' to the marked zone'
    case 'hack': return objective.last ? 'Secure the channels before the final terminal'
      : objective.count === 1 ? 'Secure the marked terminal' : 'Secure ' + objective.count + ' terminals'
    case 'freeLeader':
      if (objective.collar === 'latch') return 'Reach ' + (units.find(unit => unit.side === 'enemy' && unit.leader)?.label ?? 'the civilian') + ' and open her Collar'
      return objective.collar === 'rigBreak' ? 'Break the Collar' : 'Release the protected leader'
  }
}

export function objectiveProgress(state: BattleState) {
  const objective = state.input.objective
  const { value, of } = engineProgress(state)
  switch (objective.kind) {
    case 'hold': return value + '/' + of + ' rounds'
    case 'hack': return value + '/' + of + ' terminals'
    case 'defeatAll': return (of - value) + ' enemies remaining'
    case 'escort': {
      const target = state.units.find(unit => unit.id === objective.unit)
      return target ? 'Escort Core ' + target.hp.core + '/' + target.maxHp.core : undefined
    }
  }
}
