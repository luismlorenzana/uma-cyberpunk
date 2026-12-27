// The game as a player starts it: its title, a new game, the first scene, a reload in the middle, the day and the menu.
import 'fake-indexeddb/auto'
import { artKey, checkPieces } from '@luismlorenzana/uma-engine'
import type { StoryBattleProps } from '@luismlorenzana/uma-engine/react'
import { sketchLayer } from '@luismlorenzana/uma-engine/sample'
import { playOpening } from '@luismlorenzana/uma-engine/testing'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Game from './Game'
import { pieces } from './sample'
import { EXTENSIONS, GAME, WORDS } from './settings'

/** There's no 3D here, so the first fight is won by saying so. Chrome plays the real one (scripts/check-play.mjs). */
const fought = vi.hoisted(() => [] as string[])
vi.mock('./battle/StoryBattle', () => ({ default: ({ encounter, onDone }: StoryBattleProps) => <div className="ue-choices"><button type="button" onClick={() => { fought.push(encounter); onDone({ encounter, won: true, fought: ['sample-heroine'], barSpent: {}, moments: [] }) }}>Win it</button></div> }))

let root: Root | undefined
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  // No server: the invented scene plays, and the save stays on the device.
  vi.stubGlobal('fetch', async () => { throw new TypeError('offline') })
  Object.defineProperty(HTMLImageElement.prototype, 'decode', { value: async () => {}, configurable: true })
})
afterEach(async () => { await act(async () => root?.unmount()); vi.unstubAllGlobals() })

const settle = async (ms = 0) => { for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, i ? 0 : ms)) }) }
const open = async () => {
  await act(async () => root?.unmount())
  document.body.innerHTML = '<div id="root"></div>'
  root = createRoot(document.getElementById('root')!)
  await act(async () => { root!.render(<MemoryRouter><Routes><Route path="/*" element={<Game />} /></Routes></MemoryRouter>) })
  await settle(20)
}

it('opens on its own title, in its own words', async () => {
  await open()
  await vi.waitFor(() => expect(document.querySelector('h1')?.textContent).toBe('Uma Cyberpunk'), { timeout: 10_000 })
  expect(document.querySelector('.ue-title header p')?.textContent).toBe(WORDS.tagline)
  // Nothing to continue yet, so nothing says so.
  expect([...document.querySelectorAll('.ue-title nav button')].map((b) => b.textContent)).toEqual(['New game', 'Settings'])
})

it('has nothing in its invented story that its author would have to fix', () => { expect(checkPieces(pieces())).toEqual([]) })

it('shows a place behind the title, never somebody nobody has met', async () => {
  const about = { game: GAME, hasSound: false, person: () => undefined, place: () => undefined, restrictsCourtship: () => false } as const
  const slot = { kind: 'splash', subject: 'title' } as const
  const layers = (await Promise.all(EXTENSIONS.map(async (e) => (await e.layers?.(about))?.art ?? []))).flat()
  expect(layers.map((l) => l.find(artKey(slot), slot)?.url).find(Boolean)).toBe(sketchLayer(GAME).find(artKey(slot), slot)?.url)
})

it('plays its opening, survives a reload in the middle, and comes to the day and the menu', async () => {
  const played = await playOpening({ open, settle, act: async (work) => { await act(async () => work()) } })
  expect(played.leftAt).toBeGreaterThan(0)
  expect(played.cameBackAt).toBe(played.leftAt)
  expect(played.end).toBe(WORDS.tiers.met)
  // With no pack there's still a fight in it, which is what a live site plays first.
  expect(fought).toEqual(['last-lift'])
  expect(played.menu).toEqual(expect.arrayContaining(['Everyone', 'Journal', 'Settings', 'Title']))
  // The page that opens any fight is for whoever's building the game.
  expect(played.menu).not.toContain('Every fight')
  expect((await indexedDB.databases()).map((db) => db.name)).toEqual([`uma-${GAME}-v1`])
})
