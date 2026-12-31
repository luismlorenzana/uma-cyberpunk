// Who goes into a fight, and everything about them that the pack knows: their names, what they wear, and what they say. It's all read
// before the board opens, so nothing's fetched in the middle of a turn.
import { castOn, checkCast, MISSIONS, seatsOf, type Act, type SavedFight, type Sheet, type SheetProblem } from '@cyber/rules/battle'
import { partyPiece, type Art, type ArtSlot, type HeroineId, type Library, type Person } from '@luismlorenzana/uma-engine'
import type { Cloth } from './board/pixels'
import { castOf, type Cast, type Seat } from './cast'
import { foeVoiceOf, NO_VOICE, voiceOf, type Voice } from './radio'
import { stagingOf } from './staging'

// A Heroine's battle sheet is a piece of this game's own (uma-platform's tools/packs, "Battle sheets").
declare module '@luismlorenzana/uma-engine' { interface PieceKinds { sheet: Pick<Sheet, 'role' | 'stats' | 'habit' | 'signature'> } }

const SKIN = ['#f1cfae', '#f3d2bb', '#e2b48c', '#c99672', '#b98360', '#8f5f43'] as const
const light = (hex: string, by: number) => { const n = Number.parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * by)); return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}` }

/** What she wears on the board: the colours of her pictures, so she's the same woman in both. */
export async function clothOf(her: HeroineId, colour?: string): Promise<Cloth> {
  const { personOf } = await import('@luismlorenzana/uma-stand-in-art'), p = personOf(her, colour && /^#?[0-9a-f]{6}$/i.test(colour) ? { main: colour } : undefined)
  return { suit: p.theme, trim: p.accent, hair: p.hairColour, skin: SKIN[p.seed % SKIN.length]!, kin: true, glow: light(p.theme, 0.6) }
}

/** Who fills a mission's seats: her, and then the rest of her party. Null when there aren't enough of them. */
export async function partyFor(library: Pick<Library, 'find'>, encounter: string, her: HeroineId | undefined, person: (id: string) => Person | undefined): Promise<HeroineId[] | null> {
  const seats = seatsOf(encounter)
  if (!her || !seats.length) return null
  const number = seats.length > 1 ? person(her)?.party : undefined, party = number === undefined ? undefined : await library.find(partyPiece(number), 'party').catch(() => undefined)
  const all = [her, ...(party?.data.members ?? []).filter((id) => id !== her)]
  return all.length >= seats.length ? all.slice(0, seats.length) : null
}

/** Each Heroine's sheet, from the pack (`sheet/<soul id>`: her role, stats, habit and signature). Whoever has none fights on her seat's
 * own, so a pack can ship before they're all written. */
export async function sheetsFor(library: Pick<Library, 'find'>, party: readonly HeroineId[], person: (id: string) => Person | undefined): Promise<Record<HeroineId, Sheet>> {
  const { failing } = await checkedCast(library, person)
  const rows = await Promise.all(party.map((her) => sheetOf(library, her, person)))
  // A party whose sheets don't pass the check fights on its seats' own (docs/rpg/definition.md §9).
  return Object.fromEntries(rows.filter((r): r is Sheet => r !== null && !failing.has(r.party)).map((r) => [r.id, r]))
}
const sheetOf = async (library: Pick<Library, 'find'>, her: HeroineId, person: (id: string) => Person | undefined): Promise<Sheet | null> => {
  const s = await library.find(`sheet/${her}`, 'sheet').catch(() => undefined)
  return s ? { ...s.data, id: her, party: String(person(her)?.party ?? '') } : null
}

/** How many parties a pack can have, as the cast's 200 make forty. */
const PARTIES = 40
/** The cast's sheets, checked once a library (docs/rpg/definition.md §9, `checkCast`): every rule a sheet broke, and the parties that
 * fight on their seats' own for it. A problem with one of them, or with a party, takes that party out; a party still short of sheets,
 * or the roles across the whole cast, is told and takes nobody out. The call: never block the live game on a pack's fault. */
export interface CastCheck { problems: readonly SheetProblem[]; failing: ReadonlySet<string> }
const checks = new WeakMap<object, Promise<CastCheck>>()
export function checkedCast(library: Pick<Library, 'find'>, person: (id: string) => Person | undefined): Promise<CastCheck> {
  if (!checks.has(library)) checks.set(library, (async () => {
    const parties = await Promise.all(Array.from({ length: PARTIES }, (_, i) => library.find(partyPiece(i + 1), 'party').then((p) => p?.data, () => undefined)))
    const members = parties.flatMap((p) => p?.members ?? [])
    const cast = (await Promise.all(members.map((her) => sheetOf(library, her, person)))).filter((s): s is Sheet => s !== null)
    // A party still short of sheets isn't at fault (whoever has none fights on her seat's own), and the cast's roles belong to no party.
    const problems = cast.length ? checkCast(cast) : [], partyOf = new Map(cast.map((s) => [s.id, s.party]))
    const failing = new Set(problems.filter((p) => p.rule !== 'count' && p.rule !== 'roles').map((p) => partyOf.get(p.id) ?? p.id))
    for (const p of problems) console.warn(`The pack's sheets: ${p.id}: ${p.says}`)
    return { problems, failing }
  })())
  return checks.get(library)!
}
/** The act a chapter's fight is fought in, from its chapter in the pack: the floor under her ranks. The first act's, for anything else. */
export async function actOf(library: Pick<Library, 'find'>, address: string): Promise<Act> {
  const [, chapter] = /^((?:party|pair|home)\/[^/]+\/[a-z0-9-]+)\/(?:road|objective)$/.exec(address) ?? []
  const act = chapter ? (await library.find(chapter, 'chapter').catch(() => undefined))?.data.act : undefined
  return (act ? Math.min(4, Math.max(1, act)) : 1) as Act
}

