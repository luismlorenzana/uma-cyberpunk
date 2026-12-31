// The bridge (docs/rpg/definition.md §13): their ship is a rig, side on. Each round it shows what it'll do, you give orders
// with never enough Power, and it all plays out at once. No dice: what the page shows is this, played on a copy.
import { REFIT, FITS, FLANKS, SHIP_COST as COST, SHIP, STATION_FIT } from './tuning'
import type { Aboard } from './difficulty'
import { HABITS, type HabitId, type Stats } from './sheet'
import type { Way } from './foes'
import { RpgError, type BackId, type Perk } from './types'

/** Yours. Each keeps its own shield, and a station behind it. */
export type Flank = 'port' | 'bow' | 'starboard'
export type Station = 'helm' | 'guns' | 'shields' | 'engineering'
/** Theirs. A picket's keel isn't one: she doesn't stay for that. A ship that stays and fights has one (`Picket.keel`). */
export type ShipPart = 'guns' | 'tail' | 'hangar' | 'relay' | 'engines'
export const SHIP_PARTS: readonly ShipPart[] = ['guns', 'relay', 'hangar', 'tail', 'engines']
/** What the guns can be aimed at: a part of hers, or a keel ship's keel. */
export type ShipAim = ShipPart | 'keel'
/** What's behind each side. Engineering's in the middle, and nothing gets that far. */
export const BEHIND: Readonly<Record<Flank, Station>> = { port: 'guns', bow: 'helm', starboard: 'shields' }

export type Command =
  /** Another side to them. */
  | { do: 'turn'; to: Flank }
  /** One step nearer. */
  | { do: 'close' }
  | { do: 'fire'; at: ShipAim }
  /** Clears every fighter there is. */
  | { do: 'flak' }
  | { do: 'raise'; side: Flank }
  /** A station back on, in time to use it. */
  | { do: 'mend'; station: Station }
  /** More Power next round. */
  | { do: 'reroute' }
  /** The Captain calls the name of whoever's at that station, once a sortie, at True Love: her station's orders cost nothing this round. */
  | { do: 'call'; station: Station }
export const STATION_OF: Readonly<Record<Exclude<Command['do'], 'call'>, Station>> = { turn: 'helm', close: 'helm', fire: 'guns', flak: 'guns', raise: 'shields', mend: 'engineering', reroute: 'engineering' }
/** The station an order's given at. Calling her name is the Captain's, and about hers. */
export const stationOf = (c: Command): Station => (c.do === 'call' ? c.station : STATION_OF[c.do])
export const STATIONS: readonly Station[] = ['helm', 'guns', 'shields', 'engineering']
/** Who's at each station, by the unit on her back: her job. A station with nobody at it is out until it's mended (docs/bridge.md). */
export type Crewed = Readonly<Partial<Record<Station, BackId>>>
/** What a Heroine at a station she's made for adds to it: the helm's a Thruster's, the guns a Launcher's, the shields a Bulwark's, and
 * engineering a Med's or a Deck's. Anybody else runs it as it is. */
export type Knack = 'quick-helm' | 'steady-guns' | 'thick-shields' | 'free-mend' | 'more-power' | /** The Reactor a freed place gave: a Power more every round. */ 'reactor'
export function knacks(crew: Crewed | undefined): Knack[] {
  if (!crew) return []
  return (Object.entries(STATION_FIT) as [Station, Readonly<Partial<Record<BackId, Knack>>>][]).flatMap(([at, fit]) => { const k = crew[at] && fit[crew[at]!]; return k ? [k] : [] })
}

/** Her station's stat (docs/bridge.md, "Who she is, by her stats"): the guns hit as hard as she's strong, the shields go up as far as
 * she's lasting, engineering finds more for the quick-witted, and somebody with guts stays at the helm when a shot gets through. */
