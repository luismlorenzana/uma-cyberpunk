
import { cyberBaseActor, parseCyberBaseSelection, type CyberBaseArt, type CyberBaseSelection } from './cyberpunk-base-art'
import { currentCyberWardrobeSlot } from './cyber-archive-media'
import type { CampaignBook, CampaignRelease, CampaignReleaseFile } from './story/campaign'
import type { EditionCatalog, EditionFixedSprite } from './story/edition'
import type { Speaker } from './story/types'

export const CYBER_DERIVED_MEDIA_POINTER = 'campaign/derived-media.json'
const sha = /^[a-f0-9]{64}$/

interface DerivedImage { sha256: string; bytes: number }

export interface CyberDerivedMedia {
  schemaVersion: 1
  auditSha256: string
  base: CyberBaseSelection
  portraits: DerivedImage[]
  spriteManifests: string[]
  masterSpriteDescriptors?: string[]
  splashes?: { auditSha256: string; images: DerivedImage[] }
  baseArt?: { auditSha256: string; images: DerivedImage[] }
}

function validImages(pins: DerivedImage[], limit: number): boolean {
  return Array.isArray(pins) && pins.length <= limit && pins.every(pin =>
    pin && typeof pin.sha256 === 'string' && sha.test(pin.sha256) && Number.isSafeInteger(pin.bytes) &&
    pin.bytes > 0 && pin.bytes <= 20 * 1024 * 1024) && new Set(pins.map(pin => pin.sha256)).size === pins.length
}

export function parseCyberDerivedMedia(value: unknown): CyberDerivedMedia {
  const row = value as CyberDerivedMedia | null
  if (row?.schemaVersion !== 1 || !sha.test(row.auditSha256) || !validImages(row.portraits, 12000) ||
      !Array.isArray(row.spriteManifests) || row.spriteManifests.length > 4000 ||
      (row.splashes !== undefined && (!row.splashes || !sha.test(row.splashes.auditSha256) ||
        !validImages(row.splashes.images, 8000))) ||
      (row.baseArt !== undefined && (!row.baseArt || !sha.test(row.baseArt.auditSha256) ||
        !validImages(row.baseArt.images, 8000))) ||
      row.spriteManifests.some(pin => typeof pin !== 'string' || !sha.test(pin)) ||
      (row.masterSpriteDescriptors !== undefined && (!Array.isArray(row.masterSpriteDescriptors) || row.masterSpriteDescriptors.length > 256 ||
        row.masterSpriteDescriptors.some(pin => typeof pin !== 'string' || !sha.test(pin)) ||
        new Set(row.masterSpriteDescriptors).size !== row.masterSpriteDescriptors.length)) ||
      new Set(row.spriteManifests).size !== row.spriteManifests.length) throw new Error('Invalid Cyberpunk derived-media retirement')
  parseCyberBaseSelection(row.base)
  return row
}

export interface CyberDerivedPresentation { retired: CyberDerivedMedia; base: CyberBaseArt }

function portraitMatches(scope: CyberDerivedPresentation) {
  const protectedBase = new Set(scope.base.actors.flatMap(actor => Object.values(actor.outfits).map(file => file.sha256)))
  const retired = new Map(scope.retired.portraits.map(pin => [pin.sha256, pin.bytes]))
  return (file: CampaignReleaseFile) => retired.get(file.sha256) === file.bytes && !protectedBase.has(file.sha256)
}

function baseArtMatches(scope: CyberDerivedPresentation) {
  const pins = new Map(scope.retired.baseArt?.images.map(row => [row.sha256, row.bytes]))
  return (file: DerivedImage) => pins.get(file.sha256) === file.bytes
}

function keepSprites<T extends { manifest: CampaignReleaseFile }>(bindings: readonly T[], scope: CyberDerivedPresentation) {
  const retired = new Set(scope.retired.spriteManifests)
  return bindings.filter(row => !retired.has(row.manifest.sha256))
}

function valuesIn(value: unknown, visit: (value: string) => void): void {
  if (typeof value === 'string') visit(value)
  else if (value instanceof Map) for (const [key, row] of value) {
    if (typeof key === 'string') visit(key)
    valuesIn(row, visit)
  }
  else if (value instanceof Set || Array.isArray(value)) for (const row of value) valuesIn(row, visit)
  else if (value && typeof value === 'object') for (const [key, row] of Object.entries(value)) {
    visit(key)
    valuesIn(row, visit)
  }
}

