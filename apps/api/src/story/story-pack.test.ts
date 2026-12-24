import { createHash } from 'node:crypto'
import { CAMPAIGN_ARCHIVE_REQUEST, CAMPAIGN_FILE_PATH, campaignArchiveRequest, campaignReleasePath, CYBER_ARCHIVE_MEDIA_PATH, CYBER_ARCHIVE_MEDIA_POINTER, CYBER_SOURCE_RETIREMENT, cyberArchiveMediaPath, editionArchive, editionArchiveRequest,
  EDITION_ARCHIVE_REQUEST, EDITION_ART_PATH, EDITION_POINTER } from '@cyber/domain'
import { safePackPath } from '@luismlorenzana/uma-server/content'
import { describe, expect, it } from 'vitest'
import { CONTENT_ALLOW, contentSource, LOOKS_ALLOW, STORY_ALLOW, storyPackModule } from './story-pack'

describe('the story pack route', () => {
  it('serves the index and hash-named story files only', () => {
    expect(safePackPath('story.json', STORY_ALLOW)).toMatchObject({ path: 'story.json', immutable: false })
    expect(safePackPath('story/chapters-w1-ch1.0123abcd.json', STORY_ALLOW)).toMatchObject({ immutable: true })
    expect(safePackPath('../casting.json', STORY_ALLOW)).toBeNull()
    expect(safePackPath('story/casting.json', STORY_ALLOW)).toBeNull()
    expect(safePackPath('traveler-keys/index.json', STORY_ALLOW)).toBeNull()
  })
  it('keeps the retired four-act pack paths outside the active content allowlist', () => {
    expect(safePackPath('story.json', CONTENT_ALLOW)).toBeNull()
    expect(safePackPath('story/chapters-w1-ch1.0123abcd.json', CONTENT_ALLOW)).toBeNull()
  })
  it('builds the content module without a legacy story pack', () => {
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
  it('allows the approved checksum-only edition art path', () => {
    const digest = 'a'.repeat(64)
    const path = 'edition/art/' + digest + '.png'
    expect(safePackPath(path, [EDITION_ART_PATH])).toEqual({ path, immutable: true })
    expect(safePackPath('edition/art/' + digest.slice(0, -1) + '.png', [EDITION_ART_PATH])).toBeNull()
    expect(safePackPath('art-private/' + digest + '.png', [EDITION_ART_PATH])).toBeNull()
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
  it('opens the exact retained book while isolating Ranked, Pilot and Preview namespaces', async () => {
    const release = 'frame-fixture'
    const digest = createHash('sha256').update(release).digest('hex')
    const seen: string[] = []
    const campaign = { read: async (key: string) => { seen.push(key); return new Uint8Array([1]) } }
    const source = contentSource({ read: async () => null }, null, undefined, campaign)
    for (const identity of ['four-act', 'pilot', 'current'] as const) {
      const path = campaignArchiveRequest(release, digest, identity)
      expect(safePackPath(path, [CAMPAIGN_ARCHIVE_REQUEST])).toEqual({ path, immutable: true })
      expect(await source.read(path)).toEqual(new Uint8Array([1]))
      expect(seen.at(-1)).toBe(campaignReleasePath(release, identity))
    }
    expect(await source.read(campaignArchiveRequest(release, 'a'.repeat(64), 'four-act'))).toBeNull()
    expect(safePackPath(campaignReleasePath(release, 'four-act'), [CAMPAIGN_ARCHIVE_REQUEST])).toBeNull()
    expect(seen).toHaveLength(3)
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
  it('omits an exact retired legacy look and keeps the usual missing-art fallback', async () => {
    const sha256 = 'a'.repeat(64)
    const retired = { id: 'old-look', path: 'images/old-look.' + sha256.slice(0, 16) + '.png', sha256, bytes: 12 }
    const current = { id: 'current-look', path: 'images/current-look.' + 'b'.repeat(16) + '.png', sha256: 'b'.repeat(64), bytes: 12 }
    const files = new Map([
      ['art/universes/cyberpunk/index.json', Buffer.from(JSON.stringify({ looks: [retired, current] }))],
      ['art/universes/cyberpunk/' + current.path, Buffer.from('current bytes')],
    ])
    const read = async (path: string) => {
      expect(path).not.toBe('art/universes/cyberpunk/' + retired.path)
      return files.get(path) ?? null
    }
    const selected = Buffer.from(JSON.stringify({ schemaVersion: 1, sources: [{ ...retired, path: 'art/universes/cyberpunk/' + retired.path }] }))
    const source = contentSource({ read: async () => null }, { read }, undefined,
      { read: async path => path === CYBER_SOURCE_RETIREMENT ? selected : null })
    const raw = await source.read('looks/index.json')
    expect(JSON.parse(Buffer.from(raw!).toString('utf8')).looks).toEqual([current])
    expect(await source.read('looks/' + retired.path)).toBeNull()
    expect(await source.read('looks/' + current.path)).toEqual(Buffer.from('current bytes'))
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
