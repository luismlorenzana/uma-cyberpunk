// A story scene's `battle` step: `{ battle: 'opening' }`, with the Heroine whose scene it is in the first seat. The fight lives in the
// save, so closing the game in the middle of one comes back to the same turn. A chapter's fight is briefed first, and a pair's is two
// linked boards, one five after the other (docs/operations.md).
import { chipsFor, crewHas, crewLevel, extraTiles, landingBoard, MISSIONS, SALVAGE_KEEP, openingOf, teaches, operationOf, paceOf, PICKETS, ranksFor, reopen, reportOf, salvage, seatsOf, SYSTEMS, twistable, waveOf, type Act, type BoardTwist, type Kit, type Room, type RpgCommand, type RpgState, type SavedFight, type Sheet, type SkillId, type Terms, type Drop } from '@cyber/rules/battle'
import { fill, partyPiece, type Scene, type StoryState } from '@luismlorenzana/uma-engine'
import { combatPortrait } from './combatPortrait'
import { useGame, usePlayer, type StoryBattleProps } from '@luismlorenzana/uma-engine/react'
import type { LifeState } from '@luismlorenzana/uma-life'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Battle, type Keep } from './Battle'
import { boardsOf, chapterIn, foesIn } from './boards'
import { pieceOf } from './brief'
import { castOf, CastContext, type Cast } from './cast'
import { actOf, castFor, partyFor, sheetsFor, sisterFor, voicesFor } from './going'
import { roomsFor } from './rooms'
import type { Voice } from './radio'
import { fightSounds } from './sound'
import { STAGINGS } from './staging'
import { Bench } from './ui/bench'
import { Brief } from './ui/brief'
import { Hangar } from './ui/hangar'
import { kitOf, rigsFrom, stockOf } from './hangar'
import { Flight } from './Sortie'

/** The first thing a one-line scene says. */
const firstLine = (scene: Scene | undefined): string | undefined => {
  for (const step of scene?.steps ?? []) { if ('narrate' in step) return step.narrate; if ('line' in step) return step.line }
}

