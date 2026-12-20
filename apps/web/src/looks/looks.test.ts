import { cyberBaseActor, cyberBaseSlot, lookFor, parseCyberBaseArt, retiredCyberBaseLook, type CyberBaseArt } from '@cyber/domain'
import { expect, it } from 'vitest'

const sha256 = 'a'.repeat(64)
const file = { path: 'campaign/files/pack.' + sha256 + '.png', sha256, bytes: 83, width: 4, height: 6 }

it('uses exact game bindings, preserves the costume contexts and replaces the retired helmet look', () => {
  const art: CyberBaseArt = { schemaVersion: 1, rankerRevision: 7, actors: [
    { actorId: 'invented-lead', board: 'uma', ranked: 701, edition: 'invented-seat', outfits: { spring: file, 'body-armor': file } },
  ] }
  expect(parseCyberBaseArt(art)).toBe(art)
  expect(cyberBaseActor(art, 'edition', 'invented-seat')?.outfits.spring).toBe(file)
  expect(cyberBaseActor(art, 'ranked', 701)?.outfits['body-armor']).toBe(file)
  expect(cyberBaseActor(art, 'ranked', '701')).toBeUndefined()
  expect(cyberBaseActor(art, 'ranked', 702)).toBeUndefined()
  expect(cyberBaseSlot(lookFor('sealed', 'armor-helmet'))).toBe('body-armor')
  expect(cyberBaseSlot('combat-station')).toBe('pilot')
  expect(retiredCyberBaseLook('helmeted-full-combat-armor')).toBe(true)
  expect([lookFor('bridge'), lookFor('work'), lookFor('world', 'winter'), lookFor('cabin', 'biker')].map(cyberBaseSlot))
    .toEqual(['pilot', 'mechanic-work', 'winter', 'biker'])
  expect(() => parseCyberBaseArt({ ...art, actors: [{ ...art.actors[0], outfits: { 'armor-helmet': file } }] })).toThrow(/outfit pin/)
})