export const STATION_STAT = { helm: 'guts', guns: 'power', shields: 'stamina', engineering: 'wit' } as const satisfies Record<Station, keyof Stats>
/** What each station's stat adds, as numbers the round uses. */
export interface Edge { guns: number; shields: number; reroute: number; holds: boolean }
export function edgeOf(stats: Readonly<Partial<Record<Station, Stats>>> = {}, perks: StationPerks = {}): Edge {
  const at = (s: Station) => stats[s]?.[STATION_STAT[s]] ?? 3
  // In step (Dating): while it's lit, what her station does is a point better: a shot harder, a raise higher, a reroute a Power more. At
  // the helm it's a turn for nothing (`costOf`), and never her Guts: a helm that can't be knocked out lets closing in win.
  const lift = (s: Station) => (perks[s]?.dating ? 1 : 0)
  return { guns: at('guns') - 3 + lift('guns'), shields: at('shields') - 3 + lift('shields'), reroute: (at('engineering') >= 5 ? 1 : 0) + lift('engineering'), holds: at('helm') >= 4 }
}

/** A ship of theirs: a picket, which runs, or a keel ship, which stays and fights (docs/bridge.md). */
export interface Picket {
  id: string
  rounds: number
  hp: Readonly<Record<ShipPart, number>>
  /** The rounds she sends fighters out, and the rounds she runs. */
  launches: readonly number[]
  runs: readonly number[]
  rewinds: number
  /** A ship that stays and fights has a keel. Nobody boards her while she's whole: you land when it breaks, and only then. */
  keel?: number
  /** What her bow and stern guns hit for, when they're heavier than a picket's. */
  guns?: Readonly<{ guns: number; tail: number }>
  /** What you're there to protect, on the sorties the canon cues (docs/bridge.md, "Six cues"). */
  ward?: Ward
  /** Her people's way, up here as on the ground (docs/bridge.md, "Their ways"): a keel ship's is her capital's people's. */
  way?: Way
}
/** The canon's six sortie cues (`games/cyberpunk/battle.md`, "Ship combat"). */
export type SortieCue = 'convoy' | 'evacuation' | 'survey' | 'lane' | 'escort' | 'crossing'
/** Something of yours alongside your starboard side: whatever gets through that shield, and every fighter's strafe, is on it and not
 * your hull. `hold`: it's won by getting it through to the last round. `guns`: by breaking her bow and stern guns before she gets it. */
export interface Ward { cue: SortieCue; hp: number; rule: 'hold' | 'guns' }
/** Where the ward is. */
export const WARD_SIDE: Flank = 'starboard'
export interface Ship {
  picket: Picket
  /** From 1. */
  round: number
  /** 0 far, 1 near, 2 alongside. */
  reach: number
  /** Which of your sides they're looking at. */
  showing: Flank
  shield: Record<Flank, number>
  hull: number
  power: number
  /** Stations knocked out. */
  out: Station[]
  /** What's left of each part of theirs. */
  hp: Record<ShipPart, number>
  /** Flights of fighters on you. */
  fighters: number
  over: Landing | null
  /** What the bridge crew adds, station by station: by her job, and by her stat there. */
  knacks: readonly Knack[]
  edge: Edge
  /** What's lit between you and whoever's at each station (docs/bridge.md, "Her perks at her station"), and which once-a-sortie
   * ones have gone: `friend` and `call`. */
  lit: StationPerks
  spentPerks: readonly string[]
  /** What each one's habit reads as at her station (docs/bridge.md, "Her habit at her station"), once a sortie: gone once it's in
   * `spentPerks` as `habit:<station>`. */
  habit: Partial<Record<Station, HabitReading>>
  /** What her way's used up, or left behind: `decoy:<part>`, `shrug`, and `freeze:<station>:<round>` for a station that can't be mended
   * in that round. */
  wayUsed: readonly string[]
  /** What's left of a keel ship's keel; 0 on a picket. */
  keel: number
  /** What's left of what you're protecting; 0 when there's nothing. */
  ward: number
}
/** How it ended. `hard`: near was as close as you got, so you jump for it and they see you coming. `sunk`: her keel broke, and you
 * landed on her as she went. `hull`: yours had enough. `away`: they slipped off, or a keel ship held you off to the end. */
