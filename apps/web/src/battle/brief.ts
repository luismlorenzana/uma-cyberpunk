// What the briefing says before a chapter's fight (docs/operations.md, "Before and after"): the pack's line for it, the plan's two
// landings, who needs time aboard, and on the second of two linked boards what the first five left it. Pure, so the screen only draws it.
import type { Managed, Mission } from '@cyber/rules/battle'
import { FULL_BAR } from '@luismlorenzana/uma-engine'

/** The boards in the order the pack's pieces go round them: six briefs, and four of each of the others. */
const ORDER = ['the-sweep', 'dry-lock', 'the-roofs', 'the-cage-car', 'the-relay', 'the-challenge', 'the-last-way', 'the-sweep-3', 'the-gate', 'the-far-side', 'the-relay-3', 'the-approach', 'the-conductor']
const MANY = { brief: 6, board: 4, hint: 4 } as const
/** The pack's piece for a board: its brief before, what it looks like after a win, and a hint after a loss. */
export const pieceOf = (kind: keyof typeof MANY, board: string): string => `${kind}/${1 + (Math.max(0, ORDER.indexOf(board)) % MANY[kind])}`

/** Under a third of her bar, she needs time aboard. She still goes, at her base (definition §11). */
export const needsTime = (bar: number): boolean => bar < FULL_BAR / 3

/** The objective, in the canon's words. */
export const OBJECTIVE: Readonly<Record<Mission['goal']['kind'], string>> = {
  clear: 'Defeat them all', beat: 'Defeat the leader', rescue: 'Free her', reach: 'Reach the place', hold: 'Hold', escort: 'Bring her through', hack: 'Hack the terminal', cancel: 'Stop the shot',
}

/** The ways down: as the mission has it, and each other landing, by which side of the board it's on, and how far back when two are on
 * the same side. */
export function landingsOf(m: Mission): string[] {
  const mid = (m.heights[0]!.length - 1) / 2, mean = (ns: readonly number[]) => ns.reduce((a, b) => a + b, 0) / ns.length
  const side = (x: number) => (x < mid - 1 ? 'From the left' : x > mid + 1 ? 'From the right' : 'Through the middle')
  const seats = m.units.filter((u) => u.side === 'crew' && !u.fixed && !u.local && !u.ward)
  const all = [seats.map((u) => u.at), ...(m.landings ?? []).map((l) => Object.values(l))].map((tiles) => ({ x: mean(tiles.map((t) => t[0])), z: mean(tiles.map((t) => t[1])) }))
  const names = all.map((w) => side(w.x))
  return names.map((name, i) => (names.filter((n) => n === name).length === 1 ? name : `${name}, ${all[i]!.z <= Math.min(...all.filter((_, j) => names[j] === name).map((w) => w.z)) ? 'at the back' : 'at the front'}`))
}

/** What the first five did that changes this board, in words, one line each. */
export function leftBy(m: Mission, before: Managed): string[] {
  const out: string[] = []
  for (const link of m.after?.links ?? []) {
    const { when } = link, held = when === 'won' ? before.won : 'used' in when ? before.used.includes(when.used) : 'beaten' in when ? before.beaten.includes(when.beaten) : before.found.includes(when.found)
    if (!held) continue
    if (link.without?.length) out.push(link.without.length === 1 ? 'One of them went back to deal with the first five' : 'Their second wave never comes')
    if (link.dark) out.push('The lights are out when you land')
    if (link.charge) out.push(`Everybody comes in with ${link.charge === 1 ? 'a Charge' : `${link.charge} Charge`} more`)
    if (link.open?.length) out.push('A door’s open already')
  }
  return out.length ? out : [before.won ? 'Nothing more than the first five’s win' : 'The first five didn’t make it. It’s all still here']
}
