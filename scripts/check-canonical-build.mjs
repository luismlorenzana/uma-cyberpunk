import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkSize } from './check-size.mjs'

const web = fileURLToPath(new URL('../apps/web/', import.meta.url))
const output = join(web, '.cache', 'canonical-build')
const build = spawnSync(process.execPath, [join(web, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', output], {
  cwd: web,
  env: { ...process.env, VITE_CYBER_INSTALLED_EDITION: '1', VITE_CYBER_CANONICAL_ENTRY: '0' },
  stdio: 'inherit',
})
if (build.error) throw build.error
assert.equal(build.status, 0, 'Canonical candidate build failed')
const json = async path => JSON.parse(await readFile(join(output, path), 'utf8'))
const manifest = await json('manifest.webmanifest')
assert.equal(manifest.start_url, '/campaign')
assert.equal(manifest.id, '/')
assert.equal(manifest.scope, '/')
assert.match(await readFile(join(output, 'sw.js'), 'utf8'), /retired-save-clients-v1\.js/)
assert.match(await readFile(join(output, 'retired-save-clients-v1.js'), 'utf8'), /includeUncontrolled: true/)
const modules = Object.values(await json('.vite/chunks.json')).flat()
assert(modules.includes('src/edition/EditionScreen.tsx'), 'Missing canonical campaign screen')
assert(modules.includes('src/edition/CanonicalEntry.tsx'), 'Missing canonical title')
assert(!modules.includes('src/campaign/CampaignScreen.tsx'), 'Ranked screen is present in the canonical bundle')
assert(!modules.includes('src/app/Root.tsx'), 'Legacy boot is present in the canonical bundle')
const { initialGzip } = await checkSize(output)
console.log('Verified the installed Edition /campaign canonical entry and PWA identity. Initial JS ' + initialGzip + ' bytes gzip.')
