import type { Scene } from './story/types'

export const SOCIAL_ART_POINTER = 'campaign/social-art.json'
export type SocialScope = { lane: 'ranked' | 'edition'; release: string; manifestSha256: string }
export type SocialImage = { path: string; sha256: string; bytes: number; width: number; height: number }
export const facings = ['S', 'W', 'N', 'E'] as const
export type Facing = typeof facings[number]
type Cell = { x: number; y: number }
export interface WalkSet {
  actorId: string
  lookId: string
  atlas: SocialImage
  cell: [number, number]
  foot: [number, number]
  standing: Record<Facing, Cell>
  walking: Record<Facing, (Cell & { ms: number })[]>
}
export interface SocialAnchor {
  id: string
  actorId?: string
  x: number
  y: number
  depth: number
  facing: Facing
  lookId: string
  end?: [number, number]
}
export interface SocialPerson { id: string; name: string; artActorId?: string }
export interface SocialPlacement extends SocialAnchor {
  personId: string
  actorId: string
  sceneId: string
  name: string
}
export interface SocialMap {
  art: SocialImage
  anchors: { id: string; label: string; x: number; y: number }[]
}
export interface SocialMaps {
  district?: SocialMap & { party: number; chapter: string; scene: string; place: string }
  deck?: SocialMap
}
export interface SocialArt extends SocialScope {
  schemaVersion: 1
  revision: string
  walkLooks: string[]
  walk: WalkSet[]
  locations: Record<string, SocialAnchor[]>
  maps?: SocialMaps
  portraits?: { actorId: string; outfitId: string; neutral: SocialImage; defaultNeutral?: true; expressions: Record<string, SocialImage> }[]
  splashes?: { dateId: string; venueId: string; sceneId: string; cueId: string; participantIds: string[]; image: SocialImage }[]
}

const sha = /^[a-f0-9]{64}$/
const id = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9._:-]{0,95}$/.test(value)
const whole = (value: number) => Number.isSafeInteger(value) && value >= 0
const between = (value: number) => Number.isFinite(value) && value >= 0 && value <= 100
export const sameSocialScope = (a: SocialScope, b: SocialScope) =>
  a?.lane === b.lane && a.release === b.release && a.manifestSha256 === b.manifestSha256
export const socialImage = (file: SocialImage): boolean => !!file && sha.test(file.sha256) &&
  (file.path === 'campaign/files/pack.' + file.sha256 + '.png' || file.path === 'campaign/files/pack.' + file.sha256 + '.webp' ||
  file.path === 'edition/art/' + file.sha256 + '.png') &&
  whole(file.bytes) && file.bytes > 0 && file.bytes <= 20 * 1024 * 1024 &&
  [file.width, file.height].every(n => whole(n) && n > 0 && n <= 8192)

