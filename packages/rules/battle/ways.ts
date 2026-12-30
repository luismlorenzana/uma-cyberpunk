// The ways under a ship (docs/bridge.md, "Every order matters"): a search through the rounds, every order there's Power for each
// round, keeping the most promising few hundred, for whichever ones land. Two ways are different when they land differently or leave
// different parts of hers broken. The tests use it to say every sortie can be won three ways, and the page quotes what it finds.
import { launch, ordersOf, sail, SHIP_PARTS, type Command, type Crewed, type Picket, type Ship, type ShipPart, type StationHabits, type StationPerks, type StationStats } from './bridge'
import type { Room } from './difficulty'

export interface ShipWay { line: (readonly Command[])[]; ship: Ship; kind: string }
/** How a landing landed, and what was broken on the way: `alongside:engines,guns`. */
export const kindOf = (s: Ship): string => {
  const o = s.over
  const how = !o?.landed ? 'lost' : o.sunk ? 'keel' : o.hard ? 'jumped' : s.ward && s.picket.ward?.rule === 'hold' && s.round >= s.picket.rounds ? 'held' : s.picket.ward ? 'guns' : 'alongside'
  return `${how}:${SHIP_PARTS.filter((p) => s.hp[p] <= 0).join(',')}`
}
/** What a state's worth to keep looking from: your hull and what you're protecting, what's broken of hers, how near you are. */
const worth = (s: Ship) => s.hull * 2 + s.ward * 2 + SHIP_PARTS.filter((p) => s.hp[p] <= 0).length * 12 + SHIP_PARTS.reduce((n, p) => n + (s.picket.hp[p] - s.hp[p]) / 4, 0) + (s.picket.keel ? (s.picket.keel - s.keel) / 2 : 0) + s.reach * 8 - s.out.length * 6

/** Every way it finds, up to `most`. With `want`, only those that leave exactly those parts of hers broken, and with `clean`, only a landing
 * that wasn't a jump, with more than half your hull. */
export function waysUnder(picket: Picket, { crew, rooms, stats, perks, habits, keep = 160, most = 12, want, clean }: { crew?: Crewed; rooms?: readonly Room[]; stats?: StationStats; perks?: StationPerks; habits?: StationHabits; keep?: number; most?: number; want?: readonly ShipPart[]; clean?: true } = {}): ShipWay[] {
  const wanted = want && new Set(want), fits = (s: Ship) => (!wanted || SHIP_PARTS.every((p) => (s.hp[p] <= 0) === wanted.has(p))) && (!clean || (!s.over?.landed || !s.over.hard) && s.hull > 18)
  const score = (s: Ship) => worth(s) + (wanted ? SHIP_PARTS.reduce((n, p) => n + (wanted.has(p) ? (s.picket.hp[p] - s.hp[p]) : s.hp[p] <= 0 ? -40 : 0), 0) : 0)
  let front: { ship: Ship; line: (readonly Command[])[] }[] = [{ ship: launch(picket, crew, rooms, stats, perks, habits), line: [] }]
  const found = new Map<string, ShipWay>()
  while (front.length && found.size < most) {
    const next = new Map<string, { ship: Ship; line: (readonly Command[])[] }>()
    for (const { ship, line } of front) for (const orders of ordersOf(ship)) {
      const after = sail(ship, orders).ship, path = [...line, orders]
      if (after.over) { if (after.over.landed && fits(after)) { const kind = kindOf(after); if (!found.has(kind)) found.set(kind, { line: path, ship: after, kind }) } continue }
      const key = JSON.stringify([after.round, after.reach, after.showing, after.shield, after.hull, after.power, after.out, after.hp, after.fighters, after.keel, after.ward, after.spentPerks])
      if (!next.has(key)) next.set(key, { ship: after, line: path })
    }
    front = [...next.values()].sort((a, b) => score(b.ship) - score(a.ship)).slice(0, keep)
  }
  return [...found.values()]
}
