import { describe, expect, it, vi } from 'vitest'
import { parseSocialArt, type SocialArt } from '@cyber/domain'
import { nativeDialogueArt } from './dialogue-art'

vi.mock('./client', () => ({ CONTENT: { pack: vi.fn() } }))

const frame = (digit: string) => ({
  path: 'campaign/files/pack.' + digit.repeat(64) + '.png', sha256: digit.repeat(64), bytes: 12, width: 76, height: 80,
})

const fixture = (lane: SocialArt['lane'], actorId: string): SocialArt => ({
  schemaVersion: 1, lane, release: 'fixture-' + lane, manifestSha256: 'a'.repeat(64), revision: 'fixture-media',
  walkLooks: ['look-a', 'look-b', 'look-c', 'look-d', 'look-e'], walk: [], locations: {},
  portraits: [
    { actorId, outfitId: 'port', neutral: frame('1'), expressions: { smile: frame('2'), worry: frame('3') } },
    { actorId, outfitId: 'ship', neutral: frame('4'), defaultNeutral: true, expressions: {} },
    { actorId: 'crew-other', outfitId: 'port', neutral: frame('5'), expressions: {} },
  ],
})

describe('native campaign full-frame dialogue', () => {
  it.each([['ranked', '9900001'], ['edition', 'crew-seat-a']] as const)('uses the exact %s actor, outfit and Story scope', (lane, actorId) => {
    const scope = fixture(lane, actorId)
    const catalog = parseSocialArt(scope, scope)
    const art = nativeDialogueArt(catalog, [
      { speaker: 9900001, actorId, outfitId: 'port' },
      { speaker: 'unnamed-extra', actorId: 'missing-extra', outfitId: 'port' },
    ], new Set([frame('3').sha256]))
    expect(art.choose(9900001, 'smile').map(choice => choice.frame)).toEqual([frame('2'), frame('1'), frame('4')])
    for (const expression of ['worry', 'absent', 'neutral']) {
      expect(art.choose(9900001, expression).map(choice => choice.frame)).toEqual([frame('1'), frame('4')])
    }
    expect(art.choose('unnamed-extra', 'smile')).toEqual([])
    expect(art.choose(9900002, 'smile')).toEqual([])
    expect(() => parseSocialArt(catalog, { ...scope, manifestSha256: 'b'.repeat(64) })).toThrow(/Invalid/)
  })

  it('rejects ambiguous default Neutrals and inconsistent full frames before selection', () => {
    const scope = fixture('edition', 'crew-seat-a')
    const [port, ship] = scope.portraits!
    expect(() => parseSocialArt({ ...scope, portraits: [{ ...port, defaultNeutral: true }, ship] }, scope)).toThrow(/Invalid/)
    expect(() => parseSocialArt({ ...scope, portraits: [{ ...port, expressions: { smile: { ...frame('2'), width: 77 } } }] }, scope)).toThrow(/Invalid/)
  })
})
