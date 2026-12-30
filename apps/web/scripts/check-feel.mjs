// Plays the game in a real Chrome from its title to the day and every page in its menu, then through its fights, at both phone sizes, with
// the smallest and the largest text, and holds each screen to uma-platform's docs/ux.md: thumbs, covered and cut-off words, contrast,
// names to read aloud, and stillness for whoever asked for it. It runs with `build`, on a build of its own with nobody signed in.
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkFeel, findChrome, opening, sayFault } from '@luismlorenzana/uma-kit/checks'
import { build } from 'vite'
import { WELL } from './fight.mjs'

/** What's right in this game after all: `{ fault: /…/, screen: /…/, why: '…' }`. */
const ALLOW = []

/** A finger on the board: on somebody, by her id, or on a tile. */
const touch = (page, at) => page.eval(`(() => { const p = ${typeof at === 'string' ? `__rpg.unit('${at}')` : `__rpg.tile(${at})`}, c = document.querySelector('.rg canvas'), r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + p.x, clientY: r.top + p.y })) })()`)
const button = (page, starts) => page.eval(`(() => { const b = [...document.querySelectorAll('.rg button')].find((k) => (k.getAttribute('aria-label') ?? k.textContent).startsWith(${JSON.stringify(starts)})); b?.click(); return !!b })()`)
/** Closes a sheet, and waits for the step it takes back in the browser's history. One opened before that's done is shut again on a slow
 * machine (uma-platform#361). */
const shut = async (page) => {
  await page.press('.ue-close')
  await page.eval(`(async () => { for (let i = 0; i < 200 && history.state?.ueLayer; i++) await new Promise((r) => setTimeout(r, 20)) })()`)
}
/** Until it's the player's move, or it's over. The board's stepped by its own clock, so a machine that draws slowly takes no longer. */
const ready = async (page) => {
  await page.until('.rg[data-stage]')
  await page.eval(`(async () => { const over = () => !/opening|playing/.test(document.querySelector('.rg[data-stage]')?.dataset.stage ?? 'opening'); for (let i = 0; i < 400 && !over(); i++) { if (window.__rpg?.view) await __rpg.run(200); await new Promise((r) => setTimeout(r, 5)) } })()`)
  await page.until('.rg[data-stage="choose"]', '.rg[data-stage="won"]', '.rg[data-stage="lost"]')
}
const enter = async (page, title) => { await page.go('/rpg'); await page.until('.rg-title nav button'); await button(page, title) }

/** The first fight, from its first turn to the screen that says it's won. */
const win = async (page) => {
  for (const [who, from] of WELL) {
    await touch(page, who)
    if (from) await touch(page, from)
    await page.until('.rg-preview')
    await button(page, 'Strike')
    await ready(page)
  }
  await page.until('.rg[data-stage="won"]')
}
/** The page, for the kit's walk through the opening: her first scene has a fight in it, and it's won and left the moment one opens. */
const fighting = (page) => ({ ...page, async press(selector) {
  if (!await page.has('.ue-fight')) return page.press(selector)
  await ready(page); await win(page)
  await page.press('.rg-sheet [data-main]')
  if (await page.until('.rg[data-stage="asked"]', '.ue-scene') === '.rg[data-stage="asked"]') await page.press('.rg-sheet [data-main]')
  await page.until('.ue-scene')
  return true
} })
/** The first fight, lost by standing still and then won the way it teaches (docs/rpg/definition.md §5). */
const firstFight = async (page) => {
  await enter(page, 'The last lift'); await ready(page); await page.look('the first fight')
  await button(page, 'Pause'); await page.until('.ue-sheet'); await page.look('a fight, paused'); await shut(page)
  await touch(page, 'soldier'); await page.until('.rg-preview'); await page.look('what a strike would do')
  await touch(page, [2, 5]); await touch(page, [0, 5])
  for (let i = 0; i < 9 && !await page.has('.rg[data-stage="lost"]'); i++) { await button(page, 'Hold'); await ready(page) }
  await page.until('.rg-turns'); await page.look('a lost fight')
  await button(page, 'Start again'); await ready(page)
  await win(page); await page.look('a fight that’s won')
}
/** The other two, as far as their first turn: a bench, somebody in a Collar, all five with their jobs, and the Captain's Orders. */
const nextFights = async (page) => {
  await enter(page, 'Shift change'); await page.until('.rg-seats'); await page.look('the bench')
  await button(page, 'Go'); await ready(page); await page.look('the second fight')
  await touch(page, 'near'); await page.until('.rg-preview'); await page.look('a strike that’s answered')
  await enter(page, 'The dry lock'); await ready(page); await page.look('the third fight')
  await button(page, 'Orders'); await page.until('.rg-order-list'); await page.look('the Captain’s Orders')
}
/** The most there can ever be on the screen: five who've learned everything, against a Lieutenant, with the whole ship behind them. */
const everythingLearned = async (page) => {
  await page.go('/rpg'); await page.until('.rg-title nav button'); await button(page, 'Everything learned'); await button(page, 'The challenge'); await ready(page); await page.look('a crew that’s learned everything')
  await touch(page, 'left'); await page.until('.rg-preview'); await page.look('everything she could add to a strike')
  await button(page, 'Orders'); await page.until('.rg-order-list'); await page.look('every Order there is'); await shut(page)
  await button(page, 'Your turn'); await page.until('.rg-next'); await page.look('who goes next'); await shut(page)
  await touch(page, [5, 3]); await page.until('.rg-preview'); await page.look('a barrel to break'); await button(page, 'Break it'); await ready(page)
}
/** Operations (docs/operations.md): a board's briefed, the Hangar's a tap away, and somebody can come down somewhere else. */
const operations = async (page) => {
  await enter(page, 'The sweep'); await page.until('.rg-brief'); await page.look('a briefing')
  await button(page, 'Hangar'); await page.until('.rg-hangar'); await page.look('the Hangar between missions')
  await button(page, 'Go'); await page.until('.rg-brief'); await button(page, 'From the left'); await button(page, 'Go'); await ready(page); await page.look('an Operation')
  await enter(page, 'The far side'); await page.until('.rg-brief'); await button(page, 'Go'); await ready(page); await page.look('somebody to bring through')
}
/** The bridge (docs/bridge.md): the picket, with a crew at their stations, flown to its end with two shots a round at the first part
 * still there. */
