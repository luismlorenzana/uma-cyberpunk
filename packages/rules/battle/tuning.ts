// Every number the rules use (docs/rpg/definition.md §4 and §8). Change one here and the forecast, the result, the AI and
// the page all follow.
import type { Arm, ArmId, From, Mark } from './types'

export const CHARGE_MAX = 3
/** After a won fight, how many of the parts left whole you keep (docs/rpg/definition.md §8, "Salvage"). */
export const SALVAGE_KEEP = 2
/** How many broken parts the Operation's ground stop mends, when that's what's chosen (§3). */
export const STOP_MENDS = 2
/** What a part broken on an Operation's earlier board comes back at, of its full: cracked, so it works, and goes sooner (§3). A Core that
 * broke is a Heroine on her feet at half. A quarter took too much: the simulator's careful players lost a third or more of the boards
 * they'd have won fresh, where a half keeps each at least half as winnable, and the stop gets back the rest. */
export const CARRIED_SHARE = 0.5
/** A turn without a strike earns this much more. */
export const HOLD_CHARGE = 1
/** Holding on the spot brings her next turn this much sooner. */
export const HOLD_SOONER = 0.75
/** Broken Legs bring it this much later, and leave her one step. */
export const LAME_LATER = 1.25
export const LAME_MOVE = 1

export const FROM_SHARE: Readonly<Record<From, number>> = { front: 1, left: 1.25, right: 1.25, back: 1.5 }
/** Each level above her, up to the most; and the one step down for being below. */
export const HEIGHT_SHARE = 0.25
export const HEIGHT_MOST = 0.5
export const BELOW_SHARE = -0.25
export const SHIELD_SHARE = 0.5
export const COVER_SHARE = 0.5
export const JOIN_SHARE = 0.5
export const JOINERS = 2
export const CHARGED_COST = 1
/** How far a lunge goes past where she could walk. */
export const LUNGE = 2
/** How far each one pushes, and what it costs her: to the Legs for each level she falls, and to both when she's stopped by
 * somebody. */
export const PUSH = { blast: 1, launch: 2 } as const
export const FALL = 6
export const BUMP = 4
/** Live water, to the Core, and how long it lasts. A crane's load, to the Core of whoever's under it. */
export const SHOCK = 6
export const LIVE_FOR = 100
export const LOAD = 14
/** How long fire burns and smoke hangs (`ground.ts`), in ticks, and what fire does to the Legs of whoever ends there. */
export const FIRE_FOR = 300
export const SMOKE_FOR = 200
export const BURN = 6
/** An open airlock drags everyone in its line this far. With the lights out, for a round, no gun reaches past this. */
export const DRAG = 2
export const DARK_FOR = 100
export const DARK_REACH = 2
/** What each job costs, and how far it reaches. */
export const JOB_COST = { wall: 1, shell: 1, jam: 1, mend: 1, raise: 2, bash: 1, watch: 1, lock: 1, 'take-over': 1, blackout: 2 } as const
/** An arm of somebody who matters takes more to lock. A Queen's can't be. */
export const LOCK_COST = { guard: 1, lieutenant: 2, herald: 3 } as const
export const QUIET_FOR = 100
/** What a skill is worth: each level dropped, each level above and the most of it, a call, a landing, tiles after a break or a
 * Mend, how far off she can Cover, and what a field bay mends. */
export const PLUNGE_SHARE = 0.25
export const HIGH_SHARE = 0.4
export const HIGH_MOST = 0.8
export const CALL_COST = 1
export const DROP_COST = 1
export const DROP_REACH = 6
export const AFTER_MOVE = 2
export const FAR_COVER = 2
export const BAY = 5
/** How far past her a rifle shot carries. */
export const THROUGH = 2
/** Each Mark against the first. What falls, burns and blows up follows the mission's own. */
export const MARKS: Readonly<Record<Mark, number>> = { 1: 1, 2: 1.2, 3: 1.45, 4: 1.75 }
/** What plain cover takes before it breaks, by the board's Mark (docs/rpg/definition.md §4, "Cover"): 10 at the first, then as the Mark
 * table goes. A barrel or a pipe, which holds something, keeps its own. */
export const COVER_HP: Readonly<Record<Mark, number>> = { 1: 10, 2: 12, 3: 15, 4: 18 }
/** What a scattergun's Blast wears a barrel or a pipe beside her down by: half its power. At its whole power, a capital's barrel went
 * at once and its Herald with it (Far Meridian's, eight in eight for a careful player). */