/** Keep original Story and release objects. Project only the files handed to the visual readers. */
export function projectCampaignDerivedMedia(book: CampaignBook, release: CampaignRelease, assets: ReadonlyMap<string, CampaignReleaseFile>,
  scope: CyberDerivedPresentation) {
  const isOldPortrait = portraitMatches(scope)
  const isOldBase = baseArtMatches(scope)
  const oldBases = new Set([...assets].filter(([, file]) => isOldBase(file)).map(([id]) => id))
  const retired = new Set([...oldBases, ...[...assets].filter(([, file]) => isOldPortrait(file)).map(([id]) => id)])
  const { assets: _declared, art, wardrobe, portraitFaces, commandCinematics, ...unrelated } = book
  const protect = (value: string) => { if (!oldBases.has(value)) retired.delete(value) }
  valuesIn(unrelated, protect)
  for (const { portraits, ...scenePresentation } of art) {
    valuesIn(scenePresentation, protect)
    for (const { asset: _portrait, ...fields } of portraits) valuesIn(fields, protect)
  }
  for (const member of wardrobe?.members ?? []) {
    const { looks, ...other } = member
    valuesIn(other, protect)
    for (const { portrait: _portrait, ...look } of Object.values(looks)) valuesIn(look, protect)
  }
  valuesIn(wardrobe?.crops, protect)
  if (commandCinematics) {
    const { actors, ...stationPresentation } = commandCinematics
    valuesIn(stationPresentation, protect)
    for (const { base: _portrait, ...other } of actors) valuesIn(other, protect)
  }
  for (const expression of portraitFaces ?? []) {
    if (!retired.has(expression.asset)) protect(expression.base)
  }

  const candidates = new Map<string, Map<string, CampaignReleaseFile>>()
  const lookup = (speaker: Speaker, look?: string) => {
    const actor = cyberBaseActor(scope.base, 'ranked', speaker)
    const slot = look && currentCyberWardrobeSlot(look)
    return slot && actor?.outfits[slot] || undefined
  }
  function offer(id: string, file?: CampaignReleaseFile) {
    if (!retired.has(id) || oldBases.has(id) || !file || isOldPortrait(file) || isOldBase(file)) return
    const choices = candidates.get(id) ?? new Map<string, CampaignReleaseFile>()
    choices.set(file.path, file)
    candidates.set(id, choices)
  }
  const members = new Map(wardrobe?.members.map(member => [member.speaker, member]))
  for (const member of members.values()) for (const [look, row] of Object.entries(member.looks)) {
    if (row.portrait) offer(row.portrait, lookup(member.speaker, look) ?? assets.get(row.dialogue ?? row.asset))
  }
  for (const scene of art) for (const portrait of scene.portraits) {
    if (candidates.has(portrait.asset)) continue
    const assigned = wardrobe?.scenes.find(row => row.scene === scene.scene)?.outfits?.find(row => row.speaker === portrait.speaker)?.look
    offer(portrait.asset, lookup(portrait.speaker, assigned ?? book.scenes.get(scene.scene)?.look))
  }

  const faces = new Set(portraitFaces?.map(row => row.asset))
  const projected = new Map(assets)
  for (const id of retired) {
    const choices = candidates.get(id)
    const neutral = !faces.has(id) && choices?.size === 1 && choices.values().next().value
    if (neutral) projected.set(id, neutral)
    else projected.delete(id)
  }
  const portraits = portraitFaces?.filter(face => !retired.has(face.asset) && !retired.has(face.base))
  const projectedWardrobe = wardrobe && { ...wardrobe, members: wardrobe.members.map(member => ({
    ...member, looks: Object.fromEntries(Object.entries(member.looks).map(([key, look]) => [
      key, look.portrait && retired.has(look.portrait) && !projected.has(look.portrait) ? { ...look, portrait: undefined } : look,
    ])),
  })) }
  const combatSprites = release.combatSprites && keepSprites(release.combatSprites, scope)
  const splash = projectCampaignSplashes({ ...book, portraitFaces: portraits, wardrobe: projectedWardrobe }, projected, scope, oldBases)
  const used = new Set([...release.files, ...release.storyPages ?? [], ...projected.values(),
    ...(combatSprites ?? []).flatMap(row => [row.manifest, row.placements, ...row.pages])].map(file => file.path))
  const omitted = new Set([...release.assets, ...(release.combatSprites ?? []).flatMap(row => [row.manifest, row.placements, ...row.pages])]
    .map(file => file.path).filter(path => !used.has(path)))
  return { assets: projected, book: splash.book, splashFallbacks: splash.ids, combatSprites, omitted }
}

