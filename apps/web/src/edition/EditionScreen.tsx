import { DEFAULT_CAPTAIN, editionChapterScenes, editionReady, EDITION_LABELS, ROLE_NAME, validateEditionBattle,
  type EditionChapterPlan, type EditionParty, type EffectStep, type Scene } from '@cyber/domain'
import { useAuth } from '@luismlorenzana/uma-kit/auth'
import { BootGates } from '@luismlorenzana/uma-kit/places'
import { markStageRequested, TurnedStage, type StageLayout } from '@luismlorenzana/uma-stage'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ScenePlayer, scenePlaceName } from '../story/ScenePlayer'
import { groundObjective } from '../battle/ground-objective'
import { loadEdition, type LoadedEdition } from './load'
import { advanceEditionChapter, beginEditionChapter, editionSaveKey, readEditionProgress, type EditionProgress, type EditionRun } from './progress'
import './edition.css'

const EditionTactics = lazy(() => import('./EditionTactics'))
const previewBoot = async () => ({ firstLaunch: false })
const placeholderPresentation = { portraits: [] }
const boardingLabel = { name: 'Uma Cyberpunk', tagline: 'Campaign edition preview' }

export default function EditionScreen() {
  const auth = useAuth()
  useEffect(() => { markStageRequested() }, [])
  return <BootGates auth={auth} boot={previewBoot} words={boardingLabel}>
    <TurnedStage>{layout => <EditionEntry layout={layout} />}</TurnedStage>
  </BootGates>
}

function EditionEntry({ layout }: { layout: StageLayout }) {
  const [state, setState] = useState<{ loaded?: LoadedEdition; failed?: boolean }>({})
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void loadEdition().then(loaded => { if (active) setState({ loaded }) }, error => {
      if (active) { console.warn('Edition preview:', error); setState({ failed: true }) }
    })
    return () => { active = false }
  }, [attempt])
  if (state.loaded) return <EditionCampaign key={editionSaveKey(state.loaded)} layout={layout} selected={state.loaded} />
  return <main className="edition-panel">
    <h1>Campaign edition</h1>
    {state.failed ? <><p role="alert">No edition pack is available. Select a private preview pack and try again.</p>
      <button onClick={() => { setState({}); setAttempt(value => value + 1) }}>Try again</button></> : <p role="status">Opening the edition…</p>}
    <Link to="/campaign">Live campaign</Link>
  </main>
}

function partyTitle(party: EditionParty) { return party.name ?? `Party ${party.number}` }

