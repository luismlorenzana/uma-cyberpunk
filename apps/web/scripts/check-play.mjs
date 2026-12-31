// Plays the game in a real Chrome the way a person does, from the title with a new save: her first scene, the first fight, her page, a
// day on the calendar, then the app closed and opened. It fails when one of the first ten minutes' promises comes too late, and when
// anything is gone afterwards. It runs with `build`, on a build of its own with nobody signed in.
//   pnpm --filter web play [--tell] [--minutes] [--packs <folder> [--three]] [--record <folder> [--fight]]
// For three fresh saves use --three --packs <folder>. Each first fight must prove the supplied digest.
// `--tell` says every press and its minute. `--minutes` stops once the first ten are kept or missed. `--packs` plays real packs in
// place of the invented story. `--record` keeps a picture of every screen, for the atlas, and `--fight` adds five of the first fight, for
// somebody to look at. A real pack's stay out of git: they show the story. What it all means: uma-platform's docs/ux.md, "The playthrough".
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as checks from '@luismlorenzana/uma-kit/checks'
import { build } from 'vite'
import { WELL } from './fight.mjs'

const { findChrome, openGame, sayPlayed } = checks
const option = (name) => {
  const at = process.argv.indexOf(name)
  if (at < 0) return undefined
  const folder = process.argv[at + 1]
  if (!folder || folder.startsWith('--')) throw new Error(name + ' needs a folder')
  return resolve(process.env.INIT_CWD ?? '.', folder)
}
const web = resolve(dirname(fileURLToPath(import.meta.url)), '..'), dist = resolve(web, 'node_modules/.cache/play'), record = option('--record') ?? process.env.PLAY_RECORD, packs = option('--packs')
const tell = process.argv.includes('--tell') ? console.log : undefined, only = process.argv.includes('--minutes') ? 'minutes' : undefined
const series = process.argv.includes('--three')
if (series && (!packs || !process.argv[process.argv.indexOf('--packs') + 1] || only || record || tell ||
    ['--chapters', '--week', '--endings'].some(arg => process.argv.includes(arg))))
  throw new Error('Use --three with --packs alone. Three full runs, with private text and captures kept out of the report.')
if (series && !findChrome()) throw new Error('A phone run needs Chrome.')
/** A picture of the fight. The atlas has one of its own, so it never asks for these. */
const picture = async (page, name) => { if (record && process.argv.includes('--fight')) await page.at(`fight-${name}`) }

