// docs/life.md. A second build only for this test. It opens a new local save with an invented starting situation.
// No bridge to the session is included in a normal build and nothing here is served to another computer.
import { openGame } from '@luismlorenzana/uma-kit/checks'
import { build } from 'vite'
import { resolve } from 'node:path'

const phone = {
  name: 'week-on-the-phone',
  enforce: 'pre',
  transform(source, id) {
    if (!id.endsWith('/src/Game.tsx')) return
    return source.replace('extensions={EXTENSIONS}', 'extensions={simulation}').concat(`
import { useGame } from '@luismlorenzana/uma-engine/react'
import { STRANGER } from '@luismlorenzana/uma-life'
import { roster } from './roster'
const simulation = [
  { id: 'practice', screens: [{ path: 'practice', menu: false, title: 'Practice', load: async () => ({ default: Start }) }] },
  ...EXTENSIONS.map(e => {
    if (e.id !== 'life') return e
    return { ...e, module: { ...roster, start(world) {
      const state = roster.start(world)
      for (const [i,id] of crew.entries()) {
        state.bonds[id] = { ...STRANGER, tier: i < 10 ? 'dating' : 'friend', steps: i < 10 ? 6 : 3,
          ...(i < 10 && {aboard:true}) }
      }
      state.taught = ['page','opening-page','bar']
      return state
    }} }
  })
]
let crew = []
function Start() {
  const it = useGame()
  return <button className="ue-button" data-start onClick={() => {
    crew = it.library.released().slice()
    crew.push(it.library.heroines().find(id => !crew.includes(id)))
    if (!it.session.begin({ name:'Test', pronouns:'they' }).ok) throw Error('Save')
    window.week = { session: it.session, crew }
    it.go('home')
  }}>Start</button>
}
`)
  },
}

export async function runWeek(web, packs) {
  if (!packs) throw new Error('Week needs --packs')
  const dist = resolve(web, 'node_modules/.cache/phone-week')
  await build({ root: web, plugins: [phone], logLevel: 'error', build: { outDir: dist, emptyOutDir: true } })
  const game = await openGame({ dist, packs, threeD: true })
  const { page } = game
  const move = path => page.eval("history.pushState({}, '', " + JSON.stringify(path) + "); dispatchEvent(new PopStateEvent('popstate'))")
  const life = 'week.session.view().save.state.life'
  const wait = ms => new Promise(r => setTimeout(r, ms))
  const check = async (what, test) => {
    if (!await page.eval(test)) throw new Error(what)
  }
  async function touch(selector) {
    await page.until(selector)
    const [x,y] = await page.eval(`(async () => {
      const b = document.querySelector(${JSON.stringify(selector)})
      b.scrollIntoView({block:'center',inline:'nearest'})
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const rect = b.getBoundingClientRect()
      if (!b.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))) return [-1,-1]
      return [rect.x+rect.width/2,rect.y+rect.height/2]
    })()`)
    if (x < 0) throw new Error('Covered ' + selector)
    await game.touch(x,y)
    await wait(140)
  }
  async function send(command) {
    await check('Refused ' + command.type, `week.session.send(${JSON.stringify(command)}).ok`)
    await wait(140)
  }
  async function finish() {
    for (let n = 0; n < 250; n++) {
      const step = await page.until('.ue-choices button', '.ue-tap', '.ue-earned', '.ul-tier', '.ul-door', '.ul-play button:not(.ul-open)', '.ul-done', '.ul-morning', '.cp-ship', '.ul-evening:not(:has(.ul-done))')
      if (step === '.cp-ship' || step.startsWith('.ul-evening')) return
      await touch(step)
      if (step === '.ul-done' || step === '.ul-door') await wait(1850)
    }
    throw new Error('The scene never finished')
  }
  try {
    await page.go('/practice')
    await touch('[data-start]')
    await page.until('.ul-fair')
    await touch('.ul-ask .ul-main')
    for (let n = 1; n <= 4; n++) await touch(`.ul-booths button:nth-child(${n})`)
    await touch('.ul-told-here button')
    await touch('.ul-picks button')
    await touch('.ul-said .ul-main')
    await finish()
    console.log('Festival through dusk')
    for (let d = 2; d <= 7; d++) {
      await page.until('.cp-ship')
      await check('Day ' + d, `${life}.day === ${d}`)
      await move('/watches')
      await page.until('.cp-rota li button')
      await check('The whole week', 'document.querySelectorAll(".cp-bill nav button").length === 7')
      if (d === 2) {
        await touch('.cp-rota [aria-pressed=false]')
        await touch('.cp-rota div:nth-child(2) button[aria-pressed]')
        await check('Watch swap', 'week.session.view().save.state.ship.exchange?.day === 2')
      }
      await touch('.cp-bill header button')
      await page.until('.cp-ship')
      if (d === 5 || d === 7) { await touch('.ul-quiet'); await wait(2000); continue }
      await touch('.ul-ticket')
      await page.until('.ul-day[data-part=second]')
      if (d === 3) {
        await move('/watches')
        await page.until('.cp-bill nav small')
        await check('A port today', '!!document.querySelector(".cp-bill nav button:first-child small")')
        await touch('.cp-bill header button')
        await page.until('.cp-ship')
      }
      await touch('.ul-ticket')
      await page.until('.ul-evening')
      if (d === 2) {
        await send({ type: 'life/evening', as: 'out', with: [await page.eval('week.crew.at(-1)')] })
        await check('Channel', `!${life}.bonds[week.crew.at(-1)].aboard`)
        await touch('.ul-done')
        console.log('Channel evening')
      } else if (d === 3 || d === 4) {
        await touch('.ul-card .ul-main')
        await check('Date', `${life}.evening?.as === 'date'`)
        await finish()
        await check('Accepted night', `Object.values(${life}.bonds).some(b => b.night === ${d})`)
        console.log('Date and night · day', d)
      } else {
        await touch('.ul-early')
        await touch('.ul-done')
        await wait(1900)
      }
    }
    await page.until('.cp-ship')
    await check('End of week', `${life}.day === 8`)
    if (game.trouble.length) throw new Error('Browser error')
    console.log('Phone week passed')
  } finally { await game.close() }
}
