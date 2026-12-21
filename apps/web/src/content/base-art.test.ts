import { afterEach, expect, it, vi } from 'vitest'
import { CYBER_BASE_POINTER } from '@cyber/domain'
import { loadCyberBasePresentation, readCyberBaseArt } from './base-art'

vi.mock('./client', () => ({ CONTENT: {} }))
const bytes = (data: unknown) => new TextEncoder().encode(JSON.stringify(data))
const sha256 = 'a'.repeat(64)
const pin = { schemaVersion: 1, release: 'base-' + sha256.slice(0, 24), sha256, bytes: 300, path: 'campaign/files/pack.' + sha256 + '.json' }
const art = { schemaVersion: 1, rankerRevision: 1, actors: [{
  actorId: 'fixture-actor', board: 'uma', edition: 'fixture-seat', ranked: 'fixture-ranked',
  outfits: { spring: { path: 'campaign/files/pack.' + sha256 + '.png', sha256, bytes: 10, width: 40, height: 60 } },
}] }

afterEach(() => vi.useRealTimers())

it('opens with a fallback while a verified Base Art response remains available to the live book', async () => {
  vi.useFakeTimers()
  let complete: ((value: Uint8Array<ArrayBuffer>) => void) | undefined
  const pack = vi.fn(async (key: string) => key === CYBER_BASE_POINTER ? bytes(pin) :
    new Promise<Uint8Array<ArrayBuffer>>(resolve => { complete = resolve }))
  const loading = loadCyberBasePresentation({ pack })
  await vi.advanceTimersByTimeAsync(2500)
  const presentation = await loading
  expect(presentation.baseArt).toBeUndefined()
  expect(presentation.lateBaseArt).toBeDefined()
  expect(pack).toHaveBeenCalledWith(pin.path, pin)

  complete?.(bytes(art))
  expect(await presentation.lateBaseArt).toEqual(art)
})

it('uses a ready verified selection immediately and keeps the fallback when verification fails', async () => {
  const good = { pack: async (key: string) => key === CYBER_BASE_POINTER ? bytes(pin) : bytes(art) }
  expect(await loadCyberBasePresentation(good)).toEqual({ baseArt: art })
  const bad = { pack: async (key: string) => key === CYBER_BASE_POINTER ? bytes(pin) : bytes({}) }
  expect(await readCyberBaseArt(bad)).toBeUndefined()
  const fallback = await loadCyberBasePresentation(bad)
  expect(fallback.baseArt).toBeUndefined()
  expect(await fallback.lateBaseArt).toBeUndefined()
})
