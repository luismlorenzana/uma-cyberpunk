import { createHash } from 'node:crypto'
import { CAMPAIGN_FILE_PATH, CYBER_ARCHIVE_MEDIA_PATH, CYBER_ARCHIVE_MEDIA_POINTER, cyberArchiveMediaPath, editionArchive, editionArchiveRequest,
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
  it('leaves missing campaign images absent and keeps legacy staging paths private', async () => {
    const path = 'campaign/files/pack.' + 'a'.repeat(64) + '.png'
    const coldPath = path.replace('/files/', '/cold-media/')
    const bytes = Buffer.from('invented image')
    const campaign = new Map([[coldPath, bytes], [path, bytes]])
    const edition = Buffer.from('unchanged Edition')
    const source = contentSource({ read: async () => null }, null, undefined,
      { read: async key => campaign.get(key) ?? null }, { read: async key => key === EDITION_POINTER ? edition : null })
    expect(await source.read(path)).toBe(bytes)
    campaign.delete(path)
    expect(await source.read(path)).toBeNull()
    expect(await source.read(EDITION_POINTER)).toBe(edition)
    expect(safePackPath(coldPath, [CAMPAIGN_FILE_PATH])).toBeNull()
    expect(safePackPath('campaign/detached-media.json', [CAMPAIGN_FILE_PATH])).toBeNull()
  })
  it('serves a mutable exact archive media scope through the private campaign source', async () => {
    const pin = cyberArchiveMediaPath('a'.repeat(64))
    const bytes = Buffer.from('invented archive scope')
    const source = contentSource({ read: async () => null }, null, undefined,
      { read: async key => key === pin ? bytes : null })
    expect(safePackPath(pin, [CYBER_ARCHIVE_MEDIA_PATH])).toEqual({ path: pin, immutable: true })
    expect(safePackPath(CYBER_ARCHIVE_MEDIA_POINTER, [CYBER_ARCHIVE_MEDIA_POINTER])).toEqual({ path: CYBER_ARCHIVE_MEDIA_POINTER, immutable: false })
    expect(safePackPath('campaign/media/invented/selection.json', [CYBER_ARCHIVE_MEDIA_PATH])).toBeNull()
    expect(await source.read(pin)).toBe(bytes)
  })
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
