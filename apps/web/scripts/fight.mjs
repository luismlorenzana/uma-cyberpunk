// What both browser checks need for a fight: a Chrome that can draw one, and how the first one's won.
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { findChrome } from '@luismlorenzana/uma-kit/checks'

/** The Chrome to use. A machine in CI has no graphics card, and Chrome only draws WebGL in software when it's told it may. */
export function chrome(folder) {
  const found = findChrome()
  if (!process.env.CI || !found) return found
  mkdirSync(folder, { recursive: true })
  const script = resolve(folder, 'chrome-in-software.sh')
  writeFileSync(script, `#!/bin/sh\nexec "${found}" --enable-unsafe-swiftshader --use-angle=swiftshader "$@"\n`, { mode: 0o755 })
  return script
}
/** The first fight the way it teaches (docs/rpg/definition.md §5): who to strike, and from where. */
export const WELL = [['soldier', [2, 3]], ['soldier', [4, 3]], ['machine', [4, 1]], ['machine', [3, 1]]]
