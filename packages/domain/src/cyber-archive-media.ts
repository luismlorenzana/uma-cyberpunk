import { CYBER_BASE_SLOTS, cyberBaseSlot, parseCyberBaseSelection, retiredCyberBaseLook, type CyberBaseActor, type CyberBaseArt, type CyberBaseFile, type CyberBaseSelection, type CyberBaseSlot } from './cyberpunk-base-art'
import { CAMPAIGN_RELEASE_PATH, type CampaignBook, type CampaignRelease, type CampaignReleaseFile } from './story/campaign'
import { walkSteps } from './story/steps'
import type { Speaker } from './story/types'
import { EDITION_ARCHIVE, type EditionArtFile, type EditionCatalog, type EditionRelease } from './story/edition'

const hex = /^[a-f0-9]{64}$/
const image = /^(?:edition\/art\/([a-f0-9]{64})\.png|campaign\/files\/pack\.([a-f0-9]{64})\.(?:png|webp))$/
const actor = /^[a-z0-9][a-z0-9-]{0,95}$/
const slots = new Set<string>(CYBER_BASE_SLOTS.map(row => row.id))

export const CYBER_ARCHIVE_MEDIA_POINTER = 'campaign/archive-media.json'
export const CYBER_ARCHIVE_MEDIA_PATH = /^campaign\/media\/scope\.[a-f0-9]{64}\.json$/
export function cyberArchiveMediaPath(scopeSha256: string) {
  if (!hex.test(scopeSha256)) throw new Error('Invalid archive media fingerprint')
  return 'campaign/media/scope.' + scopeSha256 + '.json'
}

export interface CyberArchiveMediaIndex { schemaVersion: 1; archives: Record<string, EditionArtFile> }

export function parseCyberArchiveMediaIndex(value: unknown): CyberArchiveMediaIndex {
  const index = value as CyberArchiveMediaIndex | null
  if (index?.schemaVersion !== 1 || !index.archives || typeof index.archives !== 'object' || Array.isArray(index.archives) ||
      Object.entries(index.archives).some(([sha, pin]) => !hex.test(sha) || !pin || !hex.test(pin.sha256) ||
        pin.path !== cyberArchiveMediaPath(pin.sha256) || !Number.isSafeInteger(pin.bytes) || pin.bytes < 1 || pin.bytes > 2 * 1024 * 1024)) {
    throw new Error('Invalid Cyberpunk archive media selection')
  }
  return index
}

export function currentCyberWardrobeSlot(look: string): CyberBaseSlot | undefined {
  if (look === 'ship-casual') return 'spring'
  if (look === 'expedition') return 'body-armor'
  return cyberBaseSlot(look)
}

interface ResolvedImage { old: EditionArtFile; replacement: Decision; current?: CyberBaseFile; actor?: CyberBaseActor; unusedAliases?: string[] }
export interface CyberMasterArmorIdentity {
  version: string; manifestSha256: string; speaker: number; character: number
}
export interface CyberArchiveArmorSource {
  catalog: string; generation: string; path: string; file: CyberBaseFile; master?: CyberMasterArmorIdentity
}
// Published art is filed by the five groups; the four older folder names stay readable for pins already recorded.
const armorSourcePath = /^character-art\/uma-cyberpunk\/(uma|gen|hsr|wuwa|zzz|human|elf|devil|angel)\/base-art\/images\/([a-z0-9-]+-(?:body|full-combat)-armor(?:-[a-z0-9-]+)?)\.([a-f0-9]{16})\.png$/
export function validCyberArchiveArmorSource(source: CyberArchiveArmorSource) {
  const { catalog, generation, path, file, master } = source
  const match = typeof path === 'string' && armorSourcePath.exec(path)
  return !!match && !/(?:^|-)helmet(?:ed)?(?:-|$)/.test(match[2]!) && catalog === 'character-art/uma-cyberpunk/' + match[1] + '/base-art/index.json' &&
    typeof generation === 'string' && /^[1-9]\d*$/.test(generation) &&
    (match[1] === 'uma' ? !!master && /^[a-f0-9]{12}$/.test(master.version) && hex.test(master.manifestSha256) &&
      [master.speaker, master.character].every(n => Number.isSafeInteger(n) && n > 0) : master === undefined) &&
    !!file && hex.test(file.sha256) && file.sha256.startsWith(match[3]!) &&
    file.path === 'campaign/files/pack.' + file.sha256 + '.png' &&
    Number.isSafeInteger(file.bytes) && file.bytes >= 1 && file.bytes <= 20 * 1024 * 1024 &&
    [file.width, file.height].every(n => Number.isSafeInteger(n) && n >= 1 && n <= 8192)
}

type Decision =
  | { kind: 'current' | 'face-neutral'; actorId: string; slot: CyberBaseSlot }
  | { kind: 'neutral'; actorId: string; slot: CyberBaseSlot; source?: CyberArchiveArmorSource }
  | { kind: 'native' }
