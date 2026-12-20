import { createHash } from 'node:crypto'
import { CAMPAIGN_DETACHED_MEDIA, CAMPAIGN_FILE_PATH, coldCampaignImagePath, editionArchive, editionArchiveRequest,
  EDITION_ARCHIVE_REQUEST, EDITION_POINTER } from '@cyber/domain'
import { safePackPath } from '@luismlorenzana/uma-server/content'
import { describe, expect, it } from 'vitest'
import { contentSource, LOOKS_ALLOW, STORY_ALLOW, storyPackModule } from './story-pack'

describe('the story pack route', () => {
  it('serves the index and hash-named story files only', () => {
    expect(safePackPath('story.json', STORY_ALLOW)).toMatchObject({ path: 'story.json', immutable: false })
    expect(safePackPath('story/chapters-w1-ch1.0123abcd.json', STORY_ALLOW)).toMatchObject({ immutable: true })
    expect(safePackPath('../casting.json', STORY_ALLOW)).toBeNull()
    expect(safePackPath('story/casting.json', STORY_ALLOW)).toBeNull()
    expect(safePackPath('traveler-keys/index.json', STORY_ALLOW)).toBeNull()
  })
  it('reads the folder locally and a bucket only when one is named', () => {
    expect(storyPackModule({}, '/repo/apps/api')).toBeDefined()
    expect(storyPackModule({ STORY_BUCKET: '' }, '/repo/apps/api')).toBeDefined()
  })
  it('serves the universe looks: the index and hash-named images only', () => {
    expect(safePackPath('looks/index.json', LOOKS_ALLOW)).toMatchObject({ path: 'looks/index.json', immutable: false })
    expect(safePackPath('looks/images/uma-armor-helmet.0123456789abcdef.png', LOOKS_ALLOW)).toMatchObject({ immutable: true })
    expect(safePackPath('looks/images/uma-armor.0123abcd.png', LOOKS_ALLOW)).toBeNull()
    expect(safePackPath('looks/../story.json', LOOKS_ALLOW)).toBeNull()
    expect(safePackPath('looks/manifest.json', LOOKS_ALLOW)).toBeNull()
  })
  it('resolves an immutable preview URL to the original pinned edition release', async () => {
    const release = 'frame-fixture'
    const request = editionArchiveRequest(release, createHash('sha256').update(release).digest('hex'))
    const bytes = new Uint8Array([1])
    const edition = { read: async (path: string) => path === editionArchive(release) ? bytes : null }
    const story = { read: async () => null }
    const source = contentSource(story, null, undefined, null, edition)
    expect(safePackPath(request, [EDITION_ARCHIVE_REQUEST])).toEqual({ path: request, immutable: true })
    expect(safePackPath(editionArchive(release), [EDITION_ARCHIVE_REQUEST])).toBeNull()
    expect(await source.read(request)).toBe(bytes)
    expect(await source.read(editionArchiveRequest(release, '0'.repeat(64)))).toBeNull()
    expect(await contentSource(story, null).read(request)).toBeNull()
  })
  it.each(['campaign/releases/four-act/invented-cold.json', 'campaign/releases/invented-preview.json'])(
    'recovers an absent campaign image from the exact cold archive binding %s', async archive => {
      const bytes = Buffer.from('invented retired look')
      const sha256 = createHash('sha256').update(bytes).digest('hex')
      const path = 'campaign/files/pack.' + sha256 + '.png'
      const asset = { id: 'invented-helmet', path, sha256, bytes: bytes.length }
      const release = archive.split('/').at(-1)!.slice(0, -5)
      const prior = Buffer.from(JSON.stringify({ schemaVersion: 1, release, assets: [asset] }))
      const scope = Buffer.from(JSON.stringify({ schemaVersion: 1, kind: 'retired-helmet-only',
        files: [{ ...asset, asset: asset.id, archive: { path: archive, sha256: createHash('sha256').update(prior).digest('hex') } }] }))
      const coldPath = coldCampaignImagePath(path)!
      const campaign = new Map([[CAMPAIGN_DETACHED_MEDIA, scope], [archive, prior], [coldPath, bytes], [path, bytes]])
      const edition = Buffer.from('unchanged Edition')
      const read = contentSource({ read: async () => null }, null, undefined,
        { read: async key => campaign.get(key) ?? null }, { read: async key => key === EDITION_POINTER ? edition : null })
      expect(await read.read(path)).toBe(bytes)
      campaign.delete(path)
      expect(await read.read(path)).toBe(bytes)
      expect(await read.read(EDITION_POINTER)).toBe(edition)
      expect(safePackPath(coldPath, [CAMPAIGN_FILE_PATH])).toBeNull()
      expect(safePackPath(CAMPAIGN_DETACHED_MEDIA, [CAMPAIGN_FILE_PATH])).toBeNull()
      campaign.set(coldPath, Buffer.from('different source'))
      expect(await read.read(path)).toBeNull()
      campaign.set(coldPath, bytes)
      campaign.delete(archive)
      expect(await read.read(path)).toBeNull()
      expect(await read.read('campaign/files/pack.' + '0'.repeat(64) + '.png')).toBeNull()
    },
  )
  it('sends looks/ to the looks under their prefix and everything else to the story', async () => {
    const seen: string[] = []
    const src = (tag: string) => ({ read: async (p: string) => { seen.push(`${tag}:${p}`); return new Uint8Array([1]) } })
    const source = contentSource(src('story'), src('looks'), 'art/universes/cyberpunk/')
    await source.read('story.json')
    await source.read('looks/index.json')
    expect(seen).toEqual(['story:story.json', 'looks:art/universes/cyberpunk/index.json'])
    expect(await contentSource(src('story'), null).read('looks/index.json')).toBeNull()
  })
})
