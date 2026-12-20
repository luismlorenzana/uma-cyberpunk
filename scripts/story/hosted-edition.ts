import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { editionArchive, EDITION_POINTER, parseEditionRelease, type EditionRelease } from '../../packages/domain/src/story/edition'
import { editionDigest } from './edition-source'
import { concurrent } from '../art/concurrent'
import { readHostedArchiveMedia } from '../art/archive-media'
import { readHostedSplashRetirement } from '../art/derived-media'
import { immutable, verify } from '../art/publish'
import { CAMPAIGN_PREFIX, GcsArtStorage, type ArtStorage } from '../art/storage'

const object = (path: string) => CAMPAIGN_PREFIX + path
const pointer = object(EDITION_POINTER)
const references = (manifest: EditionRelease) => [...manifest.pages, ...(manifest.art ?? [])]

function playableManifest(bytes: Buffer, release: string) {
  const manifest = parseEditionRelease(JSON.parse(bytes.toString('utf8')))
  if (manifest.release !== release || manifest.frame) throw new Error('Expected a playable edition archive with the requested release ID')
  return manifest
}

export async function verifyLocalEdition(root: string, release: string) {
  const bytes = await readFile(resolve(root, editionArchive(release)))
  const manifest = playableManifest(bytes, release)
  const refs = references(manifest)
  await concurrent(refs, async ref => verify(ref, await readFile(resolve(root, ref.path))))
  const prior = manifest.continuity?.prior
  if (prior) {
    const priorBytes = await readFile(resolve(root, editionArchive(prior.release)))
    if (editionDigest(priorBytes) !== prior.sha256) throw new Error('The verified predecessor archive has changed')
    const predecessor = playableManifest(priorBytes, prior.release)
    await concurrent(references(predecessor), async ref => verify(ref, await readFile(resolve(root, ref.path))))
  }
  return { release, manifestSha256: editionDigest(bytes), payloads: refs.length, bytes: refs.reduce((sum, ref) => sum + ref.bytes, 0) }
}

type EditionReader = Pick<ArtStorage, 'read'>

async function verifyHostedPayloads(hosted: EditionReader, manifest: EditionRelease, sha256: string, documents?: Record<string, unknown>) {
  const migrated = await readHostedArchiveMedia(hosted, editionArchive(manifest.release), sha256, manifest)
  const pages = new Set(manifest.pages.map(ref => ref.path))
  await concurrent(references(manifest).filter(file => !migrated?.has(file.path)), async ref => {
    const remote = await hosted.read(object(ref.path))
    if (!remote) throw new Error(`Missing hosted edition payload ${ref.path}`)
    verify(ref, remote.bytes)
    if (!documents || !pages.has(ref.path)) return
    const page: unknown = JSON.parse(remote.bytes.toString('utf8'))
    if (!page || typeof page !== 'object' || Array.isArray(page)) throw new Error('Edition page is unreadable')
    for (const [key, value] of Object.entries(page)) {
      if (Object.hasOwn(documents, key)) throw new Error('Duplicate edition document: ' + key)
      documents[key] = value
    }
  })
}

async function readHostedArchive(hosted: EditionReader, release: string, expectedSha256?: string) {
  const exact = await hosted.read(object(editionArchive(release)))
  if (!exact) throw new Error('Stage the playable edition before verifying its hosted archive')
  const manifest = playableManifest(exact.bytes, release)
  const manifestSha256 = editionDigest(exact.bytes)
  if (expectedSha256 !== undefined && manifestSha256 !== expectedSha256) throw new Error('Edition archive hash differs from the candidate receipt')
  return { manifest, manifestSha256 }
}

export async function readVerifiedEditionDocuments(hosted: EditionReader, release: string, expectedSha256: string) {
  const { manifest, manifestSha256 } = await readHostedArchive(hosted, release, expectedSha256)
  const documents: Record<string, unknown> = Object.create(null)
  await verifyHostedPayloads(hosted, manifest, manifestSha256, documents)
  return { manifest, documents }
}

async function verifyHostedPrior(hosted: ArtStorage, manifest: EditionRelease) {
  const prior = manifest.continuity?.prior
  if (!prior) return
  const archived = await hosted.read(object(editionArchive(prior.release)))
  if (!archived || editionDigest(archived.bytes) !== prior.sha256) throw new Error('The verified predecessor archive is missing or has changed')
  await verifyHostedPayloads(hosted, playableManifest(archived.bytes, prior.release), prior.sha256)
}

export async function readHostedEditionSelection(hosted: EditionReader) {
  const current = await hosted.read(pointer)
  return current ? { release: parseEditionRelease(JSON.parse(current.bytes.toString('utf8'))).release,
    manifestSha256: editionDigest(current.bytes), generation: current.generation }
    : { release: null, manifestSha256: null, generation: '0' }
}

