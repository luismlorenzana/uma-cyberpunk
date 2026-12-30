// The bridge (docs/rpg/definition.md §13): their ship is a rig, side on. Each round it shows what it'll do, you give orders
// with never enough Power, and it all plays out at once. No dice: what the page shows is this, played on a copy.
import { FLANKS, SHIP_COST as COST, SHIP, STATION_FIT } from './tuning'
import type { Room } from './difficulty'
import type { Stats } from './sheet'
import { RpgError, type BackId } from './types'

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
export const STATION_OF: Readonly<Record<Command['do'], Station>> = { turn: 'helm', close: 'helm', fire: 'guns', flak: 'guns', raise: 'shields', mend: 'engineering', reroute: 'engineering' }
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
export function edgeOf(stats: Readonly<Partial<Record<Station, Stats>>> = {}): Edge {
  const at = (s: Station) => stats[s]?.[STATION_STAT[s]] ?? 3
  return { guns: at('guns') - 3, shields: at('shields') - 3, reroute: at('engineering') >= 5 ? 1 : 0, holds: at('helm') >= 4 }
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
}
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
  /** What's left of a keel ship's keel; 0 on a picket. */
  keel: number
}
/** How it ended. `hard`: near was as close as you got, so you jump for it and they see you coming. `sunk`: her keel broke, and you
 * landed on her as she went. `hull`: yours had enough. `away`: they slipped off, or a keel ship held you off to the end. */
export type Landing = { landed: true; hard?: true; sunk?: true } | { landed: false; why: 'hull' | 'away' }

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
  | { kind: 'taken'; from: 'guns' | 'tail' | 'fighters'; side: Flank | null; /** What the shield stopped, and what it didn't. */ soaked: number; through: number }
  | { kind: 'out'; station: Station }
  | { kind: 'over'; landing: Landing }

/** What an order costs, with whoever's at its station. */
export const costOf = (c: Command, s?: Pick<Ship, 'knacks'>) => (c.do === 'turn' && s?.knacks.includes('quick-helm') ? 0 : c.do === 'mend' && s?.knacks.includes('free-mend') ? 0 : COST[c.do])
export const spent = (all: readonly Command[], s?: Pick<Ship, 'knacks'>) => all.reduce((n, c) => n + costOf(c, s), 0)

/** Each Heroine's stats, by the station she's at. */
export type StationStats = Readonly<Partial<Record<Station, Stats>>>
export function launch(picket: Picket, crew?: Crewed, rooms: readonly Room[] = [], stats?: StationStats): Ship {
  // Nobody at a station, and it's as good as knocked out.
  const out = crew ? STATIONS.filter((at) => !crew[at]) : [], all = [...knacks(crew), ...(rooms.includes('reactor') ? ['reactor' as const] : [])]
  return { picket, round: 1, reach: 0, showing: 'bow', shield: { port: SHIP.shield, bow: SHIP.shield, starboard: SHIP.shield }, hull: SHIP.hull, power: powerOf(all), out, hp: { ...picket.hp }, fighters: 0, over: null, knacks: all, edge: edgeOf(stats), keel: picket.keel ?? 0 }
}
/** A round's Power, before anything's rerouted. */
const powerOf = (k: readonly Knack[]) => SHIP.power + (k.includes('reactor') ? 1 : 0)
const next = (f: Flank): Flank => FLANKS[(FLANKS.indexOf(f) + 1) % FLANKS.length]!

/** What they'll do this round as things stand, in the order they'll do it. Break the part, and it doesn't. */
export function threats(s: Ship): Threat[] {
  if (s.over) return []
  const gun = (part: 'guns' | 'tail', side: Flank): Threat[] => (s.hp[part] > 0 ? [{ kind: 'gun', part, side, power: Math.floor(((s.picket.guns ?? SHIP.theirs)[part] + (s.hp.relay > 0 ? SHIP.aimed : 0)) * SHIP.nearer[s.reach]!) }] : [])
  return [
    ...gun('guns', s.showing), ...gun('tail', next(s.showing)),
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
    const at = STATION_OF[c.do]
    if (s.out.includes(at) && !mended.includes(at)) return 'That station’s out.'
    if (c.do === 'mend' && !s.out.includes(c.station)) return 'There’s nothing to mend there.'
    if (c.do === 'turn' && c.to === s.showing) return 'They’re already looking at that side.'
    if (c.do === 'fire' && c.at === 'keel' && !s.picket.keel) return 'She hasn’t a keel worth aiming at. She won’t stay for it.'
    if (c.do === 'fire' && (c.at === 'keel' ? s.keel : s.hp[c.at]) <= 0) return 'That’s already broken.'
    if (c.do === 'flak' && !s.fighters) return 'There’s nothing out there to shoot down.'
    if (c.do === 'close' && s.reach >= 2) return 'You’re there.'
  }
  if (n('turn') > 1 || n('close') > 1 || n('flak') > 1 || n('reroute') > 1 || new Set(mended).size < mended.length) return 'Once a round.'
  return n('fire') > SHIP.shots ? 'Two shots a round is all she’s got.' : null
}

