import { createDialoguePortraitResolver, type DialoguePortraitChoice, type DialoguePortraitOutfit } from '@luismlorenzana/uma-stage/dialogue'
import type { Speaker } from '@cyber/domain'
import { useEffect, useMemo, useState } from 'react'
import { loadDerivedMediaPolicy } from './archive-media'
import { CONTENT } from './client'
import { useSocialArt, type SocialArt, type SocialImage, type SocialMediaPin, type SocialScope } from './social-art'

export interface DialogueArtBinding { speaker: Speaker; actorId: string; outfitId: string }
export interface NativeDialogueArt {
  identity: string
  choose: (speaker: Speaker, expression: string) => readonly DialoguePortraitChoice[]
}
export const readNativeDialogueFrame = (file: SocialImage) => CONTENT.pack(file.path, file)

export function nativeDialogueArt(catalog: SocialArt, bindings: readonly DialogueArtBinding[], blocked: ReadonlySet<string>): NativeDialogueArt {
  const { lane, release, manifestSha256, revision } = catalog
  const rows: DialoguePortraitOutfit[] = (catalog.portraits ?? []).flatMap(row => blocked.has(row.neutral.sha256) ? [] : [{
    ...row, release, consumer: 'scene-dialogue',
    expressions: Object.fromEntries(Object.entries(row.expressions).filter(([, file]) => !blocked.has(file.sha256))),
  }])
  const resolve = createDialoguePortraitResolver(rows)
  const bySpeaker = new Map(bindings.map(binding => [binding.speaker, binding]))
  return {
    identity: JSON.stringify([lane, release, manifestSha256, revision]),
    choose: (speaker, expressionId) => {
      const binding = bySpeaker.get(speaker)
      return binding ? resolve({ release, consumer: 'scene-dialogue',
        actorId: binding.actorId, outfitId: binding.outfitId, expressionId }) : []
    },
  }
}

export function useDialogueArt(scope: SocialScope | undefined, bindings: readonly DialogueArtBinding[], pinned?: SocialMediaPin | null) {
  const catalog = useSocialArt(scope, pinned)
  const [verified, setVerified] = useState<{ catalog: SocialArt; blocked: Set<string> }>()
  useEffect(() => {
    if (!catalog?.portraits?.length) return
    let live = true
    void loadDerivedMediaPolicy(CONTENT).then(policy => {
      if (!live || !policy) return
      const blocked = new Set([...policy.portraits, ...(policy.splashes?.images ?? [])].map(row => row.sha256))
      setVerified({ catalog, blocked })
    }, () => {})
    return () => { live = false }
  }, [catalog])
  return useMemo(() => {
    if (!catalog?.portraits?.length || verified?.catalog !== catalog) return
    return nativeDialogueArt(catalog, bindings, verified.blocked)
  }, [catalog, verified, bindings])
}
