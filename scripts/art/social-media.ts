import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { campaignReleasePath, editionArchive, parseCampaignBook, parseCampaignRelease, parseEditionRelease, parsePack,
  parseSocialArt, requireCampaignIdentity, sameSocialScope, socialSceneParticipants, SOCIAL_ART_POINTER, walkSteps,
  type EditionCatalog, type Scene, type SocialArt, type SocialScope } from '../../packages/domain/src/index'
import { getCampaignDocuments, getEditionDocuments } from './archive-media'
import { concurrent } from './concurrent'
import { readHostedDerivedMedia } from './derived-media'
import { sha } from './model'
import { immutable } from './publish'
import { image } from './sources'
import { CAMPAIGN_PREFIX, GcsArtStorage, type ArtStorage } from './storage'

type CatalogPin = SocialScope & { path: string; sha256: string; bytes: number }
type SocialIndex = { schemaVersion: 1; catalogs: CatalogPin[] }
const pointer = CAMPAIGN_PREFIX + SOCIAL_ART_POINTER
const hash = /^[a-f0-9]{64}$/
const decode = (bytes: Buffer): unknown => JSON.parse(bytes.toString('utf8'))

function readIndex(bytes: Buffer): SocialIndex {
  const index = decode(bytes) as SocialIndex
  if (index?.schemaVersion !== 1 || !Array.isArray(index.catalogs) || index.catalogs.length > 500 ||
      index.catalogs.some(pin => !pin || !['ranked', 'edition'].includes(pin.lane) || !hash.test(pin.manifestSha256) ||
        !hash.test(pin.sha256) || pin.path !== 'campaign/files/pack.' + pin.sha256 + '.json' || !Number.isSafeInteger(pin.bytes) ||
        pin.bytes < 1 || pin.bytes > 4 * 1024 * 1024)) throw new Error('Invalid selected social media index')
  return index
}

type DateDestination = { venueId: string; scene: Scene; participants: string[] }

export function verifySocialConsumers(art: SocialArt, actors: ReadonlySet<string>, places: ReadonlySet<string>,
  dates: ReadonlyMap<string, readonly DateDestination[]>) {
  const assertActor = (actorId: string) => {
    if (!actors.has(actorId)) throw new Error('Social media actor is absent from the pinned Story archive: ' + actorId)
  }
  for (const row of [...art.walk, ...(art.portraits ?? [])]) assertActor(row.actorId)
  for (const [place, anchors] of Object.entries(art.locations)) {
    if (!places.has(place)) throw new Error('Social media location is absent from the pinned Story archive: ' + place)
    for (const anchor of anchors) if (anchor.actorId) assertActor(anchor.actorId)
  }
  for (const cue of art.splashes ?? []) {
    const destination = dates.get(cue.dateId)?.find(row => row.venueId === cue.venueId && row.scene.id === cue.sceneId)
    const participants = destination?.participants
    if (!destination || !participants || participants.length !== cue.participantIds.length ||
        cue.participantIds.some(actor => !participants.includes(actor)) ||
        ![...walkSteps(destination.scene.steps, 'steps')].some(row => row.path === cue.cueId)) {
      throw new Error('Social image does not match an authored date, venue, scene, participant and cue: ' + cue.dateId + '/' + cue.cueId)
    }
  }
}

async function verifySocialStory(storage: ArtStorage, art: SocialArt, manifest: unknown) {
  const dates = new Map<string, DateDestination[]>()
  const places = new Set(['ship-deck'])
  const actors = new Set<string>()
  if (art.lane === 'ranked') {
    const archive = requireCampaignIdentity(parseCampaignRelease(manifest), 'four-act')
    if (archive.release !== art.release) throw new Error('Social media archive release differs')
    const book = parseCampaignBook(await getCampaignDocuments(storage, archive), 'four-act')
    const { casting, worlds } = book.story
    for (const actor of [...casting.crewOrder, ...casting.leads.map(row => row.outfit), ...book.allies?.map(row => row.heroine) ?? []]) actors.add(String(actor))
    for (const scene of book.scenes.values()) {
      for (const actor of scene.cast) {
        const speaker = actor.outfit ?? actor.heroine ?? actor.minor
        if (speaker !== undefined) actors.add(String(speaker))
      }
    }
    for (const world of Object.values(worlds)) {
      places.add(world.id)
      for (const place of world.locations) places.add(place.id)
    }
    for (const port of book.supply?.ports ?? []) places.add(port.id)
    for (const relationship of book.dates ?? []) for (const date of relationship.routes ?? []) {
      dates.set(date.id, [date.scene, date.morning].flatMap(id => {
        const scene = id ? book.scenes.get(id) : undefined
        return scene ? date.venues.map(venueId => ({ scene, venueId, participants: socialSceneParticipants(scene) })) : []
      }))
    }
  } else {
    const archive = parseEditionRelease(manifest)
    if (archive.release !== art.release || archive.frame) throw new Error('Social media requires the accepted Edition archive')
    const { 'edition-catalog.json': raw, 'source-pins.json': _pins, 'edition-source.json': _source, ...docs } =
      await getEditionDocuments(storage, archive)
    const catalog = raw as EditionCatalog | undefined
    const { pack, errors } = parsePack(docs)
    if (catalog?.schemaVersion !== 1 || !pack || errors.length) throw new Error('Social media Edition Story is incomplete')
    const district = art.maps?.district
    if (district) {
      const plan = catalog.chapters.find(row => row.id === district.chapter)
      const party = catalog.parties.find(row => row.number === district.party)
      const chapter = pack.chapters[district.chapter]
      const scene = chapter?.scenes[0]
      if (!party || plan?.kind !== 'home' || plan.act !== 'prologue' || plan.party !== party.number ||
          plan.member !== party.leader || chapter?.world !== party.world ||
          scene?.id !== district.scene || scene.place !== district.place) {
        throw new Error('District map does not match the pinned party leader’s Home scene')
      }
    }
    for (const party of catalog.parties) {
      places.add(party.world)
      for (const seat of party.seats) actors.add(seat.id)
    }
    for (const plan of catalog.chapters) {
      places.add(plan.world)
      if (!plan.date || !actors.has(plan.date.seat)) continue
      const seat = plan.date.seat
      dates.set(plan.id, (pack.chapters[plan.id]?.scenes ?? []).map(scene => ({ scene, venueId: plan.world, participants: [seat] })))
    }
  }
  verifySocialConsumers(art, actors, places, dates)
}