export type Landing = { landed: true; hard?: true; sunk?: true } | { landed: false; why: 'hull' | 'away' | 'ward' }

export type Threat =
  | { kind: 'gun'; part: 'guns' | 'tail'; side: Flank; power: number }
  | { kind: 'launch' }
  | { kind: 'strafe'; power: number }
  | { kind: 'run' }
export type ShipCue =
  | { kind: 'command'; command: Command }
  | { kind: 'reach'; now: number; /** They ran. */ ran?: true }
  | { kind: 'shot'; at: ShipAim; amount: number; was: number; now: number }
  | { kind: 'broke'; part: ShipAim }
  | { kind: 'flak'; flights: number }
  | { kind: 'launch' }
  | { kind: 'taken'; from: 'guns' | 'tail' | 'fighters'; side: Flank | null; /** It hit what you're protecting, not you. */ ward?: true; /** What the shield stopped, and what it didn't. */ soaked: number; through: number }
  | { kind: 'out'; station: Station }
  /** A Friend at that station took the blow that would have sunk you: the hull's at 1, once a sortie. */
  | { kind: 'held'; station: Station }
  /** Her way: a shot spent on a decoy, a break she shrugged off at 1, a station frozen out for the next round. */
  | { kind: 'decoy'; at: ShipAim } | { kind: 'shrugged'; at: ShipAim } | { kind: 'frozen'; station: Station }
  | { kind: 'over'; landing: Landing }

/** Her habit at her station (docs/bridge.md, "Her habit at her station"): each kind of habit reads at the station it's about, once a
 * sortie. Moving at the helm, a turn for nothing; hitting at the guns, a shot at one of her parts 2 harder; holding at the shields, a raise 2 higher; ground
 * at engineering, a round's mending for nothing. A timing habit reads wherever she is: a round more to take back. (A Power more in the
 * first round let closing in and firing at her keel sink two keel ships: a habit never changes what one order given every round does.) */
export type HabitReading = 'turn' | 'shot' | 'raise' | 'mend' | 'rewind'
export type StationHabits = Readonly<Partial<Record<Station, HabitId>>>
const READS: Readonly<Record<keyof typeof HABITS, { at: Station | null; reads: HabitReading }>> = {
  moving: { at: 'helm', reads: 'turn' }, hitting: { at: 'guns', reads: 'shot' }, holding: { at: 'shields', reads: 'raise' }, ground: { at: 'engineering', reads: 'mend' }, timing: { at: null, reads: 'rewind' },
}
/** How much harder her shot, or higher her raise. */
export const HABIT_EDGE = 2
/** What each one's habit reads as at her station: nothing, at a station it isn't about. */
export function readingsOf(habits: StationHabits = {}): Partial<Record<Station, HabitReading>> {
  return Object.fromEntries(STATIONS.flatMap((at) => {
    const h = habits[at], kind = h && (Object.keys(HABITS) as (keyof typeof HABITS)[]).find((k) => (HABITS[k] as readonly string[]).includes(h)), r = kind && READS[kind]
    return r && (r.at === null || r.at === at) ? [[at, r.reads]] : []
  }))
}
const habitOn = (s: Partial<Pick<Ship, 'habit' | 'spentPerks'>> | undefined, at: Station, reads: HabitReading) => s?.habit?.[at] === reads && !s.spentPerks?.includes(`habit:${at}`)

