// The forecast plays the turn (docs/foes.md, "None of it is a surprise"): a decoy's real tile is marked, and it says so.
import { begin, forecast, strikes, type Mission, type Part, type Tile, type UnitSetup } from '@cyber/rules/battle'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { castOf, CastContext } from './cast'
import { Preview } from './ui/parts'

const HP: Record<Part, number> = { core: 30, left: 12, right: 12, legs: 14 }
const rig = (id: string, side: 'crew' | 'foe', at: Tile, more: Partial<UnitSetup> = {}): UnitSetup => ({ id, side, at, face: side === 'crew' ? 'N' : 'S', hp: HP, arms: { left: null, right: 'rifle' }, charge: 0, move: 4, climb: 1, every: 100, first: side === 'crew' ? 0 : 50, reactions: [], ...more })
const board: Mission = { id: 'test', heights: Array.from({ length: 7 }, () => '0000000'), blocked: [], cover: [], units: [rig('a', 'crew', [3, 6]), rig('x', 'foe', [3, 3], { way: 'decoy' })], counts: [], goal: { kind: 'cancel', count: 'none' }, rewinds: 1 }

let root: Root | undefined
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!) })
afterEach(async () => { await act(async () => root?.unmount()); vi.unstubAllGlobals() })

it('marks where a decoy’s real self would be, and says so', async () => {
  const s = begin(board, 1).state, option = strikes(s, 'a', 'x')[0]!
  const cast = forecast(s, { unit: 'a', to: option.to, strike: { target: 'x', arm: option.arm } })
  expect(cast.decoy).not.toBeNull()
  await act(async () => root!.render(<CastContext.Provider value={castOf(board)}><Preview state={s} option={option} cast={cast} held={[]} onAim={() => {}} onHold={() => {}} /></CastContext.Provider>))
  expect(document.querySelector('[data-decoy]')?.getAttribute('data-decoy')).toBe(cast.decoy!.join(','))
  expect(document.body.textContent).toContain('where it’s marked')
})
