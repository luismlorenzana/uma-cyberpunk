// What comes home from a won fight (docs/rpg/definition.md §8, "Salvage"): two of the parts left whole, chosen when there are more,
// and whatever was fetched besides.
import { careful, prepare, salvage, step, type Fight } from '@cyber/rules/battle'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Won } from './Battle'
import { castOf, CastContext } from './cast'
import { STAGINGS } from './staging'
import { FOUND } from './words'
import { PAY } from '../ship/economy'

let root: Root | undefined
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!) })
afterEach(async () => { await act(async () => root?.unmount()); vi.unstubAllGlobals() })

it('keeps two of what was left whole, the first two unless you pick, and what was fetched', async () => {
  let f: Fight = prepare('dry-lock', 1)
  while (!f.state.over) f = step(f, careful(1, 1)(f.state))
  const offered = salvage(f.state), kept: (readonly string[])[] = []
  expect(offered.length).toBeGreaterThan(2)
  await act(async () => root!.render(<CastContext.Provider value={castOf(f.state.mission, STAGINGS['dry-lock']!.names)}><Won state={f.state} staging={STAGINGS['dry-lock']!} onKeep={(found) => kept.push(found)} /></CastContext.Provider>))
  const choices = () => [...document.querySelectorAll('[role="group"] button')] as HTMLButtonElement[], keep = () => [...document.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Keep'))!
  expect(choices().map((b) => b.textContent)).toEqual(offered.map((id) => FOUND[id]))
  expect(choices().map((b) => b.getAttribute('aria-pressed'))).toEqual(offered.map((_, i) => String(i < 2)))
  // Take one back, and it can't go until there are two again.
  await act(async () => choices()[0]!.click())
  expect(keep().disabled).toBe(true)
  await act(async () => choices()[2]!.click())
  await act(async () => keep().click())
  expect(kept).toEqual([[offered[1], offered[2], ...f.state.found]])
  // What it paid into the ship's stores, and what happened, in the debrief's words (docs/rpg/definition.md §3).
  expect(document.querySelector('[data-paid]')?.textContent).toBe(`Paid ${PAY.standard.credits} credits and ${PAY.standard.parts} parts`)
  const said = [...document.querySelectorAll('.rg-moments li')].map((li) => li.textContent)
  expect(said.length).toBe(f.state.happened.filter((h) => h.by in { her: 1, blade: 1, gun: 1, net: 1, med: 1 }).length)
}, 60_000)