/** What an order costs, with whoever's at its station. */
export const costOf = (c: Command, s?: Pick<Ship, 'knacks'> & Partial<Pick<Ship, 'lit' | 'habit' | 'spentPerks'>>) => (c.do === 'call' ? 0 : c.do === 'turn' && (s?.knacks.includes('quick-helm') || s?.lit?.helm?.dating || habitOn(s, 'helm', 'turn')) ? 0 : c.do === 'mend' && (s?.knacks.includes('free-mend') || habitOn(s, 'engineering', 'mend')) ? 0 : COST[c.do])
/** A round's Power, with whoever's at the stations: a called station's orders cost nothing. */
export function spent(all: readonly Command[], s?: Pick<Ship, 'knacks'> & Partial<Pick<Ship, 'lit' | 'habit' | 'spentPerks'>>): number {
  const called = all.find((c): c is Extract<Command, { do: 'call' }> => c.do === 'call')?.station
  return all.reduce((n, c) => (c.do === 'call' || stationOf(c) === called ? n : n + costOf(c, s)), 0)
}
/** How many rounds a sortie can take back: hers, and one more where somebody at a station is Trusted (her middle perk: she picks
 * who goes after her, and here what goes next). */
export const rewindsOf = (picket: Picket, perks: StationPerks = {}, habits?: StationHabits) => picket.rewinds + (STATIONS.some((at) => perks[at]?.trusted) ? 1 : 0) + (Object.values(readingsOf(habits)).includes('rewind') ? 1 : 0)

// What each station's order does with whoever's at it (docs/bridge.md, "Four stations" and "Who she is, by her stats"). The round
// uses these, and so does the screen, so what it shows is what happens.
type Held = Pick<Ship, 'knacks' | 'edge'>
/** One shot of yours from this far: a Launcher at the guns adds 3, and her Power a point either way for each from 3. Never under 1. */
export const shotOf = (s: Held, reach: number) => Math.max(1, SHIP.ours[reach]! + (s.knacks.includes('steady-guns') ? SHIP.steadier : 0) + s.edge.guns)
/** A side's shield once it's raised from `now`: a Bulwark at the shields adds 4 to the raise and to its top, and her Stamina a point
 * either way for each from 3 (only the top's never lowered). */
export function raisedOf(s: Held, now: number): number {
  const thick = s.knacks.includes('thick-shields') ? SHIP.thicker : 0
  return Math.min(SHIP.shieldMost + thick + Math.max(0, s.edge.shields), now + SHIP.raise + thick + s.edge.shields)
}
/** What a reroute finds for next round: a Deck at engineering finds one more, and so does a Wit of 5. */
export const reroutedOf = (s: Held) => SHIP.rerouted + (s.knacks.includes('more-power') ? 1 : 0) + s.edge.reroute

/** Each Heroine's stats, by the station she's at. */
export type StationStats = Readonly<Partial<Record<Station, Stats>>>
/** What's lit between you and whoever's at each station, as it was when she went up: a bar that moves later doesn't change a sortie
 * that's flying. */
export type StationPerks = Readonly<Partial<Record<Station, Readonly<Partial<Record<Perk, boolean>>>>>>
export function launch(picket: Picket, crew?: Crewed, rooms: readonly Aboard[] = [], stats?: StationStats, perks: StationPerks = {}, habits?: StationHabits): Ship {
  // Nobody at a station, and it's as good as knocked out.
  const out = crew ? STATIONS.filter((at) => !crew[at]) : [], all = [...knacks(crew), ...(rooms.includes('reactor') ? ['reactor' as const] : [])]
  // What the ship brings (docs/ship.md, "The ship's stores"): plating and armour bought, wear not yet mended, and half rations.
  // Plating helps whoever raises: a raise goes 2 further, and so does its top. A head start on every shield let closing in win (#340).
  // A fit at a higher Mark comes in more than once, and each Mark after the first adds its refit's step (#386).
  const mark = (f: 'plating' | 'armour' | 'condenser') => { const n = rooms.filter((r) => r === f).length; return n ? FITS[f] + (n - 1) * REFIT[f] : 0 }
  const shield = SHIP.shield, worn = rooms.filter((r) => r === 'worn').length, base = edgeOf(stats, perks), plated = mark('plating')
  const hull = Math.max(Math.min(FITS.wornFloor, SHIP.hull), SHIP.hull + mark('armour') - worn * FITS.worn)
  const habit = readingsOf(habits)
  return { picket, round: 1, reach: 0, showing: 'bow', shield: { port: shield, bow: shield, starboard: shield }, hull, power: powerOf(all) - (rooms.includes('lean') ? 1 : 0) + (rooms.includes('fed') ? 1 : 0), out, habit, hp: { ...picket.hp }, fighters: 0, over: null, knacks: all, edge: { ...base, shields: base.shields + plated, reroute: base.reroute + mark('condenser') }, lit: perks, spentPerks: [], wayUsed: [], keel: picket.keel ?? 0, ward: picket.ward?.hp ?? 0 }
}
/** A round's Power, before anything's rerouted. */
const powerOf = (k: readonly Knack[]) => SHIP.power + (k.includes('reactor') ? 1 : 0)
const next = (f: Flank): Flank => FLANKS[(FLANKS.indexOf(f) + 1) % FLANKS.length]!
const prev = (f: Flank): Flank => FLANKS[(FLANKS.indexOf(f) + FLANKS.length - 1) % FLANKS.length]!

