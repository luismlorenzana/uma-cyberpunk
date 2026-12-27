// Plays the game in a real Chrome the way a person does, from the title with a new save: her first scene, the first fight, her page, a
// day on the calendar, then the app closed and opened. It fails when one of the first ten minutes' promises comes too late, and when
// anything is gone afterwards. It runs with `build`, on a build of its own with nobody signed in.
//   pnpm --filter web play [--tell] [--minutes] [--packs <folder>] [--record <folder> [--fight]]
// `--tell` says every press and its minute. `--minutes` stops once the first ten are kept or missed. `--packs` plays real packs in
// place of the invented story. `--record` keeps a picture of every screen, for the atlas, and `--fight` adds five of the first fight, for
// somebody to look at. A real pack's stay out of git: they show the story. What it all means: uma-platform's docs/ux.md, "The playthrough".
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkPlaythrough, findChrome, sayPlayed } from '@luismlorenzana/uma-kit/checks'
import { build } from 'vite'
import { WELL } from './fight.mjs'

const option = (name) => { const at = process.argv.indexOf(name); return at < 0 ? undefined : resolve(process.env.INIT_CWD ?? '.', process.argv[at + 1]) }
const web = resolve(dirname(fileURLToPath(import.meta.url)), '..'), dist = resolve(web, 'node_modules/.cache/play'), record = option('--record') ?? process.env.PLAY_RECORD, packs = option('--packs')
const tell = process.argv.includes('--tell') ? console.log : undefined, only = process.argv.includes('--minutes') ? 'minutes' : undefined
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
  async more(page) {
    await page.go('/home')
    const deck = (id) => page.until(`[data-deck="${id}"] [data-ready]`)
    await deck('bridge')
    await page.touch('.cp-console button')
    await page.until('.cp-chart li:nth-child(5)')
    await page.touch('.cp-plan nav button')
    await deck('passage')
    await page.touch('[aria-label="Go to Launch bay"]')
    await deck('bay')
    await page.at('launch-bay')
    await page.touch('.cp-console button')
    if (!await page.has('.cp-plan h2')) throw new Error('The boat has no status')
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
      await thumb(page, next[0]); await thumb(page, next[1]); await page.until('.rg-preview')
      await picture(page, turn === WELL.length - 1 ? '3-the-last-strike' : '2-a-strike')
      await page.touch('.rg-actions [data-main]')
    }
    throw new Error('The first fight never ended')
  },
}

if (!findChrome() && !process.env.CI) console.log('Play: skipped, there’s no Chrome on this machine. CI has one.')
else {
  // Nobody's settings: a real build won't start without some, and this one never signs anybody in.
  Object.assign(process.env, { VITE_FIREBASE_API_KEY: 'check', VITE_FIREBASE_AUTH_DOMAIN: 'check.invalid', VITE_FIREBASE_PROJECT_ID: 'check', VITE_FIREBASE_APP_ID: 'check' })
  await build({ root: web, logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } })
  const played = await checkPlaythrough({ dist, record, packs, tell, only, threeD: true, ...STEPS })
  console.log(sayPlayed(played).join('\n'))
  if (played.faults.length) process.exitCode = 1
}
