// The battle's data. A frozen mission plus the player's moves is the whole fight: replaying them gives the same state every
// time, so a save keeps nothing else. Names, pictures and sounds stay in the app; a unit here is an id.

import type { Way } from './foes'
import type { Ground, GroundKind } from './ground'
import type { HabitId } from './sheet'
import type { Skill, SkillId } from './skills'

export type Side = 'crew' | 'foe'
/** The bond's four, as every game names them. Here they're Got you, Your turn, In step and Resonance. */
export type Perk = 'friend' | 'trusted' | 'dating' | 'trueLove'
/** N is the back of the board (row 0), S faces the camera. x grows east, z grows south. */
export type Dir = 'N' | 'E' | 'S' | 'W'
export type Tile = readonly [x: number, z: number]
export type Part = 'core' | 'left' | 'right' | 'legs'
export const PARTS: readonly Part[] = ['core', 'left', 'right', 'legs']
export type ArmSide = 'left' | 'right'
/** Which side of the target the attacker stands on (RG2). `left` and `right` are the target's own. */
export type From = 'front' | 'left' | 'right' | 'back'

export type ArmId = 'rifle' | 'machine-gun' | 'scattergun' | 'blade' | 'maul' | 'flamer' | 'lance' | 'loader' | 'shield' | 'plate' | 'cannon'
/** `one` hits a part the attacker picks, `two` that part and the one next to it, `all` every part she's shown. `cone` hits
 * everybody in front of her, yours too, and `line` one part each on two foes in a row. */
export type Pattern = 'one' | 'two' | 'all' | 'cone' | 'line'
/** What one Charge buys on her own turn (§4). `lunge`: two more tiles in a line first, past anyone's zone. `pin`: the target
 * can't move on her next turn. `hose`: a second target beside the first. `blast` and `launch`: push her one tile, or two.
 * `sweep`: a cone twice as wide. `run`: she runs them through and ends up behind them. */
export type Charged = 'lunge' | 'pin' | 'hose' | 'blast' | 'launch' | 'sweep' | 'run'
export interface Weapon {
  power: number
  range: readonly [min: number, max: number]
  pattern: Pattern
  charged?: Charged
  /** The only parts it can hit. */
  only?: readonly Part[]
  /** A sweep. */
  wide?: true
  /** What she's learned, as it bears on this strike: more from height, and the levels she's just dropped. */
  high?: true
  plunge?: number
  /** Smoke doesn't bother her. */
  clear?: true
}
export interface Arm { weapon?: Weapon; /** Halves hits from the front and from its own side. */ shield?: true; /** It takes both arms, and either one breaking is the end of it. */ both?: true }
/** Four of them, one an act, each about a fifth stronger than the last. Foes keep pace, so the sums stay small. */
export type Mark = 1 | 2 | 3 | 4

export type CoreId = 'light' | 'frame' | 'plated' | 'reactor'
export type LegsId = 'walkers' | 'runners' | 'anchors' | 'hovers'
/** The unit on her back is her job (RG12). */
export type BackId = 'bulwark' | 'thruster' | 'launcher' | 'deck' | 'med'
export interface Rig {
  core: CoreId
  left: ArmId | null
  right: ArmId | null
  legs: LegsId
  back: BackId
  /** One skill she's learned, from any job. */
  chip?: SkillId
  /** The Mark of each part. Left out, it's the first. */
  marks?: Readonly<Partial<Record<Part, Mark>>>
}

/** Her signature is one of each (§9). The shape says who it touches, the twist what it does to them. */
export type Shape = 'line' | 'cone' | 'ring' | 'leap' | 'throw' | 'swap' | 'pull' | 'push' | 'mark' | 'field'
export type Twist = 'arms' | 'legs' | 'bare' | 'spill' | 'burn' | 'soak' | 'sooner' | 'later' | 'shelter' | 'mend'
export interface Signature { shape: Shape; twist: Twist }
/** Where she points it. */
export type Aim = { kind: 'cone'; dir: Dir } | { kind: 'ring' } | { kind: 'throw'; unit: string; at: Tile } | { kind: 'pull'; unit: string } | { kind: 'push'; unit: string } | { kind: 'line'; dir: Dir } | { kind: 'leap'; at: Tile; unit: string; part?: Part } | { kind: 'swap'; unit: string } | { kind: 'mark'; unit: string } | { kind: 'field'; at: Tile }

