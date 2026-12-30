// docs/life.md. Build only the invented game. Add a local starting save and solid
// colour swatches for this check. Production receives neither the fixture nor its screen.
import { DATE_LOOKS } from '@luismlorenzana/uma-engine'
import { dateLook } from '@luismlorenzana/uma-life'
import { openGame, PHONES } from '@luismlorenzana/uma-kit/checks'
import { build } from 'vite'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const web = fileURLToPath(new URL('../', import.meta.url))
const dist = resolve(web, 'node_modules/.cache/date-phone')
const activities = [4, 6, 1, 7, 2]
const fixture = {
  name: 'date-phone', enforce: 'pre',
  transform(source, id) {
    if (id.endsWith('/src/sample.ts')) return source.replace('pieces: pieces()', 'pieces: [...pieces(), ...invites]').concat(`
const invites = ${JSON.stringify([...activities, 5, 3])}.map(n => ({
  id: 'heroine/sample-heroine/date/' + n + '/invite',
  kind: 'scene', source: 'stand-in', heroine: 'sample-heroine',
  data: { title: 'Test', place: 'here', cast: ['her'], steps: [
    { choice: 'test', options: [{ id: 'stay', label: 'A' }, { id: 'not-tonight', label: 'B' }] },
  ] },
}))
`)
    if (id.endsWith('/src/Campaign.tsx')) return source.replace('const { library, path, person, go, state } = useGame()', 'const { library, path, person, go, state } = useGame(); window.checkLife = () => state("life")')
    if (!id.endsWith('/src/Game.tsx')) return
    return source.replace('extensions={EXTENSIONS}', 'extensions={practice}').concat(`
import { useGame } from '@luismlorenzana/uma-engine/react'
import { DATE_LOOKS, refuse } from '@luismlorenzana/uma-engine'
import { STRANGER } from '@luismlorenzana/uma-life'
import { roster } from './roster'
const activities = ${JSON.stringify(activities)}
const sample = DATE_LOOKS.map((dateLook, i) => ({ n: activities[i], kind: 'walk', anyDay: true, dateLook }))
sample.push({ ...sample[3], n: 5 })
sample.push({ n: 3, kind: 'walk', anyDay: true })
const practice = [
  { id: 'practice', screens: [{ path: 'practice', menu: false, title: 'Practice', load: async () => ({ default: Start }) }],
    layers: async () => ({ art: [{ source: 'authored', find(_, slot) {
      if (slot.subject !== sessionStorage.getItem('demo')) return
      if (slot.kind === 'splash') {
        if (!DATE_LOOKS.includes(slot.look) || sessionStorage.getItem('missing') === slot.look) return
      } else if (slot.kind !== 'portrait' || (slot.mood && slot.mood !== 'neutral')) return
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="teal"/></svg>'
      return { url: 'data:image/svg+xml,' + encodeURIComponent(svg) + '#' + slot.look, width: 160, height: 90, focus: [.5,.5] }
    } }] })
  },
  ...EXTENSIONS.map(e => e.id !== 'life' ? e : { ...e, module: { ...roster, start(world) {
    const state = roster.start(world)
    const subject = sessionStorage.getItem('demo')
    state.day = 4
    state.part = sessionStorage.getItem('timing')
    state.bonds[subject] = { ...STRANGER, tier: 'dating', steps: 6, aboard: true }
    state.cast[subject] = { missing: [], dates: sample }
    return state
  }, apply(state, command, world) {
    // Day consumes the morning marker immediately when the sample has no morning scene.
    if (command.type === 'life/morning-done') window.testMorning = state.morning
    if (command.type === 'life/evening' && sessionStorage.getItem('fail')) {
      sessionStorage.removeItem('fail')
      return refuse('Test refusal')
    }
    return roster.apply(state, command, world)
  }}})
]
function Start() {
  const game = useGame()
  return <button className="ue-button" data-start onClick={() => {
    const subject = game.library.heroines()[0]
    sessionStorage.setItem('demo',subject)
    window.testSession = game.session
    if (!game.session.begin({ name:'Test', pronouns:'they' }).ok) throw Error('Save')
    game.go(sessionStorage.getItem('entry') === 'visit' ? 'life/visit/' + subject :
      sessionStorage.getItem('timing') === 'second' ? 'life/her/' + subject : 'home')
  }}>Start</button>
}
`)
  },
}

