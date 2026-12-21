import { walkSteps, type Scene, type Step } from '@cyber/domain'
import { useEffect, useMemo, useState } from 'react'
import { loadDerivedMediaPolicy } from './archive-media'
import { CONTENT } from './client'
import { socialSceneParticipants, socialSplash, useSocialArt, type SocialImage, type SocialMediaPin, type SocialScope } from './social-art'

export function useDateArt(scope: SocialScope | undefined, scene: Scene, date?: { dateId: string; venueId: string; participantIds?: string[]; art?: SocialMediaPin | null }) {
  const catalog = useSocialArt(date ? scope : undefined, date?.art ?? null)
  const dateId = date?.dateId, venueId = date?.venueId
  const participants = date?.participantIds?.join(',') ?? socialSceneParticipants(scene).join(',')
  const [policy, setPolicy] = useState<Awaited<ReturnType<typeof loadDerivedMediaPolicy>>>()
  useEffect(() => {
    if (!dateId) return
    let live = true
    void loadDerivedMediaPolicy(CONTENT).then(value => { if (live) setPolicy(value) }, () => {})
    return () => { live = false }
  }, [dateId])
  return useMemo(() => {
    if (!catalog || !dateId || !venueId || !policy || !participants) return
    const retired = new Set(policy.splashes?.images.map(file => file.sha256))
    const cues = [...walkSteps(scene.steps, 'steps')].flatMap(({ step, path }) => {
      const file = socialSplash(catalog, { dateId, venueId, sceneId: scene.id, cueId: path, participantIds: participants.split(',') })
      return file && !retired.has(file.sha256) ? [{ step, file }] : []
    })
    return cues.length ? cues : undefined
  }, [catalog, dateId, venueId, policy, scene, participants])
}

export function useDateFrame(cues: readonly { step: Step; file: SocialImage }[] | undefined, beat: Step | undefined) {
  const index = cues?.findIndex(cue => cue.step === beat) ?? -1
  const requested = index >= 0 ? cues?.[index]?.file : undefined
  const preload = cues?.[index + 1]?.file
  const [opened, setOpened] = useState<{ pin: SocialImage; url: string }>()
  useEffect(() => {
    if (!requested) return
    let live = true, url: string | undefined
    void CONTENT.pack(requested.path, requested).then(async bytes => {
      if (!live) return
      url = URL.createObjectURL(new Blob([Uint8Array.from(bytes)]))
      const image = new Image()
      image.src = url
      await image.decode()
      if (live && image.naturalWidth === requested.width && image.naturalHeight === requested.height) setOpened({ pin: requested, url })
    }).catch(() => {})
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [requested])
  useEffect(() => {
    if (preload && preload.sha256 !== requested?.sha256) void CONTENT.pack(preload.path, preload).catch(() => {})
  }, [preload, requested])
  return opened?.pin === requested ? opened?.url : undefined
}