export default function StoryBattle({ encounter: address, heroine, onDone }: StoryBattleProps) {
  const { state, send, library, person, sample, settings, hasSound, dev, go, config, art } = useGame(), player = usePlayer(), sounds = useMemo(() => fightSounds(hasSound), [hasSound])
  useEffect(() => () => sounds.close(), [sounds])
  const rpg = state<RpgState>('rpg')!, life = state<LifeState>('life')
  // Who the chapter sends, by slot, is read first: a Lieutenant's own board is her people's way, and every named foe on a board is
  // the story's own (docs/foes.md, "Who's on the board").
  const [foes, setFoes] = useState<readonly string[] | undefined>(() => (chapterIn(address) ? undefined : []))
  useEffect(() => {
    if (foes !== undefined) return
    let live = true
    void foesIn(library, address).then((f) => { if (live) setFoes(f) }, () => { if (live) setFoes([]) })
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once a fight
  // A chapter's board is briefed, and so is the board under a sortie that's landed, wherever it was flown from: the briefing is where the
  // Operation's repair stop is (docs/bridge.md, "The repair stop").
  const boards = boardsOf(address, foes), briefed = boards[0] !== address || rpg.approach?.below === address
  // Which system it's fought in, so the board's dressed as that place: a home's chapter says so, a named foe's slot does, and otherwise
  // it's her own home (docs/foes.md, "Every place as itself").
  const system = /^home\/([a-z-]+)\//.exec(address)?.[1] ?? foes?.map((slot) => slot.split('.')[0]).find(Boolean) ?? (heroine ? person(heroine)?.home : undefined)
  const on = rpg.fight && boards.includes(rpg.fight.encounter) ? rpg.fight : undefined
  /** Which of its boards this is: the second once the first five are done. */
  const k = on ? boards.indexOf(on.encounter) : boards.length > 1 && rpg.last?.encounter === boards[0] ? 1 : 0
  const encounter = boards[k]!, mission = STAGINGS[encounter] && MISSIONS[encounter]
  /** This fight, if it's the one that's on. */
  const mine = on && (!heroine || k > 0 || Object.values(on.who).includes(heroine)) ? on : undefined
  const [party, setParty] = useState<string[] | null>(), [ready, setReady] = useState<{ fight: SavedFight; cast: Cast; voice: Voice; after?: { won?: string | undefined; lost?: string | undefined } }>()
  const [trouble, setTrouble] = useState<string>(), ended = useRef(false), began = useRef(!!mine)
  // Each of them as the pack has her, and the act it's fought in: what she's grown into comes from the save (docs/rpg/definition.md §10).
  const [grown, setGrown] = useState<{ sheets: Record<string, Sheet>; act: Act; rooms: Room[] }>()
  // The briefing as it was left, if it was this one: every choice there is saved as it's made (docs/rpg/definition.md §3).
  const kept_ = rpg.briefing?.encounter === encounter ? rpg.briefing : undefined
  const [landing, setLanding] = useState(kept_?.landing ?? 0), [drop, setDrop] = useState<Drop>(kept_?.drop ?? {}), [kit, setKit] = useState<Kit | undefined>(kept_?.kit), [hangar, setHangar] = useState(false), [line, setLine] = useState<string>(), [briefCast, setBriefCast] = useState<Cast>()
  const brief = (next: { party?: string[]; landing?: number; drop?: Drop; kit?: Kit }) => {
    const who = next.party ?? party, at = next.landing ?? landing, put = next.drop ?? drop, given = next.kit ?? kit
    const order: RpgCommand | undefined = who ? { type: 'rpg/brief', encounter, party: who, landing: at, ...(Object.keys(put).length && { drop: put }), ...(given && { kit: given }) } : undefined
    if (order) send(order)
  }
  const tell = (command: RpgCommand) => { const said = send(command); if (!said.ok) setTrouble(said.reason) }
  // A chapter from the second act on is an Operation: what breaks on its road carries to its objective (docs/rpg/definition.md §3).
  const operation = operationOf(address), carried = operation && rpg.carried?.operation === operation ? rpg.carried : undefined
  // A board many parties fight is met each party's own way: by the system, and for a party's own chapter by which of its sister pair it
  // is (docs/rpg/definition.md §6, "Twists"). Which of the pair comes from her party in the pack.
  const [second, setSecond] = useState<boolean>()
  useEffect(() => {
    const number = heroine ? person(heroine)?.party : undefined
    if (!twistable(address) || !address.startsWith('party/') || number === undefined) return
    let live = true
    void library.find(partyPiece(number), 'party').then((p) => { const sister = p?.data.sister; if (live) setSecond(sister !== undefined && number > sister) }, () => {})
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once a fight
  const words = (said: string, her: string) => fill(said, player, { title: config.words.office, her: person(her)?.short ?? person(her)?.name ?? '' })
  // A keel ship over this board, or a sortie with something to protect: it comes first, until it's landed or gone down anyway
  // (docs/bridge.md). Who flies her is the
  // sister party, or, where there isn't one, the ship's own: the rest of the five's party.
  // Over the expedition's approach, each system's Reach has its own arrival, and the Palinode hers, for an expedition whose Herald is none
  // of the five systems' (docs/bridge.md, "The later acts' sorties").
  const flights = briefed && !mine && k === 0 ? Object.entries(PICKETS).filter(([, p]) => p.below === encounter && (p.picket.keel || p.picket.ward)).map(([id]) => id) : []
  const flight = flights.length > 1 ? flights.find((id) => id === `reach-${system}`) ?? (system && !(SYSTEMS as readonly string[]).includes(system) && flights.includes('palinode') ? 'palinode' : flights[0]) : flights[0]
  const flown = !flight || rpg.approach?.below === encounter
  const [up, setUp] = useState<string[]>()
  useEffect(() => {
    if (!flight || flown || !party || up) return
    let live = true
    void sisterFor(library, encounter, heroine, person).then((all) => { if (live) setUp(all ?? party) }, () => { if (live) setUp(party) })
    return () => { live = false }
  }, [flight, flown, !!party]) // eslint-disable-line react-hooks/exhaustive-deps -- once a board

  // Who's going. A fight that's already on has its own. A pair's second board is her sister party's.
  useEffect(() => {
    if (mine || !mission || foes === undefined || party !== undefined) return
    let live = true
    // The same five, in the seats they were left in.
    const seated = (all: string[] | null) => all && kept_ && kept_.party.length === all.length && kept_.party.every((id) => all.includes(id)) ? [...kept_.party] : all
    void (k ? sisterFor : partyFor)(library, encounter, heroine, person).then((all) => { if (live) setParty(seated(all)) }, () => { if (live) setParty(null) })
    return () => { live = false }
  }, [encounter, heroine, k, foes === undefined, party === undefined]) // eslint-disable-line react-hooks/exhaustive-deps -- once a board
  // The brief: the pack's line, and everybody's face in her seat.
  useEffect(() => {
    if (!briefed || !party || mine) return
    let live = true
    const who = Object.fromEntries(seatsOf(encounter).map((seat, i) => [seat, party[i]!]))
    void castFor(library, { encounter, who, ...(foes?.length && { terms: { cast: foes } }) }, person, () => undefined).then((c) => { if (live) setBriefCast(() => c) })
    void library.find(pieceOf('brief', encounter), 'scene').then((s) => { const said = firstLine(s?.data); if (live) setLine(said && words(said, party[0]!)) }, () => {})
    return () => { live = false }
  }, [briefed, party, encounter]) // eslint-disable-line react-hooks/exhaustive-deps -- when who's going changes
  // And by its wave: a party's by its number, a pair's by its parties' (docs/rpg/definition.md §6, "Each wave").
  const numbered = /^(party|pair)\/(\d+)\//.exec(address), wave = numbered ? waveOf(numbered[1] === 'pair' ? Number(numbered[2]) * 2 : Number(numbered[2])) : 1
  const twist: BoardTwist | undefined = twistable(address) && system ? { system, ...(second && { second: true as const }), ...(wave > 1 && { wave }) } : undefined
  // Where they come down (docs/rpg/definition.md §3, "Landing"): the board as they'll land on it, and its marked tiles beyond the five,
  // one for each of the crew level's landing steps and two with the Flight deck.
  const landingOn = mission && landingBoard(mission, { ...(twist && { twist }), ...(k && rpg.last && { before: rpg.last.managed }) })
  const extra = extraTiles(crewLevel(rpg.crew?.missions ?? 0), encounter !== 'last-lift' && !!grown?.rooms.includes('flight-deck'))
  const start = (worn?: Kit) => {
    began.current = true
    const terms: Terms = { ...(twist && { twist }), ...(encounter === 'last-lift' && { opening: openingOf(rpg) }), ...(landing && { landing }), ...(Object.keys(drop).length && { drop }), ...(grown?.rooms.length && encounter !== 'last-lift' && { rooms: grown.rooms }), ...(k && rpg.last && { before: rpg.last.managed }), ...(foes?.length && { cast: foes }) }
    tell({ type: 'rpg/begin', encounter, party: party!, ...(Object.keys(terms).length && { terms }), ...(worn && { kit: worn }), ...(grown && { sheets: grown.sheets, act: grown.act }), ...(operation && { operation }) })
  }
  useEffect(() => {
    if (!party || mine) return
    let live = true
    void Promise.all([sheetsFor(library, party, person), actOf(library, address), roomsFor(library, state<StoryState>('story'))]).then(([sheets, act, rooms]) => { if (live) setGrown({ sheets, act, rooms }) }, () => { if (live) setGrown({ sheets: {}, act: 1, rooms: [] }) })
    return () => { live = false }
  }, [party]) // eslint-disable-line react-hooks/exhaustive-deps -- once they're known
  useEffect(() => { if (party && grown && !began.current && !mission?.bench && !briefed) start() }, [party, grown]) // eslint-disable-line react-hooks/exhaustive-deps -- once they're known

  // Everything to do with them, once it's begun. The fight itself is read once: from here on the screen is ahead of the save.
  useEffect(() => {
    if (!mine || ready) return
    let live = true
    // A chapter's board has the pack's word for how it looks after, and a hint after a loss.
    const said = (kind: 'board' | 'hint') => (briefed ? library.find(pieceOf(kind, mine.encounter), 'scene').then((s) => { const l = firstLine(s?.data); return l && words(l, mine.who['her'] ?? '') }, () => undefined) : Promise.resolve(undefined))
    void voicesFor(library, mine, words).then(async (voice) => { const [cast, won, lost] = await Promise.all([castFor(library, mine, person, voice, (slot) => art?.resolve(slot)), said('board'), said('hint')]); if (live) setReady({ fight: mine, cast, voice, after: { won, lost } }) })
    return () => { live = false }
  }, [!!mine, !!ready]) // eslint-disable-line react-hooks/exhaustive-deps -- as it stood when it was opened

  const keep = useMemo((): Keep => ({ turn: (turn) => tell({ type: 'rpg/turn', turn }), back: (to) => tell({ type: 'rpg/back', to }), again: () => tell({ type: 'rpg/again' }), pace: (pace) => tell({ type: 'rpg/pace', pace }) }), []) // eslint-disable-line react-hooks/exhaustive-deps -- `send` is always the same one

  if (foes === undefined) return <div className="ue-soon" role="status" aria-label="Nearly there"><i /></div>
  // Nobody to send: the story goes on as if it was won. Every story fight has a board now (`chapters.test.ts` walks them), so a fight
  // nobody's built is only ever one outside the story.
  if (!mission || party === null) return <div className="ue-choices"><button type="button" autoFocus onClick={() => onDone({ encounter: address, won: true, fought: heroine ? [heroine] : [], barSpent: {}, moments: [] })}><span>Hold them off</span></button></div>
  if (trouble) return <div className="ue-choices"><p role="alert">{trouble}</p><button type="button" autoFocus onClick={() => { setTrouble(undefined); setReady(undefined); began.current = false; send({ type: 'rpg/leave' } as RpgCommand); void (k ? sisterFor : partyFor)(library, encounter, heroine, person).then(setParty) }}><span>Start it over</span></button></div>
  if (!mine && !ready && party && mission.bench) return <CastContext.Provider value={castOf(mission, STAGINGS[encounter]!.names)}><div className="rg rg-title"><Bench encounter={encounter} kept={!!rpg.bag[`arm/${mission.bench.arm}`]} onTry={() => sounds.play('part.fit')} onReady={start} /></div></CastContext.Provider>
  // A capital's keel ship holds over the city: her sortie's flown before the Herald, by the sister party (docs/bridge.md).
  if (flight && !flown && party && up) return <Flight id={flight} up={up} down={party[0]!} onBack={() => go('')} />
  if (briefed && !mine && !ready && party && briefCast) {
    const kept = Object.entries(rpg.bag).flatMap(([id, n]) => Array.from({ length: n }, () => id))
    // How the sortie over it left your own ship, and the Operation's one stop to repair it.
    const over = rpg.approach?.below === encounter ? rpg.approach.approach : undefined, ship = over && { low: over.low, quick: over.quick, repaired: !!over.repaired }
    // What its earlier board left each of them, by seat, and the Operation's one stop, the ship's or the ground's.
    const stop = !carried?.stopped && !over?.repaired, brought = carried && { worn: party.map((id) => carried.worn[id]), stopped: !!carried.stopped, full: !!carried.full }
    // What each can carry in her Chip, once it's open, and what she does: her habit, from her sheet.
    const seats = seatsOf(encounter), sheets = grown?.sheets ?? {}, level = crewLevel(rpg.crew?.missions ?? 0), shelf = crewHas(level).shelf
    // Each of them weighed against her own carry, and in the rig she last went out in unless this briefing's given her another (§3, §8).
    const growns = Object.fromEntries(seats.map((seat, i) => [seat, { level, ...(sheets[party[i]!] && { sheet: sheets[party[i]!]! }) }]))
    const saved = Object.fromEntries(seats.map((seat, i) => [seat, rpg.rigs?.[party[i]!]]))
    const worn = kit ?? (mission.hangar ? kitOf(mission, rigsFrom(mission, stockOf(mission, kept, shelf), saved, growns)) : undefined)
    const chips = Object.fromEntries(seats.flatMap((seat, i) => {
      const her = party[i]!, back = mission.units.find((u) => u.id === seat)?.rig?.back, ranks = ranksFor(rpg.crew, her, grown?.act), role = sheets[her]?.role ?? back
      // The rules' own offer (definition section 10): exactly what the save takes.
      const options = role ? chipsFor(ranks, role) : []
      return back && role && options.length ? [[seat, { options, on: rpg.crew?.chips[her] ?? null, onPick: (skill: SkillId | null) => tell({ type: 'rpg/chip', her, skill, role, ...(grown?.act && { act: grown.act }) }) }]] : []
    }))
    return <CastContext.Provider value={briefCast}><div className="rg rg-title">
      {hangar ? <Hangar encounter={encounter} kept={kept} last={kit} saved={saved} growns={growns} chips={chips} shelf={shelf} onTry={() => sounds.play('part.fit')} onChange={(worn) => { setKit(worn); brief({ kit: worn }) }} onReady={(worn) => { setKit(worn); setHangar(false); brief({ kit: worn }) }} />
        : <Brief encounter={encounter} line={line} five={boards.length > 1 ? (k ? 'second' : 'first') : undefined} bars={party.map((id) => life?.bonds?.[id]?.bar ?? 0)} before={k ? rpg.last?.managed : undefined} landing={landing} board={landingOn} extra={extra} drop={drop} onDrop={(d) => { setDrop(d); brief({ drop: d }) }}
          level={crewLevel(rpg.crew?.missions ?? 0)} habits={party.map((id) => sheets[id]?.habit)} difficulty={rpg.difficulty ?? 'standard'} onDifficulty={(difficulty) => tell({ type: 'rpg/difficulty', difficulty })}
          onSwap={(a, b) => { const next = party.map((id, i) => (i === a ? party[b]! : i === b ? party[a]! : id)); setParty(next); brief({ party: next }) }} onLanding={(n) => { setLanding(n); setDrop({}); brief({ landing: n, drop: {} }) }} onHangar={mission.hangar ? () => setHangar(true) : undefined} ship={ship} onRepair={ship && stop ? () => tell({ type: 'rpg/repair' }) : undefined}
          carried={brought} onStop={carried && stop ? (c) => tell({ type: 'rpg/repair', ground: 'mend' in c ? { mend: c.mend.map(({ i, part }) => ({ her: party[i]!, part })) } : 'stand' in c ? { stand: party[c.stand]! } : { charge: true } }) : undefined} onGo={() => start(worn)} />}
    </div></CastContext.Provider>
  }
  if (!ready) return <div className="ue-soon" role="status" aria-label="Nearly there"><i /></div>
  return <Battle key={ready.fight.encounter} fight={ready.fight} cast={ready.cast} voice={ready.voice} after={ready.after} invented={sample} system={system} plain={encounter === 'last-lift' ? !teaches(rpg) : !!rpg.won[encounter]} pace={rpg.pace ?? (encounter === 'last-lift' ? 'quick' : paceOf(rpg))} keep={keep} still={settings.still} sounds={sounds} debug={dev || navigator.webdriver}
    portrait={combatPortrait} onLeave={() => go('')}
    onDone={(report) => {
      if (ended.current) return
      ended.current = true
      // What it took and what came home are the save's to say. The scene only hears how it went.
      const now = rpg.fight && reportOf(reopen(rpg.fight), rpg.fight.who)
      // What comes home is what the debrief kept (§8): the parts it chose of what was left whole.
      // Each whole part once: two rifles kept are two of the rifles left whole.
      const pool = rpg.fight ? salvage(reopen(rpg.fight).state) : [], keep = (report.found ?? []).map((f) => f.id).filter((id) => { const at = pool.indexOf(id); if (at < 0) return false; pool.splice(at, 1); return true }).slice(0, SALVAGE_KEEP)
      tell({ type: 'rpg/finish', ...(report.won && { keep }) })
      // The first five are done, won or lost: the second five are briefed next, on the board they left.
      if (boards.length > 1 && k === 0) { ended.current = false; began.current = false; setReady(undefined); setParty(undefined); setGrown(undefined); setBriefCast(undefined); setKit(undefined); setLanding(0); setDrop({}); setLine(undefined); return }
      onDone({ ...(now ?? report), ...(report.won && { found: report.found }), encounter: address })
    }} />
}