/** What a held Charge may do for her on someone else's turn. A mission can leave one out until it's been taught (RG27). */
export type Reaction = 'counter' | 'join' | 'cover'

export interface UnitSetup {
  id: string
  side: Side
  /** `fixed` never moves, never holds Charge and stops nobody from walking past: a machine or a turret. */
  fixed?: true
  at: Tile
  face: Dir
  hp: Readonly<Record<Part, number>>
  arms: Readonly<Record<ArmSide, ArmId | null>>
  charge: number
  move: number
  /** Levels she can climb or drop in one step. */
  climb: number
  /** Ticks from one of her turns to the next. 100 is a round. */
  every: number
  /** When her first turn comes. */
  first: number
  /** She isn't here until then. The turn strip shows her coming. */
  arrives?: true
  reactions: readonly Reaction[]
  /** What she's built from, when she came out of the Hangar (`rig.ts`). The rest of this block follows from it. */
  rig?: Rig
  back?: BackId
  /** What she's learned. Left out, it's only what the unit on her back does (`skills.ts`). */
  skills?: readonly Skill[]
  /** The Mark of each arm, for how hard it hits. */
  marks?: Readonly<Partial<Record<ArmSide, Mark>>>
  /** Who she is among them, for how hard an arm is to lock. */
  tier?: 'voice' | 'lieutenant' | 'herald' | 'queen'
  /** Which of the ninety she is, for her name and her lines. */
  slot?: string
  /** Somebody who lives there and lends a hand. She's on your side for this fight, and nobody's Heroine. */
  local?: true
  /** She's been beaten before, and she remembers it (`returned`). */
  again?: true
  /** How her people fight (`foes.ts`). */
  way?: Way
  /** One of the rank and file who sing. */
  sings?: true
  /** A machine's one order: keep by what it `guards`, walk its `beat`, or shoot whoever's nearest. */
  runs?: 'guard' | 'march' | 'shoot'
  beat?: readonly Tile[]
  /** Nobody's in it, so it can be taken over. One that can't walk stays taken. */
  machine?: true
  signature?: Signature
  /** How she likes to fight, and the two of her stats a fight asks for (`sheet.ts`). The rest are in the numbers above. */
  habit?: HabitId
  guts?: number
  wit?: number
  /** Who she's partners with, and how far (§10). */
  partners?: Readonly<Record<string, 1 | 2 | 3>>
  /** The partners she's made a pair move with in some other fight, so the first is only told once. */
  moved?: readonly string[]
  /** What the two of you have, as far as it's lit today (§11). It's read, never worked out. */
  perks?: Readonly<Partial<Record<Perk, boolean>>>
  /** What broke on an earlier board of the same Operation (docs/rpg/definition.md §3, "What carries"): those parts start cracked, at
   * `CARRIED_SHARE` of their full. */
  worn?: readonly Part[]
  /** Nobody shoves her. */
  steady?: true
  /** How much further her long guns reach. */
  reach?: number
  hovers?: true
  /** Heavy: the first Cover between her turns is free. */
  bulky?: true
  /** What a foe stays near. */
  guards?: string
  /** Walks at the back of whoever she guards, where a Collar opens. */
  escort?: true
  /** Somebody you're bringing through (docs/operations.md): yours to walk, and she does nothing else. */
  ward?: true
  /** A Queen's Core, up on her rig (docs/foes.md): nobody can aim at it, hack it or drop on it from further than the next tile. */
  aloft?: true
  /** One of a Queen's limbs, part of the board: when it breaks it comes apart into light, and its tile is ground to climb. */
  limb?: 'left' | 'right' | 'legs'
  /** At half her Core she breaks off and leaves (RG11). */
  retreats?: true
  /** She's been taught her weapon's charged move (RG27). */
  charged?: true
  /** A person made to fight (§7). While the Collar holds she's marched `march` tiles a turn along `route`, strikes only
   * what's straight in front of her, and her Core can't be a target. Opened, she puts down what she's carrying and she's
   * yours to walk out. */
  collar?: { march: number; route: readonly Tile[] }
}

