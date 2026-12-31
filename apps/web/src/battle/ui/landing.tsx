// Where the five come down (docs/rpg/definition.md §3, "Landing"): the whole board before the fight, the landing's marked tiles lit,
// and each of the five where she'll be dropped. Tap one of them, then a marked tile, to drop her there; tap another of yours to swap.
import { dropped, keyOf, landersOf, markedTiles, same, type Drop, type Mission, type Tile } from '@cyber/rules/battle'
import { useState } from 'react'
import { useCast } from '../cast'

export interface LandingProps {
  /** The board as they'll land on it (`landingBoard`). */
  board: Mission
  landing: number
  /** The marked tiles beyond the five: the crew's level, and the Flight deck. */
  extra: number
  drop: Drop
  onDrop: (drop: Drop) => void
}

/** Moves a seat to a tile: onto an empty marked tile, or into another seat's place, who takes hers. */
export function moved(placed: Drop, seat: string, to: Tile): Drop {
  const there = Object.entries(placed).find(([s, t]) => s !== seat && same(t, to))?.[0]
  return { ...placed, [seat]: to, ...(there && { [there]: placed[seat]! }) }
}

export function LandingMap({ board, landing, extra, drop, onDrop }: LandingProps) {
  const cast = useCast(), [picked, pick] = useState<string | null>(null)
  const placed = dropped(board, landing, drop, extra), marked = new Set(markedTiles(board, landing, extra).map(([x, z]) => keyOf(x, z)))
  const seats = new Map(Object.entries(placed).map(([s, [x, z]]) => [keyOf(x, z), s])), seated = new Set(landersOf(board).map((u) => u.id))
  const others = new Map(board.units.filter((u) => !seated.has(u.id) && !u.arrives).map((u) => [keyOf(...u.at), u.side]))
  const blocked = new Set([...board.blocked, ...board.cover.map((c) => c.at)].map(([x, z]) => keyOf(x, z)))
  const tap = (x: number, z: number) => {
    const here = seats.get(keyOf(x, z))
    if (picked && marked.has(keyOf(x, z))) { if (here !== picked) onDrop(moved(placed, picked, [x, z])); pick(null); return }
    pick(here && here !== picked ? here : null)
  }
  const w = board.heights[0]!.length
  return <div className="rg-land" role="grid" aria-label={picked ? `Tap a marked tile for ${cast(picked).name}` : 'Where they come down. Tap one of them, then a marked tile'} style={{ gridTemplateColumns: `repeat(${w}, 1fr)` }}>
    {board.heights.flatMap((row, z) => [...row].map((h, x) => {
      const k = keyOf(x, z), seat = seats.get(k), side = others.get(k)
      return <button key={k} type="button" role="gridcell" data-h={h} data-marked={marked.has(k) || undefined} data-blocked={blocked.has(k) || undefined} data-side={side} aria-pressed={!!seat && seat === picked}
        aria-label={seat ? cast(seat).name : marked.has(k) ? 'Marked tile' : side === 'foe' ? 'One of them' : undefined} onClick={() => tap(x, z)}>
        {seat ? <b>{cast(seat).name.slice(0, 2)}</b> : side === 'foe' ? <i /> : null}
      </button>
    }))}
  </div>
}
