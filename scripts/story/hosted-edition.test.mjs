import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { require as loadTs } from 'tsx/cjs/api'

const { verifyLocalEdition, stageHostedEdition, verifyHostedEdition, selectHostedEdition } = loadTs('./hosted-edition.ts', import.meta.url)
const { GenerationConflict, CAMPAIGN_PREFIX } = loadTs('../art/storage.ts', import.meta.url)
const { EDITION_POINTER, editionArchive } = loadTs('../../packages/domain/src/story/edition.ts', import.meta.url)
const pin = (extension, dir, bytes) => {
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  return { path: `edition/${dir}/${sha256}.${extension}`, bytes: bytes.length, sha256 }
}

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'cyber-edition-hosted-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const release = 'edition-fixture'
  const data = Buffer.from('{}')
  const art = Buffer.alloc(40)
  const page = pin('json', 'files', data)
  page.path = page.path.replace('files/', 'files/pack.')
  const image = pin('png', 'art', art)
  const archive = editionArchive(release)
  const manifest = { schemaVersion: 1, campaign: 'edition', release, frame: false, pages: [page], art: [image] }
  const write = async (path, bytes) => {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), bytes)
  }
  await write(page.path, data)
  await write(image.path, art)
  await write(archive, JSON.stringify(manifest))
  const objects = new Map()
  const writes = []
  const remote = {
    read: async path => objects.get(path) ?? null,
    put: async (path, bytes, expected, immutable = false) => {
      assert(path.startsWith(CAMPAIGN_PREFIX + 'edition/'))
      if ((objects.get(path)?.generation ?? '0') !== expected) throw new GenerationConflict('stale fixture')
      objects.set(path, { bytes, generation: String(writes.length + 1) })
      writes.push({ path, immutable })
    },
  }
  return { root, release, archive, image, manifest, write, remote, objects, writes }
}

test('the publisher verifies exact payloads and cannot touch a ranked pointer or select on stage', async t => {
  const f = await fixture(t)
  const pointer = CAMPAIGN_PREFIX + EDITION_POINTER
  assert.equal((await verifyLocalEdition(f.root, f.release)).payloads, 2)
  assert.equal((await stageHostedEdition(f.root, f.remote, f.release)).selected, false)
  assert.equal(await f.remote.read(pointer), null)
  assert(f.writes.every(row => row.immutable))
  assert.equal((await verifyHostedEdition(f.remote, f.release)).payloads, 2)
  await assert.rejects(selectHostedEdition(f.remote, f.release, 'different-release'), /changed to empty/)
  const image = CAMPAIGN_PREFIX + f.image.path
  const approved = f.objects.get(image)
  f.objects.set(image, { ...approved, bytes: Buffer.alloc(f.image.bytes, 1) })
  await assert.rejects(selectHostedEdition(f.remote, f.release, null))
  assert.equal(await f.remote.read(pointer), null)
  f.objects.set(image, approved)
  assert.equal((await selectHostedEdition(f.remote, f.release, null)).selected, true)
  assert.equal(f.writes.at(-1).path, pointer)
  assert.equal(f.writes.at(-1).immutable, false)
  assert.equal((await selectHostedEdition(f.remote, f.release, null)).selected, false)
})

test('a placeholder frame or damaged local payload cannot stage its archive', async t => {
  const f = await fixture(t)
  await f.write(f.image.path, Buffer.alloc(f.image.bytes, 1))
  await assert.rejects(verifyLocalEdition(f.root, f.release))
  await assert.rejects(stageHostedEdition(f.root, f.remote, f.release))
  assert.equal(await f.remote.read(CAMPAIGN_PREFIX + f.archive), null)
  await f.write(f.archive, JSON.stringify({ ...f.manifest, frame: true }))
  await assert.rejects(stageHostedEdition(f.root, f.remote, f.release), /playable edition archive/)
})
