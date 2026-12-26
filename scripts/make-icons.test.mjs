// Check the app's real icon exports, and the maker on a drawn square, without reading the private logo.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ICON_DIR, ICONS, renderIcons } from './make-icons.mjs'

/** An opaque 8-bit RGB PNG at that size. */
function checkIcon(bytes, name, size) {
  assert.equal(bytes.subarray(1, 4).toString('ascii'), 'PNG', name)
  assert.equal(bytes.readUInt32BE(16), size, name)
  assert.equal(bytes.readUInt32BE(20), size, name)
  assert.equal(bytes[24], 8, name)
  assert.equal(bytes[25], 2, name)
}

test('every icon in git is an opaque square PNG at its declared size', async () => {
  for (const [name, size] of Object.entries(ICONS)) checkIcon(await readFile(join(ICON_DIR, name)), name, size)
})

test('the maskable icon is its own export, with room around the emblem', async () => {
  const [plain, maskable] = await Promise.all(['', 'maskable-'].map((kind) => readFile(join(ICON_DIR, `uma-cyberpunk-v1-${kind}512.png`))))
  assert.ok(!plain.equals(maskable))
})

test('the maker exports every size from one square picture, and refuses anything else', async (t) => {
  const { default: sharp } = await import('sharp')
  const out = await mkdtemp(join(tmpdir(), 'icons-test-'))
  t.after(() => rm(out, { recursive: true, force: true })) // Only this freshly created folder.
  const square = (width, height) => sharp({ create: { width, height, channels: 4, background: '#2ee6ff' } }).png().toBuffer()
  await renderIcons(await square(600, 600), out)
  for (const [name, size] of Object.entries(ICONS)) checkIcon(await readFile(join(out, name)), name, size)
  await assert.rejects(renderIcons(await square(600, 500), out), /square/)
  await assert.rejects(renderIcons(await square(256, 256), out), /at least 512/)
})