export async function stageHostedEdition(root: string, hosted: ArtStorage, release: string) {
  const archive = editionArchive(release)
  const bytes = await readFile(resolve(root, archive))
  const manifest = playableManifest(bytes, release)
  const migrated = await readHostedArchiveMedia(hosted, archive, editionDigest(bytes), manifest)
  const refs = references(manifest).filter(file => !migrated?.has(file.path))
  const retirement = await readHostedSplashRetirement(hosted)
  if (refs.some(ref => retirement.images.has(ref.sha256))) throw new Error('Edition staging cannot republish retired splash media')
  await retirement.check()
  const previous = await hosted.read(object(archive))
  if (previous && !previous.bytes.equals(bytes)) throw new Error('Hosted edition release ID is already pinned to different bytes')
  await concurrent(refs, async ref => {
    const local = await readFile(resolve(root, ref.path))
    verify(ref, local)
    const key = object(ref.path)
    const remote = await hosted.read(key)
    if (remote) verify(ref, remote.bytes)
    else await immutable(hosted, key, local)
  })
  await verifyHostedPrior(hosted, manifest)
  await retirement.check()
  await immutable(hosted, object(archive), bytes)
  return { release, manifestSha256: editionDigest(bytes), payloads: refs.length, selected: false }
}

export async function verifyHostedEdition(hosted: ArtStorage, release: string, expectedSha256?: string) {
  const { manifest, manifestSha256 } = await readHostedArchive(hosted, release, expectedSha256)
  await verifyHostedPayloads(hosted, manifest, manifestSha256)
  await verifyHostedPrior(hosted, manifest)
  return { release, manifestSha256, payloads: references(manifest).length }
}

export async function selectHostedEdition(hosted: ArtStorage, release: string, expectedCurrent: string | null, expectedGeneration?: string) {
  const exact = await hosted.read(object(editionArchive(release)))
  if (!exact) throw new Error('Stage the playable edition before selecting it')
  const manifest = playableManifest(exact.bytes, release)
  const previous = await hosted.read(pointer)
  const prior = previous && parseEditionRelease(JSON.parse(previous.bytes.toString('utf8')))
  const current = prior?.release ?? null
  const generation = previous?.generation ?? '0'
  if (current !== release && current !== expectedCurrent) throw new Error('Edition selection changed to ' + (current ?? 'empty'))
  if (expectedGeneration !== undefined && generation !== expectedGeneration) throw new Error('Edition selection generation changed')
  const manifestSha256 = editionDigest(exact.bytes)
  await verifyHostedPayloads(hosted, manifest, manifestSha256)
  await verifyHostedPrior(hosted, manifest)
  if (previous?.bytes.equals(exact.bytes)) return { release, manifestSha256, previous: current, selected: false, generation }
  if (current === release) throw new Error('The selected edition disagrees with its immutable archive')

  if (manifest.continuity || prior?.continuity) {
    if (expectedGeneration === undefined) throw new Error('A versioned selection requires the recorded pointer generation')
    const predecessor = manifest.continuity?.prior
    const rollback = prior?.continuity?.prior
    const compatible = previous && predecessor?.release === current && predecessor.sha256 === editionDigest(previous.bytes)
    const reverting = rollback?.release === release && rollback.sha256 === manifestSha256
    if (!compatible && !reverting) throw new Error('Selection does not match the verified predecessor or rollback archive')
  }
  await hosted.put(pointer, exact.bytes, generation)
  const readback = await hosted.read(pointer)
  if (!readback?.bytes.equals(exact.bytes)) throw new Error('Edition pointer readback failed')
  return { release, manifestSha256, previous: current, selected: true, generation: readback.generation }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [action, release, value, generation, ...extra] = process.argv.slice(2)
  const run = async () => {
    const hosted = new GcsArtStorage()
    if (action === 'selection' && !release) return readHostedEditionSelection(hosted)
    if (release && !extra.length) {
      if (action === 'verify-local' && value && !generation) return verifyLocalEdition(resolve(value), release)
      if (action === 'stage' && value && !generation) return stageHostedEdition(resolve(value), hosted, release)
      if (action === 'verify' && !generation) return verifyHostedEdition(hosted, release, value)
      if (action === 'select' && value) return selectHostedEdition(hosted, release, value === 'empty' ? null : value, generation)
    }
    throw new Error('Use verify-local <release> <local-root>, stage <release> <local-root>, verify <release> [sha256], selection, or select <release> <expected-current|empty> [generation]')
  }
  void run().then(result => console.log(JSON.stringify(result)), (error: Error) => { console.error(error.message); process.exitCode = 1 })
}
