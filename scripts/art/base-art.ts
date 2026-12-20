import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  CYBER_BASE_BOARDS, CYBER_BASE_POINTER, CYBER_BASE_SLOTS, parseCyberBaseArt, parseCyberBaseSelection, retiredCyberBaseLook,
  type CyberBaseActor, type CyberBaseArt, type CyberBaseBoard, type CyberBaseSelection,
} from '../../packages/domain/src/cyberpunk-base-art'
import { concurrent } from './concurrent'
import { sha } from './model'
import { immutable, verify } from './publish'
import { image } from './sources'
import { CAMPAIGN_PREFIX, GcsArtStorage, type ArtStorage } from './storage'

interface StandardRow {
  actorId: string; board: CyberBaseBoard; number: number; outfit: string; path: string; sha256: string; bytes: number
}
interface Handoff {
  schemaVersion: 1; world: 'uma-cyberpunk'; standardOnly: true; rankerRevision: number
  indexes: Record<CyberBaseBoard, string>
  actors: Array<Omit<CyberBaseActor, 'outfits'>>
  assets: StandardRow[]
}
interface BoardAsset { actorId: string; path: string; sha256: string; bytes: number; width: number; height: number }

const pointer = CAMPAIGN_PREFIX + CYBER_BASE_POINTER
const boardPath = (board: CyberBaseBoard) => 'character-art/uma-cyberpunk/' + board + '/base-art/board-index.json'
const mediaPath = /^uma-cyberpunk\/(uma|human|elf|devil|angel)\/base-art\/images\/[a-z0-9-]+\.([a-f0-9]{16})\.(png|webp)$/
const privateMarker = /(?:^|[/-])(?:private|owner-only|personal-studio)(?:[./-]|$)/i

export async function compileCyberBaseArt(storage: Pick<ArtStorage, 'read'>, handoff: Handoff) {
  if (handoff?.schemaVersion !== 1 || handoff.world !== 'uma-cyberpunk' || handoff.standardOnly !== true ||
      !Array.isArray(handoff.actors) || !Array.isArray(handoff.assets) || !handoff.indexes) {
    throw new Error('Expected an approved standard Cyberpunk Base Art handoff')
  }
  const catalog = new Map<CyberBaseBoard, BoardAsset[]>()
  await concurrent(CYBER_BASE_BOARDS, async board => {
    const found = await storage.read(boardPath(board))
    if (!found || sha(found.bytes) !== handoff.indexes[board]) throw new Error(board + ' Base Art index differs from the approved handoff')
    const data = JSON.parse(found.bytes.toString('utf8'))
    if (data?.schemaVersion !== 1 || data.kind !== 'uma-franchise-art-catalog' || data.world !== handoff.world ||
        data.board !== board || data.category !== 'base-art' || data.rankerRevision !== handoff.rankerRevision ||
        !Array.isArray(data.assets)) throw new Error(board + ' is not the pinned standard Cyberpunk Base Art board')
    catalog.set(board, data.assets)
  })
  const actors = new Map(handoff.actors.map(({ actorId, board, edition, ranked }) =>
    [actorId, { actorId, board, ...(edition === undefined ? {} : { edition }), ...(ranked === undefined ? {} : { ranked }), outfits: {} } satisfies CyberBaseActor]))
  if (actors.size !== handoff.actors.length) throw new Error('Duplicate stable actor in the handoff')
  const resolved: { source: string; pin: NonNullable<CyberBaseActor['outfits'][keyof CyberBaseActor['outfits']]> }[] = []
  const sources = new Set<string>()
  for (const row of handoff.assets) {
    const slot = CYBER_BASE_SLOTS.find(slot => slot.number === row.number && (slot.source as readonly string[]).includes(row.outfit))
    const actor: CyberBaseActor | undefined = actors.get(row.actorId)
    const match = mediaPath.exec(row.path)
    if (!slot || retiredCyberBaseLook(row.outfit) || !actor || row.board !== actor.board || actor.outfits[slot.id] ||
        !match || row.outfit === 'combat-station' && match[1] === 'uma' || privateMarker.test(row.path) || match[2] !== row.sha256?.slice(0, 16) || sources.has(row.path)) {
      throw new Error('Invalid, retired, private or duplicate Base Art slot binding')
    }
    const candidates = catalog.get(row.board)?.filter(asset => asset.actorId === row.actorId && asset.path === row.path)
    const asset = candidates?.[0]
    if (candidates?.length !== 1 || !asset || asset.sha256 !== row.sha256 || asset.bytes !== row.bytes) {
      throw new Error('Base Art actor, board or media pin differs from the standard index')
    }
    sources.add(row.path)
    const { bytes, sha256, width, height } = asset
    const path = 'campaign/files/pack.' + sha256 + '.' + match[3]
    const pin = { path, bytes, sha256, width, height }
    actor.outfits[slot.id] = pin
    resolved.push({ source: 'character-art/' + asset.path, pin })
  }
  const manifest: CyberBaseArt = parseCyberBaseArt({ schemaVersion: 1, rankerRevision: handoff.rankerRevision,
    actors: [...actors.values()].sort((a, b) => a.actorId.localeCompare(b.actorId)) })
  const bytes = Buffer.from(JSON.stringify(manifest))
  const digest = sha(bytes)
  const selection: CyberBaseSelection = { schemaVersion: 1, release: 'base-' + digest.slice(0, 24), sha256: digest,
    path: 'campaign/files/pack.' + digest + '.json', bytes: bytes.length }
  const coverage = {
    actors: manifest.actors.length,
    availableBoardAssets: [...catalog.values()].reduce((sum, row) => sum + row.length, 0),
    boundAssets: handoff.assets.length,
    edition: manifest.actors.filter(row => row.edition !== undefined).length,
    ranked: manifest.actors.filter(row => row.ranked !== undefined).length,
    slots: Object.fromEntries(CYBER_BASE_SLOTS.map(({ id }) => [id, {
      edition: manifest.actors.filter(row => row.edition !== undefined && row.outfits[id]).length,
      ranked: manifest.actors.filter(row => row.ranked !== undefined && row.outfits[id]).length,
    }])),
  }
  return { manifest, selection, bytes, resolved, coverage }
}

