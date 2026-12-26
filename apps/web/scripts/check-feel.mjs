// Plays the game in a real Chrome from its title to the day and every page in its menu, then through its fights, at both phone sizes, with
// the smallest and the largest text, and holds each screen to uma-platform's docs/ux.md: thumbs, covered and cut-off words, contrast,
// names to read aloud, and stillness for whoever asked for it. It runs with `build`, on a build of its own with nobody signed in.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkFeel, findChrome, opening, sayFault } from '@luismlorenzana/uma-kit/checks'
import { build } from 'vite'

/** What's right in this game after all: `{ fault: /…/, screen: /…/, why: '…' }`. */
const ALLOW = []

/** A finger on the board: on somebody, by her id, or on a tile. */
const touch = (page, at) => page.eval(`(() => { const p = ${typeof at === 'string' ? `__rpg.unit('${at}')` : `__rpg.tile(${at})`}, c = document.querySelector('.rg canvas'), r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + p.x, clientY: r.top + p.y })) })()`)
const button = (page, starts) => page.eval(`(() => { const b = [...document.querySelectorAll('.rg button')].find((k) => (k.getAttribute('aria-label') ?? k.textContent).startsWith(${JSON.stringify(starts)})); b?.click(); return !!b })()`)
/** Until it's the player's move, or it's over. The board's stepped by its own clock, so a machine that draws slowly takes no longer. */
const ready = async (page) => {
  await page.until('.rg[data-stage]')
  await page.eval(`(async () => { const over = () => !/opening|playing/.test(document.querySelector('.rg[data-stage]')?.dataset.stage ?? 'opening'); for (let i = 0; i < 400 && !over(); i++) { if (window.__rpg?.view) await __rpg.run(200); await new Promise((r) => setTimeout(r, 5)) } })()`)
  await page.until('.rg[data-stage="choose"]', '.rg[data-stage="won"]', '.rg[data-stage="lost"]')
}
const enter = async (page, title) => { await page.go('/rpg'); await page.until('.rg-title nav button'); await button(page, title) }

/** The first fight, lost by standing still and then won the way it teaches (docs/rpg/definition.md §5). */
const firstFight = async (page) => {
  await enter(page, 'The last lift'); await ready(page); await page.look('the first fight')
  await button(page, 'Pause'); await page.until('.ue-sheet'); await page.look('a fight, paused'); await page.press('.ue-close')
  await touch(page, 'soldier'); await page.until('.rg-preview'); await page.look('what a strike would do')
  await touch(page, [2, 5]); await touch(page, [0, 5])
  for (let i = 0; i < 9 && !await page.has('.rg[data-stage="lost"]'); i++) { await button(page, 'Hold'); await ready(page) }
  await page.until('.rg-turns'); await page.look('a lost fight')
  await button(page, 'Start again'); await ready(page)
  const strikes = [['soldier', [2, 3]], ['soldier', [4, 3]], ['machine', [4, 1]], ['machine', [3, 1]]]
  for (const [who, from] of strikes) { await touch(page, who); await touch(page, from); await page.until('.rg-preview'); await button(page, 'Strike'); await ready(page) }
  await page.until('.rg[data-stage="won"]'); await page.look('a fight that’s won')
}
/** The other two, as far as their first turn: a bench, somebody in a Collar, all five with their jobs, and the Captain's Orders. */
const nextFights = async (page) => {
  await enter(page, 'Shift change'); await page.until('.rg-seats'); await page.look('the bench')
  await button(page, 'Go'); await ready(page); await page.look('the second fight')
  await touch(page, 'near'); await page.until('.rg-preview'); await page.look('a strike that’s answered')
  await enter(page, 'The dry lock'); await ready(page); await page.look('the third fight')
  await button(page, 'Orders'); await page.until('.rg-order-list'); await page.look('the Captain’s Orders')
}
const walk = async (page) => {
  await opening(page)
  await page.go('/?dev=1'); await page.until('.ue-title button')
  await firstFight(page)
  await nextFights(page)
}

/** The Chrome to use. A machine in CI has no graphics card, and Chrome only draws WebGL in software when it's told it may. */
function chrome(folder) {
  const found = findChrome()
  if (!process.env.CI || !found) return found
  mkdirSync(folder, { recursive: true })
  const script = resolve(folder, 'chrome-in-software.sh')
  writeFileSync(script, `#!/bin/sh\nexec "${found}" --enable-unsafe-swiftshader --use-angle=swiftshader "$@"\n`, { mode: 0o755 })
  return script
}

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..'), dist = resolve(web, 'node_modules/.cache/feel')
if (!findChrome() && !process.env.CI) console.log('Feel: skipped, there’s no Chrome on this machine. CI has one.')
else {
  // Nobody's settings: a real build won't start without some, and this one never signs anybody in.
  Object.assign(process.env, { VITE_FIREBASE_API_KEY: 'check', VITE_FIREBASE_AUTH_DOMAIN: 'check.invalid', VITE_FIREBASE_PROJECT_ID: 'check', VITE_FIREBASE_APP_ID: 'check' })
  await build({ root: web, logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } })
  const { faults, screens } = await checkFeel({ dist, walk, allow: ALLOW, chrome: chrome(resolve(web, 'node_modules/.cache')) })
  for (const fault of faults) console.error(sayFault(fault))
  console.log(`Feel: ${screens.length} screens at every size, ${faults.length} faults`)
  if (faults.length) process.exitCode = 1
}