export const BLAST_WEAR = 0.5
export const WALL_HP = 10
export const SHELL = { power: 6, range: [3, 6], shots: 3 } as const
/** A Deck jams, and throws a switch, from this far off. */
export const DECK_REACH = 4
export const MEND = 10
/** Of her Core, when she's helped up. */
export const RAISE_SHARE = 0.25
/** Signatures: what one costs, how far each shape reaches, and what each twist is worth. */
export const SIGN_COST = 3
export const SIGN_REACH = { line: 6, leap: 5, swap: 5, pull: 5, throw: 3, mark: 5, field: 3 } as const
export const SIGN_POWER = { line: 18, cone: 16, ring: 16, leap: 20, throw: 14, pull: 14, push: 12, arms: 9, legs: 9 } as const
/** How far a push signature sends her, and how long a bared one stays bared. */
export const SIGN_PUSH = 3
export const BARE_FOR = 100
export const MARK_SHARE = 1.5
export const MARK_FOR = 100
export const SIGN_DELAY = 50
export const SIGN_MEND = 10
/** How much later "Hold that thought" makes a big attack, and how much later they all are on Story. */
export const THOUGHT = 100
export const STORY_LATER = 100
/** From orbit: nine tiles, a round after it's asked for, on anyone. */
export const ORBIT = { power: 14, after: 100 } as const
/** A pair's own move, each of them. */
export const PAIR_SHARE = 1.5
/** In step: a Charge more, and this much more in each part. */
export const IN_STEP = 2
/** What calling her name takes from her bar, on top of the mission. */
export const RESONANCE_BAR = 20
/** What the ship's fits and its state do on the bridge (docs/ship.md, "The ship's stores"): what plating adds to a raise and its top,
 * armour's hull, a condenser's Power more on a reroute, what each point of wear takes off the hull, and the hull it never goes below. */
export const FITS = { plating: 2, armour: 6, condenser: 1, worn: 4, wornFloor: 20 } as const
/** What each Mark of a refit adds after the first (docs/ship.md, "The ship's stores"): measured so that, with every fit at Mark 3, no one
 * order lands under any sortie (`ship-fits.test.ts`). A fit's Mark is how many times it comes in the ship's brings. */
export const REFIT = { plating: 1, armour: 3, condenser: 1 } as const
/** What a sortie takes of each of the four at the stations: a short mission's (docs/bridge.md, "What it takes, and what comes back"). */
export const SORTIE_BAR = 10
/** Foes (`foes.ts`): what a shut way out takes before it gives, how much sooner a Herald's turns come once she's dropped her
 * armour and how much further she goes, how heavy a rebuilt part is and what paid for it, and how long ice lasts. */
export const SEAL_HP = 14
export const FAST = 0.6
export const FAST_MOVE = 1
export const HEAVIER = 1.5
export const LIGHTER = 0.7
export const ICE_FOR = 200
/** Whoever's knelt is lifted out after two rounds. */
export const OUT_AFTER = 200
/** What a foe makes of somebody who's already hurt, on Story and on Hard, and what counts as hurt. */
export const TEMPER = { gentle: 0.5, fierce: 1.5, hurt: 0.6 } as const
/** Opening a Collar takes this much, so somebody has to have saved it. */
export const OPEN_COST = 2
/** How soon a freed woman gets her first turn. */
export const FREED_SOON = 20
/** A long gun reaches one tile further for each level above its target. */
export const LONG_FROM = 4

export const ARMS: Readonly<Record<ArmId, Arm>> = {
  rifle: { weapon: { power: 10, range: [2, 4], pattern: 'one', charged: 'pin' } },
  'machine-gun': { weapon: { power: 5, range: [1, 3], pattern: 'all', charged: 'hose' } },
  blade: { weapon: { power: 14, range: [1, 1], pattern: 'one', charged: 'lunge' } },
  scattergun: { weapon: { power: 8, range: [1, 2], pattern: 'two', charged: 'blast' } },
  maul: { weapon: { power: 12, range: [1, 1], pattern: 'one', charged: 'launch', only: ['legs', 'core'] } },
  flamer: { weapon: { power: 6, range: [1, 2], pattern: 'cone', charged: 'sweep', only: ['legs'] } },
  lance: { weapon: { power: 16, range: [1, 2], pattern: 'line', charged: 'run' }, both: true },
  /** What a dockhand's work rig lifts crates with. */
  loader: { weapon: { power: 9, range: [1, 1], pattern: 'one' } },
  shield: { shield: true },
  plate: { shield: true },
  /** Only ever fires as a count. */
  cannon: {},
}

/** The bridge (§13). Distances count from far: their guns' share and your shot, at each. */
export const FLANKS = ['port', 'bow', 'starboard'] as const
export const SHIP = {
  hull: 36, shield: 10, shieldMost: 16, raise: 8, power: 5, rerouted: 2, shots: 2,
  ours: [6, 9, 12], nearer: [1, 1.25, 1.5], theirs: { guns: 7, tail: 4 }, /** What their relay adds to each gun. */ aimed: 2, /** Each flight, past every shield. */ strafe: 4,
  /** What a Bulwark at the shields adds to a raise, and a Launcher at the guns to a shot (docs/bridge.md). */ thicker: 4, steadier: 3,
} as const
/** The job each station's made for, and what she adds there (docs/bridge.md). A Thruster at the helm turns them for nothing, a
 * Launcher at the guns hits harder, a Bulwark at the shields raises them further, and higher, and at engineering a Med mends for nothing and a
 * Deck finds a Power more. */
export const STATION_FIT = {
  helm: { thruster: 'quick-helm' }, guns: { launcher: 'steady-guns' }, shields: { bulwark: 'thick-shields' }, engineering: { med: 'free-mend', deck: 'more-power' },
} as const
export const SHIP_COST = { turn: 1, close: 2, fire: 2, flak: 1, raise: 1, mend: 1, reroute: 2 } as const
/** How much sooner it's over, if you got there early. */
export const EARLY = 30
/** A turn's time: what anybody's turns are apart. A big attack broken with this much left on its countdown is broken with a turn to spare
 * (`disarmed`, docs/rpg/definition.md §11). */
export const SPARE_TURN = 100