export async function stageCyberBaseArt(storage: ArtStorage, handoff: Handoff) {
  const build = await compileCyberBaseArt(storage, handoff)
  const pending = new Map<string, Promise<unknown>>()
  await concurrent(build.resolved, async ({ source, pin }) => {
    const from = await storage.read(source)
    if (!from) throw new Error('Approved standard Base Art media is unavailable')
    const checked = await image(pin.path, from.bytes, { ...pin })
    if (!pin.path.endsWith(checked.extension)) throw new Error('Approved standard Base Art extension differs from the image format')
    let write = pending.get(pin.path)
    if (!write) {
      write = immutable(storage, CAMPAIGN_PREFIX + pin.path, from.bytes)
      pending.set(pin.path, write)
    }
    await write
  })
  await immutable(storage, CAMPAIGN_PREFIX + build.selection.path, build.bytes)
  return { selection: build.selection, coverage: build.coverage }
}

export async function verifyCyberBaseArt(storage: ArtStorage, selection: CyberBaseSelection) {
  const manifest = await storage.read(CAMPAIGN_PREFIX + selection.path)
  if (!manifest) throw new Error('Stage the exact Base Art manifest before verifying')
  verify(selection, manifest.bytes)
  const art = parseCyberBaseArt(JSON.parse(manifest.bytes.toString('utf8')))
  const files = new Map(art.actors.flatMap(actor => Object.values(actor.outfits).map(file => [file.path, file] as const)))
  await concurrent([...files.values()], async pin => {
    const found = await storage.read(CAMPAIGN_PREFIX + pin.path)
    if (!found) throw new Error('A staged Base Art payload is missing')
    verify(pin, found.bytes)
  })
  return art
}

export async function selectCyberBaseArt(storage: ArtStorage, selection: CyberBaseSelection, expected: string) {
  const current = await storage.read(pointer)
  if ((current?.generation ?? '0') !== expected || !/^\d+$/.test(expected)) throw new Error('Base Art selection generation changed')
  await verifyCyberBaseArt(storage, selection)
  const bytes = Buffer.from(JSON.stringify(selection))
  if (!current?.bytes.equals(bytes)) await storage.put(pointer, bytes, expected)
  const selected = await storage.read(pointer)
  if (!selected?.bytes.equals(bytes)) throw new Error('Base Art selection readback failed')
  return { ...selection, generation: selected.generation }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [action, source, expected, ...extra] = process.argv.slice(2)
  async function run() {
    const storage = new GcsArtStorage()
    if (action === 'selection' && !source) {
      const selected = await storage.read(pointer)
      return selected ? { ...parseCyberBaseSelection(JSON.parse(selected.bytes.toString('utf8'))), generation: selected.generation } : { generation: '0' }
    }
    if (!source || extra.length) throw new Error('Use selection, audit|stage <standard-handoff.json>, verify <selection.json>, or select <standard-handoff.json> <generation>')
    const input = JSON.parse(await readFile(source, 'utf8'))
    if (action === 'audit' && !expected) {
      const build = await compileCyberBaseArt(storage, input)
      return { selection: build.selection, coverage: build.coverage }
    }
    if (action === 'stage' && !expected) return stageCyberBaseArt(storage, input)
    if (action === 'verify' && !expected) {
      const selection = parseCyberBaseSelection(input)
      await verifyCyberBaseArt(storage, selection)
      return selection
    }
    if (action === 'select' && expected) {
      const build = await compileCyberBaseArt(storage, input)
      return selectCyberBaseArt(storage, build.selection, expected)
    }
    throw new Error('Invalid Base Art publisher action or missing generation')
  }
  void run().then(result => console.log(JSON.stringify(result)), (error: Error) => { console.error(error.message); process.exitCode = 1 })
}
