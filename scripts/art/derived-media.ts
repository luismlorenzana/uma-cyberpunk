
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { CYBER_BASE_POINTER, CYBER_DERIVED_MEDIA_POINTER, parseCyberBaseArt, parseCyberBaseSelection, parseCyberDerivedMedia,
  type CyberDerivedPresentation } from '../../packages/domain/src/index'
import { CAMPAIGN_PREFIX, GcsArtStorage, type ArtStorage } from './storage'

const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const json = (bytes: Buffer): unknown => JSON.parse(bytes.toString('utf8'))
const key = CAMPAIGN_PREFIX + CYBER_DERIVED_MEDIA_POINTER
type Reader = Pick<ArtStorage, 'read'>

export async function readHostedSplashRetirement(storage: Reader) {
  const pointer = await storage.read(key)
  const retired = pointer && parseCyberDerivedMedia(json(pointer.bytes))
  const images = new Set([...(retired?.splashes?.images ?? []), ...(retired?.baseArt?.images ?? [])].map(pin => pin.sha256))
  return { images, async check() {
    const current = await storage.read(key)
    if (current?.generation !== pointer?.generation) throw new Error('Cyberpunk derived-media retirement changed during publication')
  } }
}

export async function readHostedDerivedMedia(storage: Reader): Promise<CyberDerivedPresentation | undefined> {
  const pointer = await storage.read(key)
  if (!pointer) return
  const retired = parseCyberDerivedMedia(json(pointer.bytes))
  const pack = await storage.read(CAMPAIGN_PREFIX + retired.base.path)
  if (!pack || pack.bytes.length !== retired.base.bytes || digest(pack.bytes) !== retired.base.sha256) {
    throw new Error('Derived media has no verified Standard Base Art source')
  }
  return { retired, base: parseCyberBaseArt(json(pack.bytes)) }
}

const selectionPaths = ['campaign/four-act.json', 'campaign/preview.json', 'campaign/pilot.json', 'edition/selected.json', CYBER_BASE_POINTER] as const
type Selectors = Record<typeof selectionPaths[number], { generation: string; sha256: string } | null>

export async function selectCyberDerivedMedia(storage: ArtStorage, bytes: Buffer, expected: string, selectors: Selectors) {
  if (!/^\d+$/.test(expected)) throw new Error('Expected an exact derived media generation')
  const retired = parseCyberDerivedMedia(json(bytes))
  const matches = async () => {
    for (const path of selectionPaths) {
      if (!Object.hasOwn(selectors, path)) throw new Error('Missing frozen selection: ' + path)
      const before = selectors[path]
      const current = await storage.read(CAMPAIGN_PREFIX + path)
      if (before ? !current || current.generation !== before.generation || digest(current.bytes) !== before.sha256 : !!current) {
        throw new Error('Reviewed selection changed: ' + path)
      }
      if (path === CYBER_BASE_POINTER && (!current || parseCyberBaseSelection(json(current.bytes)).sha256 !== retired.base.sha256)) {
        throw new Error('Expected the reviewed current Standard Base Art source')
      }
    }
  }
  await matches()
  const previous = await storage.read(key)
  if ((previous?.generation ?? '0') !== expected) throw new Error('Derived media generation changed')
  if (previous) {
    const saved = parseCyberDerivedMedia(json(previous.bytes))
    const portraits = new Map(retired.portraits.map(pin => [pin.sha256, pin.bytes]))
    const sprites = new Set(retired.spriteManifests)
    const master = new Set(retired.masterSpriteDescriptors)
    const splashes = new Map(retired.splashes?.images.map(pin => [pin.sha256, pin.bytes]))
    const baseArt = new Map(retired.baseArt?.images.map(pin => [pin.sha256, pin.bytes]))
    if (saved.portraits.some(pin => portraits.get(pin.sha256) !== pin.bytes) || saved.spriteManifests.some(pin => !sprites.has(pin)) ||
        saved.masterSpriteDescriptors?.some(pin => !master.has(pin)) ||
        saved.baseArt && saved.baseArt.images.some(pin => baseArt.get(pin.sha256) !== pin.bytes) ||
        saved.splashes && (saved.splashes.auditSha256 !== retired.splashes?.auditSha256 ||
          saved.splashes.images.some(pin => splashes.get(pin.sha256) !== pin.bytes))) {
      throw new Error('Derived media selection cannot reintroduce retired payloads')
    }
  }
  const base = await storage.read(CAMPAIGN_PREFIX + retired.base.path)
  if (!base || base.bytes.length !== retired.base.bytes || digest(base.bytes) !== retired.base.sha256) {
    throw new Error('Standard Base Art payload differs from its pin')
  }
  const approved = parseCyberBaseArt(json(base.bytes))
  const pins = new Set([...retired.portraits, ...(retired.splashes?.images ?? []), ...(retired.baseArt?.images ?? [])].map(pin => pin.sha256))
  if (approved.actors.some(actor => Object.values(actor.outfits).some(file => pins.has(file.sha256)))) {
    throw new Error('Derived media cannot retire a selected Standard Base Art image')
  }
  await matches()
  if (!previous?.bytes.equals(bytes)) await storage.put(key, bytes, expected)
  const readback = await storage.read(key)
  if (!readback?.bytes.equals(bytes)) throw new Error('Derived media selection readback differs')
  await matches()
  return { generation: readback.generation, sha256: digest(bytes), portraits: retired.portraits.length,
    spriteManifests: retired.spriteManifests.length, splashes: retired.splashes?.images.length ?? 0 }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [mode, input, expected, ...extra] = process.argv.slice(2)
  async function run() {
    const storage = new GcsArtStorage()
    if (mode === 'selection' && !input) {
      const pointer = await storage.read(key)
      return { generation: pointer?.generation ?? '0', sha256: pointer && digest(pointer.bytes) }
    }
    if (mode !== 'select' || !input || !expected || extra.length) throw new Error('Use selection or select <closed-scope receipt.json> <expected-generation>')
    const plan = json(await readFile(input)) as { policy: unknown; selectors: Selectors }
    return selectCyberDerivedMedia(storage, Buffer.from(JSON.stringify(plan.policy)), expected, plan.selectors)
  }
  void run().then(result => console.log(JSON.stringify(result)), (error: Error) => { console.error(error.message); process.exitCode = 1 })
}
