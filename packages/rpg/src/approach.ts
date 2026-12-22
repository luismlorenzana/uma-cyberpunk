// What you break from the bridge isn't there when you land (docs/rpg/definition.md §13, RG19).
import { SHIP_PARTS, type Ship, type ShipPart } from './bridge'
import { EARLY, SHIP } from './tuning'
import { RpgError, type Mission } from './types'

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
}
export function approachOf(s: Ship): Approach {
  if (!s.over?.landed) throw new RpgError('You haven’t landed.')
  return { broken: SHIP_PARTS.filter((p) => s.hp[p] <= 0), low: s.hull < SHIP.hull / 2, quick: !s.over.hard && s.round <= 3, hard: !!s.over.hard }
}

/** The mission as it's fought under that ship. */
export function below(m: Mission, a: Approach): Mission {
  if (!m.above) throw new RpgError(`Nobody comes to ${m.id} by ship.`)
  if (a.site === 'ledge' && !a.quick) throw new RpgError('You weren’t quick enough to choose.')
  const { above, ...rest } = m, gone = (p: ShipPart) => a.broken.includes(p)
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
