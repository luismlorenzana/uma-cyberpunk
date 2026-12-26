// The battle stays pure: no unseeded randomness, no clock, nothing from outside. The patterns are built from pieces, so
// `grep -r` for them over the package finds nothing.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const dir = join(__dirname)
const sources = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
/** The two files that speak uma-engine: the contract, with nothing but its types, and the save. */
const CONTRACT = 'contract.ts', ENGINE = [CONTRACT, 'save.ts']

describe('purity', () => {
  it('never rolls unseeded or reads the clock', () => {
    for (const file of sources) {
      const text = readFileSync(join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
      expect(text, file).not.toMatch(new RegExp([['Math', 'random'], ['Date', 'now'], ['performance', 'now']].map((p) => p.join('\\.')).join('|') + '|new Date'))
    }
  })
  it('imports nothing but its own files, and uma-engine in two of them', () => {
    const engine = [...readFileSync(join(dir, CONTRACT), 'utf8').matchAll(/^import (type )?.*from '@[^']+'/gm)]
    expect([engine.length, engine.every((m) => m[1])]).toEqual([1, true])
    for (const file of sources.filter((f) => !ENGINE.includes(f))) {
      const from = [...readFileSync(join(dir, file), 'utf8').matchAll(/\bfrom '([^']+)'/g)].map((m) => m[1]!)
      expect(from.filter((path) => !path.startsWith('./')), file).toEqual([])
    }
  })
})
