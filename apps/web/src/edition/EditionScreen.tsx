import { advanceEditionEngineering, DEFAULT_CAPTAIN, editionBoardedPairCount, editionBoardingStatus, editionChapterScenes, editionReady, editionRoster, EDITION_LABELS, moveEditionCabin, ROLE_NAME, startEditionHabitat, validateEditionBattle,
  type EditionChapterPlan, type EditionHabitat, type EffectStep, type Scene } from '@cyber/domain'
import { useAuth } from '@luismlorenzana/uma-kit/auth'
import { BootGates } from '@luismlorenzana/uma-kit/places'
import { markStageRequested, TurnedStage, type StageLayout } from '@luismlorenzana/uma-stage'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ScenePlayer, scenePlaceName } from '../story/ScenePlayer'
import { groundObjective } from '../battle/ground-objective'
import { loadEdition, type LoadedEdition } from './load'
import { advanceEditionChapter, beginEditionChapter, editionChapterAvailable, editionSaveKey, readEditionProgress, reconcileEditionProgress, type EditionProgress, type EditionRun } from './progress'
import EditionHomestretch, { editionInitials, editionPartyTitle } from './EditionHomestretch'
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

function EditionCampaign({ layout, selected }: { layout: StageLayout; selected: LoadedEdition }) {
  const key = editionSaveKey(selected)
  const [progress, setProgress] = useState(() => reconcileEditionProgress(readEditionProgress(key), selected.catalog))
  const saved = useRef(progress)
  const [storageUnavailable, setStorageUnavailable] = useState(false)
  const [opened, setOpened] = useState<{ release: LoadedEdition; plan: EditionChapterPlan }>()
  const [onShip, setOnShip] = useState(false)
  const [opening, setOpening] = useState(false)
  const [notice, setNotice] = useState('')
  const party = selected.catalog.parties[progress.party - 1]!
  const pair = selected.catalog.pairs.find(row => row.id === party.pair)!
  const member = party.seats.find(seat => seat.id === progress.member) ?? party.seats.find(seat => seat.id === party.leader)!
  const systems = [...new Set(selected.catalog.parties.map(row => row.system))]
  const local = selected.catalog.parties.filter(row => row.system === party.system)

  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(saved.current)) } catch { setStorageUnavailable(true) }
  }, [key])

  function update(change: (value: EditionProgress) => EditionProgress) {
    const previous = saved.current
    const result = change(previous)
    if (result === previous) return
    const next = result.housing !== previous.housing || result.engineering !== previous.engineering || result.completed !== previous.completed || result.flags !== previous.flags
      ? reconcileEditionProgress(result, selected.catalog) : result
    saved.current = next
    setProgress(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { setStorageUnavailable(true) }
  }
  function writeRun(run: EditionRun) { update(state => ({ ...state, runs: { ...state.runs, [run.chapter]: run } })) }
  function selectParty(number: number) { update(state => ({ ...state, party: number, member: undefined })) }

  function moveCabin(seat: string, room: string) {
    const current = saved.current
    const roster = editionRoster(selected.catalog, current.completed, current.flags)
    const housing = moveEditionCabin(current.housing, roster, seat, room)
    if (housing === current.housing) return false
    update(state => ({ ...state, housing, resident: seat }))
    return true
  }

  function updateEngineering(room?: EditionHabitat) {
    update(state => {
      const pairs = editionBoardedPairCount(editionRoster(selected.catalog, state.completed, state.flags))
      const engineering = room ? startEditionHabitat(state.engineering, pairs, room) : advanceEditionEngineering(state.engineering, pairs)
      return engineering === state.engineering ? state : { ...state, engineering }
    })
  }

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
      exitLabel={onShip ? 'Back to Homestretch' : 'Back to party'}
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
        if (!result.runs[chapter.id]) exit()
      }} />
  }

  if (onShip) return <EditionHomestretch loaded={selected} progress={progress} notice={notice} storageUnavailable={storageUnavailable}
    opening={opening} close={() => { setOnShip(false); setNotice('') }} select={seat => update(state => ({ ...state, resident: seat }))}
    move={moveCabin} updateEngineering={updateEngineering} resumeBoarding={plan => void open(plan)} />

  const plans = selected.catalog.chapters
  const solo = plans.filter(row => row.party === party.number && row.member === member.id && row.act === 'prologue')
  const group = plans.filter(row => row.party === party.number && (row.kind === 'reunion' || row.act === 'I'))
  const boarding = plans.find(row => row.id === pair.aboard)!
  const boardingStatus = editionBoardingStatus(pair, progress.completed, progress.flags)
  function chapterCard(plan: EditionChapterPlan) {
    const repairing = plan.id === boarding.id && boardingStatus === 'partial'
    const done = !repairing && progress.completed.includes(plan.id)
    const ready = editionReady(plan, selected.catalog, progress.completed, progress.flags)
    const present = editionChapterAvailable(selected, progress, plan)
    const lock = !present ? 'Awaiting Story' : plan.kind === 'aboard' ? 'Finish both sister parties’ Act I'
      : plan.kind === 'reunion' ? 'Finish all five errands' : 'Finish the previous chapter'
    const label = done ? 'Complete' : ready && present ? repairing ? 'Resume boarding' : progress.runs[plan.id] ? 'Resume' : 'Ready' : lock
    return <button key={plan.id} disabled={opening || done || !ready || !present} onClick={() => void open(plan)} className="edition-chapter">
      <strong>{EDITION_LABELS[plan.kind]}</strong><span>{label}</span>
    </button>
  }

  return <main className="edition-panel edition-home">
    <header className="edition-header">
      <div><h1>Campaign edition</h1><p>{selected.release.frame ? 'Frame preview · placeholder scenes' : 'Story preview'}</p></div>
      <nav className="edition-nav" aria-label="Campaign edition">
        <button type="button" onClick={() => { setOnShip(true); setNotice('') }}>Homestretch</button>
        <Link to="/campaign">Live campaign</Link>
      </nav>
    </header>
    {notice && <p role="alert">{notice}</p>}
    {storageUnavailable && <p role="status">Device storage is unavailable. Progress stays in this session.</p>}
    <section className="edition-picker" aria-label="Party selection">
      <div className="edition-field"><label htmlFor="edition-system">Home system</label><select id="edition-system" value={party.system} onChange={event => selectParty(selected.catalog.parties.find(row => row.system === event.target.value)!.number)}>
        {systems.map(system => <option key={system} value={system}>{scenePlaceName(system)}</option>)}
      </select></div>
      <div className="edition-field"><label htmlFor="edition-party">Party</label><select id="edition-party" value={party.number} onChange={event => selectParty(Number(event.target.value))}>
        {local.map(row => <option key={row.number} value={row.number}>{editionPartyTitle(row)}</option>)}
      </select></div>
      <button onClick={() => selectParty(party.sister)}>Open sister party {party.sister}</button>
    </section>
    <section aria-label="Party roster">
      <h2>{editionPartyTitle(party)}</h2>
      <p>{party.place ? scenePlaceName(party.place) : 'Home district awaiting Story'}</p>
      <div className="edition-seats">{party.seats.map(seat => <button type="button" key={seat.id} aria-pressed={seat.id === member.id}
        aria-label={seat.id === party.leader ? `${seat.name}, Leader star` : seat.name}
        onClick={() => update(state => ({ ...state, member: seat.id }))}>
        <span className="edition-portrait" aria-hidden="true">{editionInitials(seat.name)}</span>
        <strong>{seat.id === party.leader && <span aria-hidden="true">★ </span>}{seat.name}</strong>
        <span>{ROLE_NAME[seat.role]} · {scenePlaceName(seat.job)}</span>
      </button>)}</div>
    </section>
    <div className="edition-routes">
      <section><h2>{member.name} · Prologue</h2>{solo.map(chapterCard)}</section>
      <section><h2>Reunion and Act I</h2>{group.map(chapterCard)}</section>
      <section><h2>Homestretch</h2>{chapterCard(boarding)}
        <p>{boardingStatus === 'aboard' ? 'Both parties are aboard. Open Homestretch to see their quarters.' : 'Act II opens after the sister parties board together.'}</p>
      </section>
    </div>
  </main>
}

function EditionScene({ scene, book, title, exit, exitLabel, finish, openBattle }: {
  scene: Scene; book: LoadedEdition; title: string; exit: () => void; exitLabel: string
  finish: (flags: Record<string, boolean>) => void
  openBattle: (mission: string, flags: Record<string, boolean>) => void
}) {
  const flags = useRef<Record<string, boolean>>({})
  const leaving = useRef(false)
  const effect = (step: EffectStep) => { if (step.kind === 'flag') flags.current[step.flag] = step.set }
  return <ScenePlayer pack={book.story} scene={scene} squad={scene.cast.flatMap(actor => actor.outfit ?? [])}
    captainOverride={DEFAULT_CAPTAIN} presentation={placeholderPresentation} heading={{ title }} onEffect={effect}
    battleTitle={() => title} onExit={exit} exitLabel={exitLabel}
    onBattle={async mission => { if (!leaving.current) { leaving.current = true; openBattle(mission, flags.current) } }}
    onDone={() => { if (!leaving.current) { leaving.current = true; finish(flags.current) } }} />
}
