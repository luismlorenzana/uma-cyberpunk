// docs/story.md. These are pack addresses. A chapter's ending is its last step, even when it has more than one scene.
import { hasPlayed, isDone, partyPiece, type Chapter, type Library, type Party, type StoryState } from '@luismlorenzana/uma-engine'

export const FIRST = 'story/first-day/scene'
export const solo = (id: string, part: 1 | 2) => `heroine/${id}/opening-${part}`
export const intro = (story: StoryState, id: string) =>
  !hasPlayed(story, solo(id, 1)) ? solo(id, 1) : !hasPlayed(story, solo(id, 2)) ? solo(id, 2) : undefined

const missions = ['strike', 'freed', 'lieutenant'] as const

export interface Entry {
  scene: string
  heroine: string
}

export function proceed(story: StoryState, chapter: Chapter, heroine: string): Entry | undefined {
  const step = chapter.steps.find(s => !hasPlayed(story, s.scene))
  if (step) return { scene: step.scene, heroine }
}

export async function chapterOf(library: Library, id: string) {
  return (await library.find(id, 'chapter'))?.data
}

export async function unlocked(library: Library, story: StoryState, chapter: Chapter) {
  return (await Promise.all(chapter.after.map(id => isDone(library, story, id)))).every(Boolean)
}

/** Only a scene already chosen by the player can run on automatically. */
export async function resume(library: Library, story: StoryState): Promise<Entry | undefined> {
  const last = story.played.at(-1)
  if (!last?.heroine || story.run) return
  const { scene, heroine } = last
  if (scene === FIRST || scene === solo(heroine, 1)) {
    const next = intro(story, heroine)
    if (next) return { scene: next, heroine }
  }
  // Any chapter's step goes on to its next (#227): a party's, a pair's, a home's or the story's own.
  const match = CONTINUES.exec(scene)
  if (!match) return
  const chapter = await chapterOf(library, match[1]!)
  if (chapter) return proceed(story, chapter, heroine)
}

export interface Route {
  title: string
  next?: Entry
  done: boolean
  needs: string
  /** Its act, from the pack: 0 before the first, 5 the ending. */
  act?: number
}

/** A chapter's step, by its address: what `resume` carries on (docs/story.md, "After Act I"). Not the first day or an opening, which
 * have their own way on. */
export const CONTINUES = /^((?:party|pair)\/\d+\/(?!chat\b)[a-z-]+|home\/[a-z-]+\/[a-z-]+|story\/(?!first-day\b|true-ending\b)[a-z0-9-]+)\//
/** The chapters after Act I a party's route lists, by the pack's addresses (docs/story.md, "After Act I"): its own time aboard, its
 * pair's, its home's, and the story's own to the game's ending. The true ending is the shell's to offer, once every side is lit. */
export const LATER = (party: Party): string[] => [
  `party/${party.number}/aboard`,
  ...(party.pair ? ['crossing', 'expedition', 'homecoming'].map((c) => `pair/${party.pair}/${c}`) : []),
  ...(party.home ? ['capital', 'node'].map((c) => `home/${party.home}/${c}`) : []),
  ...['reveal', 'finale-1', 'finale-2', 'ending'].map((c) => `story/${c}`),
]
/** What a chapter needs, in the pack's own titles where it has them. */
async function needsOf(library: Library, chapter: Chapter): Promise<string> {
  const titles = (await Promise.all(chapter.after.map(async (id) => (await chapterOf(library, id.replace(/\/(?:scene|end)$/, '')).catch(() => undefined))?.title))).filter(Boolean) as string[]
  const named = [...new Set(titles)]
  if (!named.length) return chapter.after.length > 1 ? 'Finish the chapters before it' : 'Finish the chapter before it'
  return `Finish ${named.length > 3 ? `${named.slice(0, 2).join(', ')} and ${named.length - 2} more` : named.join(', ')}`
}

export async function routeFor(library: Library, story: StoryState, party: Party): Promise<Route[]> {
  const leader = party.members[0]!
  const together = party.members.every(id => !intro(story, id))
  const group = `party/${party.number}/chat`
  const chat = await chapterOf(library, group)
  const gather = chat?.after.find(id => id.endsWith('/gathering')) ?? `heroine/${leader}/gathering`
  const met = hasPlayed(story, gather)
  const reunion: Route = {
    title: 'Reunion', needs: 'Finish all five openings', done: met,
    ...(together && !met && { next: { scene: gather, heroine: leader } }),
  }
  const ids = [group, ...missions.map(name => `party/${party.number}/${name}`)]
  if (party.pair) ids.push(`pair/${party.pair}/boarding`)
  const routes = await Promise.all(ids.map(async (id, index): Promise<Route> => {
    const chapter = await chapterOf(library, id)
    if (!chapter) return { title: index === 0 ? 'Party chat' : 'Chapter', done: false, needs: 'Not available yet' }
    const next = proceed(story, chapter, chapter.cast[0] ?? leader)
    const ready = together && met && await unlocked(library, story, chapter)
    return {
      title: index === 0 ? 'Party chat' : chapter.title, done: !next,
      needs: id.startsWith('pair/') ? 'Finish both parties' : 'Finish the previous chapter',
      ...(next && ready && { next }),
    }
  }))
  // After Act I, every chapter the pack has for this party, on its own requirements (#227).
  const later = (await Promise.all(LATER(party).map(async (id): Promise<Route | undefined> => {
    const chapter = await chapterOf(library, id).catch(() => undefined)
    if (!chapter) return undefined
    const next = proceed(story, chapter, chapter.cast[0] ?? leader)
    const ready = met && await unlocked(library, story, chapter)
    return { title: chapter.title, done: !next, act: chapter.act, needs: await needsOf(library, chapter), ...(next && ready && { next }) }
  }))).filter((r): r is Route => !!r).sort((a, b) => (a.act ?? 0) - (b.act ?? 0))
  return [reunion, ...routes, ...later]
}

export const partiesOf = (library: Library) => Promise.all(Array.from({ length: 40 }, async (_, i) =>
  (await library.find(partyPiece(i + 1), 'party'))?.data)).then(rows => rows.filter((row): row is Party => !!row))
