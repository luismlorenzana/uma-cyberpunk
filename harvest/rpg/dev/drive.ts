// Plays the fight through its own screen, tap by tap, for whoever's testing with `?debug`. A step is a unit to tap, a tile,
// or a button by the start of its name: `__act('near', [2, 1], '!Strike')`. It says what the page said back.
import type { Fight, Sortie, Turn } from '@cyber/rules-battle'
import { JOB, signName } from '../words'

interface Hook { run(ms: number): Promise<void>; fight: Fight; tile(x: number, z: number): { x: number; y: number }; unit(id: string): { x: number; y: number } }
const hook = () => (window as unknown as { __rpg: Hook }).__rpg
const nap = (ms: number) => new Promise((r) => setTimeout(r, ms))
const text = (selector: string) => (document.querySelector(selector) as HTMLElement | null)?.innerText.replace(/\n/g, ' · ')
const stage = () => (document.querySelector('.rg') as HTMLElement).dataset['stage']

export function look(): string {
  const s = hook().fight.state
  return `${s.units.map((u) => `${u.id}@${u.x},${u.z}${u.face}${u.kneels ? ' kneels' : ''} c${u.charge} ${Object.values(u.hp).join('/')}${u.held ? ' held' : ''}${u.pinned ? ' pinned' : ''}`).join(' | ')} || t${s.time} ${s.acting} ${JSON.stringify(s.over)}`
}
export async function act(...steps: (string | [number, number])[]): Promise<string[]> {
  const out: string[] = []
  for (const x of steps) {
    if (typeof x === 'string' && x.startsWith('!')) {
      // The action bar first: an open list of Orders has a "Hold" of its own.
      const b = [...document.querySelectorAll('.rg-actions button'), ...document.querySelectorAll('button')].find((k) => k.textContent!.startsWith(x.slice(1))) as HTMLElement | undefined
      if (!b) { out.push(`no button ${x}`); break }
      b.click(); await nap(60)
      let ms = 0
      do { await hook().run(200); await nap(10); ms += 200 } while (['playing', 'opening'].includes(stage()!) && ms < 60_000)
      out.push(`${x.slice(1)}: ${ms} ms, ${stage()}`)
      continue
    }
    const p = typeof x === 'string' ? hook().unit(x) : hook().tile(...x), c = document.querySelector('canvas')!, r = c.getBoundingClientRect()
    c.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + (p.x * r.width) / c.clientWidth, clientY: r.top + (p.y * r.height) / c.clientHeight }))
    await nap(60); await hook().run(48)
    out.push(text('.rg-preview') ?? text('.rg-toast') ?? 'a tile')
  }
  return [...out, `${text('.rg-radio') || 'quiet'} | ${text('.rg-goal') ?? ''}`, look()]
}
const press = (starts: string) => { const b = [...document.querySelectorAll('button')].find((k) => k.textContent!.startsWith(starts)); b?.click(); return !!b }
/** A fight from its first turn, by its title, whatever was saved: past the bench and the opening look. */
export async function start(title: string): Promise<string> {
  const now = document.querySelector('.rg-title h1')?.textContent
  if (now === title) { if (!press('From the start')) press('Begin') }
  else {
    press(title); await nap(300)
    // One already under way opens where it was left, so go back out and start it over from its own title.
    if (hook()?.fight?.turns.length) return `${title} was under way: reload, then start it again`
  }
  await nap(400); press('Go'); await nap(700); await hook().run(3400); await nap(100)
  return look()
}
/** One turn as the rules have it, played by taps and buttons. */
export async function turn(t: Turn): Promise<string[]> {
  const u = hook().fight.state.units.find((x) => x.id === t.unit)!, on = t.strike?.target ?? t.open, moved = u.x !== t.to[0] || u.z !== t.to[1], steps: (string | [number, number])[] = []
  if (on) steps.push(on)
  if (on || moved) steps.push([t.to[0], t.to[1]])
  let said = steps.length ? await act(...steps) : []
  // Somebody was standing in front of the tile: the same tap again gets past her.
  if (!on && moved && document.querySelector('.rg-preview')) said = await act([t.to[0], t.to[1]])
  if (t.sign) {
    const s = hook().fight.state, a = t.sign, of = (id: string) => { const x = s.units.find((k) => k.id === id)!; return [x.x, x.z] as [number, number] }, go: Record<string, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }
    ;(document.querySelector('.rg-sign') as HTMLElement | null)?.click(); await nap(80)
    const taps: [number, number][] = a.kind === 'line' ? [[t.to[0] + go[a.dir]![0], t.to[1] + go[a.dir]![1]]] : a.kind === 'field' ? [[a.at[0], a.at[1]]] : a.kind === 'leap' ? [of(a.unit), [a.at[0], a.at[1]]] : [of(a.unit)]
    return [...said.slice(0, -2), ...(await act(...taps, `!${signName(t.unit)}`))]
  }
  if (t.job) {
    // Her job is on her card: pick it, tap who or where, and say so.
    const s = hook().fight.state, { job } = t, on = 'at' in job ? job.at : (() => { const x = s.units.find((k) => k.id === job.unit)!; return [x.x, x.z] as const })()
    ;([...document.querySelectorAll('.rg-job')].find((k) => k.textContent!.startsWith(JOB[job.kind].name)) as HTMLElement | undefined)?.click(); await nap(80)
    return [...said.slice(0, -2), ...(await act([on[0], on[1]], `!${JOB[job.kind].go}`))]
  }
  const chip = document.querySelector('.rg-act[data-charge]')
  if (t.strike?.charged && chip?.getAttribute('aria-pressed') === 'false') { (chip as HTMLElement).click(); await nap(60) }
  const does = t.use && hook().fight.state.mission.switches!.find((k) => k.id === t.use)!.does
  const button = does ? (does === 'live' ? '!Drop the cable' : '!Drop the load') : t.open ? '!Open it' : t.strike ? '!Strike' : [...document.querySelectorAll('.rg-actions button')].some((k) => k.textContent!.startsWith('Hold')) ? '!Hold' : moved ? '!Walk' : '!Wait'
  return [...said.slice(0, -2), ...(await act(button))]
}

