// Some Heroines are friends and never more in the new editions (uma-platform UC68). This asks for every courting, bedroom and
// beach picture of them, in the shared words and this game's own, and for every courting piece of story, and must get none.
import { artKey, artResolver, buildPack, memoryFiles, MOODS, openLayer, openLibrary, type ArtLayer, type ArtSlot, type Mood, type Piece } from '@luismlorenzana/uma-engine'
import type { About } from '@luismlorenzana/uma-engine/react'
import { HELD } from '@luismlorenzana/uma-life'
import { expect, it } from 'vitest'
import { EXTENSIONS, GAME } from './settings'

const her = 'actor-0'
const CLOTHES = ['pajamas', 'swimwear', 'wedding', 'swimsuit', 'pajamas-playful', 'wedding-night']
const MOMENTS = ['date-1', 'date-1/night', 'date-1/morning', 'date-8', 'true-love', 'wedding', 'confession']
const asks = [...['portrait', 'expression'].flatMap((kind) => CLOTHES.map((look) => ({ kind, look }))), ...MOMENTS.map((look) => ({ kind: 'splash', look }))]
  .flatMap((row) => [undefined, ...MOODS].map((mood) => ({ ...row, subject: her, ...(mood && { mood }) }) as ArtSlot))

async function layersFor(held: boolean | ((id: string) => boolean)): Promise<ArtLayer[]> {
  const about: About = { game: GAME, hasSound: false, person: () => undefined, place: () => undefined, friendsOnly: (id) => (typeof held === 'function' ? held(id) : held && id === her) }
  return (await Promise.all(EXTENSIONS.map(async (e) => [...((await e.layers?.(about))?.art ?? []), ...(e.art ?? [])]))).flat()
}
const drawn = (layers: readonly ArtLayer[], slot: ArtSlot) => layers.map((l) => l.find(artKey(slot), slot)?.url)

it('draws a held Heroine in no romance picture, whatever is asked for', async () => {
  const held = await layersFor(true), free = await layersFor(false)
  const shell = artResolver(held, { friendsOnly: (id) => id === her })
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

// Every Heroine on the list, not one made up for a test. The list is Uma Life's, so when it grows this runs over the new ones too.
// Their ids are never printed: this repository's logs may be public.
it('holds for every Heroine on the list, in pictures and in story', async () => {
  const everyone = [...HELD], free = await layersFor(false), listed = await layersFor((id) => HELD.has(id))
  // The list as it was judged on 22 December 2026. A uma-life with a shorter one can't ship here.
  expect(everyone.length).toBeGreaterThanOrEqual(132)
  const shell = artResolver(listed, { friendsOnly: (id) => HELD.has(id) }), wrong = { shell: 0, layer: 0, story: 0 }
  const looks = [...['portrait', 'expression'].flatMap((kind) => CLOTHES.map((look) => ({ kind, look }))), ...MOMENTS.map((look) => ({ kind: 'splash', look }))]
  const ROAD = ['courtship', 'true-love', 'date/1', 'date/1/night', 'perk/dating', 'perk/true-love', 'talk/dating/1']
  const written = everyone.flatMap((id) => [...ROAD, 'trusted'].map((name): Piece => ({ id: `heroine/${id}/${name}`, kind: 'line', source: 'authored', heroine: id, data: { say: 'her', line: 'Hello.' } })))
  const [low, high] = await Promise.all([
    buildPack({ game: GAME, source: 'stand-in', release: 's1', pieces: [{ id: 'hold/stand-in', kind: 'hold', source: 'stand-in', data: { heroines: everyone, cleared: ['actor-0', everyone[0]], serves: [] } } as unknown as Piece] }),
    buildPack({ game: GAME, source: 'authored', release: 'a1', pieces: written }),
  ])
  const library = openLibrary(await openLayer(low.ref, memoryFiles(low.files), GAME), await openLayer(high.ref, memoryFiles(high.files), GAME))
  await library.meet()
  for (const id of everyone) {
    for (const { kind, look } of looks) {
      const slot = { kind, subject: id, look } as ArtSlot
      if (!/^(?:portrait|expression)\/[^/]+\/spring\/|^splash\/[^/]+\/gathering\//.test(shell.resolve(slot).key)) wrong.shell++
      // The stand-ins know the list themselves, so she's safe even where a screen forgets to say who she is.
      const friend = drawn(free, { kind, subject: id, look: kind === 'splash' ? 'gathering' : 'spring' } as ArtSlot)
      drawn(free, slot).forEach((url, i) => { if (url && url !== friend[i]) wrong.layer++ })
    }
    const has = (await library.list(`heroine/${id}`)).map((row) => row.id.split('/').slice(2).join('/'))
    if (has.join() !== 'trusted' || !library.friendsOnly(id)) wrong.story++
  }
  expect(wrong).toEqual({ shell: 0, layer: 0, story: 0 })
  // Only somebody cleared by name can be more than a friend. One nobody has judged isn't.
  expect([library.friendsOnly('actor-0'), library.friendsOnly('nobody-has-judged-her')]).toEqual([false, true])
}, 60_000)
