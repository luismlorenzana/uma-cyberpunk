// @vitest-environment jsdom
// This game from its entry: a new game, her first scene, a reload in the middle, and the end. The
// same steps run in all three games (uma-engine's `testing`). Nothing live is opened on the way.
import 'fake-indexeddb/auto'
import { playFirstScene } from '@luismlorenzana/uma-engine/testing'
import { AuthProvider } from '@luismlorenzana/uma-kit/auth'
import { act, Suspense } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import NextGame from './NextGame'
import { GAME, WORDS } from './settings'

let root: Root | undefined
const anySound = vi.fn()
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  // Sound is switched off in uma-engine, so nothing may even ask the phone for it.
  vi.stubGlobal('AudioContext', class { constructor() { anySound() } })
  // No server: the invented pack plays, and the save stays on the device.
  vi.stubGlobal('fetch', async () => { throw new TypeError('offline') })
  Object.defineProperty(HTMLImageElement.prototype, 'decode', { value: async () => {}, configurable: true })
})
afterEach(async () => { await act(async () => root?.unmount()); vi.unstubAllGlobals() })

const settle = async (ms = 0) => { for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, i ? 0 : ms)) }) }

it('plays, saves and comes back in the middle of a scene', async () => {
  const open = async () => {
    await act(async () => root?.unmount())
    document.body.innerHTML = '<div id="root"></div>'
    root = createRoot(document.getElementById('root')!)
    await act(async () => { root!.render(<AuthProvider config={null}><MemoryRouter initialEntries={['/next']}><Suspense fallback={null}><Routes><Route path="/next/*" element={<NextGame />} /></Routes></Suspense></MemoryRouter></AuthProvider>) })
    await settle()
  }
  const played = await playFirstScene({ open, settle, act: async (work) => { await act(async () => work()) } })
  expect(played.leftAt).toBeGreaterThan(0)
  expect(played.cameBackAt).toBe(played.leftAt)
  expect(played.end).toBe(WORDS.tiers.met)
  expect(anySound).not.toHaveBeenCalled()
  // Life's own main screen, not the shell's.
  expect(document.querySelector('.ue-home')).toBeNull()
  expect(played.home).not.toContain('stopped working')
  expect((await indexedDB.databases()).map((db) => db.name)).toEqual([`uma-${GAME}-next`])
}, 30_000)
