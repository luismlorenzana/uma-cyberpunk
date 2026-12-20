import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  applyCampaignArchiveMedia, applyEditionArchiveMedia, createCyberArchiveMediaResolver, cyberArchiveMediaPath,
  CYBER_ARCHIVE_MEDIA_POINTER, CYBER_BASE_POINTER, documentsInStoryPage, EDITION_ARCHIVE, parseCampaignBook, parseCampaignRelease,
  parseCyberArchiveMedia, parseCyberArchiveMediaIndex, parseCyberBaseArt, parseCyberBaseSelection, parseEditionRelease,
  type CampaignRelease, type CyberArchiveMedia, type EditionArtFile, type EditionCatalog, type EditionRelease,
} from '../../packages/domain/src/index'
import { concurrent } from './concurrent'
import { CAMPAIGN_PREFIX, GcsArtStorage, type ArtStorage } from './storage'

type Reader = Pick<ArtStorage, 'read'>
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const json = (bytes: Buffer): unknown => JSON.parse(bytes.toString('utf8'))
const key = (path: string) => CAMPAIGN_PREFIX + path

async function checked(storage: Reader, file: EditionArtFile) {
  const stored = await storage.read(key(file.path))
  if (!stored || stored.bytes.length !== file.bytes || hash(stored.bytes) !== file.sha256) {
    throw new Error('Archive media payload differs: ' + file.path)
  }
  return stored.bytes
}

async function prepared(storage: Reader, scope: CyberArchiveMedia, path: string, sha256: string, release: EditionRelease | CampaignRelease) {
  const base = parseCyberBaseArt(json(await checked(storage, scope.base)))
  const rules = createCyberArchiveMediaResolver(scope, path, sha256, release, base)
  const replacements = new Map([...rules.values()].flatMap(row => row.current ? [[row.current.path, row.current] as const] : []))
  await concurrent([...replacements.values()], async ref => { await checked(storage, ref) })
  return rules
}

/** Existing archives retain their original declarations, with replacement bytes checked before omission. */
export async function readHostedArchiveMedia(storage: Reader, archive: string, sha256: string, release: EditionRelease | CampaignRelease) {
  const current = await storage.read(key(CYBER_ARCHIVE_MEDIA_POINTER))
  const pin = current && parseCyberArchiveMediaIndex(json(current.bytes)).archives[sha256]
  return pin ? prepared(storage, parseCyberArchiveMedia(json(await checked(storage, pin))), archive, sha256, release) : undefined
}

async function getEditionDocuments(storage: Reader, release: EditionRelease) {
  const result: Record<string, unknown> = Object.create(null)
  await concurrent(release.pages, async page => {
    const value = json(await checked(storage, page)) as Record<string, unknown>
    for (const [name, doc] of Object.entries(value)) {
      if (Object.hasOwn(result, name)) throw new Error('Duplicate archived Edition document')
      result[name] = doc
    }
  })
  return result
}

async function getCampaignDocuments(storage: Reader, release: CampaignRelease) {
  const files: Record<string, unknown> = Object.create(null)
  const base = release.storyPages ? release.files.filter(ref => ref.source === 'campaign.json') : release.files
  await concurrent(base, async ref => { files[ref.source] = json(await checked(storage, ref)) })
  await concurrent(release.storyPages ?? [], async ref => {
    Object.assign(files, documentsInStoryPage(ref, json(await checked(storage, ref))))
  })
  return files
}

function usesImage(value: unknown, ids: ReadonlySet<string>): boolean {
  if (typeof value === 'string') return ids.has(value)
  if (Array.isArray(value)) return value.some(row => usesImage(row, ids))
  return !!value && typeof value === 'object' && Object.entries(value).some(([key, row]) => ids.has(key) || usesImage(row, ids))
}

