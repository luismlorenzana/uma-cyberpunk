// The private content route (CY9, as uma-farm's F56): uma-server's `PrivatePackModule` at `/api/content/…`, where uma-kit's
// content client reads private packs, behind the owner guard. It serves an allowlist only, from two places:
// - **the story:** the index `story.json`, revalidated on every read, and the release's hash-named files, cached for good.
//   Locally `STORY_DIR` (the ignored `content/story-release/` that `pnpm story:pack` writes); the private bucket
//   `STORY_BUCKET` is Phase 4's. With neither (production now), its paths answer 404 and the game plays the stand-in.
// - **the looks** (D25, LK10): the Cyberpunk universe's approved looks in Uma Character Art, at `looks/index.json` and
//   `looks/images/<id>.<hash16>.png`. In production `LOOKS_BUCKET` (uma-platform's content bucket, read-only and only
//   `LOOKS_PREFIX`, `art/universes/cyberpunk/`); locally `LOOKS_DIR` (the ignored `content/looks/cyberpunk/`, a mirror).
//   With neither, 404s, and the game shows master data's busts.
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { BucketFileSource, DirectoryFileSource, fileSource, PrivatePackModule, type FileSource, type PackAllow } from '@luismlorenzana/uma-server/content'
import type { DynamicModule } from '@nestjs/common'
import { CYBER_ARCHIVE_MEDIA_PATH, CYBER_ARCHIVE_MEDIA_POINTER, CYBER_BASE_POINTER, CYBER_DERIVED_MEDIA_POINTER, CYBER_SOURCE_RETIREMENT, SOCIAL_ART_POINTER, omitRetiredCyberSourceRows, parseCyberSourceRetirement, CAMPAIGN_ARCHIVE_REQUEST, campaignReleasePath, CAMPAIGN_FILE_PATH, CAMPAIGN_PREVIEW_INDEX, editionArchive, EDITION_ARCHIVE_REQUEST, EDITION_ART_PATH, EDITION_PAYLOAD, EDITION_POINTER, FOUR_ACT_PREVIEW_INDEX, PILOT_PREVIEW_INDEX } from '@cyber/domain'

/** `story.json`, and `story/<name>.<hash8>.json` (`scripts/story/pack.ts`'s names). */
export const STORY_ALLOW: PackAllow = ['story.json', /story\/[a-z0-9]+(-[a-z0-9]+)*\.[a-f0-9]{8}\.json/]
/** The universe's index, and its images as `pnpm art:push` names them: `<character>-<look>.<hash16>.png`. */
export const LOOKS_ALLOW: PackAllow = ['looks/index.json', /looks\/images\/[a-z0-9]+(-[a-z0-9]+)*\.[a-f0-9]{16}\.png/]
export const LOOKS_PREFIX = 'art/universes/cyberpunk/'

/** One source for the route: `looks/…` from the looks' bucket folder or local mirror, everything else from the story's. */
export function contentSource(story: FileSource, looks: FileSource | null, prefix = LOOKS_PREFIX, campaign: FileSource | null = null, edition: FileSource | null = null): FileSource {
  return {
    read: (path) => {
      if (path.startsWith('edition/')) {
        if (!edition) return Promise.resolve(null)
        const archive = EDITION_ARCHIVE_REQUEST.exec(path)
        if (!archive) return edition.read(path)
        const release = archive[1]!
        const digest = archive[2]!
        // The shared route requires hash-shaped names for immutable files. The packer never overwrites this release ID.
        return createHash('sha256').update(release).digest('hex') === digest
          ? edition.read(editionArchive(release)) : Promise.resolve(null)
      }
      if (path.startsWith('campaign/')) {
        if (!campaign) return Promise.resolve(null)
        const archive = CAMPAIGN_ARCHIVE_REQUEST.exec(path)
        if (!archive) return campaign.read(path)
        const [, namespace, release, digest] = archive
        if (createHash('sha256').update(release!).digest('hex') !== digest) return Promise.resolve(null)
        return campaign.read(campaignReleasePath(release!, namespace === 'four-act' || namespace === 'pilot' ? namespace : 'current'))
      }
      if (!path.startsWith('looks/')) return story.read(path)
      if (!looks) return Promise.resolve(null)
      const key = prefix + path.slice('looks/'.length)
      if (!campaign || prefix !== LOOKS_PREFIX) return looks.read(key)
      return campaign.read(CYBER_SOURCE_RETIREMENT).then(async raw => {
        if (!raw) return looks.read(key)
        const sources = parseCyberSourceRetirement(JSON.parse(Buffer.from(raw).toString('utf8')))
        if (sources.has(key)) return null // Existing clients continue with their usual master-data bust.
        const bytes = await looks.read(key)
        if (!bytes || path !== 'looks/index.json') return bytes
        const index = JSON.parse(Buffer.from(bytes).toString('utf8')) as Record<string, unknown>
        return Buffer.from(JSON.stringify(omitRetiredCyberSourceRows(index, prefix, sources)))
      })
    },
  }
}

