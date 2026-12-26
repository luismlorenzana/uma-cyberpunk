// The plugin and the size check as one: what the plugin writes for a build is what the check reads.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { checkSize } from './check-size.mjs'
import { chunkModules } from './chunk-modules.mjs'

/** A small build as Vite leaves it, with those modules in its first chunk and the plugin's file written beside it. */
async function built(t, first) {
  const root = await mkdtemp(join(tmpdir(), 'chunks-test-')), dist = join(root, 'dist')
  t.after(() => rm(root, { recursive: true, force: true })) // Only this freshly created folder.
  await mkdir(join(dist, '.vite'), { recursive: true })
  await mkdir(join(dist, 'assets'))
  await writeFile(join(dist, 'index.html'), '<script type="module" src="/assets/main.js"></script>')
  await writeFile(join(dist, 'assets/main.js'), 'console.log(1)')
  await writeFile(join(dist, '.vite/manifest.json'), JSON.stringify({ 'index.html': { file: 'assets/main.js', isEntry: true } }))
  const rendered = (ids) => Object.fromEntries(ids.map((id) => [id, { renderedLength: 10 }]))
  const plugin = chunkModules()
  plugin.configResolved({ root })
  plugin.writeBundle({ dir: dist }, {
    'assets/main.js': { type: 'chunk', fileName: 'assets/main.js', modules: { ...rendered(first.map((id) => join(root, id))), '\0virtual': { renderedLength: 5 }, [join(root, 'src/shaken.ts')]: { renderedLength: 0 } } },
    'assets/fight.js': { type: 'chunk', fileName: 'assets/fight.js', modules: rendered([join(root, 'src/fight.ts')]) },
    'assets/main.css': { type: 'asset', fileName: 'assets/main.css' },
  })
  return dist
}

test('it lists what each chunk renders, by path, without styles, helpers or what was shaken out', async (t) => {
  const dist = await built(t, ['src/main.tsx?used'])
  assert.deepEqual(JSON.parse(await readFile(join(dist, '.vite/chunks.json'), 'utf8')), { 'assets/main.js': ['src/main.tsx'], 'assets/fight.js': ['src/fight.ts'] })
})

test('the size check passes a build whose fight loads on demand, and refuses one that starts with it', async (t) => {
  assert.equal((await checkSize(await built(t, ['src/main.tsx']), undefined, ['src/fight.ts'])).entry, 'assets/main.js')
  await assert.rejects(checkSize(await built(t, ['src/main.tsx', 'src/fight.ts']), undefined, ['src/fight.ts']), /load on demand: src\/fight\.ts/)
})