const sortie = async (page) => {
  await page.go('/rpg'); await page.until('.rg-title nav button'); await button(page, 'The picket')
  const until = (want) => page.eval(`(async () => { const stage = () => document.querySelector('.rg[data-stage]')?.dataset.stage, nap = (ms) => new Promise((r) => setTimeout(r, ms))
    for (let i = 0; i < 200 && !window.__sky; i++) await nap(50)
    for (let i = 0; i < 300 && !${JSON.stringify(want)}.includes(stage()); i++) { await __sky.run(400); await nap(1) } })()`)
  await until(['choose']); await page.look('a sortie')
  for (let round = 0; round < 6 && await page.has('.rg[data-stage="choose"]'); round++) {
    await page.eval(`(() => { const p = [...document.querySelectorAll('.rg-part:not(:disabled)')][0]; p?.click(); p?.click() })()`)
    await page.press('.rg-hud [data-main]')
    await until(['choose', 'landed', 'lost'])
  }
  await page.look('a sortie that’s over')
}
/** Every fight to its end, by turns picked at random from all there are, so there's nothing that can happen that the board can't show. What
 * breaks is in the page's own errors, and the check fails on those. */
const toTheEnd = async (page, title, learned, seed) => {
  await page.go('/rpg'); await page.until('.rg-title nav button'); if (learned) await button(page, 'Everything learned'); await button(page, title)
  if (await page.has('.rg-seats')) await button(page, 'Go')
  await page.eval(`(async () => {
    const stage = () => document.querySelector('.rg[data-stage]')?.dataset.stage, nap = (ms) => new Promise((r) => setTimeout(r, ms)); let k = ${seed}
    for (let i = 0; i < 200 && !window.__rpg?.view; i++) await nap(50)
    // Nobody's looking, so nothing's drawn.
    __rpg.view.stop()
    for (let turn = 0; turn < 60; turn++) {
      for (let i = 0; i < 150 && /opening|playing/.test(stage()); i++) { await __rpg.run(400, false); await nap(1) }
      if (/opening|playing/.test(stage())) { console.error('${title} is stuck at turn ' + turn); return }
      if (stage() !== 'choose') return
      // The last few are only holds, and a fight's never short of those.
      const all = __rpg.turns(), pick = () => { k = (k * 16807) % 2147483647; return Math.floor((k / 2147483647) * all.length) }
      __rpg.play(all[pick()]); await nap(2)
    }
  })()`)
}
const walk = async (page) => {
  await opening(fighting(page))
  await page.go('/?dev=1'); await page.until('.ue-title button')
  await firstFight(page)
  await nextFights(page)
  await everythingLearned(page)
  await operations(page)
  await sortie(page)
  // One of each objective, Operations' included: defeat all, reach, hack and escort. Then a capital's Herald, and a Queen.
  for (const [i, title] of ['The last lift', 'Shift change', 'The dry lock', 'The challenge', 'The last way', 'The conductor', 'The sweep', 'The roofs', 'The relay', 'The far side', 'The capital', 'The Queen'].entries()) await toTheEnd(page, title, i > 1, 11 + i)
}

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..'), dist = resolve(web, 'node_modules/.cache/feel')
if (!findChrome() && !process.env.CI) console.log('Feel: skipped, there’s no Chrome on this machine. CI has one.')
else {


  await build({ root: web, mode: 'phone-check', logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } })
  const { faults, screens } = await checkFeel({ dist, walk, allow: ALLOW, threeD: true })
  for (const fault of faults) console.error(sayFault(fault))
  console.log(`Feel: ${screens.length} screens at every size, ${faults.length} faults`)
  if (faults.length) process.exitCode = 1
}