/** What they'll do this round as things stand, in the order they'll do it. Break the part, and it doesn't. */
export function threats(s: Ship): Threat[] {
  if (s.over) return []
  const gun = (part: 'guns' | 'tail', side: Flank): Threat[] => (s.hp[part] > 0 ? [{ kind: 'gun', part, side, power: Math.floor(((s.picket.guns ?? SHIP.theirs)[part] + (s.hp.relay > 0 ? SHIP.aimed : 0)) * SHIP.nearer[s.reach]!) }] : [])
  // Her plan answers what you've broken: with her bow guns gone, her stern guns train on the side you show, or, where something of yours
  // is out there, on it. A ship of the people who come in on the flank you aren't watching (`unlit`) aims her bow guns at the side before
  // the one you show.
  return [
    ...gun('guns', s.picket.way === 'unlit' ? prev(s.showing) : s.showing), ...gun('tail', s.hp.guns > 0 ? next(s.showing) : s.picket.ward ? WARD_SIDE : s.showing),
    ...(s.fighters ? [{ kind: 'strafe' as const, power: s.fighters * SHIP.strafe }] : []),
    ...(s.hp.hangar > 0 && s.picket.launches.includes(s.round) ? [{ kind: 'launch' as const }] : []),
    ...(s.hp.engines > 0 && s.picket.runs.includes(s.round) && s.reach > 0 ? [{ kind: 'run' as const }] : []),
  ]
}

/** Why they can't all be given, or null. Engineering goes first, so a station mended can be used at once. */
export function refused(s: Ship, all: readonly Command[]): string | null {
  if (s.over) return 'It’s over.'
  if (spent(all, s) > s.power) return 'There isn’t the Power for that.'
  const mended = all.flatMap((c) => (c.do === 'mend' ? [c.station] : [])), n = (k: Command['do']) => all.filter((c) => c.do === k).length
  for (const c of all) {
    const at = stationOf(c)
    if (c.do === 'call') {
      if (!s.lit[c.station]?.trueLove) return 'Her name isn’t yours to call today.'
      if (s.spentPerks.includes('call')) return 'You’ve called a name this sortie.'
      continue
    }
    if (s.out.includes(at) && !mended.includes(at)) return 'That station’s out.'
    if (c.do === 'mend' && !s.out.includes(c.station)) return 'There’s nothing to mend there.'
    if (c.do === 'turn' && c.to === s.showing) return 'They’re already looking at that side.'
    if (c.do === 'fire' && c.at === 'keel' && !s.picket.keel) return 'She hasn’t a keel worth aiming at. She won’t stay for it.'
    if (c.do === 'fire' && (c.at === 'keel' ? s.keel : s.hp[c.at]) <= 0) return 'That’s already broken.'
    if (c.do === 'flak' && !s.fighters) return 'There’s nothing out there to shoot down.'
    // Her way (docs/bridge.md, "Their ways"): a jammed side, a frozen station, a ship you can't see from far.
    if (c.do === 'raise' && s.picket.way === 'seal' && s.hp.guns > 0 && c.side === s.showing) return 'She’s jammed that side this round.'
    if (c.do === 'mend' && s.wayUsed.includes(`freeze:${c.station}:${s.round}`)) return 'It’s frozen. Next round.'
    if (c.do === 'fire' && s.picket.way === 'unseen' && s.reach === 0) return 'You can’t see her from out here.'
    if (c.do === 'close' && s.reach >= 2) return 'You’re there.'
  }
  if (n('turn') > 1 || n('close') > 1 || n('flak') > 1 || n('reroute') > 1 || n('call') > 1 || new Set(mended).size < mended.length) return 'Once a round.'
  return n('fire') > SHIP.shots ? 'Two shots a round is all she’s got.' : null
}

