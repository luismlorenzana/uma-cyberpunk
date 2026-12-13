import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { editionArchive, EDITION_POINTER, parseEditionRelease, type EditionRelease } from '../../packages/domain/src/story/edition'
import { concurrent } from '../art/concurrent'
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
  return { release, payloads: refs.length, bytes: refs.reduce((sum, ref) => sum + ref.bytes, 0) }
}

async function verifyHostedPayloads(hosted: ArtStorage, manifest: EditionRelease) {
  await concurrent(references(manifest), async ref => {
    const remote = await hosted.read(object(ref.path))
    if (!remote) throw new Error(`Missing hosted edition payload ${ref.path}`)
    verify(ref, remote.bytes)
  })
}

export async function stageHostedEdition(root: string, hosted: ArtStorage, release: string) {
  const archive = editionArchive(release)
  const bytes = await readFile(resolve(root, archive))
  const manifest = playableManifest(bytes, release)
  const refs = references(manifest)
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
  await immutable(hosted, object(archive), bytes)
  return { release, payloads: refs.length, selected: false }
}

export async function verifyHostedEdition(hosted: ArtStorage, release: string) {
  const exact = await hosted.read(object(editionArchive(release)))
  if (!exact) throw new Error('Stage the playable edition before verifying its hosted archive')
  const manifest = playableManifest(exact.bytes, release)
  await verifyHostedPayloads(hosted, manifest)
  return { release, payloads: references(manifest).length }
}

export async function selectHostedEdition(hosted: ArtStorage, release: string, expectedCurrent: string | null) {
  const exact = await hosted.read(object(editionArchive(release)))
  if (!exact) throw new Error('Stage the playable edition before selecting it')
  const manifest = playableManifest(exact.bytes, release)
  const previous = await hosted.read(pointer)
  const current = previous ? parseEditionRelease(JSON.parse(previous.bytes.toString('utf8'))).release : null
  if (current !== release && current !== expectedCurrent) throw new Error(`Edition selection changed to ${current ?? 'empty'}`)
  await verifyHostedPayloads(hosted, manifest)
  if (previous?.bytes.equals(exact.bytes)) return { release, previous: current, selected: false }
  if (current === release) throw new Error('The selected edition disagrees with its immutable archive')
  await hosted.put(pointer, exact.bytes, previous?.generation ?? '0')
  const readback = await hosted.read(pointer)
  if (!readback?.bytes.equals(exact.bytes)) throw new Error('Edition pointer readback failed')
  return { release, previous: current, selected: true }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [action, release, value, ...extra] = process.argv.slice(2)
  const run = async () => {
    const hosted = new GcsArtStorage()
    if (release && !extra.length) {
      if (action === 'verify-local' && value) return verifyLocalEdition(resolve(value), release)
      if (action === 'stage' && value) return stageHostedEdition(resolve(value), hosted, release)
      if (action === 'verify' && !value) return verifyHostedEdition(hosted, release)
      if (action === 'select' && value) return selectHostedEdition(hosted, release, value === 'empty' ? null : value)
    }
    throw new Error('Use verify-local <release> <local-root>, stage <release> <local-root>, verify <release>, or select <release> <expected-current|empty>')
  }
  void run().then(result => console.log(JSON.stringify(result)), (error: Error) => { console.error(error.message); process.exitCode = 1 })
}
