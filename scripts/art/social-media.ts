import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { campaignReleasePath, editionArchive, parseSocialArt, sameSocialScope, SOCIAL_ART_POINTER,
  type SocialArt, type SocialScope } from '../../packages/domain/src/index'
import { concurrent } from './concurrent'
import { readHostedDerivedMedia } from './derived-media'
import { sha } from './model'
import { immutable } from './publish'
import { image } from './sources'
import { CAMPAIGN_PREFIX, GcsArtStorage, type ArtStorage } from './storage'

type CatalogPin = SocialScope & { path: string; sha256: string; bytes: number }
type SocialIndex = { schemaVersion: 1; catalogs: CatalogPin[] }
const pointer = CAMPAIGN_PREFIX + SOCIAL_ART_POINTER
const hash = /^[a-f0-9]{64}$/
const decode = (bytes: Buffer): unknown => JSON.parse(bytes.toString('utf8'))

function readIndex(bytes: Buffer): SocialIndex {
  const index = decode(bytes) as SocialIndex
  if (index?.schemaVersion !== 1 || !Array.isArray(index.catalogs) || index.catalogs.length > 500 ||
      index.catalogs.some(pin => !pin || !['ranked', 'edition'].includes(pin.lane) || !hash.test(pin.manifestSha256) ||
        !hash.test(pin.sha256) || pin.path !== 'campaign/files/pack.' + pin.sha256 + '.json' || !Number.isSafeInteger(pin.bytes) ||
        pin.bytes < 1 || pin.bytes > 4 * 1024 * 1024)) throw new Error('Invalid selected social media index')
  return index
}

export async function selectSocialArt(storage: ArtStorage, bytes: Buffer, expected: string, stageOnly = false) {
  if (!/^\d+$/.test(expected) || bytes.length > 4 * 1024 * 1024) throw new Error('Expected an exact social-art selector generation')
  const raw = decode(bytes) as SocialArt
  if (!raw || !['ranked', 'edition'].includes(raw.lane)) throw new Error('Expected a Cyberpunk social-art lane')
  const art = parseSocialArt(raw, raw)
  const archivePath = art.lane === 'ranked' ? campaignReleasePath(art.release, 'four-act') : editionArchive(art.release)
  const [archive, previous, derived] = await Promise.all([
    storage.read(CAMPAIGN_PREFIX + archivePath), storage.read(pointer), readHostedDerivedMedia(storage),
  ])
  if (!archive || sha(archive.bytes) !== art.manifestSha256) throw new Error('Social art does not match the exact hosted Story archive')
  if ((previous?.generation ?? '0') !== expected) throw new Error('Social-art selection moved')
  const index = previous ? readIndex(previous.bytes) : { schemaVersion: 1 as const, catalogs: [] }
  const digest = sha(bytes)
  const prior = index.catalogs.find(pin => sameSocialScope(pin, art))
  if (prior && prior.sha256 !== digest) throw new Error('The selected archive already has immutable social media')
  const pins = [ ...art.walk.map(row => row.atlas),
    ...(art.portraits ?? []).flatMap(row => [row.neutral, ...Object.values(row.expressions)]),
    ...(art.splashes ?? []).map(row => row.image) ]
  const retired = new Set([...derived?.retired.portraits ?? [], ...derived?.retired.splashes?.images ?? []].map(row => row.sha256))
  if (pins.some(pin => retired.has(pin.sha256))) throw new Error('Social art contains a retired image')
  await concurrent([...new Map(pins.map(pin => [pin.path, pin])).values()], async pin => {
    const data = await storage.read(CAMPAIGN_PREFIX + pin.path)
    if (!data) throw new Error('Stage and verify each approved media payload first')
    const checked = await image('social-media', data.bytes, { ...pin })
    if (!pin.path.endsWith(checked.extension)) throw new Error('Social image does not match its declared format')
  })
  const path = 'campaign/files/pack.' + digest + '.json'
  await immutable(storage, CAMPAIGN_PREFIX + path, bytes)
  if (!stageOnly && !prior) {
    const current = await storage.read(pointer)
    if ((current?.generation ?? '0') !== expected) throw new Error('Social-art selection moved during staging')
    const next = Buffer.from(JSON.stringify({ ...index, catalogs: [...index.catalogs, { lane: art.lane,
      release: art.release, manifestSha256: art.manifestSha256, path, sha256: digest, bytes: bytes.length }] }))
    await storage.put(pointer, next, expected)
    if (!(await storage.read(pointer))?.bytes.equals(next)) throw new Error('Social-art selector readback differs')
  }
  return { path, sha256: digest, stagedImages: new Set(pins.map(pin => pin.path)).size,
    generation: (await storage.read(pointer))?.generation ?? '0', selected: !stageOnly }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [action, file, generation, ...extra] = process.argv.slice(2)
  if (!['stage', 'select'].includes(action ?? '') || !file || !generation || extra.length) {
    throw new Error('Use stage or select <reviewed-social-art.json> <expected-generation>')
  }
  void readFile(file).then(bytes => selectSocialArt(new GcsArtStorage(), bytes, generation, action === 'stage'))
    .then(value => console.log(JSON.stringify(value)), error => { console.error(error.message); process.exitCode = 1 })
}