await build({ root: web, plugins: [fixture], mode: 'phone-check', logLevel: 'error', build: { outDir: dist, emptyOutDir: true } })
async function verify(size, index, entry, missing = false) {
  const early = entry !== 'evening'
  const stay = entry === 'visit'
  const group = DATE_LOOKS[index]
  const activity = group ? activities[index] : 3
  const splash = !!group && !missing
  const expected = splash ? group : dateLook({ dateLook: group })
  const game = await openGame({ dist, still: true })
  const { page } = game
  try {
    await game.size(size)
    await page.go('/practice')
    await page.until('[data-start]')
    await page.eval(`sessionStorage.setItem('timing','${early ? 'second' : 'evening'}')`)
    await page.eval(`sessionStorage.setItem('entry','${entry}')`)
    if (missing) await page.eval(`sessionStorage.setItem('missing','${group}')`)
    await page.press('[data-start]')
    if (entry === 'visit') {
      await page.until('.cp-ask-date')
      await page.press('.cp-ask-date')
      await page.until('.cp-date-dialog[open] .cp-date')
      await page.press('.cp-date-dialog > button')
      assert.equal(await page.eval('testSession.view().save.state.life.evening'), undefined)
      await page.press('.cp-ask-date')
    } else if (early) {
      await page.until('.ul-tabs [role=tab]:nth-last-child(2)')
      await page.press('.ul-tabs [role=tab]:nth-last-child(2)')
    }
    const panel = early ? '.cp-date' : '.ul-card'
    await page.until(panel + ' .ul-main')
    const buttons = '.ul-looks button'
    assert.equal(await page.eval(`document.querySelectorAll('${buttons}:enabled').length`), DATE_LOOKS.length, 'eligible groups')
    async function press(selector) {
      const centre = await page.eval(`(async () => {
        const b = document.querySelector('${selector}')
        b.scrollIntoView({block:'center'})
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
        const {x,y,width,height} = b.getBoundingClientRect(), at = [x+width/2,y+height/2]
        return b.offsetWidth >= 44 && b.offsetHeight >= 44 && b.contains(document.elementFromPoint(...at)) ? at : null
      })()`)
      assert(centre, 'Small or covered control ' + selector)
      await game.touch(...centre)
    }
    const image = (screen) => screen + ' img[src$="#' + expected + '"]'
    if (group) await press(buttons + ':nth-child(' + (index + 1) + ')')
    else await press(panel + ' .ul-legacy')
    await page.until(image(panel + ' .ul-card-art'))
    if (!splash) {
      assert.equal(await page.eval('document.querySelectorAll(".date-splash").length'), 0)
      assert.equal(await page.eval(`getComputedStyle(document.querySelector('${image(panel + ' .ul-card-art')}')).objectFit`), 'contain')
    }
    if (index === 3) {
      // Sorting is seeded. Choose by the synthetic activity ID, independent of its position.
      const choices = panel + ' .ul-kinds:not(.ul-looks) button'
      const ids = await page.eval(`Array.from(document.querySelectorAll('${choices}'), b => Number(b.textContent.split('·').at(-1)))`)
      assert.deepEqual([...ids].sort(), [5, 7])
      await press(choices + ':nth-child(' + (ids.indexOf(activities[index]) + 1) + ')')
    }
    const id = await page.eval("sessionStorage.getItem('demo')")
    const count = () => page.eval(`testSession.view().save.state.life.bonds['${id}'].dates`)
    assert.equal(await count(), 0)
    if (entry === 'visit' && index === 0) {
      await page.eval("sessionStorage.setItem('fail','yes')")
      await press(panel + ' .ul-main')
      await page.until('.cp-date [role=alert]')
      assert.equal(await page.eval('testSession.view().save.state.life.evening'), undefined)
      assert.equal(await count(), 0)
    }
    await press(panel + ' .ul-main')
    await page.until(image(splash ? '.ul-play .ul-place' : '.ul-play'))
    const selected = await page.eval('testSession.view().save.state.life.evening')
    assert.deepEqual(selected.with, [id])
    assert.equal(await count(), 0)
    assert.equal(selected.date, activity)
    assert.equal(selected.dateLook, group)
    assert.equal(!!selected.early, early)
    await page.go('/home')
    await page.until(image(splash ? '.ul-play .ul-place' : '.ul-play'))
    const loaded = await page.eval('checkLife()')
    assert.deepEqual(loaded.evening.with, [id])
    assert.equal(loaded.evening.date, activity)
    assert.equal(loaded.evening.dateLook, group)
    assert.equal(loaded.bonds[id].dates, 0)
    await press('.ul-open')
    for (let step = 0; step < 3; step++) {
      await page.until('.ul-ways button')
      await press('.ul-ways button')
      await page.until('.ul-hold')
      await press('.ul-hold')
    }
    await page.until('.ue-choices button')
    // Give the scene its entry guard before the response touch.
    await page.eval('new Promise(done => setTimeout(() => done(true), 400))')
    assert.equal(await page.eval(`checkLife().bonds['${id}'].dates`), 0)
    await press(stay ? '.ue-choices button:first-child' : '.ue-choices button:last-child')
    if (stay) {
      await page.until('.ul-door')
      assert.equal(await page.eval(`checkLife().bonds['${id}'].dates`), 1)
      await press('.ul-door')
    }
    await page.until('.ul-day', '.ul-dawn')
    const next = await page.eval('checkLife()')
    assert.equal(next.day, 5)
    assert.equal(next.bonds[id].dates, 1)
    assert.deepEqual(next.morning ?? await page.eval('window.testMorning'), stay ? { heroine: id, date: activity } : undefined)
    assert.equal(next.bonds[id].night, stay ? 4 : undefined)
    assert.equal(game.trouble.length, 0)
  } finally { await game.close() }
}
PHONES.portrait = [390, 844]
for (const size of Object.keys(PHONES)) {
  for (const entry of ['visit', 'page', 'evening']) {
    for (const index of DATE_LOOKS.keys()) await verify(size, index, entry)
    await verify(size, DATE_LOOKS.length, entry) // unbound legacy offer
    await verify(size, 3, entry, true) // an eligible group without its splash
  }
  console.log(size, (DATE_LOOKS.length + 2) * 3, 'matching previews, starts, reloads, activities and replies')
}
