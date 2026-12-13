import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { require as loadTs } from 'tsx/cjs/api'

const { readEditionExpressionAlbum } = loadTs('./edition-expressions.ts', import.meta.url)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

test('pins finished expressions to the same approved edition costume and refuses modified art', async t => {
  const root = await mkdtemp(join(tmpdir(), 'cyber-edition-expressions-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const png = color => sharp({ create: { width: 60, height: 60, channels: 3, background: color } }).png().toBuffer()
  const [neutral, smile] = await Promise.all([png('black'), png('white')])
  await writeFile(join(root, 'neutral.png'), neutral)
  await writeFile(join(root, 'smile.png'), smile)
  const sourceSha256 = hash('edition street full body')
  const output = { expression: 'happy', sha256: hash(smile), image: 'smile.png', ownerApproved: true, reviewStatus: 'approved' }
  const identity = { character: 'member', unitId: '9999', outfit: 'outdoors', sourceAssetId: 'member-outdoors', sourceSha256, baseSha256: hash(neutral) }
  const row = { ...identity, base: 'neutral.png', width: 60, height: 60,
    neutralOwnerApproved: true, approval: { status: 'approved' }, outputs: [output] }
  await writeFile(join(root, 'manifest.json'), JSON.stringify({ schemaVersion: 1, assets: [row, { ...row, outfit: 'biker' }] }))
  const approve = sha256 => writeFile(join(root, 'approval.json'), JSON.stringify({
    schemaVersion: 1, status: 'approved', assets: [{ ...identity, outputs: [{ expression: 'happy', sha256 }] }],
  }))
  await approve(output.sha256)
  const catalog = { parties: [{ seats: [{ id: '999901', speaker: 999901 }] }], looks: { 999901: { street: { sha256: sourceSha256 } } } }
  const matched = readEditionExpressionAlbum(root, catalog)
  assert.equal(matched.outfits, 1)
  assert.equal(matched.skipped.length, 1)
  assert.equal(matched.portraits['999901'].street.expressions[0].file.sha256, output.sha256)
  assert.equal(matched.portraits['999901'].street.expressions[0].at, undefined)
  const differentLook = { ...catalog, looks: { 999901: { street: { sha256: hash('ranked costume') } } } }
  assert.equal(readEditionExpressionAlbum(root, differentLook).assets.length, 0)
  await approve(hash('different finished image'))
  assert.throws(() => readEditionExpressionAlbum(root, catalog), /does not match the owner approval/)
})