/** A pair's second five: her sister party (docs/operations.md, "Two linked boards"). Null when the pack hasn't got them. */
export async function sisterFor(library: Pick<Library, 'find'>, encounter: string, her: HeroineId | undefined, person: (id: string) => Person | undefined): Promise<HeroineId[] | null> {
  const number = her ? person(her)?.party : undefined, mine = number === undefined ? undefined : await library.find(partyPiece(number), 'party').catch(() => undefined)
  const sister = mine?.data.sister, theirs = sister === undefined ? undefined : await library.find(partyPiece(sister), 'party').catch(() => undefined)
  const all = theirs?.data.members ?? [], seats = seatsOf(encounter).length
  return all.length >= seats ? all.slice(0, seats) : null
}

/** Everybody on the board, by the names the pack has for them. Whoever takes the second rig in her first fight is named by the line she
 * says as she does (`first-with`), and a signature by whoever's it is. */
export async function castFor(library: Pick<Library, 'find'>, { encounter, who, terms }: Pick<SavedFight, 'encounter' | 'who' | 'terms'>, person: (id: string) => Person | undefined, voice: Voice,
  /** The game's art: a named foe's own picture is master data's enemy art, by her slot, where it's published. */ art?: (slot: ArtSlot) => Art | undefined): Promise<Cast> {
  const beside = who['her'] === undefined ? undefined : await library.find(`heroine/${who['her']}/battle/first-with`, 'line').catch(() => undefined), her = beside && person(beside.data.say)
  const m = castOn(MISSIONS[encounter]!, terms?.cast), local = m.units.find((u) => u.local)?.id
  const hers = await Promise.all(Object.entries(who).map(async ([seat, id]): Promise<[string, Partial<Seat>]> => {
    const p = person(id)
    return [seat, p ? { name: p.short ?? p.name, heroine: id, cloth: await clothOf(id, p.colour), sign: voice(seat, 'sign') } : {}]
  }))
  // Whoever has a name of her own among them, by which of the ninety she is: the story's own, when it's sent them.
  const pictureOf = (slot: string) => { const a = art?.({ kind: 'foe', subject: slot }); return a && a.signed === true && !a.hold ? a.url : undefined }
  const theirs = await Promise.all(m.units.flatMap((u) => (u.slot ? [library.find(`foe/${u.slot}`, 'foe').catch(() => undefined).then((f): [string, Partial<Seat>] => { const picture = pictureOf(u.slot!); return [u.id, { ...(f && { name: f.data.name }), ...(picture && { picture }) }] })] : [])))
  return castOf(m, { ...stagingOf(encounter).names, ...(local && her && { [local]: { name: her.short ?? her.name } }), ...Object.fromEntries(theirs), ...Object.fromEntries(hers) })
}
/** Everybody's lines: the Heroines', by seat, and each named foe's own, by her id on the board (docs/foes.md, by her slot). */
export async function voicesFor(library: Pick<Library, 'find'>, { who, encounter, terms }: Pick<SavedFight, 'who' | 'encounter' | 'terms'>, words: (line: string, her: string) => string): Promise<Voice> {
  const m = MISSIONS[encounter] && castOn(MISSIONS[encounter]!, terms?.cast)
  const names = new Map(await Promise.all((m?.units ?? []).flatMap((u) => (u.slot ? [library.find(`foe/${u.slot}`, 'foe').catch(() => undefined).then((f): [string, string] => [u.id, f?.data.name ?? ''])] : []))))
  const [hers, theirs] = await Promise.all([voiceOf(library, who, words), m ? foeVoiceOf(library, m, (id) => names.get(id) ?? '') : Promise.resolve(NO_VOICE)])
  return (seat, line) => hers(seat, line) ?? theirs(seat, line)
}