const TURN = ['.rg[data-stage="choose"]', '.rg[data-stage="won"]', '.rg[data-stage="lost"]']
/** Until it's her move, or it's over. The others take their turns in their own time, and that's the game's time. */
const herMove = async (page) => { for (let i = 0; ; i++) try { return await page.until(...TURN) } catch (error) { if (i > 2) throw error } }
/** A thumb on the board: on somebody, by her id, or on a tile. The board's one picture, so a mark goes where the thumb does. A panel on top of it takes the press, as it would a person's. */
const thumb = async (page, at) => {
  await page.eval(`(() => {
    const p = ${typeof at === 'string' ? `__rpg.unit('${at}')` : `__rpg.tile(${at})`}, board = document.querySelector('.rg canvas'), mark = document.createElement('i')
    document.querySelector('.play-thumb')?.remove()
    mark.className = 'play-thumb'; mark.style.cssText = 'position:absolute;width:4px;height:4px;left:' + (p.x - 2) + 'px;top:' + (p.y - 2) + 'px'
    mark.onclick = (e) => { mark.remove(); board.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: e.clientX, clientY: e.clientY })) }
    board.after(mark)
  })()`)
  await page.touch('.play-thumb')
}
const STEPS = {
  // This game's own screens, each under its atlas id (uma-platform's docs/atlas/routes.json; uma-cyberpunk#428): the ship's decks, the
  // party's chapters, her page's two tabs of this game's, the shared quarters, and the fight's screens the builder's page reaches.
  async more(page) {
    // The run comes here from her page's Road tab, so this is where her page is.
    const herPage = await page.eval('location.pathname')
    if (!herPage.startsWith('/life/her/')) throw new Error('The run came to this game’s screens from somewhere other than her page')
    await page.go('/home')
    // A deck's first frame is the slowest thing on CI's software GL, so it gets three tries of the wait, as a turn does (#309).
    const deck = async (id) => { for (let i = 0; ; i++) try { return await page.until(`[data-deck="${id}"] [data-ready]`) } catch (error) { if (i > 1) throw error } }
    await deck('bridge')
    await page.at('hub')
    await page.touch('.cp-console button')
    await page.until('.cp-chart li:nth-child(5)')
    await page.at('travel')
    await page.touch('.cp-plan nav button')
    await deck('passage')
    await page.at('place')
    await page.touch('[aria-label="Go to Launch bay"]')
    await deck('bay')
    await page.at('place-launch-bay')
    await page.touch('.cp-console button')
    if (!await page.has('.cp-plan h2')) throw new Error('The boat has no status')
    await page.go('/chapters')
    await page.until('.cp-chapters h1')
    await page.at('chapters')
    // Her page again: how she fights, and her dates.
    await page.go(herPage)
    await page.until('.ul-page h1')
    await page.tap('Battle')
    await page.until('.cp-fights')
    await page.at('sheet')
    await page.tap('Date')
    await page.until('.ul-page h1')
    await page.at('date')
    // Her ending, in the shared quarters: the wedding and the life after it, once there's been one.
    await page.go('/quarters')
    await page.until('.cp-home h1')
    await page.at('ending')
    // The builder's page, where the game's own fights are open (`?dev=1`): an Operation's briefing, who goes and where they come down; the
    // Hangar between its fights; and a keel ship's battle from the bridge. Then the marks come off again (`?dev=0`).
    await page.go('/?dev=1')
    await page.until('.ue-title button')
    await page.go('/rpg')
    await page.until('.rg-title nav button')
    await page.tap(/^The sweep/)
    await page.until('.rg-brief .rg-seats')
    await page.at('party')
    await page.tap('Hangar')
    await page.until('.rg-hangar')
    await page.at('run')
    await page.go('/rpg')
    await page.until('.rg-title nav button')
    await page.tap(/^The keel ship/)
    await page.eval(`(async () => { const stage = () => document.querySelector('.rg[data-stage]')?.dataset.stage, nap = (ms) => new Promise((r) => setTimeout(r, ms))
      for (let i = 0; i < 400 && !window.__sky; i++) await nap(50)
      for (let i = 0; i < 300 && stage() !== 'choose'; i++) { await window.__sky?.run(400); await nap(1) } })()`)
    await page.until('.rg[data-stage="choose"]')
    await page.at('siege')
    await page.go('/?dev=0')
    await page.until('.ue-title button')
  },
  async fight(page, how) {
    await page.until('.rg[data-stage]')
    for (let turn = 0; turn < 12; turn++) {
      const now = await herMove(page)
      if (now.includes('lost')) { await picture(page, '5-lost'); await page.tap('Leave it there'); return 'lost' }
      if (now.includes('won')) {
        await picture(page, '4-won')
        await page.touch('.rg-sheet [data-main]')
        // Some fights end on a last word before they're left.
        for (let i = 0; i < 20 && await page.has('.rg'); i++) { await page.press('.rg[data-stage="asked"] .rg-sheet [data-main]'); await new Promise((r) => setTimeout(r, 100)) }
        return 'won'
      }
      const next = how === 'well' && WELL[turn]
      if (!next) { await page.tap(/^(Hold|Wait)/); continue }
      if (!turn) await picture(page, '1-her-turn')
      await thumb(page, next[0])
      if (next[1]) await thumb(page, next[1])
      await page.until('.rg-preview')
      await picture(page, turn === WELL.length - 1 ? '3-the-last-strike' : '2-a-strike')
      await page.touch('.rg-actions [data-main]')
    }
    throw new Error('The first fight never ended')
  },
}

