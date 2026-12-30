// The names of things as the player sees them, in one place. Who people are is in ./cast, and what they say in ./radio.
import { setupOf, type ArmId, type Charged, type From, type Job, type Mission, type Order, type Part, type Shape, type SwitchSetup, type Twist, type WeightClass } from '@cyber/rules/battle'
import type { Seat } from './cast'

const ARM: Record<ArmId, string> = { rifle: 'Rifle arm', 'machine-gun': 'Gun arm', scattergun: 'Scattergun arm', maul: 'Maul arm', blade: 'Blade arm', loader: 'Loader arm', shield: 'Shield arm', plate: 'Plate', cannon: 'Cannon arm', flamer: 'Flamer arm', lance: 'Lance' }
const SIDE: Partial<Record<ArmId, string>> = { cannon: 'cannon', maul: 'maul', shield: 'shield', plate: 'shield', blade: 'blade', loader: 'loader' }
export function partName(m: Mission, id: string, part: Part): string {
  if (part === 'core') return 'Core'
  if (part === 'legs') return 'Legs'
  const held = setupOf(m, id).arms[part]
  return held ? ARM[held] : 'Free arm'
}
export function fromName(m: Mission, id: string, from: From): string {
  if (from === 'front') return 'From the front'
  if (from === 'back') return 'From behind'
  const held = setupOf(m, id).arms[from]
  return `From ${setupOf(m, id).fixed ? 'its' : 'her'} ${held ? SIDE[held] ?? 'gun' : 'free'} side`
}
/** What a Charge buys on her own turn. */
export const CHARGED: Readonly<Record<Charged, { name: string; does: string }>> = {
  pin: { name: 'Pin', does: 'She can’t move next turn' },
  lunge: { name: 'Lunge', does: 'Two tiles further, past anyone' },
  hose: { name: 'Hose', does: 'Whoever’s beside her too' },
  blast: { name: 'Blast', does: 'Shoves her back a tile' },
  launch: { name: 'Launch', does: 'Shoves her back two tiles' },
  sweep: { name: 'Sweep', does: 'Everybody in front of her' },
  run: { name: 'Run through', does: 'Comes out behind her' },
}
/** The parts of a rig, for the Hangar: what each is called, and the one thing to know about it. */
export const SLOT = { right: 'Right arm', left: 'Left arm', core: 'Core', legs: 'Legs', back: 'Back' } as const
export const PART: Readonly<Record<string, { name: string; does: string }>> = {
  rifle: { name: 'Rifle', does: 'Picks one part, 2 to 4 tiles off' }, 'machine-gun': { name: 'Machine gun', does: 'Hits every part she’s shown, up to 3' }, scattergun: { name: 'Scattergun', does: 'Two parts side by side, up to 2' },
  blade: { name: 'Blade', does: 'Picks one part, up close, and hits hardest' }, maul: { name: 'Maul', does: 'Legs or Core, and it can launch her' }, flamer: { name: 'Flamer', does: 'Legs only, on everybody in front' }, lance: { name: 'Lance', does: 'Two in a row, and takes both arms' }, shield: { name: 'Shield', does: 'Halves the front and that side. Can Cover' },
  light: { name: 'Light', does: 'Easy to carry, easy to break' }, frame: { name: 'Frame', does: 'Nothing to remember about it' }, plated: { name: 'Plated', does: 'Takes the most, weighs the most' }, reactor: { name: 'Reactor', does: 'Starts with a Charge more. The weakest' },
  walkers: { name: 'Walkers', does: 'Steady' }, runners: { name: 'Runners', does: 'A tile further, and thin' }, anchors: { name: 'Anchors', does: 'Can’t be shoved. Long guns reach a tile more' }, hovers: { name: 'Hovers', does: 'Live water can’t touch her. No hiding behind crates' },
  bulwark: { name: 'Bulwark', does: 'Puts up a wall beside her' }, thruster: { name: 'Thruster', does: 'Climbs three levels in a step' }, launcher: { name: 'Launcher', does: 'Three shells, over anything, 3 to 6 off' }, deck: { name: 'Deck', does: 'Jams a foe, and throws switches from 4 tiles off' }, med: { name: 'Med', does: 'Mends a part, or stands somebody up' },
}
export const CLASS: Readonly<Record<WeightClass, { name: string; does: string }>> = {
  light: { name: 'Light', does: 'Acts sooner, goes a tile further, climbs two levels' }, medium: { name: 'Medium', does: 'As she is' }, heavy: { name: 'Heavy', does: 'Can’t be shoved, first Cover’s free. Slower, a tile less' },
}
/** The two halves of a signature, in words. */
export const SHAPE: Readonly<Record<Shape, string>> = {
  line: 'Down one row, six tiles', cone: 'Everybody in front of her', ring: 'Everybody round her', leap: 'Over anything, onto a foe', throw: 'Picks one up and puts her down', swap: 'Changes places with a crewmate',
  pull: 'Drags one in, back first', push: 'Sends one three tiles back', mark: 'Hits on her do half as much again', field: 'Everyone in nine tiles',
}
export const TWIST: Readonly<Record<Twist, string>> = {
  arms: 'Harder on arms', legs: 'Harder on Legs', bare: 'No shield or cover helps them', spill: 'Their Charge is gone', burn: 'The floor under them burns', soak: 'Soaked, and going nowhere',
  sooner: 'She’s back sooner', later: 'They act later', shelter: 'It leaves a wall', mend: 'It mends a little of everything',
}
export const ASK: Readonly<Record<Shape, string>> = {
  line: 'Tap a row to fire down', cone: 'Tap which way', ring: 'Tap anybody round her', leap: 'Tap who she lands on', throw: 'Tap who she throws', swap: 'Tap who’s in trouble', pull: 'Tap who she drags in', push: 'Tap who she sends back', mark: 'Tap a foe', field: 'Tap the middle of it',
}
/** Why there's no using it from there. */
export const NOBODY: Readonly<Record<Shape, string>> = {
  line: 'Nobody in a row from here', cone: 'Nobody in front of her', ring: 'Nobody beside her', leap: 'Nobody she can land beside', throw: 'Nobody beside her to throw', swap: 'Nobody needs her there', pull: 'Nobody straight ahead', push: 'Nobody beside her', mark: 'Nobody close enough', field: 'Nobody here needs it',
}
const SIGN: Readonly<Record<Shape, string>> = { line: 'Down the line', cone: 'All of you', ring: 'Stand back', leap: 'From above', throw: 'Over there', swap: 'Behind me', pull: 'Come here', push: 'Get out', mark: 'That one', field: 'On my mark' }
/** Her own name for it, or a plain one until she has. */
export const signName = (seat: Seat, shape: Shape): string => seat.sign ?? SIGN[shape]
/** What the unit on her back does in a fight: the button, and what it asks for. */
export const JOB: Readonly<Record<Job['kind'], { name: string; ask: string; go: string }>> = {
  wall: { name: 'Wall', ask: 'Tap a tile beside her', go: 'Put it there' }, shell: { name: 'Shell', ask: 'Tap where it lands', go: 'Fire' }, jam: { name: 'Jam', ask: 'Tap a foe with Charge', go: 'Jam her' },
  mend: { name: 'Mend', ask: 'Tap who needs it', go: 'Mend it' }, raise: { name: 'Help up', ask: 'Tap who’s down', go: 'Help her up' }, bash: { name: 'Bash', ask: 'Tap a foe beside her', go: 'Bash her' },
  watch: { name: 'Watch', ask: 'Tap which way she looks', go: 'Watch that way' }, lock: { name: 'Lock', ask: 'Tap a foe’s arm', go: 'Lock it' }, 'take-over': { name: 'Take over', ask: 'Tap a machine', go: 'It’s ours' }, blackout: { name: 'Blackout', ask: 'Nobody answers for a round', go: 'Go quiet' },
}
/** What's thrown at a switch: the button, and what it does when there's nobody to count. */
export const SWITCH: Readonly<Record<SwitchSetup['does'], { go: string; does: string }>> = {
  live: { go: 'Drop the cable', does: 'Live for a round' }, drop: { go: 'Drop the load', does: 'It stays where it lands' }, door: { go: 'Open the door', does: 'It isn’t there any more' }, lift: { go: 'Throw the lift', does: 'And whoever’s on it' },
  dark: { go: 'Kill the lights', does: 'No gun past two tiles' }, airlock: { go: 'Open the airlock', does: 'Drags the whole line' },
  hack: { go: 'Work it', does: 'One more go done' },
}
/** What else could go into a strike, beside Strike. */
export const EXTRA = { called: { name: 'Call it', does: 'Any part she likes' }, drop: { name: 'Drop in', does: 'Lands behind her' }, pair: { name: 'Together', does: 'Both, and harder' }, then: { name: 'Then move', does: 'Two more tiles' }, next: { name: 'Your turn', does: 'Pick who’s next' } } as const
/** What the Captain can say: each on its button, with what it does. */
export const ORDER: Readonly<Record<Order['kind'], { name: string; does: string; ask?: string }>> = {
  'hold-that-thought': { name: 'Hold that thought', does: 'The big attack waits a round' }, 'go-now': { name: 'Go now', does: 'Her turn comes next' }, 'call-her-name': { name: 'Call her name', does: 'She goes now, and everybody with her' },
  'strike-from-orbit': { name: 'Strike from orbit', does: 'Nine tiles, a round from now, on anyone', ask: 'Tap the middle of it' }, 'drop-a-wall': { name: 'Drop a wall', does: 'Three clear tiles in a row', ask: 'Tap where. Tap again to turn it' }, 'pull-her-out': { name: 'Pull her out', does: 'She stands up at the landing', ask: 'Tap who’s down' },
}
export const FOUND: Readonly<Record<string, string>> = {
  'arm/shield': 'Shield arm', 'arm/machine-gun': 'Gun arm', 'arm/rifle': 'Rifle arm', 'arm/blade': 'Blade arm', 'arm/cannon': 'Cannon arm', 'arm/plate': 'Plate', 'arm/scattergun': 'Scattergun arm', 'arm/maul': 'Maul arm', 'arm/flamer': 'Flamer arm', 'arm/lance': 'Lance', 'legs/runners': 'Runners, for her Legs', 'legs/hovers': 'Hovers, for her Legs', 'core/reactor': 'Reactor Core',
}
