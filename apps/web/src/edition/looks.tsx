import { cyberBaseActor, cyberBaseSlot, editionBridgeArt, lookFor, placeLookContext, walkSteps, type EditionArtFile, type EditionBridgeArtCue, type LookContext, type Scene, type Speaker } from '@cyber/domain'
import { useEffect, useMemo, useState } from 'react'
import type { SocialMediaPin } from '../content/social-art'
import { useDialogueArt } from '../content/dialogue-art'
import { CONTENT } from '../content/client'
import type { ScenePresentation } from '../story/ScenePlayer'
import type { LoadedEdition } from './load'

function useEditionArt(files: readonly EditionArtFile[]) {
  const identity = files.map(file => file.path).join('|')
  const [result, setResult] = useState<{ identity: string; urls: Map<string, string> }>()
  useEffect(() => {
    let live = true
    const created: string[] = []
    if (!files.length) return
    const requested = [...new Map(files.map(file => [file.path, file])).values()]
    const settled = new Map<string, string>()
    let deadline = false
    const finish = () => { if (live) setResult({ identity, urls: new Map(settled) }) }
    const timer = window.setTimeout(() => { deadline = true; finish() }, 5000)
    void Promise.all(requested.map(async file => {
      try {
        const bytes = new Uint8Array(await CONTENT.pack(file.path, file))
        if (!live || deadline) return
        const url = URL.createObjectURL(new Blob([bytes], { type: file.path.endsWith('.webp') ? 'image/webp' : 'image/png' }))
        created.push(url)
        settled.set(file.path, url)
      } catch { /* Continue the scene with its other verified art. */ }
    })).then(() => { window.clearTimeout(timer); if (!deadline) finish() })
    return () => { live = false; window.clearTimeout(timer); created.forEach(url => URL.revokeObjectURL(url)) }
    // The hash path identifies the exact file and sizing contract.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity])
  return result?.identity === identity ? result.urls : undefined
}

export function EditionAvatar({ file, initials }: { file?: EditionArtFile; initials: string }) {
  const urls = useEditionArt(file ? [file] : [])
  const url = file && urls?.get(file.path)
  return <span className="edition-portrait" aria-hidden="true">
    {url ? <img src={url} alt="" loading="lazy" /> : initials}
  </span>
}

export function useEditionSceneLooks(loaded: LoadedEdition, chapter: string, world: string, scene: Scene, context?: LookContext, pinnedArt?: SocialMediaPin | null, portraitSpeakers?: ReadonlySet<Speaker>): ScenePresentation | undefined {
  const look = lookFor(context ?? placeLookContext(scene.place), scene.look)
  const presentation = loaded.catalog.presentation
  const art = presentation?.scenes[`${chapter}/${scene.id}`]
  const backdrop = art?.backdrop ?? presentation?.backgrounds[`${world}/${scene.place}`]
  const seats = useMemo(() => new Map(loaded.catalog.parties.flatMap(party => party.seats.map(seat => [seat.speaker, seat] as const))), [loaded.catalog.parties])
  const bindings = useMemo(() => scene.cast.flatMap(actor => {
    const speaker = actor.outfit ?? actor.heroine ?? actor.minor
    if (speaker === undefined || portraitSpeakers && !portraitSpeakers.has(speaker)) return []
    const seat = seats.get(speaker)
    return seat ? [{ speaker, actorId: seat.id, outfitId: look }] : []
  }), [scene, seats, look, portraitSpeakers])
  const dialogue = useDialogueArt(loaded.manifestSha256 ? {
    lane: 'edition', release: loaded.release.release, manifestSha256: loaded.manifestSha256,
  } : undefined, bindings, pinnedArt)
  const steps = new Map([...walkSteps(scene.steps, 'steps')].map(row => [row.path, row.step] as const))
  const emotesByActor = new Map<Speaker, Set<string>>()
  for (const step of steps.values()) if (step.kind === 'emote') {
    const emotes = emotesByActor.get(step.actor) ?? new Set<string>()
    emotes.add(step.emote)
    emotesByActor.set(step.actor, emotes)
  }
  const actors = scene.cast.flatMap(actor => {
    const speaker: Speaker | undefined = actor.outfit ?? actor.heroine ?? actor.minor
    if (speaker === undefined || portraitSpeakers && !portraitSpeakers.has(speaker)) return []
    const portraits = presentation?.portraits[String(speaker)]
    const seat = seats.get(speaker)
    const wardrobe = loaded.catalog.looks?.[seat?.id ?? String(speaker)]
    const binding = seat && cyberBaseActor(loaded.baseArt, 'edition', seat.id)
    const standard = binding?.board === seat?.board ? binding?.outfits : undefined
    const selected = !scene.look && look === 'ship-casual' && !portraits?.[look] && !wardrobe?.[look] ? 'street' : look
    const slot = cyberBaseSlot(selected)
    const outfit = portraits?.[selected]
    const file = outfit?.neutral ?? (slot && standard?.[slot]) ?? wardrobe?.[selected]
    const expressions = dialogue ? [] : (outfit?.expressions.filter(expression => emotesByActor.get(speaker)?.has(expression.emote)) ?? [])
    return file ? [{ speaker, file, expressions }] : []
  })
  const files = actors.flatMap(actor => [actor.file, ...actor.expressions.map(expression => expression.file)])
  if (backdrop) files.push(backdrop)
  for (const cut of art?.cuts ?? []) if (cut.image) files.push(cut.image)
  const urls = useEditionArt(files)
  if (art?.cuts?.some(cut => !!cut.image) && !urls) return undefined
  return {
    backdrop: backdrop && urls?.get(backdrop.path),
    dialogue,
    backdropCues: art?.cuts?.flatMap(cut => {
      const step = steps.get(cut.step)
      return step ? [{ step, timing: cut.timing === 'after' ? 'after' : undefined,
        url: cut.image && urls?.get(cut.image.path), portraits: cut.portraits }] : []
    }),
    portraits: actors.flatMap(({ speaker, file, expressions }) => {
      const neutral = urls?.get(file.path)
      if (!neutral) return []
      const full = expressions.flatMap(row => {
        const url = urls?.get(row.file.path)
        return url && !row.at ? [{ speaker, emote: row.emote, url }] : []
      })
      const crops = expressions.flatMap(row => {
        const url = urls?.get(row.file.path)
        return url && row.at ? [{ emote: row.emote, at: row.at, url }] : []
      })
      return [{ speaker, url: neutral, faces: crops }, ...full]
    }),
  }
}

export function useEditionBridgeArt(catalog: LoadedEdition['catalog'], sortie: string, cue: EditionBridgeArtCue) {
  return useEditionArtUrl(editionBridgeArt(catalog.presentation, sortie, cue))
}

export function useEditionArtUrl(file?: EditionArtFile) {
  const urls = useEditionArt(file ? [file] : [])
  return file && urls?.get(file.path)
}