const ORDER: readonly Command['do'][] = ['mend', 'reroute', 'turn', 'close', 'raise', 'flak', 'fire']
/** One round, whole: yours in the stations' order, and then theirs. */
export function sail(before: Ship, all: readonly Command[]): { ship: Ship; cues: ShipCue[] } {
  const why = refused(before, all)
  if (why) throw new RpgError(why)
  const s: Ship = { ...before, shield: { ...before.shield }, hp: { ...before.hp }, out: [...before.out] }, cues: ShipCue[] = []
  let more = 0
  for (const c of [...all].sort((a, b) => ORDER.indexOf(a.do) - ORDER.indexOf(b.do))) {
    cues.push({ kind: 'command', command: c })
    if (c.do === 'mend') s.out = s.out.filter((x) => x !== c.station)
    if (c.do === 'reroute') more = SHIP.rerouted + (s.knacks.includes('more-power') ? 1 : 0) + s.edge.reroute
    if (c.do === 'turn') s.showing = c.to
    if (c.do === 'close') { s.reach += 1; cues.push({ kind: 'reach', now: s.reach }) }
    if (c.do === 'raise') s.shield[c.side] = Math.min(SHIP.shieldMost + (s.knacks.includes('thick-shields') ? SHIP.thicker : 0) + Math.max(0, s.edge.shields), s.shield[c.side] + SHIP.raise + (s.knacks.includes('thick-shields') ? SHIP.thicker : 0) + s.edge.shields)
    if (c.do === 'flak') { cues.push({ kind: 'flak', flights: s.fighters }); s.fighters = 0 }
    // The second shot at something the first one broke goes wide.
    if (c.do === 'fire' && (c.at === 'keel' ? s.keel : s.hp[c.at]) > 0) {
      const amount = Math.max(1, SHIP.ours[s.reach]! + (s.knacks.includes('steady-guns') ? SHIP.steadier : 0) + s.edge.guns), was = c.at === 'keel' ? s.keel : s.hp[c.at], now = Math.max(0, was - amount)
      if (c.at === 'keel') s.keel = now
      else s.hp[c.at] = now
      cues.push({ kind: 'shot', at: c.at, amount, was, now })
      if (!now) cues.push({ kind: 'broke', part: c.at })
    }
  }
  // Her keel's gone: she's going down, and you're aboard her before she does.
  if (s.picket.keel && !s.keel) { s.over = { landed: true, sunk: true }; cues.push({ kind: 'over', landing: s.over }); return { ship: s, cues } }
  for (const t of threats(s)) {
    if (s.over) break
    if (t.kind === 'launch') { s.fighters += 1; cues.push({ kind: 'launch' }); continue }
    if (t.kind === 'run') { s.reach -= 1; cues.push({ kind: 'reach', now: s.reach, ran: true }); continue }
    const side = t.kind === 'gun' ? t.side : null, soaked = side ? Math.min(s.shield[side], t.power) : 0, through = t.power - soaked
    if (side) s.shield[side] -= soaked
    s.hull = Math.max(0, s.hull - through)
    cues.push({ kind: 'taken', from: t.kind === 'gun' ? t.part : 'fighters', side, soaked, through })
    // It got through the shield, so it got to whoever's behind it. Somebody with guts stays at the helm.
    if (side && through && !s.out.includes(BEHIND[side]) && !(BEHIND[side] === 'helm' && s.edge.holds)) { s.out.push(BEHIND[side]); cues.push({ kind: 'out', station: BEHIND[side] }) }
    if (!s.hull) s.over = { landed: false, why: 'hull' }
  }
  // Alongside a picket, you're aboard. A keel ship's decks are manned while she's whole, so near or alongside is only where you shoot from.
  const keeled = !!s.picket.keel
  if (!s.over && !keeled && s.reach >= 2) s.over = { landed: true }
  if (!s.over && s.round >= s.picket.rounds) s.over = s.reach && !keeled ? { landed: true, hard: true } : { landed: false, why: 'away' }
  if (s.over) cues.push({ kind: 'over', landing: s.over })
  else { s.round += 1; s.power = powerOf(s.knacks) + more }
  return { ship: s, cues }
}

/** What there is to know about a round before it's given: where everything would stand after it. */
export function lookAhead(s: Ship, all: readonly Command[]): { ship: Ship; cues: ShipCue[] } | null { return refused(s, all) ? null : sail(s, all) }

/** The fight so far is its rounds, one after another, and nothing else. */
export interface Sortie { picket: Picket; crew?: Crewed | undefined; rooms?: readonly Room[] | undefined; stats?: StationStats | undefined; rounds: (readonly Command[])[]; rewinds: number; ship: Ship }
export const embark = (picket: Picket, crew?: Crewed, rooms?: readonly Room[], stats?: StationStats): Sortie => ({ picket, ...(crew && { crew }), ...(rooms?.length && { rooms }), ...(stats && { stats }), rounds: [], rewinds: 0, ship: launch(picket, crew, rooms, stats) })
export function order(f: Sortie, move: readonly Command[] | { rewind: number }): Sortie {
  if (!('rewind' in move)) return { ...f, rounds: [...f.rounds, move], ship: sail(f.ship, move).ship }
  if (f.ship.over?.landed) throw new RpgError('You’re already down.')
  if (f.rewinds >= f.picket.rewinds) throw new RpgError('No more rounds to take back.')
  if (!Number.isInteger(move.rewind) || move.rewind < 0 || move.rewind >= f.rounds.length) throw new RpgError('There’s no such round.')
  return { ...resume(f.picket, f.rounds.slice(0, move.rewind), f.crew, f.rooms, f.stats), rewinds: f.rewinds + 1 }
}
export const resume = (picket: Picket, rounds: readonly (readonly Command[])[], crew?: Crewed, rooms?: readonly Room[], stats?: StationStats): Sortie => rounds.reduce<Sortie>(order, embark(picket, crew, rooms, stats))

/** Everything that can be ordered with this much Power, for looking through them all. */
export function ordersOf(s: Ship): Command[][] {
  const each: Command[] = [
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