export function parseSocialArt(raw: unknown, scope: SocialScope): SocialArt {
  const art = raw as SocialArt
  const fail = () => { throw new Error('Invalid Cyberpunk social art catalog') }
  if (!art || art.schemaVersion !== 1 || !sameSocialScope(art, scope) || !sha.test(art.manifestSha256) || !id(art.revision) ||
      !Array.isArray(art.walkLooks) || (art.walkLooks.length !== 5 && !(art.maps && art.walkLooks.length === 0 && art.walk?.length === 0)) || !art.walkLooks.every(id) || new Set(art.walkLooks).size !== art.walkLooks.length ||
      !Array.isArray(art.walk) || art.walk.length > 1500 || !art.locations || Array.isArray(art.locations)) return fail()
  const walkKeys = new Set<string>()
  for (const set of art.walk) {
    const key = set?.actorId + ':' + set?.lookId
    if (!set || !id(set.actorId) || !art.walkLooks.includes(set.lookId) || walkKeys.has(key) || !socialImage(set.atlas) ||
        !Array.isArray(set.cell) || set.cell.length !== 2 || !set.cell.every(n => whole(n) && n > 0) ||
        !Array.isArray(set.foot) || set.foot.length !== 2 || !set.foot.every((n, i) => whole(n) && n <= set.cell[i]!)) return fail()
    const [w, h] = set.cell
    const inAtlas = (frame: Cell) => !!frame && whole(frame.x) && whole(frame.y) && frame.x + w <= set.atlas.width && frame.y + h <= set.atlas.height
    for (const facing of facings) {
      const walk = set.walking?.[facing]
      if (!inAtlas(set.standing?.[facing]) || !Array.isArray(walk) || !walk.length || walk.length > 64 ||
          walk.some(frame => !inAtlas(frame) || !whole(frame.ms) || frame.ms < 1 || frame.ms > 4000)) return fail()
    }
    walkKeys.add(key)
  }
  for (const [scene, anchors] of Object.entries(art.locations)) {
    if (!id(scene) || !Array.isArray(anchors) || anchors.length > 32 || new Set(anchors.map(anchor => anchor?.id)).size !== anchors.length ||
        anchors.some(anchor => !anchor || !id(anchor.id) || anchor.actorId !== undefined && !id(anchor.actorId) || ![anchor.x, anchor.y, anchor.depth].every(between) ||
          !facings.includes(anchor.facing) || !art.walkLooks.includes(anchor.lookId) ||
          anchor.end !== undefined && (!Array.isArray(anchor.end) || anchor.end.length !== 2 || !anchor.end.every(between)))) return fail()
    const targeted = anchors.flatMap(anchor => anchor.actorId === undefined ? [] : [anchor.actorId])
    if (new Set(targeted).size !== targeted.length) return fail()
  }
  if (art.portraits !== undefined && !Array.isArray(art.portraits)) return fail()
  const portraitKeys = new Set<string>()
  const defaultNeutrals = new Set<string>()
  for (const row of art.portraits ?? []) {
    if (!row || !row.expressions || typeof row.expressions !== 'object' || Array.isArray(row.expressions)) return fail()
    const key = JSON.stringify([row.actorId, row.outfitId])
    if (!id(row.actorId) || !id(row.outfitId) || portraitKeys.has(key) || !socialImage(row.neutral) ||
        row.defaultNeutral !== undefined && (row.defaultNeutral !== true || defaultNeutrals.has(row.actorId)) ||
        Object.entries(row.expressions).some(([expression, frame]) => !id(expression) || expression === 'neutral' ||
          !socialImage(frame) || frame.width !== row.neutral.width || frame.height !== row.neutral.height)) return fail()
    portraitKeys.add(key)
    if (row.defaultNeutral) defaultNeutrals.add(row.actorId)
  }
  const cueKeys = new Set<string>()
  for (const cue of art.splashes ?? []) {
    const key = JSON.stringify([cue.dateId, cue.venueId, cue.sceneId, cue.cueId, [...cue.participantIds].sort()])
    if ((![cue.dateId, cue.venueId, cue.sceneId, ...cue.participantIds].every(id) || !/^[a-z0-9][a-z0-9._:\[\]-]{0,120}$/.test(cue.cueId)) || !cue.participantIds.length ||
        new Set(cue.participantIds).size !== cue.participantIds.length || cueKeys.has(key) || !socialImage(cue.image)) return fail()
    cueKeys.add(key)
  }
  if (art.maps !== undefined) {
    const { district, deck } = art.maps ?? {}
    const valid = (map: SocialMap, names: readonly string[]) => socialImage(map.art) &&
      Array.isArray(map.anchors) && map.anchors.length === names.length &&
      names.every(name => map.anchors.some(anchor => anchor?.id === name)) &&
      map.anchors.every(anchor => typeof anchor.label === 'string' && !!anchor.label.trim() && anchor.label.length <= 40 &&
        [anchor.x, anchor.y].every(value => Number.isFinite(value) && value > 0 && value < 1))
    if (art.lane !== 'edition' || (!district && !deck) ||
      district && (!Number.isSafeInteger(district.party) || district.party < 1 ||
        ![district.chapter, district.scene, district.place].every(id) || !valid(district, ['workshop', 'stairs', 'street'])) ||
      deck && !valid(deck, ['bridge', 'quarters', 'mess', 'passage', 'work'])) return fail()
  }
  return art
}

export function walkingSet(art: SocialArt | undefined, actorId: string, lookId: string) {
  return art?.walk.find(set => set.actorId === actorId && set.lookId === lookId)
}

export function socialSplash(art: SocialArt | undefined, request: Omit<NonNullable<SocialArt['splashes']>[number], 'image'>) {
  const participants = [...request.participantIds].sort().join(',')
  return art?.splashes?.find(cue => cue.dateId === request.dateId && cue.venueId === request.venueId &&
    cue.sceneId === request.sceneId && cue.cueId === request.cueId && [...cue.participantIds].sort().join(',') === participants)?.image
}

export function socialSceneParticipants(scene: Scene): string[] {
  return [...new Set(scene.cast.flatMap(row => row.outfit ?? row.heroine ?? []).map(String))]
}

export function placeSocialCrew(scene: string, people: readonly SocialPerson[], art?: SocialArt): SocialPlacement[] {
  const resolve = (anchor: SocialAnchor, person: SocialPerson): SocialPlacement => ({
    ...anchor, sceneId: scene, personId: person.id, actorId: person.artActorId ?? person.id, name: person.name,
  })
  const anchors = art && Object.hasOwn(art.locations, scene) ? art.locations[scene] : undefined
  if (!anchors) return people.slice(0, 6).map((person, i) => {
    const y = i % 2 ? 79 : 69
    return resolve({ id: 'native-' + i, x: 14 + i * 14, y, depth: y, facing: 'S', lookId: '' }, person)
  }).sort((a, b) => a.depth - b.depth)

  const named = new Set(anchors.flatMap(anchor => anchor.actorId === undefined ? [] : [anchor.actorId]))
  const byActor = new Map(people.map(person => [person.artActorId ?? person.id, person]))
  const free = people.filter(person => !named.has(person.artActorId ?? person.id)).values()
  return anchors.flatMap(anchor => {
    const person = anchor.actorId === undefined ? free.next().value : byActor.get(anchor.actorId)
    return person ? [resolve(anchor, person)] : []
  }).sort((a, b) => a.depth - b.depth)
}
