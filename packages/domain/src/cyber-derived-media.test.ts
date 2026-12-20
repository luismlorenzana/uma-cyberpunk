
import { describe, expect, it } from 'vitest'
import { parseCyberDerivedMedia, projectCampaignDerivedMedia, projectEditionDerivedMedia } from './cyber-derived-media'
import type { CyberBaseArt } from './cyberpunk-base-art'
import type { CampaignBook, CampaignCombatSprite, CampaignRelease } from './story/campaign'
import type { EditionCatalog } from './story/edition'

const pin = (tag: string, extension = 'png') => ({ sha256: tag.repeat(64), bytes: 17,
  path: 'campaign/files/pack.' + tag.repeat(64) + '.' + extension })
const neutral = { ...pin('f'), width: 30, height: 30 }
const actor = 9000001
const file = (id: string, tag: string) => ({ id, ...pin(tag) })
const expression = file('retired-portrait', 'a'), face = file('old-smile', 'b')
const renewed = file('new-expression', 'c'), protectedFace = file('newer-face', 'e'), shared = file('scene-splash', 'd')
const book = {
  story: { invented: true }, scenes: new Map(), art: [{ scene: 'invented-scene', backdrop: shared.id,
    portraits: [{ speaker: actor, asset: expression.id }],
    backdropCues: [{ at: 'steps[0]', asset: shared.id, timing: 'after' }],
    composition: { layers: [{ asset: shared.id }] } }],
  portraitFaces: [{ speaker: actor, base: expression.id, asset: face.id }, { speaker: actor, base: renewed.id, asset: protectedFace.id }],
  wardrobe: { crops: [], scenes: [], members: [{ speaker: actor, looks: { pilot: { asset: renewed.id, portrait: expression.id } } }] },
} as unknown as CampaignBook
const oldBundle = { manifest: pin('1', 'json'), placements: pin('2', 'json'), pages: [pin('3'), pin('4')] } as CampaignCombatSprite
const newBundle = { manifest: pin('5', 'json'), placements: pin('6', 'json'), pages: [pin('4'), pin('7')] } as CampaignCombatSprite
const release = { release: 'archive-fixture', files: [], assets: [expression, face, renewed, protectedFace, shared],
  combatSprites: [oldBundle, newBundle] } as unknown as CampaignRelease
const base: CyberBaseArt = { schemaVersion: 1, rankerRevision: 1,
  actors: [{ actorId: 'invented-actor', board: 'uma', ranked: actor, edition: 'invented-seat', outfits: { pilot: neutral } }] }
const retired = parseCyberDerivedMedia({ schemaVersion: 1, auditSha256: '8'.repeat(64), base: {
  ...pin('9', 'json'), schemaVersion: 1, release: 'base-' + '9'.repeat(24),
}, portraits: [expression, face, shared].map(({ sha256, bytes }) => ({ sha256, bytes })), spriteManifests: [oldBundle.manifest.sha256] })
const scope = { retired, base }
const project = (source: CampaignBook, policy = scope) => projectCampaignDerivedMedia(source, release,
  new Map(release.assets.map(row => [row.id, row])), policy)

describe('derived media in an archived release', () => {
  it('keeps Story, timed and composed splash art, and current face and sprite bindings', () => {
    const result = project(book)
    expect(result.book.story).toBe(book.story)
    expect(result.book.art).toBe(book.art)
    expect(result.assets.get(expression.id)).toBe(neutral)
    expect(result.assets.has(face.id)).toBe(false)
    expect(result.assets.get(shared.id)).toBe(shared)
    expect(result.book.portraitFaces).toEqual([book.portraitFaces![1]])
    expect(result.combatSprites).toEqual([newBundle])
    expect(result.omitted.has(oldBundle.placements.path)).toBe(true)
    expect(result.omitted.has(oldBundle.pages[1]!.path)).toBe(false)
    expect(release.combatSprites).toEqual([oldBundle, newBundle])
  })

  it('keeps a base still required by a newer face and uses the same pinned wardrobe when Standard Base Art is absent', () => {
    const newer = { ...book, portraitFaces: [...book.portraitFaces!, { speaker: actor, base: expression.id, asset: protectedFace.id }] }
    expect(project(newer as CampaignBook).assets.get(expression.id)).toBe(expression)
    expect(project(book, { ...scope, base: { ...base, actors: [] } }).assets.get(expression.id)).toBe(renewed)
  })

  it('keeps Edition cue and board bindings while filtering old visual bundles', () => {
    const presentation = {
      backgrounds: {}, scenes: {}, bridge: {}, boards: { board: shared },
      portraits: { [actor]: { pilot: { neutral: expression, expressions: [{ emote: 'smile', file: face }] } } },
      sprites: [oldBundle, newBundle],
    }
    const catalog = { presentation, parties: [{ seats: [{ id: 'invented-seat', speaker: actor, board: 'uma' }] }] } as unknown as EditionCatalog
    const result = projectEditionDerivedMedia(catalog, scope)
    expect(result.presentation?.portraits[String(actor)]?.pilot).toEqual({ neutral, expressions: [] })
    expect(result.presentation?.boards).toBe(presentation.boards)
    expect(result.presentation?.sprites).toEqual([newBundle])
  })
})