export async function selectSocialArt(storage: ArtStorage, bytes: Buffer, expected: string, stageOnly = false) {
  if (!/^\d+$/.test(expected) || bytes.length > 4 * 1024 * 1024) throw new Error('Expected an exact social-art selector generation')
  const raw = decode(bytes) as SocialArt
  if (!raw || !['ranked', 'edition'].includes(raw.lane)) throw new Error('Expected a Cyberpunk social-art lane')
  const art = parseSocialArt(raw, raw)
  const archivePath = art.lane === 'ranked' ? campaignReleasePath(art.release, 'four-act') : editionArchive(art.release)
  const [archive, previous, derived] = await Promise.all([
    storage.read(CAMPAIGN_PREFIX + archivePath), storage.read(pointer), readHostedDerivedMedia(storage),
  ])
  if (!archive || sha(archive.bytes) !== art.manifestSha256) throw new Error('Social art does not match the exact hosted Story archive')
  if ((previous?.generation ?? '0') !== expected) throw new Error('Social-art selection moved')
  const index = previous ? readIndex(previous.bytes) : { schemaVersion: 1 as const, catalogs: [] }
  const digest = sha(bytes)
  const prior = index.catalogs.find(pin => sameSocialScope(pin, art))
  await verifySocialStory(storage, art, decode(archive.bytes))
  const pins = [ ...art.walk.map(row => row.atlas),
    ...(art.portraits ?? []).flatMap(row => [row.neutral, ...Object.values(row.expressions)]),
    ...(art.splashes ?? []).map(row => row.image),
    ...(art.maps?.district ? [art.maps.district.art] : []), ...(art.maps?.deck ? [art.maps.deck.art] : []) ]
  const retired = new Set([...derived?.retired.portraits ?? [], ...derived?.retired.splashes?.images ?? []].map(row => row.sha256))
  if (pins.some(pin => retired.has(pin.sha256))) throw new Error('Social art contains a retired image')
  const files = new Map<string, typeof pins[number]>()
  for (const pin of pins) {
    const previous = files.get(pin.path)
    if (previous && (previous.bytes !== pin.bytes || previous.width !== pin.width || previous.height !== pin.height)) {
      throw new Error('Social media has inconsistent descriptors for one immutable file')
    }
    files.set(pin.path, pin)
  }
  await concurrent([...files.values()], async pin => {
    const data = await storage.read(CAMPAIGN_PREFIX + pin.path)
    if (!data) throw new Error('Stage and verify each approved media payload first')
    const checked = await image('social-media', data.bytes, { ...pin })
    if (!pin.path.endsWith(checked.extension)) throw new Error('Social image does not match its declared format')
  })
  const path = 'campaign/files/pack.' + digest + '.json'
  await immutable(storage, CAMPAIGN_PREFIX + path, bytes)
  if (!stageOnly && prior?.sha256 !== digest) {
    const current = await storage.read(pointer)
    if ((current?.generation ?? '0') !== expected) throw new Error('Social-art selection moved during staging')
    const next = Buffer.from(JSON.stringify({ ...index, catalogs: [...index.catalogs.filter(pin => !sameSocialScope(pin, art)), { lane: art.lane,
      release: art.release, manifestSha256: art.manifestSha256, path, sha256: digest, bytes: bytes.length }] }))
    await storage.put(pointer, next, expected)
    if (!(await storage.read(pointer))?.bytes.equals(next)) throw new Error('Social-art selector readback differs')
  }
  const live = await storage.read(pointer)
  if (!stageOnly && (!live || !readIndex(live.bytes).catalogs.some(pin => sameSocialScope(pin, art) && pin.sha256 === digest))) {
    throw new Error('Social-art selector no longer points to the verified catalog')
  }
  return { path, sha256: digest, stagedImages: files.size, generation: live?.generation ?? '0', selected: !stageOnly }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const [action, file, generation, ...extra] = process.argv.slice(2)
  if (!['stage', 'select'].includes(action ?? '') || !file || !generation || extra.length) {
    throw new Error('Use stage or select <reviewed-social-art.json> <expected-generation>')
  }
  void readFile(file).then(bytes => selectSocialArt(new GcsArtStorage(), bytes, generation, action === 'stage'))
    .then(value => console.log(JSON.stringify(value)), error => { console.error(error.message); process.exitCode = 1 })
}
