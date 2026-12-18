import { createHash } from 'node:crypto'
import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { readEditionPresentation } from '../../../../scripts/story/edition-presentation'
import type { EditionCatalog } from './edition'
import type { StoryPack } from './types'

it('binds only approved, byte-pinned appearances and actual scene steps for the current book', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'edition-art-'))
  const image = join(dir, 'one.png')
  const file = join(dir, 'presentation.json')
  try {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZ0AAAAASUVORK5CYII=', 'base64')
    const sha256 = createHash('sha256').update(png).digest('hex')
    await writeFile(image, png)
    const pin = '1'.repeat(64)
    const source = {
      schemaVersion: 1, storyRevision: pin,
      assets: [{ id: 'picture', image: 'one.png', sha256, width: 1, height: 1, approval: { status: 'approved', sha256 } }],
      backgrounds: [{ world: 'planet', place: 'port', asset: 'picture' }],
      scenes: [{ chapter: 'one', scene: 'call', cuts: [{ step: 'steps[0]', timing: 'after', asset: 'picture', portraits: 'hide' }] }],
      portraits: [{ speaker: 'actor', outfit: 'street', neutral: 'picture',
        expressions: [{ emote: 'smile', asset: 'picture', at: { x: 0, y: 0 } }] }],
      bridge: [{ sortie: 'bridge', cue: 'secured', asset: 'picture' }],
    }
    const story = {
      chapters: { one: { id: 'one', scenes: [{ id: 'call', cast: [{ minor: 'actor' }], steps: [{ kind: 'narrate', text: 'Fixture.' }] }], debrief: { steps: [] } } },
      worlds: { planet: { locations: [{ id: 'port' }] } },
    } as unknown as StoryPack
    const catalog = { parties: [], sorties: { bridge: {} } } as unknown as EditionCatalog
    await writeFile(file, JSON.stringify(source))
    const result = readEditionPresentation(file, pin, story, catalog)
    expect(result.assets).toHaveLength(1)
    expect(result.presentation.scenes['one/call']?.cuts?.[0]).toMatchObject({ step: 'steps[0]', timing: 'after', image: { sha256 }, portraits: 'hide' })
    expect(result.presentation.portraits.actor?.street?.expressions[0]?.at).toEqual({ x: 0, y: 0 })
    expect(result.presentation.bridge.bridge?.secured?.sha256).toBe(sha256)
    expect(() => readEditionPresentation(file, '2'.repeat(64), story, catalog)).toThrow(/current Story revision/)
    source.scenes[0]!.cuts[0]!.step = 'steps[2]'
    await writeFile(file, JSON.stringify(source))
    expect(() => readEditionPresentation(file, pin, story, catalog)).toThrow(/invalid or duplicate cut/)
    source.scenes[0]!.cuts[0]!.step = 'steps[0]'
    source.assets[0]!.approval.status = 'draft'
    await writeFile(file, JSON.stringify(source))
    expect(() => readEditionPresentation(file, pin, story, catalog)).toThrow(/approval does not pin/)
  } finally {
    await Promise.all([rm(file, { force: true }), rm(image, { force: true })])
    await rmdir(dir)
  }
})


it('pins personal night and supplemental art to the accepted relationship register', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'edition-relationship-art-'))
  const file = join(dir, 'presentation.json')
  try {
    const storyRevision = '1'.repeat(64)
    const relationshipRevision = '2'.repeat(64)
    const ids = ['ne-personal-night', 'ne-social-fixture-talk']
    const cue = { step: 'steps[0]', timing: 'after', portraits: 'show' }
    const scenes = ids.map(chapter => ({ chapter, scene: 'berth', cuts: [cue] }))
    const story = { chapters: Object.fromEntries(ids.map(id => [id, {
      id, scenes: [{ id: 'berth', cast: [], steps: [{ kind: 'narrate', text: 'Fixture.' }] }], debrief: { steps: [] },
    }])), worlds: {} } as unknown as StoryPack
    const catalog = { parties: [], chapters: [{ id: ids[0], kind: 'night' }] } as unknown as EditionCatalog
    const source = { schemaVersion: 1, storyRevision, assets: [], scenes }
    for (const scene of scenes) {
      await writeFile(file, JSON.stringify({ ...source, scenes: [scene] }))
      expect(() => readEditionPresentation(file, storyRevision, story, catalog, relationshipRevision)).toThrow(/approved relationship register/)
    }
    await writeFile(file, JSON.stringify({ ...source, relationshipRevision }))
    const bound = readEditionPresentation(file, storyRevision, story, catalog, relationshipRevision)
    expect(Object.keys(bound.presentation.scenes)).toHaveLength(2)
    expect(bound.presentation.scenes['ne-personal-night/berth']?.cuts?.[0]).toMatchObject(cue)
    await writeFile(file, JSON.stringify({ ...source, scenes: [scenes[0]] }))
    expect(readEditionPresentation(file, storyRevision, story, catalog).presentation.scenes['ne-personal-night/berth']).toBeDefined()
  } finally { await rm(file, { force: true }); await rmdir(dir) }
})