interface Sky { run(ms: number): Promise<void>; sortie: Sortie }
/** Rounds on the bridge, by taps: `__fly('close+fire:guns / raise:bow')`. It says what the page said after each. */
export async function fly(line: string): Promise<string[]> {
  const sky = () => (window as unknown as { __sky: Sky }).__sky, out: string[] = [], tap = async (el: Element | null | undefined, what: string) => { if (!el || (el as HTMLButtonElement).disabled) out.push(`can’t tap ${what}`); else { (el as HTMLElement).click(); await nap(40) } }
  const button = (starts: string) => [...document.querySelectorAll('.rg-actions button')].find((k) => k.textContent!.startsWith(starts)), post = (at: string) => document.querySelector(`.rg-flank[data-at='${at}'] .rg-post`), AT: Record<string, string> = { guns: 'port', helm: 'bow', shields: 'starboard' }
  for (const round of line.split(' / ')) {
    for (const c of round.split('+').filter(Boolean)) {
      const [k, v = ''] = c.split(':')
      if (k === 'fire') await tap(document.querySelector(`.rg-part[data-part='${v}']`), c)
      else if (k === 'raise') await tap(document.querySelector(`.rg-side[data-at='${v}']`), c)
      else if (k === 'mend') await tap(post(AT[v]!), c)
      else if (k === 'reroute') await tap(post('middle'), c)
      else if (k === 'flak') await tap(document.querySelector('.rg-plan button'), c)
      else if (k === 'close') await tap(button('Close in'), c)
      else if (k === 'turn') for (let i = 0; i < 3; i += 1) { await tap(button(i ? 'Show' : 'Turn'), c); if (button('Show')?.textContent!.toLowerCase().startsWith(`show ${v}`)) break }
    }
    const said = `${text('.rg-plan')} | ${text('.rg-actions')}`
    await tap(document.querySelector('.rg-actions [data-main]'), 'Go')
    let ms = 0
    do { await sky().run(200); await nap(8); ms += 200 } while (stage() === 'playing' && ms < 40_000)
    const s = sky().sortie.ship
    out.push(`${said} => ${ms} ms, ${stage()}, round ${s.round}, reach ${s.reach}, hull ${s.hull}, shields ${Object.values(s.shield).join('/')}, out ${s.out.join() || '-'}, hp ${Object.values(s.hp).join('/')}, ${text('.rg-radio') || 'quiet'}`)
    if (stage() !== 'choose') break
  }
  return out
}