interface ImageRule { original: EditionArtFile; replacement: Decision; unusedAliases?: string[] }
export interface CyberArchiveMedia {
  schemaVersion: 1
  archive: { path: string; sha256: string }
  base: CyberBaseSelection
  images: ImageRule[]
}

const sameFile = (a: EditionArtFile | undefined, b: EditionArtFile) =>
  !!a && a.path === b.path && a.sha256 === b.sha256 && a.bytes === b.bytes

export function parseCyberArchiveMedia(value: unknown): CyberArchiveMedia {
  const scope = value as CyberArchiveMedia | null
  if (scope?.schemaVersion !== 1 || typeof scope.archive?.path !== 'string' ||
      ![EDITION_ARCHIVE, CAMPAIGN_RELEASE_PATH].some(pattern => pattern.test(scope.archive.path)) ||
      !hex.test(scope.archive.sha256) || !Array.isArray(scope.images) || !scope.images.length || scope.images.length > 4096) {
    throw new Error('Invalid Cyberpunk archive media scope')
  }
  parseCyberBaseSelection(scope.base)
  const seen = new Set<string>()
  for (const row of scope.images) {
    const pin = row?.original
    const path = typeof pin?.path === 'string' ? image.exec(pin.path) : null
    const expected = path?.[1] ?? path?.[2]
    if (!pin || !expected || expected !== pin.sha256 || !Number.isSafeInteger(pin.bytes) || pin.bytes < 1 ||
        pin.bytes > 20 * 1024 * 1024 || seen.has(pin.path) || !row.replacement ||
        (row.unusedAliases !== undefined && (!Array.isArray(row.unusedAliases) || row.unusedAliases.length > 256 ||
          row.unusedAliases.some(alias => typeof alias !== 'string' || !actor.test(alias)) ||
          new Set(row.unusedAliases).size !== row.unusedAliases.length)) ||
        (row.replacement.kind !== 'native' &&
          (!['current', 'neutral', 'face-neutral'].includes(row.replacement.kind) ||
            typeof row.replacement.actorId !== 'string' || !actor.test(row.replacement.actorId) || !slots.has(row.replacement.slot) ||
            (row.replacement.kind === 'neutral' && row.replacement.source !== undefined &&
              (row.replacement.slot !== 'body-armor' || !row.replacement.source || !validCyberArchiveArmorSource(row.replacement.source)))))) {
      throw new Error('Invalid or duplicate Cyberpunk archive image rule')
    }
    seen.add(pin.path)
  }
  return scope
}

export function createCyberArchiveMediaResolver(scope: CyberArchiveMedia, path: string, sha256: string,
  release: EditionRelease | CampaignRelease, base: CyberBaseArt) {
  if (scope.archive.path !== path || scope.archive.sha256 !== sha256) throw new Error('Archive media scope differs from the exact manifest')
  const required = 'pages' in release ? release.pages : [...release.files, ...release.storyPages ?? [],
    ...(release.combatSprites ?? []).flatMap(sprite => [sprite.manifest, sprite.placements, ...sprite.pages])]
  const original = new Map(('pages' in release ? release.art ?? [] : release.assets).map(file => [file.path, file]))
  const fixed = new Set(required.map(file => file.path))
  const actors = new Map(base.actors.map(actor => [actor.actorId, actor]))
  const rules = new Map<string, ResolvedImage>(scope.images.map((row): [string, ResolvedImage] => {
    const { original: old, replacement, unusedAliases } = row
    if (!sameFile(original.get(old.path), old) || fixed.has(old.path)) {
      throw new Error('Archive media rule does not name an optional pinned image')
    }
    if (unusedAliases?.some(id => 'pages' in release || !release.assets.some(asset => asset.id === id && asset.path === old.path))) {
      throw new Error('An unused archive alias must identify the exact Ranked image')
    }
    if (replacement.kind === 'native') return [old.path, { old, replacement, unusedAliases }] as const
    if (replacement.kind === 'neutral' && replacement.source) {
      if ('pages' in release || replacement.source.file.path === old.path) throw new Error('Supplemental armor requires a Ranked archive')
      return [old.path, { old, replacement, current: replacement.source.file, unusedAliases }]
    }
    const owner = actors.get(replacement.actorId)
    const current = owner?.outfits[replacement.slot]
    if (!owner || !current || current.path === old.path) {
      throw new Error('Archive media replacement is absent from approved Standard Base Art')
    }
    return [old.path, { old, replacement, current, actor: owner, unusedAliases }]
  }))
  return rules
}

export type CyberArchiveMediaResolver = ReturnType<typeof createCyberArchiveMediaResolver>

