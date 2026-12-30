// docs/ship.md. Synthetic page and sheet only. The real cache owns the signed file.
import { artKey, type Art, type ArtSlot } from '@luismlorenzana/uma-engine'
import { cardFigure, sheetFigure } from '@luismlorenzana/uma-stage/place'
import { afterEach, expect, it, vi } from 'vitest'
import { deckFigures } from './figures'

vi.mock('@luismlorenzana/uma-stage/place', () => ({ cardFigure: vi.fn(), sheetFigure: vi.fn() }))
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

const sheet = { columns: 2, rows: ['stand-front', 'walk-front'], frames: 2, fps: 6 }
function setup(change: Partial<Art> = {}) {
  const picture = vi.fn(async () => 'blob:test')
  const resolve = vi.fn((slot: ArtSlot): Art => ({
    url: 'synthetic', source: 'authored', signed: true, key: artKey(slot),
    width: 512, height: 512, focus: [.5, .5], sheet, ...change,
  }))
  const figure = deckFigures({ resolve, wanted: () => [] }, { picture, read: vi.fn() }, { actor: {} }, 1)
  return { figure, picture, resolve }
}

it('opens the signed sprite through the game and gives Stage the same sheet', async () => {
  const { figure, picture, resolve } = setup()
  const decode = vi.fn(async () => {})
  vi.stubGlobal('Image', class { decode = decode })
  await figure('actor')
  expect(resolve).toHaveBeenCalledWith(expect.objectContaining({ kind: 'sprite', subject: 'actor' }))
  expect(picture).toHaveBeenCalledWith('synthetic')
  expect(decode).toHaveBeenCalledOnce()
  expect(sheetFigure).toHaveBeenCalledWith(expect.objectContaining({ src: 'blob:test' }), sheet)
})

it('keeps a missing crew sheet and the walker off the signed path', async () => {
  const { figure, resolve, picture } = setup({ hold: true })
  await figure('walker')
  await figure('actor')
  expect(resolve).toHaveBeenCalledTimes(1)
  expect(picture).not.toHaveBeenCalled()
  expect(cardFigure).toHaveBeenCalledTimes(2)
})

it('lets Stage handle a failed signature without trying the raw address', async () => {
  const { figure, picture } = setup()
  picture.mockRejectedValueOnce(new Error('Expired'))
  vi.stubGlobal('Image', class { set src(_url: string) { throw Error('Unexpected image') } })
  await expect(figure('actor')).rejects.toThrow('Expired')
  expect(sheetFigure).not.toHaveBeenCalled()
})
