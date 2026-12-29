import type { StoryState } from '@luismlorenzana/uma-engine'
import { useGame } from '@luismlorenzana/uma-engine/react'
import { calendarOf, dateOf, type LifeState } from '@luismlorenzana/uma-life'
import { useEffect, useState } from 'react'
import { choiceAtHome, homePieces, logOf, type Log } from './homeLife'
import './quarters.css'

function LogPage({ id }: { id: string }) {
  const { state, person, go, library, session } = useGame()
  const day = state<Log>('logbook')?.[id]?.day
  const life = state<LifeState>('life')!
  const story = state<StoryState>('story')!
  const record = logOf(life, story, id)!
  const [home, list] = useState<string[]>([])
  const [problem, say] = useState('')
  const [busy, wait] = useState(false)
  useEffect(() => {
    let here = true
    void homePieces(library, id).then(rows => { if (here) list(rows) }, () => {
      if (here) say('Couldn’t load home scenes. Try again.')
    })
    return () => { here = false }
  }, [library, id])
  const next = choiceAtHome(life, story, id, home)
  const name = person(id)?.name
  const when = day && dateOf('cyberpunk', day)
  async function play(scene: string) {
    if (busy) return
    wait(true)
    try {
      const reply = await session.play(scene, id)
      if (reply.ok) go('scene')
      else say(reply.reason)
    } catch { say('Couldn’t open it. Try again.') }
    finally { wait(false) }
  }
  const read = (n: number) => go(`journal/${n}`)
  return <article className="cp-entry">
    <header>
      <small>Married{when && ` · ${calendarOf('cyberpunk').seasons[when.season]} ${when.day} · Year ${when.year}`}</small>
      <h2>{name}</h2>
    </header>
    <div className="cp-pair">
      <button onClick={() => read(record.vow)}>Wedding · Replay</button>
      <button onClick={() => go(`life/her/${id}`)}>Her page</button>
      {record.held && <p role="status">Her ending waits for one event. Ordinary visits are open.</p>}
      {record.last >= 0 && <button data-replay onClick={() => read(record.last)}>Her ending · Replay</button>}
      {next && <button data-next disabled={busy} onClick={() => void play(next)}>
        {record.last < 0 ? 'Her ending' : 'Time together'}
      </button>}
      {home.map((piece, n) => {
        const index = story.played.findIndex(p => p.scene === piece && p.heroine === id)
        return index >= 0 && <button key={piece} onClick={() => read(index)}>At home {n + 1} · Replay</button>
      })}
    </div>
    {problem && <p role="alert">{problem}</p>}
  </article>
}

export default function Quarters() {
  const { state, path, go, person } = useGame()
  const life = state<LifeState>('life')
  const story = state<StoryState>('story')
  if (!life || !story) return null
  const crew = Object.keys(life.bonds).filter(id => logOf(life, story, id))
  const wanted = path.split('/')[1]
  const current = wanted && crew.includes(wanted) ? wanted : crew[0]
  return <section className="cp-home">
    <header><button onClick={() => go('home')}>Back</button><h1>Shared quarters</h1><button onClick={() => go('journal')}>Journal</button></header>
    {!current ? <p>No weddings yet.</p> : <div className="cp-room">
      <nav aria-label="Ship’s log">{crew.map(id =>
        <button aria-pressed={id === current} key={id} onClick={() => go(`quarters/${id}`)}>{person(id)?.name}</button>
      )}</nav>
      <LogPage key={current} id={current} />
    </div>}
  </section>
}
