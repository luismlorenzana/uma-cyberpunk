// @vitest-environment node
// The three games share one list of library versions (uma-engine's `versions.json`). This fails when this game drifts.
import { readFileSync } from 'node:fs'
import { versionProblems } from '@luismlorenzana/uma-engine/node'
import { expect, it } from 'vitest'

const files = ['package.json', 'apps/web/package.json', 'apps/api/package.json', 'packages/domain/package.json']

it('uses the library versions all three games agreed on', () => {
  const read = Object.fromEntries(files.map((file) => [file, JSON.parse(readFileSync(new URL(`../../../../${file}`, import.meta.url), 'utf8'))]))
  expect(versionProblems(read, 'cyberpunk')).toEqual([])
})
