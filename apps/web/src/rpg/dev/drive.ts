// Plays the fight through its own screen, tap by tap, for whoever's testing with `?debug`. A step is a unit to tap, a tile,
// or a button by the start of its name: `__act('near', [2, 1], '!Strike')`. It says what the page said back.
import type { Fight } from '@cyber/rpg'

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
      const b = [...document.querySelectorAll('button')].find((k) => k.textContent!.startsWith(x.slice(1)))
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
