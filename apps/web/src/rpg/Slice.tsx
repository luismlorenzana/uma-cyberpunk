// The slice on its own: a title whose first tap wakes the sound, the fight, and what it hands back. The fight in progress is
// kept on this device in its own database, apart from every save the live game has; the shell's journal takes over later.
import type { Report, Turn } from '@cyber/rpg'
import type { TierName } from '@luismlorenzana/uma-stage/look'
import { TurnedStage } from '@luismlorenzana/uma-stage'
import Dexie, { type Table } from 'dexie'
import { useEffect, useMemo, useState } from 'react'
import { Battle } from './Battle'
import { standInSounds } from './sound'
import { FOUND } from './words'
import './ui/rpg.css'

interface Row { id: string; turns: readonly Turn[]; rewinds: number }
class SliceDb extends Dexie { fights!: Table<Row, string>; constructor() { super('cyber-rpg-slice'); this.version(1).stores({ fights: 'id' }) } }
const db = new SliceDb(), FIGHT = 'last-lift'

function Inside() {
  const ask = useMemo(() => new URLSearchParams(location.search), [])
  const sounds = useMemo(() => standInSounds(), [])
  useEffect(() => () => sounds.close(), [sounds])
  const [saved, setSaved] = useState<Row | null>()
  const [at, setAt] = useState<'title' | 'fight' | 'done'>('title')
  const [report, setReport] = useState<Report | null>(null)
  const [run, setRun] = useState(0)
  useEffect(() => { void db.fights.get(FIGHT).then((r) => setSaved(r?.turns.length ? r : null), () => setSaved(null)) }, [run])
  const start = (fresh: boolean) => { sounds.play('turn.confirm'); if (fresh) { setSaved(null); void db.fights.delete(FIGHT) } setAt('fight') }
  if (at === 'fight') return <Battle key={run} encounter={FIGHT} sounds={sounds} who={{ her: 'night-ferry' }} debug={ask.has('debug')} tier={(ask.get('tier') as TierName | null) ?? 'medium'}
    {...(saved && { saved })} onTurn={(s) => void db.fights.put({ id: FIGHT, ...s })}
    onDone={(r) => { setReport(r); void db.fights.delete(FIGHT); setAt('done') }} />
  const kept = report?.found.map((f) => FOUND[f.id]?.name.toLowerCase()).filter(Boolean).join(' and ')
  return <div className="rg rg-title">
    <div>
      <h1>{at === 'done' ? 'She’s waiting for an answer.' : 'The last lift'}</h1>
      <p>{at === 'done' ? `${kept ? `You kept a ${kept}. ` : ''}The story goes on from here.` : 'The end of her Errand. She’s opened a channel, and yours is the only voice that answers.'}</p>
      <div>
        {at === 'done' ? <button type="button" className="rg-act" data-main onClick={() => { setSaved(undefined); setRun((n) => n + 1); setAt('title') }}>Play it again</button>
          : <><button type="button" className="rg-act" data-main disabled={saved === undefined} onClick={() => start(!saved)}>{saved ? 'Go on' : 'Begin'}</button>{saved && <button type="button" className="rg-act" onClick={() => start(true)}>From the start</button>}</>}
      </div>
    </div>
  </div>
}
export default function Slice() { return <TurnedStage>{() => <Inside />}</TurnedStage> }
