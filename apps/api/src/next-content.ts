// Where the new edition's packs are (uma-platform P263). In production this game shares uma-platform's content bucket and may
// read only its own folder there, so its packs sit inside that folder: `campaign/cyberpunk/next/`. Locally it's `content/next/`.
import { resolve } from 'node:path'
import { BucketFileSource, DirectoryFileSource, type FileSource } from '@luismlorenzana/uma-server/content'

type Env = Record<string, string | undefined>

export function nextContent(env: Env = process.env, cwd = process.cwd(), open = (bucket: string): FileSource => new BucketFileSource(bucket)): FileSource {
  if (!env.CAMPAIGN_PACK_BUCKET) return new DirectoryFileSource(resolve(cwd, env.NEXT_DIR ?? '../../content/next'))
  const bucket = open(env.CAMPAIGN_PACK_BUCKET), folder = env.CAMPAIGN_PACK_PREFIX?.replace(/^\/+|\/+$/g, ''), at = folder ? `${folder}/next/` : 'next/'
  return {
    async read(path) {
      try { return await bucket.read(at + path) } catch (error) {
        // An account that can't list the bucket is told "forbidden" about a file that isn't there, such as a layer not published yet.
        if ((error as { code?: number }).code === 403) return null
        throw error
      }
    },
  }
}
