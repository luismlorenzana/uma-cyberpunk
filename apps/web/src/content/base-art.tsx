import { CYBER_BASE_POINTER, CYBER_BASE_SLOTS, parseCyberBaseArt, parseCyberBaseSelection,
  type CyberBaseActor, type CyberBaseArt, type CyberBaseFile, type CyberBaseSlot } from '@cyber/domain'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { CONTENT } from './client'

const decode = (value: Uint8Array) => JSON.parse(new TextDecoder().decode(value)) as unknown

export interface CyberBasePresentation {
  baseArt?: CyberBaseArt
  lateBaseArt?: Promise<CyberBaseArt | undefined>
}

export async function readCyberBaseArt(content: Pick<typeof CONTENT, 'pack'> = CONTENT): Promise<CyberBaseArt | undefined> {
  try {
    const pin = parseCyberBaseSelection(decode(await content.pack(CYBER_BASE_POINTER)))
    return parseCyberBaseArt(decode(await content.pack(pin.path, pin)))
  } catch { return undefined }
}

export async function loadCyberBasePresentation(content: Pick<typeof CONTENT, 'pack'> = CONTENT): Promise<CyberBasePresentation> {
  // Let Story open while a slow but valid Base Art selection continues reading.
  const lateBaseArt = readCyberBaseArt(content)
  let stop = () => {}
  try {
    const baseArt = await Promise.race([
      lateBaseArt,
      new Promise<undefined>(resolve => {
        const timer = setTimeout(resolve, 2500)
        stop = () => clearTimeout(timer)
      }),
    ])
    return baseArt ? { baseArt } : { lateBaseArt }
  } finally { stop() }
}

export function useCyberBasePresentation<T extends CyberBasePresentation | null | undefined>(book: T): T {
  const pending = book?.lateBaseArt
  const [result, setResult] = useState<{ pending: NonNullable<typeof pending>; art: CyberBaseArt }>()
  useEffect(() => {
    if (!pending) return
    let active = true
    void pending.then(art => { if (active && art) setResult({ pending, art }) })
    return () => { active = false }
  }, [pending])
  return useMemo(() => book && !book.baseArt && result && result.pending === pending
    ? { ...book, baseArt: result.art, lateBaseArt: undefined } : book, [book, pending, result])
}

export function useCyberBaseUrl(file?: CyberBaseFile) {
  const [result, setResult] = useState<{ path: string; url: string }>()
  useEffect(() => {
    if (!file) return
    let live = true
    let url: string | undefined
    void CONTENT.pack(file.path, file).then(bytes => {
      if (!live) return
      url = URL.createObjectURL(new Blob([Uint8Array.from(bytes)], { type: file.path.endsWith('.webp') ? 'image/webp' : 'image/png' }))
      setResult({ path: file.path, url })
    }, () => {})
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [file])
  return result?.path === file?.path ? result?.url : undefined
}

export function CyberBasePlate({ file, label }: { file?: CyberBaseFile; label: string }) {
  const url = useCyberBaseUrl(file)
  return url ? <img src={url} alt={label} className="max-h-[55dvh] w-full object-contain" /> : <p>Portrait unavailable.</p>
}

export function CyberBaseBust({ file, fallback, className }: { file?: CyberBaseFile; fallback: ReactNode; className: string }) {
  const url = useCyberBaseUrl(file)
  const width = file && (file.width / file.height) / 0.43
  return url && width ? <span aria-hidden="true" className={'relative inline-block shrink-0 overflow-hidden ' + className}>
    <img src={url} alt="" className="absolute left-1/2 top-0 max-w-none -translate-x-1/2" style={{ width: Math.max(100, 100 * width) + '%' }} />
  </span> : <>{fallback}</>
}

export function CyberBaseWardrobe({ actor }: { actor: CyberBaseActor }) {
  const available = CYBER_BASE_SLOTS.filter(slot => !!actor.outfits[slot.id])
  const [requested, setRequested] = useState<CyberBaseSlot>()
  const chosen = available.find(slot => slot.id === requested) ?? available[0]
  if (!chosen) return null
  return <div>
    {[...new Set(available.map(slot => slot.group))].map(group => <section key={group} aria-label={group}>
      <h4>{group}</h4>
      <div className="flex flex-wrap gap-1">{available.filter(slot => slot.group === group).map(slot =>
        <button type="button" key={slot.id} aria-pressed={slot.id === chosen.id} className="min-h-11 px-3"
          onClick={() => setRequested(slot.id)}>{slot.label}</button>)}</div>
    </section>)}
    <CyberBasePlate file={actor.outfits[chosen.id]} label={chosen.label} />
  </div>
}