/** A big attack: announced, counting down, and held in one part. Break the part and it never comes (RG4, RG8). */
export interface CountSetup {
  id: string
  unit: string
  part: Part
  at: number
  tiles: readonly Tile[]
  /** A shot down the line she faces, this many tiles long, instead of `tiles`. She braces for it, so she doesn't walk; push
   * her and the line goes with her. Whoever's on it takes `power` to the Core, whichever side she's on. */
  line?: number
  /** Or it follows somebody: whoever one of them is duelling and the four tiles beside her, or the ways out they've left open. */
  on?: 'duel' | 'exit'
  power?: number
}

/** The ground changing, once, at its time: `flood` fills these tiles with water, `pours` puts something else on them, and
 * `shells` come down. */
export interface ChangeSetup { id: string; at: number; flood?: readonly Tile[]; pours?: { kind: GroundKind; tiles: readonly Tile[] }; shells?: { tiles: readonly Tile[]; power: number } }
/** What a ship overhead adds to a mission, by the part it comes from (`approach.ts`). Break the part and it isn't there. */
export interface Above {
  /** On your landing. */
  guns: readonly ChangeSetup[]
  /** On the way out. */
  tail: readonly ChangeSetup[]
  relay: readonly UnitSetup[]
  /** Who'd have come in the second wave. */
  hangar: readonly string[]
  /** Where everybody can come down instead, if you were quick. */
  ledge: Readonly<Record<string, Tile>>
}
/** Something on the board anybody beside it can set off, once. `live`: the cable there carries current for a round, through all
 * the water and grating it touches. `drop`: a load comes down on `tiles`, and stays there. `door`: `tiles` are shut until it's
 * thrown. `lift`: takes `tiles`, and whoever's on them, to level `to`. `dark`: the lights go out for a round. `airlock`: drags
 * everyone on `tiles` two tiles toward the first of them. `hack`: a terminal a Deck works from beside it, a turn and a Charge a
 * go, until it's had as many as the mission's goal needs. */
export interface SwitchSetup { id: string; at: Tile; cost: number; does: 'live' | 'drop' | 'door' | 'lift' | 'dark' | 'airlock' | 'hack'; tiles?: readonly Tile[]; to?: number; /** Theirs to throw as well. From the second act on, a terminal on their half is (`theirs`). */ anyone?: true; /** Kept the crew's alone, on their half all the same: the board was measured out of its band with it theirs. */ ours?: true }
/** What the Captain can say (RG18, §12). Free, on any of your turns. The first two need only a voice, the next three a room
 * aboard, and the last her. */
export type Order = { kind: 'go-now'; unit: string } | { kind: 'hold-that-thought'; count: string }
  | { kind: 'strike-from-orbit'; at: Tile } | { kind: 'drop-a-wall'; tiles: readonly Tile[] } | { kind: 'pull-her-out'; unit: string } | { kind: 'call-her-name'; unit: string }

/** Something a shot can be hidden behind. It takes what it stops, and goes when that's spent: plain cover what the board's Mark gives
 * it (`COVER_HP`). A barrel or a pipe `holds` something, takes its own `hp`, can be struck itself, and spills it over its own tile and
 * the four beside it. */
export interface CoverSetup { id: string; at: Tile; hp?: number; holds?: 'oil' | 'water' }

export type Goal =
  /** Break this part before the count lands. */
  | { kind: 'cancel'; count: string }
  /** Open her Collar and walk her to an `exit`, before she's marched to the end of her route. */
  | { kind: 'rescue'; unit: string; exit: readonly Tile[] }
  /** Bring this one down, or drive her off. */
  | { kind: 'beat'; unit: string; /** And before this. */ by?: number }
  /** Keep this standing until then. */
  | { kind: 'hold'; unit: string; until: number }
  /** Nobody of theirs left standing, and nobody still coming, before then. */
  | { kind: 'clear'; by: number }
  /** One of yours ends a move on one of these, before then. */
  | { kind: 'reach'; tiles: readonly Tile[]; by: number }
  /** Walk her, unhurt, to an `exit`, before then. */
  | { kind: 'escort'; unit: string; exit: readonly Tile[]; by: number }
  /** Work that terminal this many times, before then. */
  | { kind: 'hack'; terminal: string; needs: number; by: number }

