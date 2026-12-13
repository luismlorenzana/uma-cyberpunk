import { lookFor, placeLookContext, type EditionArtFile, type Scene, type Speaker } from '@cyber/domain'
import { useEffect, useState } from 'react'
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
    void Promise.all(files.map(async file => {
      try {
        const bytes = new Uint8Array(await CONTENT.pack(file.path, file))
        if (!live) return
        const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
        created.push(url)
        return [file.path, url] as const
      } catch { return undefined }
    })).then(loaded => { if (live) setResult({ identity, urls: new Map(loaded.flatMap(row => row ? [row] : [])) }) })
    return () => { live = false; created.forEach(url => URL.revokeObjectURL(url)) }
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

export function useEditionSceneLooks(loaded: LoadedEdition, scene: Scene): ScenePresentation {
  const look = lookFor(placeLookContext(scene.place), scene.look)
  const actors = scene.cast.flatMap(actor => {
    const speaker: Speaker | undefined = actor.outfit ?? actor.heroine
    const file = speaker === undefined ? undefined : loaded.catalog.looks?.[String(speaker)]?.[look]
    return file ? [{ speaker: speaker!, file }] : []
  })
  const urls = useEditionArt(actors.map(actor => actor.file))
  return { portraits: actors.flatMap(({ speaker, file }) => {
    const url = urls?.get(file.path)
    return url ? [{ speaker, url }] : []
  }) }
}
