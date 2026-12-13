import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import type { EditionCatalog, EditionPresentation } from '../../packages/domain/src/index'
import { approvedOutfits, readApprovedEditionPng } from './edition-looks'

interface ApprovedOutput {
  expression: string
  sha256: string
}

interface AlbumOutfit {
  character: string
  unitId: string
  outfit: string
  sourceAssetId: string
  sourceSha256: string
  baseSha256: string
  outputs: ApprovedOutput[]
}

interface PortraitOutfit extends AlbumOutfit {
  base: string
  width: number
  height: number
  neutralOwnerApproved: boolean
  approval?: { status?: string }
  outputs: (ApprovedOutput & { image: string; ownerApproved?: boolean; reviewStatus?: string })[]
}

const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const key = (row: AlbumOutfit) => [row.unitId, row.outfit, row.character].join(':')
const emoteKey = /^[a-z0-9][a-z0-9-]{0,95}$/

export function readEditionExpressionAlbum(dir: string, catalog: EditionCatalog) {
  const root = realpathSync(dir)
  const manifestBytes = readFileSync(resolve(root, 'manifest.json'))
  const approvalBytes = readFileSync(resolve(root, 'approval.json'))
  const album = JSON.parse(manifestBytes.toString('utf8')) as { schemaVersion?: number; assets?: PortraitOutfit[] }
  const approval = JSON.parse(approvalBytes.toString('utf8')) as { schemaVersion?: number; status?: string; assets?: AlbumOutfit[] }
  if (album?.schemaVersion !== 1 || approval?.schemaVersion !== 1 || approval.status !== 'approved' ||
      !Array.isArray(album.assets) || !Array.isArray(approval.assets)) throw new Error('Expected an approved edition dialogue portrait album')
  const votes = new Map<string, AlbumOutfit>()
  for (const row of approval.assets) {
    if (votes.has(key(row)) || !Array.isArray(row.outputs)) throw new Error('Duplicate or invalid expression outfit approval')
    votes.set(key(row), row)
  }
  const seats = new Map(catalog.parties.flatMap(party => party.seats.flatMap(seat =>
    typeof seat.speaker === 'number' ? [[seat.id, seat], [String(Math.floor(seat.speaker / 100)), seat]] as const
      : [[seat.id, seat]] as const)))
  const portraits: EditionPresentation['portraits'] = {}
  const skipped: { outfit: string; reason: string }[] = []
  const assets: ReturnType<typeof readApprovedEditionPng>[] = []
  let outfits = 0
  let expressions = 0
  for (const row of album.assets) {
    const seat = seats.get(row.unitId)
    const look = Object.hasOwn(approvedOutfits, row.outfit) ? approvedOutfits[row.outfit] : undefined
    const base = seat && look && catalog.looks?.[seat.id]?.[look]
    if (!base || !seat || !look || base.sha256 !== row.sourceSha256) {
      skipped.push({ outfit: key(row), reason: 'No matching approved wardrobe source in this edition' })
      continue
    }
    if (!row.neutralOwnerApproved || row.approval?.status !== 'approved') continue
    const vote = votes.get(key(row))
    if (!vote || vote.sourceSha256 !== row.sourceSha256 || vote.sourceAssetId !== row.sourceAssetId ||
        vote.baseSha256 !== row.baseSha256 || !Array.isArray(row.outputs)) throw new Error('Expression neutral does not match the owner approval')
    const speakerId = String(seat.speaker)
    const wardrobe = portraits[speakerId] ??= {}
    if (wardrobe[look]) throw new Error('Multiple approved expressions for the same edition outfit')
    const read = (id: string, image: string, sha256: string) => {
      const png = readApprovedEditionPng(root, { id, image, sha256, width: row.width, height: row.height, approval: { status: 'approved', sha256 } })
      assets.push(png)
      return png.file
    }
    const neutral = read(`${key(row)}:neutral`, row.base, row.baseSha256)
    const approvedOutputs = new Map(vote.outputs.map(output => [output.expression, output.sha256]))
    const seen = new Set<string>()
    const reviewed = row.outputs.filter(output => output.ownerApproved === true && output.reviewStatus === 'approved').map(output => {
      if (!emoteKey.test(output.expression) || output.expression === 'neutral' || seen.has(output.expression) ||
          approvedOutputs.get(output.expression) !== output.sha256) throw new Error('Expression PNG does not match the owner approval')
      seen.add(output.expression)
      return { emote: output.expression, file: read(`${key(row)}:${output.expression}`, output.image, output.sha256) }
    })
    wardrobe[look] = { neutral, expressions: reviewed }
    outfits += 1
    expressions += reviewed.length
  }
  const manifestSha256 = sha(manifestBytes)
  const approvalSha256 = sha(approvalBytes)
  return { portraits, assets, outfits, expressions, skipped, manifestSha256, approvalSha256,
    revision: sha(Buffer.from(manifestSha256 + approvalSha256)) }
}
