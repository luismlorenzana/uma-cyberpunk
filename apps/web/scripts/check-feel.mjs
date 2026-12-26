// Plays the game in a real Chrome from its title to the day and every page in its menu, at both phone sizes, with the smallest and the
// largest text, and holds each screen to uma-platform's docs/ux.md: thumbs, covered and cut-off words, contrast, names to read aloud,
// and stillness for whoever asked for it. It runs with `build`, on a build of its own with nobody signed in.
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkFeel, findChrome, opening, sayFault } from '@luismlorenzana/uma-kit/checks'
import { build } from 'vite'

/** What's right in this game after all: `{ fault: /…/, screen: /…/, why: '…' }`. */
const ALLOW = []
/** The way everybody starts, and then this game's own screens: `await page.go('/rpg/map'); await page.look('the map')`. */
const walk = async (page) => {
  await opening(page)
}

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..'), dist = resolve(web, 'node_modules/.cache/feel')
if (!findChrome() && !process.env.CI) console.log('Feel: skipped, there’s no Chrome on this machine. CI has one.')
else {
  // Nobody's settings: a real build won't start without some, and this one never signs anybody in.
  Object.assign(process.env, { VITE_FIREBASE_API_KEY: 'check', VITE_FIREBASE_AUTH_DOMAIN: 'check.invalid', VITE_FIREBASE_PROJECT_ID: 'check', VITE_FIREBASE_APP_ID: 'check' })
  await build({ root: web, logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } })
  const { faults, screens } = await checkFeel({ dist, walk, allow: ALLOW })
  for (const fault of faults) console.error(sayFault(fault))
  console.log(`Feel: ${screens.length} screens at every size, ${faults.length} faults`)
  if (faults.length) process.exitCode = 1
}
