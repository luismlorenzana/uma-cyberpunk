import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import { EDITION_ART_PATH, type EditionArtFile, type EditionCatalog, type Look } from '../../packages/domain/src/index'

const approvedOutfits: Readonly<Record<string, Look>> = {
  outdoors: 'street', pilot: 'pilot', armor: 'armor', 'armor-helmet': 'armor-helmet', pajama: 'quarters',
}

interface AlbumRow {
  id: string
  unitId?: string
  characterKey?: string
  outfit: string
  image: string
  sha256: string
  width: number
  height: number
  approval?: { status: string; sha256: string }
}

export function readEditionLooks(path: string, catalog: EditionCatalog) {
  const manifestPath = realpathSync(path)
  const root = dirname(manifestPath)
  const bytes = readFileSync(manifestPath)
  const source = JSON.parse(bytes.toString('utf8')) as { schemaVersion?: number; assets?: AlbumRow[] }
  if (source.schemaVersion !== 1 || !Array.isArray(source.assets)) throw new Error('Edition artwork needs a v1 approved roster album')
  const seatsById = new Map(catalog.parties.flatMap(party => party.seats.map(seat => [
    typeof seat.speaker === 'number' ? String(Math.floor(seat.speaker / 100)) : seat.id, seat.id,
  ] as const)))
  const candidates = new Map<string, { seat: string; look: Look; rows: AlbumRow[] }>()
  for (const row of source.assets) {
    const identity = [row.unitId, row.characterKey].flatMap(id => id && seatsById.has(id) ? [seatsById.get(id)!] : [])
    const seat = identity[0]
    const look = approvedOutfits[row.outfit]
    if (!seat || !look || row.approval?.status !== 'approved') continue
    if (identity.some(id => id !== seat)) throw new Error(`${row.id}: album identity is ambiguous`)
    const key = `${seat}:${look}`
    const entry = candidates.get(key) ?? { seat, look, rows: [] }
    if (!entry.rows.some(asset => asset.sha256 === row.sha256)) entry.rows.push(row)
    candidates.set(key, entry)
  }
  const looks: NonNullable<EditionCatalog['looks']> = {}
  const assets = new Map<string, { file: EditionArtFile; source: string }>()
  const ambiguous: string[] = []
  for (const [key, { seat, look, rows }] of candidates) {
    if (rows.length !== 1) { ambiguous.push(key); continue }
    const row = rows[0]!
    if (!/^[a-f0-9]{64}$/.test(row.sha256) || row.approval?.sha256 !== row.sha256) {
      throw new Error(`${row.id}: approval does not pin the approved image bytes`)
    }
    const image = realpathSync(resolve(root, row.image))
    const within = relative(root, image)
    if (!within || within.startsWith('..') || isAbsolute(within)) throw new Error(`${row.id}: image leaves the approved album`)
    const imageBytes = readFileSync(image)
    if (imageBytes.length < 33 || imageBytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
        imageBytes.subarray(12, 16).toString('ascii') !== 'IHDR' ||
        imageBytes.readUInt32BE(16) !== row.width || imageBytes.readUInt32BE(20) !== row.height ||
        createHash('sha256').update(imageBytes).digest('hex') !== row.sha256) {
      throw new Error(`${row.id}: approved image failed PNG integrity or dimensions`)
    }
    const artPath = `edition/art/${row.sha256}.png`
    if (!EDITION_ART_PATH.test(artPath)) throw new Error('Invalid edition artwork path')
    const file = { path: artPath, bytes: imageBytes.byteLength, sha256: row.sha256 }
    assets.set(artPath, { file, source: image })
    looks[seat] = { ...looks[seat], [look]: file }
  }
  return { looks, assets: [...assets.values()], manifestSha256: createHash('sha256').update(bytes).digest('hex'), ambiguous }
}
