// docs/story.md. These are pack addresses. A chapter's ending is its last step, even when it has more than one scene.
import { hasPlayed, isDone, partyPiece, type Chapter, type Library, type Party, type StoryState } from '@luismlorenzana/uma-engine'

export const FIRST = 'story/first-day/scene'
export const solo = (id: string, part: 1 | 2) => `heroine/${id}/opening-${part}`
export const intro = (story: StoryState, id: string) =>
  !hasPlayed(story, solo(id, 1)) ? solo(id, 1) : !hasPlayed(story, solo(id, 2)) ? solo(id, 2) : undefined

const missions = ['strike', 'freed', 'lieutenant'] as const
export function encounterOf(id: string) {
  const [, chapter, fight] = /^party\/\d+\/(strike|freed|lieutenant)\/(road|objective)$/.exec(id) ?? []
  if (!chapter) return id
  if (fight === 'road') return 'shift-change'
  return chapter === 'strike' ? 'dry-lock' : chapter === 'freed' ? 'the-challenge' : 'the-conductor'
}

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
  const match = /^(party\/\d+\/(?:strike|freed|lieutenant))\//.exec(scene)
  if (!match) return
  const chapter = await chapterOf(library, match[1]!)
  if (chapter) return proceed(story, chapter, heroine)
}

export interface Route {
  title: string
  next?: Entry
  done: boolean
  needs: string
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
  return [reunion, ...routes]
}

export const partiesOf = (library: Library) => Promise.all(Array.from({ length: 40 }, async (_, i) =>
  (await library.find(partyPiece(i + 1), 'party'))?.data)).then(rows => rows.filter((row): row is Party => !!row))
