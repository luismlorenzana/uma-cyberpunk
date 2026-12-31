// What you break from the bridge isn't there when you land (docs/rpg/definition.md §13, RG19).
import { SHIP_PARTS, type Ship, type ShipPart } from './bridge'
import { EARLY, SHIP } from './tuning'
import { RpgError, type Above, type Mission, type Tile } from './types'

/** Where they come down: at the gate, or on the ledge over their lane. */
export type Site = 'gate' | 'ledge'
export interface Approach {
  broken: readonly ShipPart[]
  /** Your hull's under half: one Order fewer. */
  low: boolean
  /** You reached them by round three: there's less of it left to hold, and you choose where. */
  quick: boolean
  /** You had to jump for it: nobody has any Charge. */
  hard: boolean
  site?: Site
  /** The Operation's one repair stop's been taken (RG20): the hull's mended, and the time it took is spent. */
  repaired?: true
}
export function approachOf(s: Ship): Approach {
  if (!s.over?.landed) throw new RpgError('You haven’t landed.')
  // A keel ship you landed on as she went down does nothing below at all.
  return { broken: s.over.sunk ? [...SHIP_PARTS] : SHIP_PARTS.filter((p) => s.hp[p] <= 0), low: s.hull < SHIP.hull / 2, quick: !s.over.hard && s.round <= 3, hard: !!s.over.hard }
}
/** The Operation's repair stop, between the bridge and the board (docs/bridge.md, "The repair stop"): the hull's mended, so there's no
 * Order lost for it, but the time's gone, so there's nothing early about the landing either. Once an Operation. */
export function repaired(a: Approach): Approach {
  if (a.repaired) throw new RpgError('You’ve had your stop.')
  const { site: _, ...rest } = a
  return { ...rest, low: false, quick: false, repaired: true }
}

/** What a ship overhead adds to a board written without it (the later acts' boards, docs/bridge.md, "The later acts' sorties"): her bow
 * guns shell where the five come down, early and again, and her stern guns where they started on the way out; her hangar's wave is the
 * board's own arrivals. No turrets, and no ledge to choose. */
export function aboveOf(m: Mission): Above {
  const landed: Tile[] = [...(m.landing ?? []), ...Object.values(m.landings?.[0] ?? {})], start = landed.length ? landed : m.units.filter((u) => u.side === 'crew' && !u.fixed).map((u) => u.at)
  return {
    guns: [{ id: 'landing', at: 70, shells: { tiles: start, power: 12 } }, { id: 'landing-2', at: 170, shells: { tiles: start, power: 12 } }],
    tail: [{ id: 'way-in', at: 330, shells: { tiles: start, power: 7 } }],
    relay: [],
    hangar: m.units.filter((u) => u.arrives).map((u) => u.id),
    ledge: {},
  }
}

/** The mission as it's fought under that ship. */
export function below(m: Mission, a: Approach): Mission {
  if (!m.above && !m.overhead) throw new RpgError(`Nobody comes to ${m.id} by ship.`)
  if (a.site === 'ledge' && !a.quick) throw new RpgError('You weren’t quick enough to choose.')
  const { above: written, ...rest } = m, above = written ?? aboveOf(m), gone = (p: ShipPart) => a.broken.includes(p)
  return {
    ...rest,
    units: [...m.units.filter((u) => !(gone('hangar') && above.hangar.includes(u.id))), ...(gone('relay') ? [] : above.relay)].map((u) => {
      if (u.side === 'crew') return u.fixed ? u : { ...u, charge: a.hard ? 0 : u.charge, at: (a.site === 'ledge' && above.ledge[u.id]) || u.at }
      const { retreats, ...stays } = u
      // With no engines there's nowhere to go, so her arm's there to be had.
      return retreats && gone('engines') ? stays : u
    }),
    changes: [...(m.changes ?? []), ...(gone('guns') ? [] : above.guns), ...(gone('tail') ? [] : above.tail)],
    goal: m.goal.kind === 'hold' && a.quick ? { ...m.goal, until: m.goal.until - EARLY } : m.goal,
    orders: Math.max(0, (m.orders ?? 0) - (a.low ? 1 : 0)),
  }
}