const ORDER: readonly Command['do'][] = ['call', 'mend', 'reroute', 'turn', 'close', 'raise', 'flak', 'fire']
/** One round, whole: yours in the stations' order, and then theirs. */
export function sail(before: Ship, all: readonly Command[]): { ship: Ship; cues: ShipCue[] } {
  const why = refused(before, all)
  if (why) throw new RpgError(why)
  const used: string[] = [...before.wayUsed], s: Ship = { ...before, shield: { ...before.shield }, hp: { ...before.hp }, out: [...before.out], spentPerks: [...before.spentPerks], wayUsed: used }, cues: ShipCue[] = []
  let more = 0
  // A name called is the sortie's one; and a habit's turn or round's mending, given for nothing, is gone.
  if (all.some((c) => c.do === 'call')) s.spentPerks = [...s.spentPerks, 'call']
  if (all.some((c) => c.do === 'turn') && habitOn(before, 'helm', 'turn')) s.spentPerks = [...s.spentPerks, 'habit:helm']
  if (all.some((c) => c.do === 'mend') && habitOn(before, 'engineering', 'mend')) s.spentPerks = [...s.spentPerks, 'habit:engineering']
  for (const c of [...all].sort((a, b) => ORDER.indexOf(a.do) - ORDER.indexOf(b.do))) {
    cues.push({ kind: 'command', command: c })
    if (c.do === 'mend') s.out = s.out.filter((x) => x !== c.station)
    if (c.do === 'reroute') more = reroutedOf(s)
    if (c.do === 'turn') s.showing = c.to
    if (c.do === 'close') { s.reach += 1; cues.push({ kind: 'reach', now: s.reach }) }
    if (c.do === 'raise') {
      const lift = habitOn(s, 'shields', 'raise')
      s.shield[c.side] = raisedOf(lift ? { ...s, edge: { ...s.edge, shields: s.edge.shields + HABIT_EDGE } } : s, s.shield[c.side])
      if (lift) s.spentPerks = [...s.spentPerks, 'habit:shields']
    }
    if (c.do === 'flak') { cues.push({ kind: 'flak', flights: s.fighters }); s.fighters = 0 }
    // The second shot at something the first one broke goes wide.
    if (c.do === 'fire' && (c.at === 'keel' ? s.keel : s.hp[c.at]) > 0) {
      // The first shot at each part of a ship that leaves decoys lands on the decoy, while her relay's there to throw them.
      if (s.picket.way === 'decoy' && s.hp.relay > 0 && c.at !== 'relay' && !s.wayUsed.includes(`decoy:${c.at}`)) { used.push(`decoy:${c.at}`); cues.push({ kind: 'decoy', at: c.at }); continue }
      // A hitting habit's shot lands on one of her parts: a keel's tuned to the shot (docs/bridge.md, "Keel ships").
      const sharp = c.at !== 'keel' && habitOn(s, 'guns', 'shot'), amount = shotOf(sharp ? { ...s, edge: { ...s.edge, guns: s.edge.guns + HABIT_EDGE } } : s, s.reach), was = c.at === 'keel' ? s.keel : s.hp[c.at]
      if (sharp) s.spentPerks = [...s.spentPerks, 'habit:guns']
      // Whatever would break first on a ship of the people who shrug off the first break stays at 1.
      const shrugs = s.picket.way === 'shrug' && !s.wayUsed.includes('shrug') && amount >= was, now = shrugs ? 1 : Math.max(0, was - amount)
      if (shrugs) { used.push('shrug'); cues.push({ kind: 'shrugged', at: c.at }) }
      if (c.at === 'keel') s.keel = now
      else s.hp[c.at] = now
      cues.push({ kind: 'shot', at: c.at, amount, was, now })
      if (!now) cues.push({ kind: 'broke', part: c.at })
    }
  }
  // Her keel's gone: she's going down, and you're aboard her before she does.
  if (s.picket.keel && !s.keel) { s.over = { landed: true, sunk: true }; cues.push({ kind: 'over', landing: s.over }); return { ship: s, cues } }
  // Both her guns are gone, so there's nothing left she can hurt it with: whatever you're protecting is safe, and you go down.
  const ward = s.picket.ward
  if (ward?.rule === 'guns' && s.ward && s.hp.guns <= 0 && s.hp.tail <= 0) { s.over = { landed: true }; cues.push({ kind: 'over', landing: s.over }); return { ship: s, cues } }
  for (const t of threats(s)) {
    if (s.over) break
    if (t.kind === 'launch') { s.fighters += 1; cues.push({ kind: 'launch' }); continue }
    if (t.kind === 'run') { s.reach -= 1; cues.push({ kind: 'reach', now: s.reach, ran: true }); continue }
    const side = t.kind === 'gun' ? t.side : null, soaked = side ? Math.min(s.shield[side], t.power) : 0, through = t.power - soaked
    if (side) s.shield[side] -= soaked
    // Whatever's alongside your starboard side takes what gets through there, and every fighter goes for it first.
    const onWard = s.ward > 0 && (side === WARD_SIDE || !side)
    if (onWard) s.ward = Math.max(0, s.ward - through)
    else s.hull = Math.max(0, s.hull - through)
    cues.push({ kind: 'taken', from: t.kind === 'gun' ? t.part : 'fighters', side, soaked, through, ...(onWard && { ward: true }) })
    // "Got you": the blow that would have sunk you, a Friend at a station takes. The hull's left at 1, once a sortie.
    const friend = STATIONS.find((at) => s.lit[at]?.friend)
    if (!onWard && !s.hull && friend && !s.spentPerks.includes('friend')) { s.hull = 1; s.spentPerks = [...s.spentPerks, 'friend']; cues.push({ kind: 'held', station: friend }) }
    // It got through the shield, so it got to whoever's behind it. Somebody with guts stays at the helm, behind a bow she's just had
    // raised: holding it with nothing in front of her would let closing in win (#340). A ship that freezes what she hits leaves a station
    // she's knocked out frozen for the next round.
    const held = BEHIND[side ?? 'port'] === 'helm' && s.edge.holds && all.some((c) => c.do === 'raise' && c.side === 'bow')
    if (side && through && !s.out.includes(BEHIND[side]) && !held) {
      s.out.push(BEHIND[side]); cues.push({ kind: 'out', station: BEHIND[side] })
      if (s.picket.way === 'freeze') { used.push(`freeze:${BEHIND[side]}:${s.round + 1}`); cues.push({ kind: 'frozen', station: BEHIND[side] }) }
    }
    if (!s.hull) s.over = { landed: false, why: 'hull' }
    if (ward && !s.ward) s.over = { landed: false, why: 'ward' }
  }
  // Alongside a picket, you're aboard. A keel ship's decks are manned while she's whole, so near or alongside is only where you shoot from.
  // Whoever's protecting something is there for it: she lands when it's safe, and not before.
  const keeled = !!s.picket.keel
  if (!s.over && !keeled && !ward && s.reach >= 2) s.over = { landed: true }
  if (!s.over && s.round >= s.picket.rounds) s.over = ward?.rule === 'hold' ? { landed: true } : s.reach && !keeled && !ward ? { landed: true, hard: true } : { landed: false, why: 'away' }
  if (s.over) cues.push({ kind: 'over', landing: s.over })
  else { s.round += 1; s.power = powerOf(s.knacks) + more }
  return { ship: s, cues }
}

