import type { EditionArtFile, EditionFixedSprite } from '@cyber/domain'
import type { StageLayout } from '@luismlorenzana/uma-stage'
import { useState } from 'react'
import { BattleView } from '../battle/BattleView'
import { groundObjective } from '../battle/ground-objective'
import { resume, type Session } from '../battle/session'
import { useEditionArtUrl } from './looks'
import { editionGroundReadinessText } from './relationships'
import type { EditionBattleRun } from './progress'

export default function EditionTactics({ layout, battle, save, close, backLabel, retry, continueChapter, reward, sprites, backdrop, npcTextOnly }: {
  npcTextOnly?: boolean
  layout: StageLayout
  battle: EditionBattleRun
  save: (next: Session) => void
  close: () => void
  backLabel: string
  retry: () => void
  continueChapter: () => void
  reward?: { xp: number; materials: number }
  sprites?: readonly EditionFixedSprite[]
  backdrop?: EditionArtFile
}) {
  const backdropUrl = useEditionArtUrl(backdrop)
  const [session] = useState(() => resume(battle.input, battle.actions))
  if ('error' in session) return <div className="edition-panel" role="alert">
    <p>This operation could not resume.</p><button onClick={retry}>Restart operation</button><button onClick={close}>{backLabel}</button>
  </div>
  const finished = battle.result && battle.actions !== session.actions ? resume(battle.input, battle.actions) : session
  const result = 'error' in finished ? undefined : finished.state.result?.winner
  if (result) return <section className="edition-panel" aria-label="Operation result">
    <h1>{result === 'squad' ? 'Operation complete' : 'Operation failed'}</h1>
    {battle.readiness && Object.keys(battle.readiness).length > 0 && <ul aria-label="Relationship readiness">
      {battle.input.units.flatMap(unit => {
        const bonus = unit.ref && battle.readiness?.[unit.ref.id]
        return bonus ? [<li key={unit.id}>{unit.label} · {editionGroundReadinessText(bonus)}</li>] : []
      })}
    </ul>}
    {result === 'squad' && reward && <p>First clear · {reward.xp} XP per deployed crew member · {reward.materials} rig materials</p>}
    {result === 'squad' ? <button onClick={continueChapter}>Continue to aftermath</button> : <button onClick={retry}>Retry operation</button>}
    <button onClick={close}>{backLabel}</button>
  </section>
  return <BattleView layout={layout} session={session} control={{ squad: 'player', enemy: 'ai' }}
    debug={false} fitBoard npcTextOnly={npcTextOnly} editionSprites={sprites} boardBackdrop={backdropUrl} objectiveLabel={groundObjective(battle.input.objective, battle.input.units)}
    onCommit={save} onEnd={save} quitLabel="Pause" onQuit={close} />
}
