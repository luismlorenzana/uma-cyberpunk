// Every fight there is, for whoever's building the game: it opens at `/rpg` after `?dev=1`, and a player who finds the address is
// sent back to the day. Nothing here touches the save or the bonds, so a fight can be tried as often as you like.
import { MISSIONS, paceOf, rpg, seatsOf, type Kit, type RpgCommand, type RpgState } from '@cyber/rules/battle'
import { viewBond, type World } from '@luismlorenzana/uma-engine'
import { Picture, useGame } from '@luismlorenzana/uma-engine/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Battle, type Keep } from './Battle'
import { castOf, CastContext, type Cast } from './cast'
import { STAGINGS } from './staging'
import { Bench } from './ui/bench'
import './ui/rpg.css'

/** The world as the rules see it, for a fight that belongs to nobody: every bond's new, and it's the same fight each time. */
const world = { random: () => () => 0.37, bond: (her: string) => viewBond(her, { tier: null, bar: 0 }) } as unknown as World
const START = rpg.start(world)

export default function Fights() {
  const { dev, go, settings } = useGame()
  useEffect(() => { if (!dev) go('home') }, [dev, go])
  const [now, setNow] = useState<RpgState>(START), [open, setOpen] = useState<string | null>(null), [said, setSaid] = useState(''), latest = useRef(now)
  const tell = (command: RpgCommand) => { try { latest.current = rpg.apply(latest.current, command, world).state; setNow(latest.current) } catch (error) { setSaid(error instanceof Error ? error.message : String(error)) } }
  const keep = useMemo((): Keep => ({ turn: (turn) => tell({ type: 'rpg/turn', turn }), back: (to) => tell({ type: 'rpg/back', to }), again: () => tell({ type: 'rpg/again' }), pace: (pace) => tell({ type: 'rpg/pace', pace }) }), [])
  const cast = useMemo((): Cast | null => (open ? castOf(MISSIONS[open]!, STAGINGS[open]!.names) : null), [open])
  if (!dev) return null
  const start = (kit?: Kit) => tell({ type: 'rpg/begin', encounter: open!, party: seatsOf(open!).map((seat) => `nobody-${seat}`), ...(kit && { kit }) })
  if (open && cast && now.fight?.encounter === open) return <Battle key={now.fight.seed} fight={now.fight} cast={cast} invented keep={keep} pace={paceOf(now)} still={settings.still} debug portrait={(her) => <Picture slot={{ kind: 'portrait', subject: her }} />}
    onLeave={() => { tell({ type: 'rpg/leave' }); setOpen(null) }} onDone={(report) => { tell({ type: 'rpg/finish' }); setSaid(`${STAGINGS[open]!.title} ${report.won ? 'won' : 'lost'}`); setOpen(null) }} />
  if (open && cast) return <CastContext.Provider value={cast}><div className="rg rg-title"><Bench encounter={open} kept={!!now.bag[`arm/${MISSIONS[open]!.bench!.arm}`]} onTry={() => {}} onReady={start} /></div></CastContext.Provider>
  return <div className="rg rg-title"><div>
    <h1>Every fight</h1>
    <p role="status">{said || 'Nothing here is kept.'}</p>
    <nav aria-label="Every fight">{Object.entries(STAGINGS).map(([id, s]) => <button key={id} type="button" className="rg-act" onClick={() => { setSaid(''); setOpen(id); if (!MISSIONS[id]!.bench) { latest.current = rpg.apply(latest.current, { type: 'rpg/begin', encounter: id, party: seatsOf(id).map((seat) => `nobody-${seat}`) }, world).state; setNow(latest.current) } }}>{s.title}<small>{now.won[id] ? 'won' : 'not yet'}</small></button>)}</nav>
    <button type="button" className="rg-act" data-quiet onClick={() => go('home')}>Back to the day</button>
  </div></div>
}
