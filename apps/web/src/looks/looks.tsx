// Standard base art uses the exact game speaker binding. The caller supplies the official bust or stand-in.
import { BUST_CROP, LOOK_NAME, cyberBaseActor, cyberBaseSlot, type CyberBaseArt, type Look } from '@cyber/domain'
import { useEffect, useState, type ReactNode } from 'react'
import { readCyberBaseArt, useCyberBaseUrl } from '../content/base-art'

let selected: Promise<CyberBaseArt | undefined> | undefined
let checkedAt = 0
function standardLooks() {
  if (!selected || Date.now() - checkedAt > 30_000) {
    checkedAt = Date.now()
    selected = readCyberBaseArt()
  }
  return selected
}

export function useLookUrl(outfit: number, look: Look): string | null {
  const [art, setArt] = useState<CyberBaseArt>()
  useEffect(() => {
    let live = true
    void standardLooks().then(result => { if (live) setArt(result) })
    return () => { live = false }
  }, [])
  const actor = cyberBaseActor(art, 'ranked', outfit)
  const slot = cyberBaseSlot(look)
  return useCyberBaseUrl(slot ? actor?.outfits[slot] : look === 'ship-casual' ? actor?.outfits.spring : undefined) ?? null
}

/** Her look as a full-body image (`full`) or its bust crop (`bust`, in a 3:4 frame), else `fallback`. */
export function LookPortrait({ outfit, name, look, mode, fallback, className }: { outfit: number; name: string; look: Look; mode: 'full' | 'bust'; fallback: ReactNode; className?: string }) {
  const url = useLookUrl(outfit, look)
  const [size, setSize] = useState<{ width: number; height: number }>()
  const [failed, setFailed] = useState(false)
  useEffect(() => { setSize(undefined); setFailed(false) }, [url])
  if (!url || failed) return <>{fallback}</>
  const alt = `${name}, ${LOOK_NAME[look]}`
  const onError = () => setFailed(true)
  if (mode === 'full') return <img data-look={look} src={url} alt={alt} onError={onError} className={`h-full w-auto object-contain ${className ?? ''}`} />
  // The bust: the image's top band, `height` of it tall, a 3:4 window centred across the 2:3 picture.
  const crop = BUST_CROP[look] ?? BUST_CROP.street!, bandH = crop.height * (size?.height ?? 1536), bandW = bandH * 0.75, width = size?.width ?? 1024
  return (
    <div data-look={look} className={`relative aspect-[3/4] overflow-hidden ${className ?? ''}`}>
      <img src={url} alt={alt} onError={onError} onLoad={event => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} className="absolute max-w-none" style={{ width: `${(width / bandW) * 100}%`, left: `${(-((width - bandW) / 2) / bandW) * 100}%`, top: `${(-crop.top / crop.height) * 100}%` }} />
    </div>
  )
}