/** What the first five managed on a linked board (docs/operations.md, "Two linked boards"): plain data, kept with the second. */
export interface Managed { won: boolean; used: readonly string[]; beaten: readonly string[]; found: readonly string[] }
/** One thing the first five could have done, and what it changes on the second board: who isn't there, which doors are open from
 * the start, how long the lights are out, and how much more Charge each of the second five comes in with. */
export interface Link {
  when: 'won' | { used: string } | { beaten: string } | { found: string }
  without?: readonly string[]
  open?: readonly string[]
  dark?: number
  charge?: number
}

/** The second thing worth wanting (RG9): whoever ends a move there picks it up. */
export interface Prize { id: string; at: Tile }

/** What went on at the bench or in the Hangar before a mission, by unit. */
export type Kit = Readonly<Record<string, Partial<Readonly<Rig>>>>

/** One of a contract's twists: more of them, other salvage, other ground. */
export interface Variation {
  more?: readonly UnitSetup[]
  prizes?: readonly Prize[]
  floor?: Mission['floor']
}
export interface Mission {
  /** Preview the counted part from the matching side on a first tap. */
  hintSide?: boolean
  id: string
  /** One digit a tile, row 0 at the back. */
  heights: readonly string[]
  /** Tiles nobody stands on: the lift, a barrel, a wall. Shots pass over them. */
  blocked: readonly Tile[]
  cover: readonly CoverSetup[]
  /** What the floor's made of, and what lies on it from the start. Cut cables are live until somebody thinks of something. */
  floor?: { grating?: readonly Tile[]; cables?: readonly Tile[]; lies?: Partial<Readonly<Record<GroundKind, readonly Tile[]>>> }
  units: readonly UnitSetup[]
  counts: readonly CountSetup[]
  goal: Goal
  changes?: readonly ChangeSetup[]
  switches?: readonly SwitchSetup[]
  /** The ways out of the place, for somebody who'd shut them. */
  exits?: readonly { id: string; tiles: readonly Tile[] }[]
  /** How many Orders the Captain has, and what the ship adds to the two that need only a voice. */
  orders?: number
  calls?: readonly Order['kind'][]
  /** Where somebody pulled out comes back in. Left out, it's where she started. */
  landing?: readonly Tile[]
  /** For Story, who isn't there. For Hard, who is as well, and the Lieutenant's second attack (`difficulty.ts`). */
  fewer?: readonly string[]
  more?: readonly UnitSetup[]
  again?: readonly CountSetup[]
  /** Whether they leave the hurt alone, or go for them. */
  temper?: 'gentle' | 'fierce'
  prizes?: readonly Prize[]
  /** One arm to put on somebody before it starts, and who could wear it. */
  bench?: { arm: ArmId; side: ArmSide; seats: readonly string[] }
  /** Everyone's whole rig can be changed first. */
  hangar?: true
  /** Fought from the bridge first, this is what it's fought under. */
  above?: Above
  /** A board a later act's sortie flies over, with no `above` of its own: it takes `aboveOf`'s (docs/bridge.md, "The later acts' sorties"). */
  overhead?: true
  /** What falls, burns and blows up keeps pace with everybody's parts. */
  mark?: Mark
  /** A contract's twists (definition §3, "Short"): it's repeatable, and each time it's played it's the next of these. */
  variations?: readonly Variation[]
  /** The second of two linked boards: the first, and what it changes here (`linked`). */
  after?: { from: string; links: readonly Link[] }
  /** The lights are out from the start until then. */
  dark?: number
  /** Where else the five can come down, chosen at the briefing (docs/operations.md, "Before and after"). By seat. */
  landings?: readonly Readonly<Record<string, Tile>>[]
  /** What it takes out of each Heroine's bar. The first fight takes nothing. */
  bar?: number
  rewinds: number
}

