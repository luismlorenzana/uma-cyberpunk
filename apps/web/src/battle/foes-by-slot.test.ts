// A named foe as herself (docs/foes.md: "Names, lines and pictures come from the pack, by slot"): her line on the channel by her slot,
// else her rank's, else the staging's own; and her picture by her slot where master data has one, else her rank's drawn figure.
import { MISSIONS } from '@cyber/rules/battle'
import type { Art, Library } from '@luismlorenzana/uma-engine'
import { describe, expect, it } from 'vitest'
import { castFor, voicesFor } from './going'
import { Channel, foeVoiceOf, NO_VOICE, openingOf } from './radio'
import { stagingOf } from './staging'

const SLOT = 'arclight.outer.lieutenant-1', FIGHT = { encounter: 'the-challenge', who: { her: 'a1' } }
const libraryOf = (pieces: Record<string, unknown>) => ({ find: async (id: string) => (id in pieces ? { data: pieces[id] } : undefined) }) as unknown as Library
const m = MISSIONS['the-challenge']!

describe('her lines', () => {
  it('are her slot’s from the pack, with her name in them', async () => {
    const library = libraryOf({ [`foe/${SLOT}`]: { name: 'Stand-in Lieutenant' }, [`foe/${SLOT}/channel/1`]: { line: 'You came, {foe} says.' }, 'foe/lieutenant/channel/1': { line: 'The rank’s.' } })
    const voice = await voicesFor(library, FIGHT, (l) => l)
    expect(voice('lieutenant', 'channel/1')).toBe('You came, Stand-in Lieutenant says.')
    expect(openingOf(m, voice)).toEqual({ who: 'lieutenant', says: 'You came, Stand-in Lieutenant says.' })
  })
  it('are her rank’s where her slot has none', async () => {
    const voice = await foeVoiceOf(libraryOf({ 'foe/lieutenant/channel/1': { line: 'The rank’s line.' } }), m, () => 'Her')
    expect(openingOf(m, voice)).toEqual({ who: 'lieutenant', says: 'The rank’s line.' })
  })
  it('leave the opening to the staging’s own where the pack has neither', async () => {
    const voice = await foeVoiceOf(libraryOf({}), m, () => 'Her')
    expect(openingOf(m, voice)).toBeNull()
    const staging = stagingOf('the-challenge')
    expect(new Channel(staging, NO_VOICE, { invented: true, opening: null }).say(['start'])).toEqual({ who: staging.lines['start']!.who, says: staging.lines['start']!.says })
    // With her line, hers opens it, and only once.
    const channel = new Channel(staging, NO_VOICE, { invented: true, opening: { who: 'lieutenant', says: 'Hers.' } })
    expect(channel.say(['start'])).toEqual({ who: 'lieutenant', says: 'Hers.' })
    expect(channel.say(['start'])).toBeNull()
  })
})

describe('her picture', () => {
  it('is her slot’s where it’s published, and her rank’s drawn figure where it isn’t', async () => {
    const library = libraryOf({ [`foe/${SLOT}`]: { name: 'Stand-in Lieutenant' } })
    const published = (signed: boolean) => (slot: { kind: string; subject?: string }): Art | undefined => (slot.kind === 'foe' && slot.subject === SLOT ? { url: `https://art/${SLOT}.png`, signed } as unknown as Art : undefined)
    const mine = await castFor(library, FIGHT, () => undefined, NO_VOICE, published(true))
    expect(mine('lieutenant').picture).toBe(`https://art/${SLOT}.png`)
    const drawn = await castFor(library, FIGHT, () => undefined, NO_VOICE, published(false))
    expect(drawn('lieutenant').picture).toBeUndefined()
    expect(drawn('lieutenant').cloth).toEqual(mine('lieutenant').cloth)
    expect((await castFor(library, FIGHT, () => undefined, NO_VOICE))('lieutenant')).toMatchObject({ name: 'Stand-in Lieutenant' })
  })
})