export async function verifyCyberArchiveMedia(storage: Reader, bytes: Buffer) {
  const scope = parseCyberArchiveMedia(json(bytes))
  const current = await storage.read(key(CYBER_BASE_POINTER))
  if (!current || parseCyberBaseSelection(json(current.bytes)).sha256 !== scope.base.sha256) {
    throw new Error('New archive media scopes must use the current approved Standard Base Art selection')
  }
  const raw = await storage.read(key(scope.archive.path))
  if (!raw || hash(raw.bytes) !== scope.archive.sha256) throw new Error('Archive media source manifest differs')
  const release = scope.archive.path.split('/').at(-1)!.slice(0, -5)
  if (EDITION_ARCHIVE.test(scope.archive.path)) {
    const manifest = parseEditionRelease(json(raw.bytes))
    if (manifest.release !== release) throw new Error('Edition archive media identity differs')
    const rules = await prepared(storage, scope, scope.archive.path, scope.archive.sha256, manifest)
    const files = await getEditionDocuments(storage, manifest)
    const { 'edition-catalog.json': value, 'source-pins.json': _pins, 'edition-source.json': _source, ...story } = files
    if (usesImage(story, new Set([...rules.values()].flatMap(row => [row.old.path, row.old.sha256])))) {
      throw new Error('Archive media scope refers to an authored Edition image')
    }
    applyEditionArchiveMedia(value as EditionCatalog, rules)
  } else {
    const manifest = parseCampaignRelease(json(raw.bytes), scope.archive.path)
    if (manifest.release !== release) throw new Error('Campaign archive media identity differs')
    const rules = await prepared(storage, scope, scope.archive.path, scope.archive.sha256, manifest)
    const files = await getCampaignDocuments(storage, manifest)
    const assets = new Map(manifest.assets.map(file => [file.id, file]))
    const ids = new Set(manifest.assets.filter(file => rules.has(file.path)).map(file => file.id))
    const direct = new Set([...ids, ...[...rules.values()].flatMap(row => [row.old.path, row.old.sha256])])
    const { assets: _assets, wardrobe: value, art: _art, portraitFaces: _faces, ...other } = files['campaign.json'] as Record<string, unknown>
    const wardrobe = value as { members?: Record<string, unknown>[]; scenes?: unknown; crops?: unknown } | undefined
    const otherWardrobe = (wardrobe?.members ?? []).map(({ looks: _looks, ...row }) => row)
    const { 'campaign.json': _config, ...story } = files
    if (usesImage(other, direct) || usesImage(otherWardrobe, direct) || usesImage(story, direct)) {
      throw new Error('Archive media scope refers to another required campaign consumer')
    }
    applyCampaignArchiveMedia(parseCampaignBook(files, manifest.campaign), assets, rules)
  }
  return { archive: scope.archive, sha256: hash(bytes), images: scope.images.length, baseArt: scope.base.release }
}

export async function selectCyberArchiveMedia(storage: ArtStorage, bytes: Buffer, expected: string) {
  if (!/^\d+$/.test(expected)) throw new Error('Expected the archive media generation')
  const result = await verifyCyberArchiveMedia(storage, bytes)
  const pointer = key(CYBER_ARCHIVE_MEDIA_POINTER)
  const current = await storage.read(pointer)
  if ((current?.generation ?? '0') !== expected) throw new Error('Archive media generation changed')
  const index = current ? parseCyberArchiveMediaIndex(json(current.bytes)) : { schemaVersion: 1 as const, archives: {} as Record<string, EditionArtFile> }
  const oldPin = index.archives[result.archive.sha256]
  if (oldPin && oldPin.sha256 !== result.sha256) {
    const previous = parseCyberArchiveMedia(json(await checked(storage, oldPin)))
    const next = parseCyberArchiveMedia(json(bytes))
    const images = new Map(next.images.map(image => [image.original.path, image]))
    if (previous.archive.path !== next.archive.path || previous.archive.sha256 !== next.archive.sha256 ||
        previous.images.some(image => JSON.stringify(image) !== JSON.stringify(images.get(image.original.path)))) {
      throw new Error('Archive media updates must retain all previously selected bindings')
    }
  }
  if (oldPin?.sha256 !== result.sha256) {
    const pin = { path: cyberArchiveMediaPath(result.sha256), sha256: result.sha256, bytes: bytes.length }
    if (!await storage.read(key(pin.path))) await storage.put(key(pin.path), bytes, '0', true)
    await checked(storage, pin)
    index.archives[result.archive.sha256] = pin
    await storage.put(pointer, Buffer.from(JSON.stringify(index)), expected)
  }
  const selected = await storage.read(pointer)
  if (!selected || parseCyberArchiveMediaIndex(json(selected.bytes)).archives[result.archive.sha256]?.sha256 !== result.sha256) {
    throw new Error('Archive media selection readback differs')
  }
  return { ...result, generation: selected.generation }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [mode, path, expected, ...extra] = process.argv.slice(2)
  async function run() {
    const storage = new GcsArtStorage()
    if (mode === 'selection' && path && !expected) {
      const file = await storage.read(key(CYBER_ARCHIVE_MEDIA_POINTER))
      const pin = file && parseCyberArchiveMediaIndex(json(file.bytes)).archives[path]
      return { scope: pin ?? null, generation: file?.generation ?? '0' }
    }
    if (!path || extra.length) throw new Error('Use selection <archive-sha256>, verify <file> or select <file> <expected-generation>')
    const bytes = await readFile(path)
    if (mode === 'verify' && !expected) return verifyCyberArchiveMedia(storage, bytes)
    if (mode === 'select' && expected) return selectCyberArchiveMedia(storage, bytes, expected)
    throw new Error('Invalid Cyberpunk archive media command')
  }
  void run().then(value => console.log(JSON.stringify(value)), (error: Error) => { console.error(error.message); process.exitCode = 1 })
}