export function storyPackModule(env: Record<string, string | undefined> = process.env, cwd = process.cwd()): DynamicModule {
  const story = fileSource({ bucket: env.STORY_BUCKET || undefined, dir: resolve(cwd, env.STORY_DIR || '../../content/story-release') }, (dir) => new DirectoryFileSource(dir))
  // The local mirror keeps the bucket's layout under the prefix, so both read the same relative paths.
  const looks = env.LOOKS_BUCKET ? new BucketFileSource(env.LOOKS_BUCKET) : new DirectoryFileSource(resolve(cwd, env.LOOKS_DIR || '../../content/looks'))
  const campaignBucket = env.CAMPAIGN_PACK_BUCKET
  const campaignPrefix = env.CAMPAIGN_PACK_PREFIX?.replace(/^\/+|\/+$/g, '')
  const campaign = campaignBucket ? new BucketFileSource(campaignBucket) : new DirectoryFileSource(resolve(cwd, env.CAMPAIGN_PACK_DIR || '../../content/campaign-release'))
  const fallbackCampaign: FileSource = campaignBucket && campaignPrefix ? { read: (path) => campaign.read(`${campaignPrefix}/${path}`) } : campaign
  const editionPrefix = env.CYBER_EDITION_PACK_PREFIX?.replace(/^\/+|\/+$/g, '')
  const editionBucket = env.CYBER_EDITION_PACK_BUCKET ? new BucketFileSource(env.CYBER_EDITION_PACK_BUCKET) : null
  const archive = resolve(cwd, env.UMA_PLATFORM_GAME_RELEASES ??
    '../../../uma-platform/content/authoring/ranker/game-releases', 'uma-cyberpunk')
  const localMedia = !campaignBucket && !env.CAMPAIGN_PACK_DIR && env.NODE_ENV !== 'production' && existsSync(resolve(archive, CYBER_BASE_POINTER))
    ? new DirectoryFileSource(archive) : null
  const campaignSource: FileSource = localMedia
    ? { read: async path => (await localMedia.read(path)) ?? fallbackCampaign.read(path) } : fallbackCampaign
  const editionDir = env.CYBER_EDITION_PACK_DIR ??
    (env.NODE_ENV !== 'production' && existsSync(resolve(archive, EDITION_POINTER)) ? archive : undefined)
  const edition: FileSource | null = editionBucket && editionPrefix ? { read: path => editionBucket.read(`${editionPrefix}/${path}`) }
    : editionBucket ?? (editionDir ? new DirectoryFileSource(resolve(cwd, editionDir)) : null)
  return PrivatePackModule.forRoot({
    route: 'content',
    allow: [...STORY_ALLOW, ...LOOKS_ALLOW, CAMPAIGN_PREVIEW_INDEX, PILOT_PREVIEW_INDEX, FOUR_ACT_PREVIEW_INDEX, CAMPAIGN_ARCHIVE_REQUEST, CAMPAIGN_FILE_PATH, CYBER_BASE_POINTER, CYBER_ARCHIVE_MEDIA_POINTER, CYBER_ARCHIVE_MEDIA_PATH, CYBER_DERIVED_MEDIA_POINTER, SOCIAL_ART_POINTER,
      ...(edition ? [EDITION_POINTER, EDITION_ARCHIVE_REQUEST, EDITION_PAYLOAD, EDITION_ART_PATH, 'edition/canon-roster-v2.json'] : [])],
    source: contentSource(story, looks, env.LOOKS_PREFIX || LOOKS_PREFIX, campaignSource, edition),
  })
}