/** What there is to know about a round before it's given: where everything would stand after it. */
export function lookAhead(s: Ship, all: readonly Command[]): { ship: Ship; cues: ShipCue[] } | null { return refused(s, all) ? null : sail(s, all) }

/** The fight so far is its rounds, one after another, and nothing else. */
export interface Sortie { picket: Picket; crew?: Crewed | undefined; rooms?: readonly Aboard[] | undefined; stats?: StationStats | undefined; perks?: StationPerks | undefined; habits?: StationHabits | undefined; rounds: (readonly Command[])[]; rewinds: number; ship: Ship }
export const embark = (picket: Picket, crew?: Crewed, rooms?: readonly Aboard[], stats?: StationStats, perks?: StationPerks, habits?: StationHabits): Sortie => ({ picket, ...(crew && { crew }), ...(rooms?.length && { rooms }), ...(stats && { stats }), ...(perks && Object.keys(perks).length && { perks }), ...(habits && Object.keys(habits).length && { habits }), rounds: [], rewinds: 0, ship: launch(picket, crew, rooms, stats, perks, habits) })
export function order(f: Sortie, move: readonly Command[] | { rewind: number }): Sortie {
  if (!('rewind' in move)) return { ...f, rounds: [...f.rounds, move], ship: sail(f.ship, move).ship }
  if (f.ship.over?.landed) throw new RpgError('You’re already down.')
  if (f.rewinds >= rewindsOf(f.picket, f.perks, f.habits)) throw new RpgError('No more rounds to take back.')
  if (!Number.isInteger(move.rewind) || move.rewind < 0 || move.rewind >= f.rounds.length) throw new RpgError('There’s no such round.')
  return { ...resume(f.picket, f.rounds.slice(0, move.rewind), f.crew, f.rooms, f.stats, f.perks, f.habits), rewinds: f.rewinds + 1 }
}
export const resume = (picket: Picket, rounds: readonly (readonly Command[])[], crew?: Crewed, rooms?: readonly Aboard[], stats?: StationStats, perks?: StationPerks, habits?: StationHabits): Sortie => rounds.reduce<Sortie>(order, embark(picket, crew, rooms, stats, perks, habits))

/** Everything that can be ordered with this much Power, for looking through them all. */
export function ordersOf(s: Ship): Command[][] {
  const each: Command[] = [
    ...STATIONS.filter((at) => s.lit[at]?.trueLove && !s.spentPerks.includes('call')).map((station): Command => ({ do: 'call', station })),
    ...s.out.map((station): Command => ({ do: 'mend', station })), { do: 'reroute' },
    ...FLANKS.map((to): Command => ({ do: 'turn', to })), { do: 'close' },
    ...FLANKS.map((side): Command => ({ do: 'raise', side })), { do: 'flak' },
    ...[...SHIP_PARTS, ...(s.picket.keel ? ['keel' as const] : [])].flatMap((at): Command[] => [{ do: 'fire', at }, { do: 'fire', at }]),
  ]
  const out: Command[][] = [], seen = new Set<string>()
  const add = (from: number, have: Command[], left: number) => {
    const k = JSON.stringify(have)
    if (seen.has(k)) return
    seen.add(k)
    if (!refused(s, have)) out.push(have)
    for (let i = from; i < each.length; i += 1) if (costOf(each[i]!, s) <= left) add(i + 1, [...have, each[i]!], left - costOf(each[i]!, s))
  }
  add(0, [], s.power)
  return out
}
