// What carries inside an Operation (docs/rpg/definition.md §3, "What carries"), and its one stop. An Operation is a chapter from the
// second act on: its road, the sortie over its objective, and its objective's board or boards (`operationOf`). Whoever fights again
// inside it comes in with what broke cracked (`CARRIED_SHARE`) and the Charge she had left. The stop, between two of its parts, is the
// ship's (the hull, `repaired`) or the ground's: mend two parts, stand somebody up whole, or full Charge for the next board. One, either
// way.
import { setupOf } from './board'
import type { Worn } from './difficulty'
import { STOP_MENDS } from './tuning'
import { PARTS, RpgError, type Part, type State } from './types'

/** A Heroine's id, as the save keeps it. */
type HeroineId = string

/** Inside an Operation: what its earlier boards left each of them, and whether its one stop's gone. */
export interface Carried {
  operation: string
  worn: Readonly<Record<HeroineId, Worn>>
  /** The Operation's one stop's been taken, the ship's or the ground's. */
  stopped?: true
  /** The ground's stop gave everybody full Charge for the next board. */
  full?: true
}
/** The ground's stop: one of three. */
export type StopChoice = { mend: readonly { her: HeroineId; part: Part }[] } | { stand: HeroineId } | { charge: true }

/** What each of them leaves this board with: every part at nothing that had something (a Core at nothing is a kneel, or being lifted
 * out), and her Charge. Damage short of a break mends: only a break is worth carrying, and you can see one. */
export function wornBy(s: State, who: Readonly<Record<string, HeroineId>>): Record<HeroineId, Worn> {
  return Object.fromEntries(Object.entries(who).flatMap(([seat, her]) => {
    const u = s.units.find((x) => x.id === seat), setup = u && setupOf(s.mission, seat)
    if (!u || !setup || setup.side !== 'crew' || setup.fixed) return []
    return [[her, { broken: PARTS.filter((p) => setup.hp[p] > 0 && u.hp[p] <= 0), charge: u.charge }]]
  }))
}
/** Whether anything's still broken for the stop to mend or stand up. */
export const hurt = (c: Carried | undefined): boolean => !!c && Object.values(c.worn).some((w) => w.broken.length > 0)

export function groundStop(c: Carried, g: StopChoice): Carried {
  if (c.stopped) throw new RpgError('You’ve had your stop.')
  if ('mend' in g) {
    if (!g.mend.length || g.mend.length > STOP_MENDS) throw new RpgError('It’s two parts at most.')
    const worn: Record<HeroineId, Worn> = { ...c.worn }
    for (const { her, part } of g.mend) {
      const w = worn[her]
      if (part === 'core' || !w?.broken.includes(part)) throw new RpgError('That isn’t broken.')
      worn[her] = { ...w, broken: w.broken.filter((p) => p !== part) }
    }
    return { ...c, worn, stopped: true }
  }
  if ('stand' in g) {
    const w = c.worn[g.stand]
    if (!w?.broken.includes('core')) throw new RpgError('Her Core came through whole.')
    return { ...c, worn: { ...c.worn, [g.stand]: { ...w, broken: w.broken.filter((p) => p !== 'core') } }, stopped: true }
  }
  return { ...c, full: true, stopped: true }
}