export interface Unit {
  id: string
  x: number
  z: number
  face: Dir
  hp: Record<Part, number>
  charge: number
  /** When her next turn comes. */
  next: number
  /** Her Core gave out. She's out of the fight, never hurt. */
  kneels: boolean
  /** On the board. False for somebody still on her way, or gone. */
  here: boolean
  /** She broke off, and isn't coming back. */
  left: boolean
  /** A Collar still has her. */
  held: boolean
  /** She can't move on her next turn. */
  pinned: boolean
  /** She's Covered somebody since her last turn. */
  covered: boolean
  /** What's left in her launcher. */
  shells: number
  /** Everything that hits her does half as much again, until then. */
  marked: number
  /** No shield or cover is any use to her until then. */
  bared: number
  /** She didn't move on her last turn. */
  still: boolean
  /** She's had a turn. */
  begun: boolean
  /** The levels she's dropped so far this turn. */
  plunge: number
  /** An arm that's off until her next turn. */
  locked: ArmSide | null
  /** Somebody else is running it: for its next turn, or for good. */
  taken: 'turn' | 'mission' | null
  /** The way she's watching. The first foe to walk into it is hit. */
  watching: Dir | null
  /** What she can only do once a mission, and has. */
  once: string[]
  /** When she knelt, until she's stood up or lifted out. */
  knelt: number | null
  /** You've called her name, and this is her turn. */
  resonant: boolean
  /** Nobody can aim at her from a distance. */
  hidden: boolean
  /** She's dropped her armour. */
  fast: boolean
  /** Which half of her time she's on, for whoever conducts. */
  beat: boolean
  /** What's been broken, in order. */
  broken: Part[]
}

export type Ending = { won: true } | { won: false; why: 'count' | 'all-down' | 'taken' | 'hurt' | 'fell' }
/** Something worth talking about later, in contracts' shape. */
export interface Happened { kind: string; by: string; whom?: string; foe?: string }

export interface State {
  mission: Mission
  seed: number
  time: number
  /** How many turns have been taken, both sides. */
  turns: number
  units: Unit[]
  /** Counts still running. */
  counts: { id: string; at: number }[]
  cover: { id: string; hp: number; at: Tile; holds?: 'oil' | 'water'; /** Somebody's shut a way out with it. It can be struck, like a barrel. */ shut?: true }[]
  /** Who one of them has picked to fight, and which ways out they've shut. */
  duel: { by: string; whom: string } | null
  sealed: string[]
  /** A way out she's shutting, waiting for its tile to clear: it counts as open until it shuts (docs/foes.md, `seal`). */
  shutting?: string
  /** What lies on the ground now (`terrain.ts`). */
  ground: Ground
  /** Whose turn it is, or null once it's over. */
  acting: string | null
  over: Ending | null
  happened: Happened[]
  /** Prizes picked up so far. */
  found: string[]
  /** Changes that have happened, and switches that have been thrown. */
  changed: string[]
  used: string[]
  /** The cable somebody threw is live until then, and the lights are out until then. */
  live: number
  dark: number
  /** What a crane has put down. */
  dropped: Tile[]
  /** Orders left. */
  orders: number
  /** How many times the terminal a hack needs has been worked. */
  worked: number
  /** Nobody on that side answers until then. */
  quiet: { side: Side; until: number } | null
}

export interface Strike {
  target: string
  arm: ArmSide
  /** For a weapon that picks. Left out: the part closest to breaking. */
  part?: Part
  /** Crewmates asked to hold their Charge instead of joining. */
  hold?: readonly string[]
  /** Spends one Charge on the weapon's charged move. */
  charged?: true
  /** Spends one to pick any part, whichever side she's on. */
  called?: true
  /** Their own move, with this partner. A Charge each. */
  pair?: string
}
/** What the unit on her back does, for a Charge or two. `wall`: cover on a tile beside her. `shell`: Core and Legs on five
 * tiles, whoever's there. `jam`: spills a foe's Charge. `mend`: a part of somebody beside her, or her own. `raise`: a
 * crewmate who knelt stands up. `bash`: a shove with a shield arm. `watch`: she covers what's in front of her until her next
 * turn. `lock`: one arm's off until its owner's next turn. `take-over`: a machine is yours. `blackout`: no foe answers for a
 * round. */