/** The same save and the other entrance. The id comes from the roster, and a report never contains it. */
async function secondOpening(page) {
  await page.go('/chapters')
  await page.until('.cp-parties button')
  await page.touch('.cp-parties button')
  const unseen = '.cp-route [data-solo="true"]'
  await page.until(unseen)
  const path = await page.eval(`document.querySelector('${unseen}').dataset.page`)
  await page.go('/' + path)
  await page.until('[data-chapter="solo"]')
  await page.touch('[data-chapter="solo"]')
  await page.until('.ue-scene')
  await page.at('scene-second-opening')
  await readOpening(page)
  await page.go('/' + path)
  await page.until('[data-chapter="party"]')
}

async function readOpening(page) {
  for (let n = 0; n < 600; n++) {
    const step = await page.until('.ue-fight', '.ue-choices button', '.ue-tap', '.ue-earned', '.ue-menu-button', '.ul-page h1')
    if (step === '.ul-page h1') return
    if (step === '.ue-menu-button') return
    if (step === '.ue-fight') {
      if (await STEPS.fight(page, 'well') !== 'won') throw new Error('Opening lost')
    } else await page.touch(step)
  }
  throw new Error('Opening did not finish')
}

async function playChapters() {
  if (!packs) throw new Error('Chapters need --packs')
  const game = await openGame({ dist, packs, threeD: true })
  const page = { ...game.page, async at() {}, async touch(selector) {
    const [x, y] = await game.page.eval(`(async () => {
      const target = document.querySelector(${JSON.stringify(selector)})
      target.scrollIntoView({ block: 'nearest' })
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
      const box = target.getBoundingClientRect()
      return [box.x + box.width / 2, box.y + box.height / 2]
    })()`)
    await game.touch(x, y)
    await new Promise(r => setTimeout(r, 100))
  } }
  try {
    await page.go('/')
    await page.until('.ue-title button')
    await page.tap(/^New game/)
    await page.until('input')
    await page.type('Test')
    await page.tap(/^That[’']s me/)
    await page.until('.ue-cards button')
    if (await page.eval("document.querySelectorAll('.ue-cards button').length") !== 10) throw new Error('Release count')
    await page.touch('.ue-cards button')
    await page.until('.ue-scene')
    await readOpening(page)
    await page.until('.ul-page h1')
    await page.tap('Close')
    await page.until('.ue-menu-button')
    await secondOpening(page)
    await page.until('.ul-page h1')
    if (game.trouble.length) throw new Error('Chapter play had browser errors')
    console.log('Chapters passed on the phone')
  } finally { await game.close() }
}

if (packs && !checks.playRuns) throw new Error('Packed runs require the Uma Kit release with pack verification')
if (!findChrome() && !process.env.CI) console.log('Play: skipped, there’s no Chrome on this machine. CI has one.')
else {


  if (process.argv.includes('--week') || process.argv.includes('--endings')) {
    const { runWeek } = await import('./week.mjs')
    await runWeek(web, packs, record)
  } else {
    await build({ root: web, mode: 'phone-check', logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } })
    if (process.argv.includes('--chapters')) await playChapters()
    else await openings()
  }
}

async function openings() {
  let n = 0
  let begins
  const options = {
    dist, record, packs, tell, only, threeD: true, ...STEPS,
    async fight(page, how) {
      if (how === 'well') begins ??= page.minutes()
      return STEPS.fight(page, how)
    },
  }
  const runs = packs ? checks.playRuns(options, series) : [await checks.checkPlaythrough(options)]
  for await (const played of runs) {
    if (series) console.log(`Run ${++n} · first fight opens ${begins ?? 'unreached'} · ${played.faults.length} faults`)
    begins = undefined
    const report = sayPlayed(played)
    console.log((series ? report.filter(line => /^\s*by minute |^Play:|^Pack:|^  ✗/.test(line)) : report).join('\n'))
    if (played.faults.length) process.exitCode = 1
  }
}
