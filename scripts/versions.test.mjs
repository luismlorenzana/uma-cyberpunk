// Every library the three games share is at the version uma-engine's list names, in every package here. A pull request that
// raises one here alone fails: raise it in uma-platform first.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { versionProblems } from '@luismlorenzana/uma-engine/node'

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'))

test('the shared libraries are at the shared versions', () => {
  const packages = ['apps', 'packages'].flatMap((folder) => readdirSync(new URL(`../${folder}`, import.meta.url)).map((name) => `${folder}/${name}/package.json`))
  const files = Object.fromEntries(['package.json', ...packages].flatMap((path) => { try { return [[path, read(path)]] } catch { return [] } }))
  assert.ok(Object.keys(files).length > 1)
  assert.deepEqual(versionProblems(files), [])
})