function EditionCampaign({ layout, selected }: { layout: StageLayout; selected: LoadedEdition }) {
  const key = editionSaveKey(selected)
  const [progress, setProgress] = useState(() => readEditionProgress(key))
  const saved = useRef(progress)
  const [storageUnavailable, setStorageUnavailable] = useState(false)
  const [opened, setOpened] = useState<{ release: LoadedEdition; plan: EditionChapterPlan }>()
  const [opening, setOpening] = useState(false)
  const [notice, setNotice] = useState('')
  const party = selected.catalog.parties[progress.party - 1]!
  const pair = selected.catalog.pairs.find(row => row.id === party.pair)!
  const member = party.seats.find(seat => seat.id === progress.member) ?? party.seats.find(seat => seat.id === party.leader)!
  const systems = [...new Set(selected.catalog.parties.map(row => row.system))]
  const local = selected.catalog.parties.filter(row => row.system === party.system)

  function update(change: (value: EditionProgress) => EditionProgress) {
    const next = change(saved.current)
    saved.current = next
    setProgress(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { setStorageUnavailable(true) }
  }
  function writeRun(run: EditionRun) { update(state => ({ ...state, runs: { ...state.runs, [run.chapter]: run } })) }
  function selectParty(number: number) { update(state => ({ ...state, party: number, member: undefined })) }

  async function open(plan: EditionChapterPlan) {
    const run = beginEditionChapter(selected, saved.current, plan)
    if (!run) return
    setOpening(true)
    setNotice('')
    try {
      const release = run.release === selected.release.release ? selected : await loadEdition(run.release)
      if (editionSaveKey(release) !== key || !release.story.chapters[plan.id]) throw new Error('Saved chapter is unavailable')
      writeRun(run)
      setOpened({ plan, release })
    } catch (error) {
      console.warn('Edition chapter:', error)
      setNotice('The saved chapter pack is unavailable. Try again once it is restored.')
    } finally { setOpening(false) }
  }

  const active = opened && progress.runs[opened.plan.id]
  if (opened && active) {
    const chapter = opened.release.story.chapters[active.chapter]!
    const title = EDITION_LABELS[opened.plan.kind]
    const exit = () => setOpened(undefined)
    const battle = active.battle
    if (battle) {
      const mission = chapter.missions.find(row => row.id === battle.mission)!
      if (!battle.started) return <main className="edition-panel">
        <button onClick={exit}>Back to party</button>
        <h1>{title}</h1>
        <p>{mission.brief}</p>
        <p><strong>{groundObjective(battle.input.objective, battle.input.units)}</strong></p>
        {!opened.release.catalog.scenarios[mission.id] && <p>Preview layout</p>}
        <h2>Five-seat deployment</h2>
        <ol>{battle.input.units.filter(unit => unit.side === 'squad').map((unit, i) =>
          <li key={unit.id}>{unit.label} · {i === 4 ? 'Guest slot' : `Squad slot ${i + 1}`}</li>)}</ol>
        <button className="edition-primary" onClick={() => writeRun({ ...active, battle: { ...battle, started: true } })}>Deploy</button>
      </main>
      return <Suspense fallback={<p className="edition-panel" role="status">Opening the board…</p>}>
        <EditionTactics layout={layout} battle={battle} close={exit}
          retry={() => writeRun({ ...active, battle: { ...battle, actions: [], result: undefined, started: false } })}
          save={session => {
            const now = saved.current.runs[active.chapter]
            if (now?.battle?.mission === battle.mission) writeRun({ ...now, battle: {
              ...now.battle, actions: session.actions, result: session.state.result?.winner,
            } })
          }}
          continueChapter={() => {
            const now = saved.current.runs[active.chapter] ?? active
            const next = { ...now, battle: undefined, victories: [...new Set([...now.victories, mission.id])] }
            update(state => advanceEditionChapter(state, next, chapter, opened.plan))
          }} />
      </Suspense>
    }
    const scenes = editionChapterScenes(chapter)
    const scene = scenes[active.index]
    if (!scene || ('after' in scene.trigger && !active.victories.includes(scene.trigger.after))) {
      return <main className="edition-panel" role="alert"><p>This chapter could not resume.</p><button onClick={exit}>Back to party</button></main>
    }
    return <EditionScene key={`${active.chapter}:${active.index}`} scene={scene} book={opened.release} title={title} exit={exit}
      openBattle={(id, effects) => {
        const mission = chapter.missions.find(row => row.id === id)
        const deployment = opened.release.catalog.parties.find(row => row.number === opened.plan.party)
        if (!mission || !deployment) { setNotice('This operation has no deployment.'); exit(); return }
        try {
          const input = validateEditionBattle(opened.release.catalog, deployment, mission, opened.release.catalog.scenarios[id])
          writeRun({ ...active, flags: { ...active.flags, ...effects }, battle: { mission: id, input, actions: [] } })
        } catch (error) {
          console.warn('Edition operation:', error)
          setNotice('This operation could not open. Try again from the party.')
          exit()
        }
      }}
      finish={(effects) => {
        const next = { ...active, flags: { ...active.flags, ...effects } }
        const result = advanceEditionChapter(saved.current, next, chapter, opened.plan)
        if (result === saved.current) { setNotice('The chapter did not record its required outcome.'); exit(); return }
        update(() => result)
        if (result.completed.includes(chapter.id)) exit()
      }} />
  }

  const plans = selected.catalog.chapters
  const solo = plans.filter(row => row.party === party.number && row.member === member.id && row.act === 'prologue')
  const group = plans.filter(row => row.party === party.number && (row.kind === 'reunion' || row.act === 'I'))
  const boarding = plans.find(row => row.id === pair.aboard)!
  const boarded = pair.flags.every(flag => progress.flags.includes(flag))
  function chapterCard(plan: EditionChapterPlan) {
    const done = progress.completed.includes(plan.id)
    const ready = editionReady(plan, selected.catalog, progress.completed, progress.flags)
    const present = !!selected.story.chapters[plan.id]
    const lock = !present ? 'Awaiting Story' : plan.kind === 'aboard' ? 'Finish both sister parties’ Act I'
      : plan.kind === 'reunion' ? 'Finish all five errands' : 'Finish the previous chapter'
    const label = done ? 'Complete' : ready && present ? progress.runs[plan.id] ? 'Resume' : 'Ready' : lock
    return <button key={plan.id} disabled={opening || done || !ready || !present} onClick={() => void open(plan)} className="edition-chapter">
      <strong>{EDITION_LABELS[plan.kind]}</strong><span>{label}</span>
    </button>
  }

  return <main className="edition-panel edition-home">
    <header className="edition-header">
      <div><h1>Campaign edition</h1><p>{selected.release.frame ? 'Frame preview · placeholder scenes' : 'Story preview'}</p></div>
      <Link to="/campaign">Live campaign</Link>
    </header>
    {notice && <p role="alert">{notice}</p>}
    {storageUnavailable && <p role="status">Device storage is unavailable. Progress stays in this session.</p>}
    <section className="edition-picker" aria-label="Party selection">
      <div className="edition-field"><label htmlFor="edition-system">Home system</label><select id="edition-system" value={party.system} onChange={event => selectParty(selected.catalog.parties.find(row => row.system === event.target.value)!.number)}>
        {systems.map(system => <option key={system} value={system}>{scenePlaceName(system)}</option>)}
      </select></div>
      <div className="edition-field"><label htmlFor="edition-party">Party</label><select id="edition-party" value={party.number} onChange={event => selectParty(Number(event.target.value))}>
        {local.map(row => <option key={row.number} value={row.number}>{partyTitle(row)}</option>)}
      </select></div>
      <button onClick={() => selectParty(party.sister)}>Open sister party {party.sister}</button>
    </section>
    <section aria-label="Party roster">
      <h2>{partyTitle(party)}</h2>
      <p>{party.place ? scenePlaceName(party.place) : 'Home district awaiting Story'}</p>
      <div className="edition-seats">{party.seats.map(seat => <button type="button" key={seat.id} aria-pressed={seat.id === member.id}
        aria-label={seat.id === party.leader ? `${seat.name}, Leader star` : seat.name}
        onClick={() => update(state => ({ ...state, member: seat.id }))}>
        <span className="edition-portrait" aria-hidden="true">{seat.name.split(/\s+/).map(word => word[0]).join('').slice(0, 2)}</span>
        <strong>{seat.id === party.leader && <span aria-hidden="true">★ </span>}{seat.name}</strong>
        <span>{ROLE_NAME[seat.role]} · {scenePlaceName(seat.job)}</span>
      </button>)}</div>
    </section>
    <div className="edition-routes">
      <section><h2>{member.name} · Prologue</h2>{solo.map(chapterCard)}</section>
      <section><h2>Reunion and Act I</h2>{group.map(chapterCard)}</section>
      <section><h2>Homestretch</h2>{chapterCard(boarding)}
        <p>{boarded ? 'Both parties are aboard. Ship operations arrive in the cutover.' : 'Act II opens after the sister parties board together.'}</p>
      </section>
    </div>
  </main>
}

function EditionScene({ scene, book, title, exit, finish, openBattle }: {
  scene: Scene; book: LoadedEdition; title: string; exit: () => void
  finish: (flags: Record<string, boolean>) => void
  openBattle: (mission: string, flags: Record<string, boolean>) => void
}) {
  const flags = useRef<Record<string, boolean>>({})
  const leaving = useRef(false)
  const effect = (step: EffectStep) => { if (step.kind === 'flag') flags.current[step.flag] = step.set }
  return <ScenePlayer pack={book.story} scene={scene} squad={scene.cast.flatMap(actor => actor.outfit ?? [])}
    captainOverride={DEFAULT_CAPTAIN} presentation={placeholderPresentation} heading={{ title }} onEffect={effect}
    battleTitle={() => title} onExit={exit} exitLabel="Back to party"
    onBattle={async mission => { if (!leaving.current) { leaving.current = true; openBattle(mission, flags.current) } }}
    onDone={() => { if (!leaving.current) { leaving.current = true; finish(flags.current) } }} />
}
