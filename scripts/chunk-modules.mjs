// A Vite plugin for the app's build: it writes which source modules each chunk renders to `.vite/chunks.json` beside the
// build (never deployed or precached). The size check reads it, to refuse a module in the first load that should load on
// demand (`check-size.mjs`). The build also needs `build.manifest: true`.
//
//   import { chunkModules } from '…/scripts/chunk-modules.mjs'
//   plugins: [chunkModules()]
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

export function chunkModules() {
  let root = ''
  return {
    name: 'uma-chunk-modules',
    apply: 'build',
    configResolved(config) { root = config.root },
    writeBundle(options, bundle) {
      const chunks = {}
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue
        chunks[output.fileName] = Object.entries(output.modules).filter(([id, m]) => m.renderedLength > 0 && !id.startsWith('\0'))
          .map(([id]) => relative(root, id.split('?')[0]).split(sep).join('/'))
      }
      const dir = join(options.dir ?? join(root, 'dist'), '.vite')
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'chunks.json'), `${JSON.stringify(chunks, null, 1)}\n`)
    },
  }
}
