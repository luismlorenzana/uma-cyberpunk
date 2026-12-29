// docs/ending.md. The log keeps a calendar day, the Journal keeps her exact reading and answers.
import { hasPlayed, type Module, type Library, type StoryState } from '@luismlorenzana/uma-engine'
import { bondOf, nextWith, type LifeState } from '@luismlorenzana/uma-life'

export type Log = Record<string, { day: number }>
export const wedding = (id: string) => `heroine/${id}/true-love`
export const ending = (id: string) => `heroine/${id}/ending`

export const logbook: Module<Log, never> = {
  id: 'logbook', version: 1,
  start: () => ({}),
  apply: () => { throw new Error('Only a scene enters the log.') },
  hear(state, event, world) {
    if (event.type !== 'story/done' || !event.heroine) return state
    const id = event.heroine
    if (event.scene !== wedding(id) || !event.earned.includes('tier/true-love') || state[id]) return state
    const life = world.read<LifeState>('life')
    if (!life) return state
    return { ...state, [id]: { day: life.day } }
  },
}

export function logOf(life: LifeState, story: StoryState, id: string) {
  const own = (name: string) => story.played.findIndex(p => p.heroine === id && p.scene === name &&
    (name !== wedding(id) || p.earned.includes('tier/true-love')))
  const vow = own(wedding(id))
  if (bondOf(life, id).tier !== 'true-love' || vow < 0) return
  const last = story.played.findIndex(p => p.heroine === id && p.scene === ending(id) && p.earned.includes('ending'))
  const wait = life.cast[id]?.endingAfter
  const held = last < 0 && !!wait && !life.milestones?.includes(wait)
  return { vow, last, held, available: last < 0 && nextWith(life, 'cyberpunk', id)?.step === 'ending' }
}

export async function homePieces(library: Library, id: string) {
  const dir = `heroine/${id}/after`
  return (await library.list(dir)).filter(row => row.kind === 'scene' && /^\d+$/.test(row.id.slice(dir.length + 1)))
    .map(row => row.id).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
}

export function choiceAtHome(life: LifeState, story: StoryState, id: string, home: readonly string[]) {
  const log = logOf(life, story, id)
  if (!log) return
  if (log.available) return ending(id)
  if (log.last >= 0) return home.find(piece => !hasPlayed(story, piece))
}