it('detaches reviewed splash uses without shifting authored cues or dropping surviving layers', () => {
  const pose = file('current-pose', '6')
  const oldOnly = { layers: [{ asset: shared.id }] }
  const art = [{ ...book.art[0]!, composition: { layers: [{ asset: shared.id }, { asset: pose.id }] } }]
  const wardrobe = { ...book.wardrobe!, members: [{ ...book.wardrobe!.members[0]!,
    stationSplash: { asset: shared.id, width: 40, height: 60 },
    mendSplash: { asset: shared.id, width: 40, height: 60 } }] }
  const station = { speaker: actor, pose: shared.id, poseFallback: pose.id, composition: oldOnly, orders: { fire: 'fixed' } }
  const source = { ...book, art, wardrobe, commandCinematics: { actors: [station], encounters: [], stations: [] } } as unknown as CampaignBook
  const manifest = { ...release, assets: [...release.assets, pose] }
  const policy = parseCyberDerivedMedia({ ...retired,
    splashes: { auditSha256: '7'.repeat(64), images: [{ sha256: shared.sha256, bytes: shared.bytes }] } })
  const read = (current: CampaignBook, pins = policy) => projectCampaignDerivedMedia(current, manifest,
    new Map(manifest.assets.map(row => [row.id, row])), { ...scope, retired: pins })
  const result = read(source)
  expect(result.book.story).toBe(source.story)
  expect(result.book.art[0]?.backdrop).toBeUndefined()
  expect(result.book.art[0]?.backdropCues).toBe(source.art[0]?.backdropCues)
  expect(result.book.art[0]?.composition?.layers).toEqual([{ asset: pose.id }])
  expect(result.book.wardrobe?.members[0]?.stationSplash).toBeUndefined()
  expect(result.book.wardrobe?.members[0]?.mendSplash).toBeUndefined()
  expect(result.book.commandCinematics?.actors[0]).toMatchObject({ pose: undefined, poseFallback: pose.id, composition: undefined, orders: station.orders })
  expect(result.splashFallbacks).toEqual(new Set([shared.id]))
  expect(result.omitted.has(shared.path)).toBe(true)
  expect(source.art[0]?.backdrop).toBe(shared.id)
  expect(result.assets.get(pose.id)).toBe(pose)

  const sharedAuthoredEffect = { ...source, commandCinematics: { ...source.commandCinematics!,
    effects: [{ kind: 'hit', slot: 'space', composition: oldOnly }] } } as unknown as CampaignBook
  expect(read(sharedAuthoredEffect).omitted.has(shared.path)).toBe(false)
  const differentSize = { ...policy, splashes: { ...policy.splashes!, images: [{ sha256: shared.sha256, bytes: shared.bytes + 1 }] } }
  expect(read(source, differentSize).omitted.has(shared.path)).toBe(false)
  expect(() => parseCyberDerivedMedia({ ...policy, splashes: { auditSha256: '7'.repeat(64), images: [shared, shared] } })).toThrow()
})

it('drops an unpublished base across scene, roster and Edition looks without removing its Story cues', () => {
  const policy = parseCyberDerivedMedia({ ...retired, baseArt: {
    auditSha256: '6'.repeat(64), images: [shared, expression],
  } })
  const result = project(book, { ...scope, retired: policy })
  expect(result.book.story).toBe(book.story)
  expect(result.book.art[0]?.backdropCues).toBe(book.art[0]?.backdropCues)
  expect(result.book.art[0]?.portraits).toEqual([])
  expect(result.book.wardrobe?.members[0]?.looks.pilot?.portrait).toBeUndefined()
  expect(result.assets.has(expression.id)).toBe(false)
  expect(result.assets.has(shared.id)).toBe(false)
  expect(result.assets.get(renewed.id)).toBe(renewed)
  expect(result.omitted.has(shared.path)).toBe(true)

  const scene = { backdrop: shared, cuts: [{ step: 'steps[0]', timing: 'after', image: shared }] }
  const catalog = { looks: { seat: { pilot: expression, street: renewed } }, presentation: {
    backgrounds: { old: shared, current: renewed }, scenes: { scene }, bridge: {}, portraits: {},
  }, parties: [] } as unknown as EditionCatalog
  const projected = projectEditionDerivedMedia(catalog, { ...scope, retired: policy })
  expect(projected.looks).toEqual({ seat: { street: renewed } })
  expect(projected.presentation?.backgrounds).toEqual({ current: renewed })
  expect(projected.presentation?.scenes.scene).toEqual({
    backdrop: undefined, cuts: [{ step: 'steps[0]', timing: 'after', image: undefined }],
  })
  expect(catalog.presentation?.scenes.scene).toBe(scene)
})
