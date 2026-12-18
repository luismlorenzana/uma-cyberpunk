import type { EditionFixedSprite } from '@cyber/domain'
import type { StageLayout } from '@luismlorenzana/uma-stage'
import { useState } from 'react'
import { BattleView } from '../battle/BattleView'
import { groundObjective } from '../battle/ground-objective'
import { resume, type Session } from '../battle/session'
import type { EditionBattleRun } from './progress'

export default function EditionTactics({ layout, battle, save, close, retry, continueChapter, reward, sprites }: {
  layout: StageLayout
  battle: EditionBattleRun
  save: (next: Session) => void
  close: () => void
  retry: () => void
  continueChapter: () => void
  reward?: { xp: number; materials: number }
  sprites?: readonly EditionFixedSprite[]
}) {
  const [session] = useState(() => resume(battle.input, battle.actions))
  if ('error' in session) return <div className="edition-panel" role="alert">
    <p>This operation could not resume.</p><button onClick={retry}>Restart operation</button><button onClick={close}>Back to party</button>
  </div>
  const finished = battle.result && battle.actions !== session.actions ? resume(battle.input, battle.actions) : session
  const result = 'error' in finished ? undefined : finished.state.result?.winner
  if (result) return <section className="edition-panel" aria-label="Operation result">
    <h1>{result === 'squad' ? 'Operation complete' : 'Operation failed'}</h1>
    {battle.readiness && Object.keys(battle.readiness).length > 0 && <ul aria-label="Relationship readiness">
      {battle.input.units.flatMap(unit => {
        const bonus = unit.ref && battle.readiness?.[unit.ref.id]
        return bonus ? [<li key={unit.id}>{unit.label} · {[bonus.core && '+1 Core armor', bonus.charge && '+1 opening Charge'].filter(Boolean).join(' · ')}</li>] : []
      })}
    </ul>}
    {result === 'squad' && reward && <p>First clear · {reward.xp} XP per deployed crew member · {reward.materials} rig materials</p>}
    {result === 'squad' ? <button onClick={continueChapter}>Continue to aftermath</button> : <button onClick={retry}>Retry operation</button>}
    <button onClick={close}>Back to party</button>
  </section>
  return <BattleView layout={layout} session={session} control={{ squad: 'player', enemy: 'ai' }}
    debug={false} fitBoard editionSprites={sprites} objectiveLabel={groundObjective(battle.input.objective, battle.input.units)}
    onCommit={save} onEnd={save} quitLabel="Pause" onQuit={close} />
}
