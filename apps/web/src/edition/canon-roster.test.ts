import { describe, expect, it } from 'vitest'
import { readEditionRoster } from './canon-roster'

const id = 'soul-00000000-0000-4000-8000-000000000001'
const soul = { id, displayName: 'Ada Vale', keywords: ['curious', 'patient'] }
const pack = { schemaVersion: 1, souls: [soul], editions: { test: { release: 'edition-a' } } }

describe('canon roster for an installed edition', () => {
  it('uses canon identities at the supplied positions without changing the original release rows', () => {
    const original = [{ id: 'saved-actor', name: 'Old Name', art: 'art.png' }]
    const roster = readEditionRoster(pack, 'test', 'edition-a')!
    const existing = original.map((row, index) => ({ ...row, canon: roster.locate([id], 1)?.[index] }))
    expect(existing).toEqual([{ ...original[0], canon: soul }])
    expect(original[0]).toEqual({ id: 'saved-actor', name: 'Old Name', art: 'art.png' })
    expect(roster.locate([null, id], 2)).toEqual([undefined, soul])
  })

  it('refuses stale releases, missing positions, unknown IDs and duplicate seats', () => {
    expect(readEditionRoster(pack, 'test', 'edition-b')).toBeUndefined()
    const roster = readEditionRoster(pack, 'test', 'edition-a')!
    expect(roster.locate([], 1)).toBeUndefined()
    expect(roster.locate(['bad'], 1)).toBeUndefined()
    expect(roster.locate([id, id], 2)).toBeUndefined()
  })
})
