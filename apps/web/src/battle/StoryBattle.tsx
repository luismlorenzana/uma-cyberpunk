// A story scene's `battle` step: `{ battle: 'opening' }`, with the Heroine whose scene it is in the first seat. The fight lives in the
// save, so closing the game in the middle of one comes back to the same turn.
import { MISSIONS, paceOf, reopen, reportOf, type Kit, type RpgCommand, type RpgState, type SavedFight } from '@cyber/rules/battle'
import { encounterOf } from '../chapters'
import { fill } from '@luismlorenzana/uma-engine'
import { Picture, useGame, usePlayer, type StoryBattleProps } from '@luismlorenzana/uma-engine/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Battle, type Keep } from './Battle'
import { castOf, CastContext, type Cast } from './cast'
import { castFor, partyFor, voicesFor } from './going'
import type { Voice } from './radio'
import { fightSounds } from './sound'
import { STAGINGS } from './staging'
import { Bench } from './ui/bench'

export default function StoryBattle({ encounter: address, heroine, onDone }: StoryBattleProps) {
  const encounter = encounterOf(address)
  const { state, send, library, person, sample, settings, hasSound, dev, go, config } = useGame(), player = usePlayer(), sounds = useMemo(() => fightSounds(hasSound), [hasSound])
  useEffect(() => () => sounds.close(), [sounds])
  const rpg = state<RpgState>('rpg')!, mission = STAGINGS[encounter] && MISSIONS[encounter]
  /** This fight, if it's the one that's on. */
  const mine = rpg.fight?.encounter === encounter && (!heroine || Object.values(rpg.fight.who).includes(heroine)) ? rpg.fight : undefined
  const [party, setParty] = useState<string[] | null>(), [ready, setReady] = useState<{ fight: SavedFight; cast: Cast; voice: Voice }>()
  const [trouble, setTrouble] = useState<string>(), ended = useRef(false), began = useRef(!!mine)
  const tell = (command: RpgCommand) => { const said = send(command); if (!said.ok) setTrouble(said.reason) }

  // Who's going. A fight that's already on has its own.
  useEffect(() => {
    if (mine || !mission) return
    let live = true
    void partyFor(library, encounter, heroine, person).then((all) => { if (live) setParty(all) }, () => { if (live) setParty(null) })
    return () => { live = false }
  }, [library, encounter, heroine]) // eslint-disable-line react-hooks/exhaustive-deps -- once a fight
  const start = (kit?: Kit) => { began.current = true; tell({ type: 'rpg/begin', encounter, party: party!, ...(encounter === 'last-lift' && { terms: { opening: 'short' } }), ...(kit && { kit }) }) }
  useEffect(() => { if (party && !began.current && !mission?.bench) start() }, [party]) // eslint-disable-line react-hooks/exhaustive-deps -- once they're known

  // Everything to do with them, once it's begun. The fight itself is read once: from here on the screen is ahead of the save.
  useEffect(() => {
    if (!mine || ready) return
    let live = true
    const words = (line: string, her: string) => fill(line, player, { title: config.words.office, her: person(her)?.short ?? person(her)?.name ?? '' })
    void voicesFor(library, mine, words).then(async (voice) => { const cast = await castFor(library, mine, person, voice); if (live) setReady({ fight: mine, cast, voice }) })
    return () => { live = false }
  }, [!!mine, !!ready]) // eslint-disable-line react-hooks/exhaustive-deps -- as it stood when it was opened

  const keep = useMemo((): Keep => ({ turn: (turn) => tell({ type: 'rpg/turn', turn }), back: (to) => tell({ type: 'rpg/back', to }), again: () => tell({ type: 'rpg/again' }), pace: (pace) => tell({ type: 'rpg/pace', pace }) }), []) // eslint-disable-line react-hooks/exhaustive-deps -- `send` is always the same one

  // A fight nobody's built yet, or nobody to send: the story goes on as if it was won.
  if (!mission || party === null) return <div className="ue-choices"><button type="button" autoFocus onClick={() => onDone({ encounter: address, won: true, fought: heroine ? [heroine] : [], barSpent: {}, moments: [] })}><span>Hold them off</span></button></div>
  if (trouble) return <div className="ue-choices"><p role="alert">{trouble}</p><button type="button" autoFocus onClick={() => { setTrouble(undefined); setReady(undefined); began.current = false; send({ type: 'rpg/leave' } as RpgCommand); void partyFor(library, encounter, heroine, person).then(setParty) }}><span>Start it over</span></button></div>
  if (!mine && !ready && party && mission.bench) return <CastContext.Provider value={castOf(mission, STAGINGS[encounter]!.names)}><div className="rg rg-title"><Bench encounter={encounter} kept={!!rpg.bag[`arm/${mission.bench.arm}`]} onTry={() => sounds.play('part.fit')} onReady={start} /></div></CastContext.Provider>
  if (!ready) return <div className="ue-soon" role="status" aria-label="Nearly there"><i /></div>
  return <Battle fight={ready.fight} cast={ready.cast} voice={ready.voice} invented={sample} plain={!!rpg.won[encounter]} pace={rpg.pace ?? (encounter === 'last-lift' ? 'quick' : paceOf(rpg))} keep={keep} still={settings.still} sounds={sounds} debug={dev || navigator.webdriver}
    portrait={(her) => <Picture slot={{ kind: 'portrait', subject: her, mood: 'determined' }} />} onLeave={() => go('')}
    onDone={(report) => {
      if (ended.current) return
      ended.current = true
      // What it took and what came home are the save's to say. The scene only hears how it went.
      const now = rpg.fight && reportOf(reopen(rpg.fight), rpg.fight.who)
      tell({ type: 'rpg/finish' })
      onDone({ ...(now ?? report), encounter: address })
    }} />
}
