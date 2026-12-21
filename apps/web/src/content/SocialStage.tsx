import { AtlasPlayer } from '@luismlorenzana/uma-stage'
import { useEffect, useRef, useState } from 'react'
import { CONTENT } from './client'
import { placeSocialCrew, useSocialArt, walkingSet, type SocialPerson, type SocialPlacement, type SocialScope, type WalkSet } from './social-art'

function StageActor({ actor, set, choose }: { actor: SocialPlacement; set?: WalkSet; choose: () => void }) {
  const [loaded, setLoaded] = useState<{ set: WalkSet; url: string }>()
  const button = useRef<HTMLButtonElement>(null)
  const sprite = useRef<HTMLSpanElement>(null)
  const standing = set?.standing[actor.facing]
  const media = loaded && loaded.set === set ? loaded.url : undefined
  const targetX = actor.end?.[0], targetY = actor.end?.[1]
  useEffect(() => {
    if (!set) return
    let active = true
    let url: string | undefined
    void CONTENT.pack(set.atlas.path, set.atlas).then(async bytes => {
      if (!active) return
      url = URL.createObjectURL(new Blob([Uint8Array.from(bytes)]))
      const image = new Image()
      image.src = url
      await image.decode()
      if (active && image.naturalWidth === set.atlas.width && image.naturalHeight === set.atlas.height) setLoaded({ set, url })
    }).catch(() => {})
    return () => { active = false; if (url) URL.revokeObjectURL(url) }
  }, [set])
  useEffect(() => {
    if (!set || !media || !button.current || !sprite.current || targetX === undefined || targetY === undefined) return
    const target = button.current, image = sprite.current
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const forward = targetX < actor.x ? 'W' : targetX > actor.x ? 'E' : targetY < actor.y ? 'N' : 'S'
    const back = { W: 'E', E: 'W', N: 'S', S: 'N' }[forward] as typeof forward
    const [w, h] = set.cell
    const frames = (facing: typeof forward) => set.walking[facing].map(frame => ({ ...frame, page: 0, w, h, dx: 0, dy: 0,
      headLocked: false, hold: '', air: false, hit: { x: 0, y: 0 },
      bounds: { left: 0, right: w, top: 0, bottom: h, width: w, height: h } }))
    const play = new AtlasPlayer({ actions: {
      outward: { frames: frames(forward), events: {}, loop: true },
      inward: { frames: frames(back), events: {}, loop: true },
    } })
    let request = 0, elapsed = 0, previous = 0
    const stop = () => {
      cancelAnimationFrame(request)
      target.style.left = actor.x + '%'
      target.style.top = actor.y + '%'
      target.style.zIndex = String(Math.round(actor.depth))
      if (standing) image.style.backgroundPosition = -standing.x + 'px ' + -standing.y + 'px'
      previous = 0
    }
    function advance(now: number) {
      const delta = previous ? Math.min(50, now - previous) : 0
      previous = now
      elapsed += delta
      const portion = elapsed % 8000 / 4000
      const offset = portion <= 1 ? portion : 2 - portion
      const y = actor.y + (targetY! - actor.y) * offset
      target.style.left = actor.x + (targetX! - actor.x) * offset + '%'
      target.style.top = y + '%'
      target.style.zIndex = String(Math.round(Math.max(0, Math.min(100, actor.depth + y - actor.y))))
      play.play(portion <= 1 ? 'outward' : 'inward')
      play.tick(delta)
      const frame = play.frame
      if (frame) image.style.backgroundPosition = -frame.x + 'px ' + -frame.y + 'px'
      request = requestAnimationFrame(advance)
    }
    const refresh = () => {
      stop()
      if (!motion.matches && !document.hidden) request = requestAnimationFrame(advance)
    }
    motion.addEventListener('change', refresh)
    document.addEventListener('visibilitychange', refresh)
    refresh()
    return () => { stop(); motion.removeEventListener('change', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [set, media, actor.x, actor.y, actor.depth, targetX, targetY, standing])
  return <button ref={button} type="button" aria-label={actor.name} data-social-anchor={actor.id} onClick={choose}
    className="absolute grid min-h-11 min-w-11 -translate-x-1/2 -translate-y-full place-items-end justify-center rounded focus-visible:outline-2 focus-visible:outline-cyan-200"
    style={{ left: actor.x + '%', top: actor.y + '%', zIndex: Math.round(actor.depth) }}>
    {media && set && standing ? <span ref={sprite} aria-hidden className="pointer-events-none absolute left-1/2 bottom-0 bg-no-repeat [image-rendering:pixelated]"
      style={{ width: set.cell[0], height: set.cell[1], backgroundImage: 'url(' + media + ')',
        backgroundPosition: -standing.x + 'px ' + -standing.y + 'px',
        transform: 'translate(' + -set.foot[0] + 'px,' + (set.cell[1] - set.foot[1]) + 'px)' }} /> :
      <span aria-hidden className="rounded-t-xl border border-cyan-200/60 bg-[#16344b] px-2 py-1 text-xs text-cyan-100">
        {actor.name.split(/\s+/).map(word => word[0]).join('').slice(0, 2)}
      </span>}
  </button>
}

export function SocialStage({ title, scene, scope, people, choose }: {
  title: string; scene: string; scope?: SocialScope; people: readonly SocialPerson[]; choose: (actor: string) => void
}) {
  const art = useSocialArt(scope)
  const stage = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const hasPeople = people.length > 0
  useEffect(() => {
    if (!hasPeople || !stage.current) return
    if (typeof IntersectionObserver === 'undefined') { setVisible(true); return }
    const observer = new IntersectionObserver(entries => setVisible(entries.some(entry => entry.isIntersecting)))
    observer.observe(stage.current)
    return () => { observer.disconnect(); setVisible(false) }
  }, [hasPeople, scene])
  const placed = placeSocialCrew(scene, people, art)
  if (!hasPeople) return null
  return <section aria-label={title} className="space-y-2">
    <h2 className="font-bold">{title}</h2>
    <div ref={stage} className="relative isolate h-28 overflow-hidden rounded-lg border border-cyan-900 bg-gradient-to-b from-[#0b142a] to-[#1e4650]">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[101] h-[14%] border-t border-cyan-400/45 bg-[#090f20]" />
      {placed.map(actor => <StageActor key={actor.personId} actor={actor} set={visible ? walkingSet(art, actor.actorId, actor.lookId) : undefined} choose={() => choose(actor.personId)} />)}
    </div>
    <details><summary className="min-h-11 cursor-pointer">People here</summary>
      <ul className="flex flex-wrap gap-2">{people.map(person => <li key={person.id}>
        <button className="min-h-11 rounded border border-cyan-900 px-2" type="button" onClick={() => choose(person.id)}>{person.name}</button>
      </li>)}</ul>
    </details>
  </section>
}
