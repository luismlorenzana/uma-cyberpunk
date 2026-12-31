// The Crew Book on screen (docs/life.md, "The Crew Book"): everyone aboard, by party, who's out on a cutter, and the ties between them with
// what each does. The Steward and the residents are the pack's people (#347); until it has them, they're named by their place aboard
// (docs/ship.md, "The people aboard").
import type { RpgState } from '@cyber/rules/battle'
import { useGame } from '@luismlorenzana/uma-engine/react'
import type { LifeState } from '@luismlorenzana/uma-life'
import { awayOf, type Economy } from './economy'
import { RANK_DOES, tiesOf } from './ties'
import { residentName, residentsOf, stewardName } from './people'
import './watches.css'

export default function CrewBook() {
  const { state, person, go } = useGame()
  const life = state<LifeState>('life')!, book = state<RpgState>('rpg')?.crew, away = awayOf(state<Economy>('stores'))
  const aboard = Object.keys(life.cast).filter((id) => life.bonds[id]?.aboard), residents = residentsOf(person)
  const parties = [...new Set(aboard.flatMap((id) => (life.cast[id]?.party ? [life.cast[id]!.party!] : [])))].sort((a, b) => a - b)
  const name = (id: string) => person(id)?.short ?? person(id)?.name ?? 'Crew member', ties = tiesOf(book, aboard)
  return <section className="cp-bill">
    <header><button onClick={() => go('home')}>Back</button><h1>Crew Book</h1><button onClick={() => go('life/book')}>Pages</button></header>
    <p role="status">{aboard.length} aboard{away.length ? ` · ${away.length} out on a cutter` : ''} · {book?.missions ?? 0} missions won</p>
    <section className="cp-rota">
      {parties.map((n) => <div key={n}><h2>Party {n}</h2><ul>{aboard.filter((id) => life.cast[id]?.party === n).map((id) => <li key={id}>
        <button onClick={() => go(`life/her/${id}`)}>{name(id)}</button>{away.includes(id) && <small>On a cutter</small>}
      </li>)}</ul></div>)}
      <div><h2>Aboard besides</h2><ul>
        <li><span>{stewardName(person)}</span><small>At the mess, where rooms are fitted and the ledger’s kept</small></li>
        {residents.map((r) => <li key={r.id}><span>{residentName(r)}</span><small>A resident{r.name ? '' : ', named by her post'}</small></li>)}
      </ul></div>
      <div><h2>Between them · {ties.length}</h2><ul>{ties.slice(0, 20).map((t) => <li key={`${t.a}+${t.b}`}>
        <span>{name(t.a)} and {name(t.b)}</span><small>{t.missions} together · {RANK_DOES[t.rank]}</small>
      </li>)}</ul></div>
    </section>
  </section>
}