export type Job = { kind: 'bash'; unit: string } | { kind: 'watch'; face: Dir } | { kind: 'lock'; unit: string; arm: ArmSide } | { kind: 'take-over'; unit: string } | { kind: 'blackout' } | { kind: 'wall'; at: Tile } | { kind: 'shell'; at: Tile } | { kind: 'jam'; unit: string } | { kind: 'mend'; unit: string; part: Part } | { kind: 'raise'; unit: string }
/** One turn: where she ends, what she strikes from there, and which way she faces if she strikes nothing. */
export interface Turn { unit: string; to: Tile; strike?: Strike; /** Opens this woman's Collar, from behind her. */ open?: string; /** Throws a switch beside her. */ use?: string; /** Strikes a barrel or a pipe instead of anybody. */ smash?: { prop: string; arm: ArmSide }; job?: Job; /** Her signature. */ sign?: Aim; /** What the Captain says first. */ orders?: readonly Order[]; /** Lands behind this foe first, for a Charge. */ drop?: string; /** Two more tiles afterwards, when what she did has earned them. */ then?: Tile; /** “Your turn”: who she picks to go after her. */ next?: string; face?: Dir }

/** The last three are nobody's strike: a push, the ground, and a big attack landing. */
export type HitBy = 'strike' | 'join' | 'counter' | 'watch' | 'pair' | 'shell' | 'sign' | 'push' | 'ground' | 'blow'
export type Cue =
  | { kind: 'turn'; unit: string }
  | { kind: 'arrive'; unit: string; at: Tile }
  | { kind: 'leave'; unit: string }
  | { kind: 'order'; order: Order }
  | { kind: 'resonance'; unit: string }
  | { kind: 'picked'; unit: string; whom: string }
  | { kind: 'pair'; unit: string; with: string }
  | { kind: 'lifted'; unit: string }
  | { kind: 'challenge'; unit: string; whom: string }
  | { kind: 'sealed'; unit: string; exit: string }
  | { kind: 'conducts'; unit: string; whom: string }
  | { kind: 'sheds'; unit: string }
  | { kind: 'decoy'; unit: string; from: Tile; at: Tile }
  | { kind: 'shrugs'; unit: string; part: Part }
  | { kind: 'seen' | 'hides'; unit: string }
  | { kind: 'push'; unit: string; by: string; path: readonly Tile[]; /** Levels she fell. */ fell: number; into: string | null }
  | { kind: 'change'; change: string }
  | { kind: 'ground'; /** Every tile that's different now, and what lies there. */ tiles: readonly { at: Tile; kind: GroundKind | null }[] }
  | { kind: 'smash'; unit: string; prop: string; arm: ArmSide }
  | { kind: 'use'; unit: string; what: string }
  | { kind: 'job'; unit: string; job: Job }
  | { kind: 'mend'; unit: string; part: Part; was: number; now: number }
  | { kind: 'rise'; unit: string }
  | { kind: 'sign'; unit: string; aim: Aim }
  | { kind: 'marked'; unit: string }
  | { kind: 'later'; unit: string }
  | { kind: 'sooner'; unit: string }
  | { kind: 'bared'; unit: string }
  | { kind: 'walled'; cover: string; at: Tile }
  | { kind: 'charge'; unit: string; now: number; why: 'turn' | 'hold' | 'given' | 'spent' | 'spilled' }
  | { kind: 'move'; unit: string; path: readonly Tile[]; /** How many of the last steps were a lunge. */ lunge?: number; /** She came down there without walking. */ leap?: true }
  | { kind: 'face'; unit: string; face: Dir }
  | { kind: 'attack'; by: HitBy; unit: string; target: string; arm: ArmSide; from: From; /** Whatever stands in the way of it. */ cover: string | null; smoke?: true }
  | { kind: 'hit'; by: HitBy; unit: string; target: string; part: Part; amount: number; was: number; now: number; /** Halved by a shield, a plate or cover. */ dull: boolean }
  | { kind: 'charged'; unit: string; move: Charged }
  | { kind: 'cover'; unit: string; whom: string }
  | { kind: 'pinned'; unit: string }
  | { kind: 'locked'; unit: string; arm: ArmSide }
  | { kind: 'taken'; unit: string; by: string }
  | { kind: 'quiet'; side: Side }
  | { kind: 'open'; unit: string; whom: string }
  | { kind: 'prize'; unit: string; prize: string }
  | { kind: 'break'; target: string; part: Part }
  | { kind: 'kneel'; unit: string }
  | { kind: 'cover-gone'; cover: string }
  | { kind: 'cancel'; count: string }
  | { kind: 'blow'; count: string; tiles: readonly Tile[] }
  | { kind: 'over'; ending: Ending }

/** The rules won't take that turn. Nothing changed. */
export class RpgError extends Error {}
