import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'

// The API image copies each workspace package.json by hand, and pnpm refuses to build it if one is missing. A pull request
// never builds the image, so this is where a new package gets caught.
const root = new URL('../', import.meta.url)
const manifests = ['apps', 'packages'].flatMap((dir) => readdirSync(new URL(`${dir}/`, root)).map((name) => `${dir}/${name}/package.json`)).filter((file) => existsSync(new URL(file, root)))

test('the API image copies every workspace package.json', () => {
  const recipe = readFileSync(new URL('apps/api/Dockerfile', root), 'utf8')
  assert.ok(manifests.length >= 4)
  assert.deepEqual(manifests.filter((file) => !recipe.includes(`COPY ${file} ${file}\n`)), [])
})
