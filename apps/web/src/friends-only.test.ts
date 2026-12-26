// Where the content says a Heroine isn't courted, nothing may show her as more than a friend. This asks for every courting,
// bedroom and beach picture of one, in the shared words and this game's own, and must get none.
import { artKey, artResolver, MOODS, type ArtLayer, type ArtSlot, type Mood } from '@luismlorenzana/uma-engine'
import type { About } from '@luismlorenzana/uma-engine/react'
import { expect, it } from 'vitest'
import { EXTENSIONS, GAME } from './settings'

const her = 'actor-0'
const CLOTHES = ['pajamas', 'swimwear', 'wedding', 'swimsuit', 'pajamas-playful', 'wedding-night']
const MOMENTS = ['date-1', 'date-1/night', 'date-1/morning', 'date-8', 'true-love', 'wedding', 'confession']
const asks = [...['portrait', 'expression'].flatMap((kind) => CLOTHES.map((look) => ({ kind, look }))), ...MOMENTS.map((look) => ({ kind: 'splash', look }))]
  .flatMap((row) => [undefined, ...MOODS].map((mood) => ({ ...row, subject: her, ...(mood && { mood }) }) as ArtSlot))

async function layersFor(held: boolean): Promise<ArtLayer[]> {
  const about: About = { game: GAME, hasSound: false, person: () => undefined, place: () => undefined, restrictsCourtship: (id) => held && id === her }
  return (await Promise.all(EXTENSIONS.map(async (e) => [...((await e.layers?.(about))?.art ?? []), ...(e.art ?? [])]))).flat()
}
const drawn = (layers: readonly ArtLayer[], slot: ArtSlot) => layers.map((l) => l.find(artKey(slot), slot)?.url)

it('draws a friends-only Heroine in no romance picture, whatever is asked for', async () => {
  const held = await layersFor(true), free = await layersFor(false)
  const shell = artResolver(held, { restrictsCourtship: (id) => id === her })
  let refused = 0
  for (const slot of asks) {
    const shown = shell.resolve(slot), mood = shown.key.split('/')[3]
    expect(shown.key, artKey(slot)).toMatch(/^(?:portrait|expression)\/actor-0\/spring\/|^splash\/actor-0\/gathering\//)
    expect(['tender', 'loving', 'flustered', 'shy'], artKey(slot)).not.toContain(mood)
    // What anyone else would have been given is a different picture, and she never gets it, not even straight from a layer.
    const plain = drawn(free, { kind: slot.kind, subject: her, look: slot.kind === 'splash' ? 'gathering' : 'spring', ...(mood !== '-' && { mood: mood as Mood }) })
    expect(plain, artKey(slot)).toContain(shown.url)
    drawn(free, slot).forEach((romance, i) => {
      if (!romance || romance === plain[i]) return
      refused++
      expect(shown.url, artKey(slot)).not.toBe(romance)
      expect(drawn(held, slot)[i], artKey(slot)).not.toBe(romance)
    })
  }
  // Those pictures do exist, so this would notice one coming through.
  expect(refused).toBeGreaterThan(asks.length / 2)
}, 30_000)
