import { useCyberBasePresentation } from '../content/base-art'
import type { SocialMediaPin } from '../content/social-art'
import { useDialogueArt } from '../content/dialogue-art'
import { useDateArt } from '../content/date-art'
import { battleTitle } from './player-labels'
import { cyberBaseActor, cyberBaseSlot, lookFor, placeLookContext, wardrobeSceneArt, walkSteps,
  type CampaignReleaseFile, type EffectStep, type Speaker } from '@cyber/domain'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ScenePlayer, type SceneDecision, type SceneHeading, type ScenePresentation, type SceneResume } from '../story/ScenePlayer'
import type { BondEffect } from '../story/runner'
import { campaignImage, type LoadedCampaign } from './load'
import { loadScenePortraits } from './portraits'
import { campaignScenePlace, sceneHeading } from './story-labels'
const viewport = 'absolute inset-0 overflow-y-auto bg-[#0b0d17] px-4 py-3 text-[#e8ebf5]'
const insets = { margin: 'var(--inset-top) var(--inset-right) var(--inset-bottom) var(--inset-left)' }

export function CampaignScene({ loaded: source, sceneId, finish, fail, battle, captainDate, decision, onExit, placeLabel, exitLabel, heading, friendsOnlyFlag, resume, replay, date, squad = [] }: {
  loaded: LoadedCampaign; sceneId: string; finish: (effects: readonly EffectStep[], bondEffects: readonly BondEffect[]) => void; fail: (message: string) => void
  captainDate?: boolean
  friendsOnlyFlag?: string
  decision?: SceneDecision
  resume?: SceneResume
  date?: { dateId: string; venueId: string; art?: SocialMediaPin | null }
  replay?: { answers: readonly number[]; unavailable: () => void }
  onExit?: () => void
  exitLabel?: string
  squad?: readonly number[]
  placeLabel?: string
  heading?: SceneHeading
  battle?: (id: string, effects: readonly EffectStep[]) => Promise<void>
}) {
  const loaded = useCyberBasePresentation(source)
  const scene = loaded.book.scenes.get(sceneId)!
  const dateCues = useDateArt(loaded.manifestSha256 ? { lane: 'ranked', release: loaded.release.release, manifestSha256: loaded.manifestSha256 } : undefined, scene, date)
  const art = useMemo(() => wardrobeSceneArt(loaded.book, sceneId), [loaded, sceneId])
  const bindings = useMemo(() => {
    const wardrobe = loaded.book.wardrobe
    const slot = wardrobe?.scenes.find(row => row.scene === scene.id)
    return scene.cast.flatMap(actor => {
      const speaker = actor.outfit ?? actor.heroine ?? actor.minor
      if (speaker === undefined) return []
      const member = wardrobe?.members.find(row => row.speaker === speaker)
      const context = slot?.context ?? (captainDate ? 'cabin' : placeLookContext(scene.place))
      const outfitId = slot?.outfits?.find(row => row.speaker === speaker)?.look ?? scene.look ??
        (slot || captainDate ? lookFor(context) : member?.default ?? lookFor(context))
      return [{ speaker, actorId: String(speaker), outfitId }]
    })
  }, [loaded, scene, captainDate])
  const dialogue = useDialogueArt(loaded.manifestSha256 ? {
    lane: 'ranked', release: loaded.release.release, manifestSha256: loaded.manifestSha256,
  } : undefined, bindings, date ? date.art ?? null : undefined)
  const standard = useMemo(() => {
    const files = new Map<Speaker, CampaignReleaseFile>()
    const binding = loaded.book.wardrobe?.scenes.find(row => row.scene === sceneId)
    const pinned = loaded.book.art.find(row => row.scene === sceneId)
    for (const member of scene.cast) {
      const speaker = member.outfit ?? member.heroine
      if (speaker === undefined || pinned?.portraits.some(row => row.speaker === speaker)) continue
      const actor = cyberBaseActor(loaded.baseArt, 'ranked', speaker)
      const existing = loaded.book.wardrobe?.members.find(row => row.speaker === speaker)
      const context = binding?.context ?? (captainDate ? 'cabin' : placeLookContext(scene.place))
      const requested = binding?.outfits?.find(row => row.speaker === speaker)?.look ?? scene.look ??
        (binding || captainDate ? lookFor(context) : existing?.default ?? lookFor(context))
      const slot = cyberBaseSlot(requested)
      const file = slot && actor?.outfits[slot]
      const neutral = art?.portraits.find(row => row.speaker === speaker)?.asset
      const expression = existing && Object.values(existing.looks).some(look => look.portrait === neutral && !!neutral)
      if (file && !expression) files.set(speaker, file)
    }
    return files
  }, [loaded, sceneId, scene, art, captainDate])
  const context = useMemo(() => sceneHeading(loaded.book, scene, heading), [loaded.book, scene, heading])
  const place = useMemo(() => placeLabel ?? campaignScenePlace(loaded.book, scene), [loaded.book, scene, placeLabel])
  const [presentation, setPresentation] = useState<ScenePresentation | null>(null)
  const steps = useRef<EffectStep[]>([])
  const bonds = useRef<BondEffect[]>([])
  const leaving = useRef(false)

  useEffect(() => {
    let live = true
    const urls: string[] = []
    const pendingImages = new Map<string, Promise<string>>()
    const read = (id: string) => {
      const pending = pendingImages.get(id)
      if (pending) return pending
      const ref = artAssets.get(id) ?? loaded.assets.get(id)
      if (!ref) return Promise.reject(new Error('Scene artwork is unavailable.'))
      const image = campaignImage(ref).then((url) => {
        if (live) urls.push(url)
        else URL.revokeObjectURL(url)
        return url
      })
      pendingImages.set(id, image)
      return image
    }
    const artAssets = new Map([...standard.values()].map(asset => [asset.path, asset]))
    const portraits = [...(art?.portraits ?? []).filter(row => !standard.has(row.speaker) && (!dialogue || row.emote === undefined)),
      ...[...standard].map(([speaker, asset]) => ({ speaker, asset: asset.path }))]
    const illustrated = new Set([...walkSteps(scene.steps, '')].flatMap(({ step }) =>
      step.kind === 'illustration' && step.asset ? [step.asset] : []))
    const sceneSteps = new Map([...walkSteps(scene.steps, 'steps')].map(row => [row.path, row.step]))
    void Promise.all([
      art?.backdrop ? read(art.backdrop).catch(() => undefined) : undefined,
      loadScenePortraits(portraits, dialogue ? [] : loaded.book.portraitFaces ?? [], read, (speaker, asset) => {
        const native = loaded.book.wardrobe?.crops.find(row => row.dialogue.asset === asset)?.base
        const member = loaded.book.wardrobe?.members.find(row => row.speaker === speaker)
        const look = member && Object.values(member.looks).find(row => row.portrait === asset)
        const previous = loaded.book.art.find(row => row.scene === sceneId)?.portraits.find(row => row.speaker === speaker && row.emote === undefined)?.asset
        return [...new Set([look?.dialogue, look?.asset, native, previous].filter((id): id is string => !!id && id !== asset))]
      }),
      Promise.all([...illustrated].map(async (id) => {
        try { return [[id, await read(id)] as const] } catch { return [] }
      })),
      art?.composition ? Promise.all(art.composition.layers.map(async (layer) => {
        try { return { ...layer, url: await read(layer.asset) } } catch { return null }
      })) : undefined,
      art?.backdropCues ? Promise.all(art.backdropCues.map(async cue => {
        const step = sceneSteps.get(cue.at)!
        const cut = { step, timing: cue.timing, location: cue.location }
        if (cue.asset === null) return cut
        if (loaded.splashFallbacks?.has(cue.asset)) return { ...cut, native: true as const }
        try { return { ...cut, url: await read(cue.asset), portraits: cue.portraits } } catch { return cut }
      })) : undefined,
    ]).then(([backdrop, portraits, illustrations, layers, backdropCues]) => {
      if (live) setPresentation({ ...(backdrop ? { backdrop } : {}), portraits, illustrations: Object.fromEntries(illustrations.flat()),
        ...(backdropCues ? { backdropCues } : {}),
        ...(art?.composition && layers ? { composition: { ...art.composition, layers: layers.filter((layer) => layer !== null) } } : {}) })
    }, (err: unknown) => { if (live) { console.warn('Campaign scene artwork:', err); fail('Could not open this scene. Try again.') } })
    return () => { live = false; urls.forEach((url) => URL.revokeObjectURL(url)) }
  }, [loaded, art, scene, standard, dialogue])

  if (!presentation) return <div className={viewport} style={insets} role="status">
    <strong>{context.title}</strong><p>Loading dialogue…</p>
  </div>
  return <ScenePlayer pack={loaded.book.story} scene={scene} squad={squad} heading={context} presentation={{ ...presentation, dateCues, dateTracking: !!date, dialogue, location: place }}
    battleTitle={id => battleTitle(loaded.book, id)} decision={decision} resume={resume} replay={replay} friendsOnlyFlag={friendsOnlyFlag} onExit={onExit} exitLabel={exitLabel}
    pathFooter={captainDate ? 'Either choice keeps the campaign open.' : undefined}
    onEffect={(step) => { steps.current.push(step) }}
    onBond={(effect) => { bonds.current.push(effect) }}
    onBattle={async (id) => {
      if (leaving.current) return
      leaving.current = true
      if (battle) await battle(id, steps.current)
      else fail('This scene cannot start the operation.')
    }}
    onDone={() => {
      if (leaving.current) return
      leaving.current = true
      finish(steps.current, bonds.current)
    }} />
}