/** Exact reviewed media may be omitted only from supported visual consumers. */
function projectCampaignSplashes(book: CampaignBook, assets: Map<string, CampaignReleaseFile>, scope: CyberDerivedPresentation,
  oldBases: ReadonlySet<string>) {
  const pins = new Map(scope.retired.splashes?.images.map(pin => [pin.sha256, pin.bytes]))
  const ids = new Set(oldBases)
  if (!pins.size && !ids.size) return { book, ids }
  const base = new Set(scope.base.actors.flatMap(actor => Object.values(actor.outfits).map(file => file.sha256)))
  for (const [id, file] of assets) {
    if (pins.get(file.sha256) === file.bytes && !base.has(file.sha256)) ids.add(id)
  }
  if (!ids.size) return { book, ids }

  const { assets: _declared, art, wardrobe, commandCinematics, ...other } = book
  const protect = (value: string) => { if (!oldBases.has(value)) ids.delete(value) }
  valuesIn(other, protect)
  for (const { backdrop: _backdrop, backdropCues, composition, portraits, ...scene } of art) {
    valuesIn(scene, protect)
    for (const { asset: _asset, ...cue } of backdropCues ?? []) valuesIn(cue, protect)
    for (const { asset: _asset, ...portrait } of portraits) valuesIn(portrait, protect)
    protectLayers(composition)
  }
  for (const { stationSplash: _station, mendSplash: _mend, signatureSplashes: _signature, ...member } of wardrobe?.members ?? []) {
    valuesIn(member, protect)
  }
  valuesIn(wardrobe?.scenes, protect)
  valuesIn(wardrobe?.crops, protect)
  if (commandCinematics) {
    const { actors, ...otherCinematics } = commandCinematics
    valuesIn(otherCinematics, protect)
    for (const { pose: _pose, poseFallback: _fallback, composition, ...actor } of actors) {
      valuesIn(actor, protect)
      protectLayers(composition)
    }
  }
  function protectLayers(composition?: CampaignBook['art'][number]['composition']) {
    for (const { asset: _asset, ...layer } of composition?.layers ?? []) valuesIn(layer, protect)
  }
  if (!ids.size) return { book, ids }
  for (const id of ids) assets.delete(id)
  const visible = (id?: string) => id !== undefined && !ids.has(id)
  function layers(composition?: CampaignBook['art'][number]['composition']) {
    if (!composition?.layers.some(layer => ids.has(layer.asset))) return composition
    const kept = composition.layers.filter(layer => !ids.has(layer.asset))
    return kept.length ? { ...composition, layers: kept } : undefined
  }
  return { ids, book: { ...book,
    art: art.map(scene => ({ ...scene,
      backdrop: visible(scene.backdrop) ? scene.backdrop : undefined,
      composition: layers(scene.composition),
      portraits: scene.portraits.filter(portrait => !ids.has(portrait.asset)),
    })),
    wardrobe: wardrobe && { ...wardrobe, members: wardrobe.members.map(member => ({ ...member,
      stationSplash: visible(member.stationSplash?.asset) ? member.stationSplash : undefined,
      mendSplash: visible(member.mendSplash?.asset) ? member.mendSplash : undefined,
      signatureSplashes: member.signatureSplashes?.filter(row => !ids.has(row.asset)),
    })) },
    commandCinematics: commandCinematics && { ...commandCinematics, actors: commandCinematics.actors.map(actor => ({ ...actor,
      pose: visible(actor.pose) ? actor.pose : undefined,
      poseFallback: visible(actor.poseFallback) ? actor.poseFallback : undefined,
      composition: layers(actor.composition),
    })) },
  } }
}

export function projectEditionDerivedMedia(catalog: EditionCatalog, scope: CyberDerivedPresentation) {
  const art = catalog.presentation
  const isOldBase = baseArtMatches(scope)
  const hasOldBases = Boolean(scope.retired.baseArt?.images.length)
  const visible = <T extends DerivedImage>(file: T | undefined) => file && !isOldBase(file) ? file : undefined
  const filtered = <T extends DerivedImage>(files: Record<string, T | undefined>): Record<string, T> =>
    Object.fromEntries(Object.entries(files).flatMap(([key, file]) => file && !isOldBase(file) ? [[key, file]] : []))
  const looks = hasOldBases && catalog.looks
    ? Object.fromEntries(Object.entries(catalog.looks).map(([seat, files]) => [seat, filtered(files)]))
    : catalog.looks
  if (!art) return looks === catalog.looks ? catalog : { ...catalog, looks }
  const isOldPortrait = portraitMatches(scope)
  const seats = new Map(catalog.parties.flatMap(party => party.seats.map(seat => [String(seat.speaker), seat] as const)))
  const portraits = Object.fromEntries(Object.entries(art.portraits).map(([speaker, looks]) => [speaker,
    Object.fromEntries(Object.entries(looks).map(([look, row]) => {
      const seat = seats.get(speaker), slot = currentCyberWardrobeSlot(look)
      const actor = seat && cyberBaseActor(scope.base, 'edition', seat.id)
      const approved = slot && actor?.board === seat?.board ? actor?.outfits[slot] : undefined
      const expressions = row.expressions.filter(item => !isOldPortrait(item.file) && !isOldBase(item.file))
      const neutral = isOldBase(row.neutral) ? undefined : isOldPortrait(row.neutral) && !expressions.length ? visible(approved) : row.neutral
      return neutral ? [[look, { neutral, expressions }]] : []
    }).flat()),
  ]))
  const sprites = art.sprites && keepSprites<EditionFixedSprite>(art.sprites, scope)
  const scenery = hasOldBases ? {
    backgrounds: filtered(art.backgrounds),
    scenes: Object.fromEntries(Object.entries(art.scenes).map(([id, scene]) => [id, {
      ...scene, backdrop: visible(scene.backdrop), cuts: scene.cuts?.map(cut => ({
        ...cut, image: visible(cut.image),
      })),
    }])),
    bridge: Object.fromEntries(Object.entries(art.bridge).map(([id, cues]) => [id, filtered(cues)])),
    boards: art.boards && filtered(art.boards),
  } : undefined
  return { ...catalog, looks, presentation: { ...art, ...scenery, portraits, sprites } }
}
