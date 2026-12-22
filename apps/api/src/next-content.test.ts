import { expect, it } from 'vitest'
import { nextContent } from './next-content'

const bucketOf = (answer: (path: string) => Uint8Array) => { const asked: string[] = []; return { asked, open: (name: string) => ({ read: async (path: string) => { asked.push(`${name}/${path}`); return answer(path) } }) } }

it('reads the new edition’s packs from inside this game’s own folder', async () => {
  const { asked, open } = bucketOf(() => new Uint8Array([1]))
  expect(await nextContent({ CAMPAIGN_PACK_BUCKET: 'shared', CAMPAIGN_PACK_PREFIX: 'campaign/cyberpunk/' }, '/', open).read('stand-in.json')).toEqual(new Uint8Array([1]))
  expect(asked).toEqual(['shared/campaign/cyberpunk/next/stand-in.json'])
})
it('takes "forbidden" as not there, and lets real trouble through', async () => {
  const env = { CAMPAIGN_PACK_BUCKET: 'shared', CAMPAIGN_PACK_PREFIX: 'campaign/cyberpunk' }
  const failing = (code: number) => bucketOf(() => { throw Object.assign(new Error('no'), { code }) }).open
  expect(await nextContent(env, '/', failing(403)).read('authored.json')).toBeNull()
  await expect(nextContent(env, '/', failing(503)).read('authored.json')).rejects.toThrow('no')
})
