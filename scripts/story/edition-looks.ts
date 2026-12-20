import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import { EDITION_ART_PATH, type EditionArtFile, type EditionCatalog, type Look } from '../../packages/domain/src/index'

export const approvedOutfits: Readonly<Record<string, Look>> = {
  outdoors: 'street', spring: 'street', 'ship-casual': 'ship-casual', pilot: 'pilot', 'pilot-suit': 'pilot', armor: 'armor',
  'body-armor': 'armor', pajama: 'quarters', 'summer-outdoors': 'summer', 'fall-outdoors': 'fall', 'winter-outdoors': 'winter',
  swimsuit: 'swimsuit', 'mechanic-work': 'mechanic-work', biker: 'biker', 'armored-awakened': 'armored-awakened',
}

export interface ApprovedEditionPng {
  id: string
  image: string
  sha256: string
  width: number
  height: number
  approval?: { status: string; sha256: string }
}

interface AlbumRow extends ApprovedEditionPng {
  unitId?: string
  characterKey?: string
  outfit: string
}

export function readApprovedEditionPng(root: string, row: ApprovedEditionPng) {
  if (row.approval?.status !== 'approved' || !/^[a-f0-9]{64}$/.test(row.sha256) || row.approval.sha256 !== row.sha256) {
    throw new Error(`${row.id}: approval does not pin the approved image bytes`)
  }
  const image = realpathSync(resolve(root, row.image))
  const within = relative(root, image)
  if (!within || within.startsWith('..') || isAbsolute(within)) throw new Error(`${row.id}: image leaves the approved album`)
  const bytes = readFileSync(image)
  if (bytes.length < 33 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
      bytes.subarray(12, 16).toString('ascii') !== 'IHDR' ||
      bytes.readUInt32BE(16) !== row.width || bytes.readUInt32BE(20) !== row.height ||
      createHash('sha256').update(bytes).digest('hex') !== row.sha256) {
    throw new Error(`${row.id}: approved image failed PNG integrity or dimensions`)
  }
  const path = `edition/art/${row.sha256}.png`
  if (!EDITION_ART_PATH.test(path)) throw new Error('Invalid edition artwork path')
  return { file: { path, bytes: bytes.byteLength, sha256: row.sha256 }, source: image, width: row.width, height: row.height }
}

export function readEditionLooks(path: string, catalog: EditionCatalog) {
  const manifestPath = realpathSync(path)
  const root = dirname(manifestPath)
  const bytes = readFileSync(manifestPath)
  const source = JSON.parse(bytes.toString('utf8')) as { schemaVersion?: number; assets?: AlbumRow[] }
  if (source.schemaVersion !== 1 || !Array.isArray(source.assets)) throw new Error('Edition artwork needs a v1 approved roster album')
  const seatsById = new Map(catalog.parties.flatMap(party => party.seats.flatMap(seat =>
    typeof seat.speaker === 'number' ? [[seat.id, seat.id], [String(Math.floor(seat.speaker / 100)), seat.id]]
      : [[seat.id, seat.id]])))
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
    const asset = readApprovedEditionPng(root, row)
    const { file } = asset
    assets.set(file.path, asset)
    looks[seat] = { ...looks[seat], [look]: file }
  }
  return { looks, assets: [...assets.values()], manifestSha256: createHash('sha256').update(bytes).digest('hex'), ambiguous }
}