export function applyEditionArchiveMedia(catalog: EditionCatalog, rules: CyberArchiveMediaResolver) {
  const used = new Set<string>()
  const seats = catalog.parties.flatMap(party => party.seats)
  const bySeat = new Map(seats.map(seat => [seat.id, seat]))
  const bySpeaker = new Map(seats.map(seat => [String(seat.speaker), seat]))
  function wardrobe(file: EditionArtFile, seat: typeof seats[number] | undefined, look: string, expressions = 0) {
    const rule = rules.get(file.path)
    if (!rule) return file
    if (!seat || !rule.actor || !rule.current ||
        (rule.replacement.kind !== 'neutral' && (rule.replacement.kind !== 'current' || expressions)) ||
        rule.actor.edition !== seat.id || rule.actor.board !== seat.board || currentCyberWardrobeSlot(look) !== rule.replacement.slot ||
        !sameFile(file, rule.old)) throw new Error('Archive media replacement changes the approved Edition portrait, actor or outfit')
    used.add(file.path)
    return rule.current
  }
  function scenery(file?: EditionArtFile) {
    const rule = file && rules.get(file.path)
    if (!rule) return file
    if (rule.replacement.kind !== 'native' || !sameFile(file, rule.old)) throw new Error('Archive scenery needs a native presentation rule')
    used.add(rule.old.path)
    return undefined
  }
  function mount<T extends Record<string, EditionArtFile | undefined>>(values: T): T {
    return Object.fromEntries(Object.entries(values).flatMap(([key, file]) => {
      const next = scenery(file)
      return next ? [[key, next]] : []
    })) as T
  }
  const looks = catalog.looks && Object.fromEntries(Object.entries(catalog.looks).map(([seat, outfits]) => [seat,
    Object.fromEntries(Object.entries(outfits).map(([look, file]) => [look, wardrobe(file, bySeat.get(seat), look)]))]))
  const original = catalog.presentation
  const presentation = original && {
    ...original,
    portraits: Object.fromEntries(Object.entries(original.portraits).map(([speaker, outfits]) => [speaker,
      Object.fromEntries(Object.entries(outfits).map(([look, row]) => {
        const seat = bySpeaker.get(speaker)
        const originalNeutral = rules.get(row.neutral.path)
        const neutral = wardrobe(row.neutral, seat, look, row.expressions.length)
        const expressions = row.expressions.filter(expression => {
          const retired = rules.get(expression.file.path)
          if (retired) {
            if (retired.replacement.kind !== 'face-neutral' || !seat || retired.actor?.edition !== seat.id ||
                retired.actor.board !== seat.board || retired.replacement.slot !== currentCyberWardrobeSlot(look) ||
                !sameFile(retired.current, neutral) || !sameFile(expression.file, retired.old)) {
              throw new Error('Archive expression fallback requires the approved current Edition Neutral')
            }
            used.add(retired.old.path)
            return false
          }
          return originalNeutral?.replacement.kind !== 'neutral'
        })
        return [look, { ...row, neutral, expressions }]
      }))])),
    backgrounds: mount(original.backgrounds),
    boards: original.boards && mount(original.boards),
    bridge: Object.fromEntries(Object.entries(original.bridge).map(([sortie, cues]) => [sortie, mount(cues)])),
    scenes: Object.fromEntries(Object.entries(original.scenes).map(([scene, row]) => [scene, {
      ...row, backdrop: scenery(row.backdrop), cuts: row.cuts?.map(cut => ({ ...cut, image: scenery(cut.image) })),
    }])),
  }
  if (used.size !== rules.size) throw new Error('Archive media rule has no supported Edition consumer')
  return { ...catalog, looks, presentation }
}

