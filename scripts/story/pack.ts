// Four-act compatibility packer for an explicit source and output.
// Use campaign:edition pack for current Campaign Edition delivery.
import { createHash } from 'node:crypto'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { STAND_IN_FILES } from '../../packages/domain/src/story/index'
import { runCheck } from './check'
import { readStoryFiles } from './files'

export interface StoryIndex { schemaVersion: 1; book: 'cyberpunk'; packedAt: string; files: { source: string; path: string; sha256: string; bytes: number }[] }

/** Writes the release; returns its index. */
export function pack(dir: string, out: string, now = new Date().toISOString()): StoryIndex {
  const { errors, report } = runCheck(dir, now)
  if (errors) throw new Error(`the story has ${errors} error(s): run pnpm story:check (${report.findings.find((f) => f.level === 'error')?.message})`)
  const files = readStoryFiles(dir)?.files ?? STAND_IN_FILES
  rmSync(out, { recursive: true, force: true })
  mkdirSync(join(out, 'story'), { recursive: true })
  const index: StoryIndex = { schemaVersion: 1, book: 'cyberpunk', packedAt: now, files: [] }
  for (const [source, value] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const bytes = Buffer.from(JSON.stringify(value))
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    const name = source.replace(/\.json$/, '').replace(/\//g, '-')
    const path = `story/${name}.${sha256.slice(0, 8)}.json`
    writeFileSync(join(out, path), bytes)
    index.files.push({ source, path, sha256, bytes: bytes.length })
  }
  writeFileSync(join(out, 'story.json'), `${JSON.stringify(index, null, 1)}\n`)
  return index
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const at = (f: string) => { const i = process.argv.indexOf(f); return i >= 0 ? process.argv[i + 1] : undefined }
  const dir = at('--dir'), out = at('--out')
  if (!dir || !out) throw new Error('The legacy Cyberpunk story is retired. Explicit --dir and --out are required for compatibility checks.')
  const index = pack(resolve(dir), resolve(out))
  console.log(`Packed ${index.files.length} compatibility files.`)
}
