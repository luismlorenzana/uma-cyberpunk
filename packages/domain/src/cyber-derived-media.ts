
import { cyberBaseActor, parseCyberBaseSelection, type CyberBaseArt, type CyberBaseSelection } from './cyberpunk-base-art'
import { currentCyberWardrobeSlot } from './cyber-archive-media'
import type { CampaignBook, CampaignRelease, CampaignReleaseFile } from './story/campaign'
import type { EditionCatalog, EditionFixedSprite } from './story/edition'
import type { Speaker } from './story/types'

export const CYBER_DERIVED_MEDIA_POINTER = 'campaign/derived-media.json'
const sha = /^[a-f0-9]{64}$/

export interface CyberDerivedMedia {
  schemaVersion: 1
  auditSha256: string
  base: CyberBaseSelection
  portraits: { sha256: string; bytes: number }[]
  spriteManifests: string[]
  masterSpriteDescriptors?: string[]
}

export function parseCyberDerivedMedia(value: unknown): CyberDerivedMedia {
  const row = value as CyberDerivedMedia | null
  if (row?.schemaVersion !== 1 || !sha.test(row.auditSha256) || !Array.isArray(row.portraits) ||
      row.portraits.length > 12000 || !Array.isArray(row.spriteManifests) || row.spriteManifests.length > 4000 ||
      row.portraits.some(pin => !pin || !sha.test(pin.sha256) || !Number.isSafeInteger(pin.bytes) || pin.bytes < 1 || pin.bytes > 20 * 1024 * 1024) ||
      row.spriteManifests.some(pin => typeof pin !== 'string' || !sha.test(pin)) ||
      (row.masterSpriteDescriptors !== undefined && (!Array.isArray(row.masterSpriteDescriptors) || row.masterSpriteDescriptors.length > 256 ||
        row.masterSpriteDescriptors.some(pin => typeof pin !== 'string' || !sha.test(pin)) ||
        new Set(row.masterSpriteDescriptors).size !== row.masterSpriteDescriptors.length)) ||
      new Set(row.portraits.map(pin => pin.sha256)).size !== row.portraits.length ||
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
  const retired = new Set([...assets].filter(([, file]) => isOldPortrait(file)).map(([id]) => id))
  const { assets: _declared, art, wardrobe, portraitFaces, commandCinematics, ...unrelated } = book
  const protect = (value: string) => { retired.delete(value) }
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
    if (!retired.has(id) || !file || isOldPortrait(file)) return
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
  const used = new Set([...release.files, ...release.storyPages ?? [], ...projected.values(),
    ...(combatSprites ?? []).flatMap(row => [row.manifest, row.placements, ...row.pages])].map(file => file.path))
  const omitted = new Set([...release.assets, ...(release.combatSprites ?? []).flatMap(row => [row.manifest, row.placements, ...row.pages])]
    .map(file => file.path).filter(path => !used.has(path)))
  return { assets: projected, book: { ...book, portraitFaces: portraits, wardrobe: projectedWardrobe }, combatSprites, omitted }
}

export function projectEditionDerivedMedia(catalog: EditionCatalog, scope: CyberDerivedPresentation) {
  const art = catalog.presentation
  if (!art) return catalog
  const isOldPortrait = portraitMatches(scope)
  const seats = new Map(catalog.parties.flatMap(party => party.seats.map(seat => [String(seat.speaker), seat] as const)))
  const portraits = Object.fromEntries(Object.entries(art.portraits).map(([speaker, looks]) => [speaker,
    Object.fromEntries(Object.entries(looks).map(([look, row]) => {
      const seat = seats.get(speaker), slot = currentCyberWardrobeSlot(look)
      const actor = seat && cyberBaseActor(scope.base, 'edition', seat.id)
      const approved = slot && actor?.board === seat?.board ? actor?.outfits[slot] : undefined
      const expressions = row.expressions.filter(item => !isOldPortrait(item.file))
      const neutral = isOldPortrait(row.neutral) && !expressions.length ? approved : row.neutral
      return neutral ? [[look, { neutral, expressions }]] : []
    }).flat()),
  ]))
  const sprites = art.sprites && keepSprites<EditionFixedSprite>(art.sprites, scope)
  return { ...catalog, presentation: { ...art, portraits, sprites } }
}
