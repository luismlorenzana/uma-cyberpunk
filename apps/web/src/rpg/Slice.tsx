// The slice on its own: a title, the fights in order, and what each hands back. A fight in
// progress is kept on this device in its own database, apart from every save the live game has; the shell's journal takes
// over later.
import type { Approach, Command, Kit, Report, Turn } from '@cyber/rpg'
import type { TierName } from '@luismlorenzana/uma-stage/look'
import { TurnedStage } from '@luismlorenzana/uma-stage'
import Dexie, { type Table } from 'dexie'
import { useEffect, useMemo, useState } from 'react'
import { Battle } from './Battle'
import { Bridge } from './Bridge'
import { fightSounds } from './sound'
import { STAGINGS, stagingOf } from './staging'
import { PICKET_STAGE } from './staging/picket'
import { FOUND } from './words'
import './ui/rpg.css'

interface Row { id: string; kit?: Kit; turns: readonly Turn[]; rewinds: number; /** The bridge's, a list of orders each. */ rounds?: readonly (readonly Command[])[]; /** How they came down, if they came by ship. */ approach?: Approach }
interface Won { id: string; found: readonly string[] }
class SliceDb extends Dexie {
  fights!: Table<Row, string>
  won!: Table<Won, string>
  rigs!: Table<{ id: string; kit: Kit }, string>
  constructor() { super('cyber-rpg-slice'); this.version(1).stores({ fights: 'id' }); this.version(2).stores({ fights: 'id', won: 'id' }); this.version(3).stores({ fights: 'id', won: 'id', rigs: 'id' }) }
}
/** The bridge comes last, and sends you down to the dry lock again under a ship of theirs. */
const BRIDGE = 'picket'
const db = new SliceDb(), ORDER = [...Object.keys(STAGINGS), BRIDGE]
const titled = (id: string): { title: string; intro: string } => (id === BRIDGE ? PICKET_STAGE : stagingOf(id))

function Inside() {
  const ask = useMemo(() => new URLSearchParams(location.search), [])
  const sounds = useMemo(() => fightSounds(), [])
  useEffect(() => () => sounds.close(), [sounds])
  const [rows, setRows] = useState<{ fights: Row[]; won: Won[]; rigs: Kit | undefined } | null>(null)
  const [fight, setFight] = useState<{ id: string; saved?: Row; approach?: Approach | undefined } | null>(null)
  const [report, setReport] = useState<Report | null>(null)
  useEffect(() => { if (!fight) void Promise.all([db.fights.toArray(), db.won.toArray(), db.rigs.get('five')]).then(([fights, won, five]) => setRows({ fights: fights.filter((r) => r.turns.length || r.rounds?.length), won, rigs: five?.kit }), () => setRows({ fights: [], won: [], rigs: undefined })) }, [fight])
  const start = (id: string, saved?: Row) => { sounds.play('turn.confirm'); if (!saved) void db.fights.delete(id); setReport(null); setFight({ id, approach: saved?.approach, ...(saved && { saved }) }) }
  const kept = rows?.won.flatMap((w) => w.found) ?? []
  if (fight?.id === BRIDGE) return <Bridge sounds={sounds} debug={ask.has('debug')} tier={(ask.get('tier') as TierName | null) ?? 'medium'} saved={fight.saved?.rounds && { rounds: fight.saved.rounds, rewinds: fight.saved.rewinds }} onRound={(s) => void db.fights.put({ id: BRIDGE, turns: [], ...s })}
    onDone={(approach) => { void db.fights.delete(BRIDGE); void db.won.put({ id: BRIDGE, found: [] }); void db.fights.delete('dry-lock'); setFight({ id: 'dry-lock', approach }) }} />
  if (fight) return <Battle key={fight.id} approach={fight.approach} encounter={fight.id} sounds={sounds} who={stagingOf(fight.id).who} kept={kept} rigs={rows?.rigs} onRigs={(kit) => void db.rigs.put({ id: 'five', kit })} debug={ask.has('debug')} tier={(ask.get('tier') as TierName | null) ?? 'medium'}
    {...(fight.saved && { saved: { kit: fight.saved.kit ?? {}, turns: fight.saved.turns, rewinds: fight.saved.rewinds } })} onTurn={(s) => void db.fights.put({ id: fight.id, ...(fight.approach && { approach: fight.approach }), ...s })}
    onDone={(r) => { setReport(r); void db.fights.delete(fight.id); if (r.won) void db.won.put({ id: fight.id, found: r.found.map((f) => f.id) }); setFight(null) }} />
  // What's next: the fight under way, else the first that hasn't been won.
  const open = rows?.fights[0], next = open?.id ?? ORDER.find((id) => !rows?.won.some((w) => w.id === id)) ?? ORDER[0]!
  const now = titled(next), took = report?.found.flatMap((f) => FOUND[f.id]?.toLowerCase() ?? []).join(', ')
  return <div className="rg rg-title">
    <div>
      {took && <p className="rg-took">You kept: {took}.</p>}
      <h1>{now.title}</h1>
      <p>{now.intro}</p>
      <div>
        <button type="button" className="rg-act" data-main disabled={!rows} onClick={() => start(next, open)}>{open ? 'Go on' : 'Begin'}</button>
        {open && <button type="button" className="rg-act" onClick={() => start(next)}>From the start</button>}
      </div>
      <nav aria-label="Every fight so far">{ORDER.filter((id) => id !== next).map((id) => <button key={id} type="button" className="rg-act" data-quiet disabled={!rows} onClick={() => start(id, rows?.fights.find((r) => r.id === id))}>{titled(id).title}<small>{rows?.won.some((w) => w.id === id) ? 'won' : 'not yet'}</small></button>)}</nav>
    </div>
  </div>
}
export default function Slice() { return <TurnedStage>{() => <Inside />}</TurnedStage> }