/** Project media for the active renderer after the book and original image declarations are parsed. */
export function applyCampaignArchiveMedia(book: CampaignBook, assets: ReadonlyMap<string, CampaignReleaseFile>,
  rules: CyberArchiveMediaResolver) {
  const byId = new Map([...assets].flatMap(([id, ref]) => {
    const rule = rules.get(ref.path)
    return rule ? [[id, rule] as const] : []
  }))
  const actorMatches = (rule: ResolvedImage, speaker: Speaker) =>
    rule.actor?.ranked === speaker ||
    rule.replacement.kind === 'neutral' && rule.replacement.slot === 'body-armor' && (
      rule.replacement.source ? speaker === (rule.replacement.source.master?.speaker ?? rule.replacement.actorId) :
        typeof speaker === 'number' && rule.actor?.ranked === undefined && rule.actor?.board === 'uma' &&
        rule.actor.edition === String(speaker) && rule.actor.actorId === 'pc-' + speaker
    )
  const archivedHelmetPortrait = (rule: ResolvedImage, speaker: Speaker, id: string) =>
    rule.replacement.kind === 'neutral' && rule.replacement.slot === 'body-armor' &&
    (typeof speaker === 'number' ? id === 'uma-' + speaker + '-armor-helmet' : id === speaker + '-helmeted')
  const replacesBase = (rule: ResolvedImage) => rule.replacement.kind === 'current' || rule.replacement.kind === 'neutral'
  const literalCrops = new Set(book.wardrobe?.crops.flatMap(row => [row.dialogue.asset, row.profile.asset]) ?? [])
  const matchedWardrobePaths = new Set<string>()
  const supported = new Set<string>()
  const retiredWardrobe = new Set<string>()
  const normalWardrobe = new Set<string>()
  for (const member of book.wardrobe?.members ?? []) for (const [look, row] of Object.entries(member.looks)) {
    for (const id of [row.asset, row.dialogue, row.profile, row.portrait]) {
      if (!id) continue
      const rule = byId.get(id)
      if (!rule) continue
      if (row.asset === id) (retiredCyberBaseLook(look) ? retiredWardrobe : normalWardrobe).add(id)
      if (!actorMatches(rule, member.speaker) || !replacesBase(rule) || rule.replacement.kind === 'native' ||
          currentCyberWardrobeSlot(look) !== rule.replacement.slot) throw new Error('Archive media replacement changes the Ranked actor or outfit')
      if (id === row.profile || literalCrops.has(id)) throw new Error('Archive media needs an approved literal Ranked crop')
      matchedWardrobePaths.add(rule.old.path)
      supported.add(id)
    }
  }
  const obsoleteRecipes = new Set([...retiredWardrobe].filter(id => !normalWardrobe.has(id)))
  const wardrobe = obsoleteRecipes.size && book.wardrobe ? {
    ...book.wardrobe, crops: book.wardrobe.crops.filter(recipe => !obsoleteRecipes.has(recipe.base)),
  } : book.wardrobe
  function backdrop(id?: string | null) {
    const rule = id && byId.get(id)
    if (!rule) return id
    if (!id || rule.replacement.kind !== 'native') throw new Error('Archive scenery needs a native presentation rule')
    supported.add(id)
    return undefined
  }
  const archiveArmorPortraits = new Set<string>()
  const art = book.art.map(scene => {
    for (const portrait of scene.portraits) for (const id of [portrait.asset, portrait.profile]) {
      const rule = id && byId.get(id)
      if (!rule) continue
      if (portrait.emote || !actorMatches(rule, portrait.speaker) || !replacesBase(rule) ||
          (!matchedWardrobePaths.has(rule.old.path) && !archivedHelmetPortrait(rule, portrait.speaker, id))) {
        throw new Error('Archive media replacement changes an approved Ranked portrait or expression')
      }
      if (id === portrait.profile) throw new Error('Archive media needs an approved literal Ranked crop')
      if (rule.replacement.kind === 'neutral' && rule.replacement.slot === 'body-armor' &&
          (obsoleteRecipes.has(id) || archivedHelmetPortrait(rule, portrait.speaker, id))) archiveArmorPortraits.add(id)
      supported.add(id)
    }
    if (scene.composition?.layers.some(layer => byId.has(layer.asset))) throw new Error('Archive media cannot replace a pinned composition layer')
    return { ...scene, backdrop: backdrop(scene.backdrop) ?? undefined,
      backdropCues: scene.backdropCues?.map(cut => ({ ...cut, asset: backdrop(cut.asset) ?? null })) }
  })
  const portraitFaces = book.portraitFaces?.filter(face => {
    const neutral = byId.get(face.base)
    const crop = byId.get(face.asset)
    if (neutral && (neutral.replacement.kind !== 'neutral' || !actorMatches(neutral, face.speaker))) {
      throw new Error('Archive media cannot replace a verified expression recipe without its approved Neutral fallback')
    }
    if (crop) {
      if (crop.replacement.kind !== 'face-neutral' || !actorMatches(crop, face.speaker) ||
          !crop.current || !sameFile(neutral?.current ?? assets.get(face.base), crop.current)) {
        throw new Error('Archive expression fallback requires the approved current Ranked Neutral')
      }
      supported.add(face.asset)
    }
    return !neutral && !crop
  })
  for (const scene of book.scenes.values()) for (const { step } of walkSteps(scene.steps, 'steps')) {
    if (step.kind === 'illustration' && step.asset && byId.has(step.asset)) throw new Error('Archive media cannot replace an authored illustration')
  }
  const projected = new Map(assets)
  for (const [id, rule] of byId) {
    const unused = rule.unusedAliases?.includes(id) ?? false
    if (unused === supported.has(id)) throw new Error('Archive media rule has a missing or unexpected Ranked image consumer')
    if (!unused && rule.current && rule.replacement.kind !== 'face-neutral') projected.set(id, rule.current)
    else projected.delete(id)
  }
  return { book: { ...book, art, portraitFaces, wardrobe, archiveArmorPortraits }, assets: projected }
}
