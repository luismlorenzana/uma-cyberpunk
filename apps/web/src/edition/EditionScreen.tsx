import { cyberBaseActor, CAMPAIGN_ACT_XP, DEFAULT_CAPTAIN, editionGroundMaterials, EDITION_LATE_ARMOR_FLOOR, editionBoardedPairCount, editionBoardingStatus, editionChapterScenes, editionFormation, editionRoster, EDITION_LABELS, moveEditionCabin, ROLE_NAME, ROLES, editionOwnsRig, editionRigProblem, cancelEditionPart, startEditionProject, editionAssignDuty, editionSetPower, walkSteps,
  type EditionChapterPlan, type EditionRecipe, type Rig, type EditionDuty, type EditionProject, type EditionServiceRoom, type EffectStep, type LookContext, type Scene } from '@cyber/domain'
import type { Role } from '@cyber/battle'
import { useAuth } from '@luismlorenzana/uma-kit/auth'
import { BootGates } from '@luismlorenzana/uma-kit/places'
import { markStageRequested, TurnedStage, type StageLayout } from '@luismlorenzana/uma-stage'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { installedEditionEnabled } from '../app/edition-config'
import { signInEnabled } from '../app/firebase-config'
import { ScenePlayer, scenePlaceName, type SceneResume } from '../story/ScenePlayer'
import { groundObjective } from '../battle/ground-objective'
import { loadEdition, type LoadedEdition } from './load'
import { useEditionSync } from './sync'
import { editionProfileUsesSelected, openEditionArchive, openEditionMemory, openEditionProfile, openEditionRun,
  pinEditionBook, reconcileEditionBook, type EditionProfileArchive } from './archive'
import { CyberBaseBust, useCyberBasePresentation } from '../content/base-art'
import { captureDateArt, type SocialMediaPin } from '../content/social-art'
import { useDateArt } from '../content/date-art'
import { EditionAvatar, useEditionSceneLooks } from './looks'
import { advanceEditionChapter, advanceEditionRelationshipWatch, attachEditionBridge, beginEditionChapter, editionAcceptRun, startEditionPickedDate, editionPickedDateBlock, editionCancelVisit, editionChapterBlock, finishEditionGround,
  editionSaveKey, editionSceneAnswers, editionVisitBlock, recordEditionSceneAnswers, editionScheduleVisit, editionShortContact, editionVisitKind, readEditionProgress, reconcileEditionProgress, type EditionProgress, type EditionRun } from './progress'
import { commitEditionGround, prepareEditionGround, retryEditionGround } from './ground'
import { completeEditionPortWork } from './ports'
import { beginEditionRelationship, decodeEditionAnswers, editionGroundReadinessText,
  editionTracksMemory, endEditionRelationship, finishEditionRelationshipScene, saveEditionRelationshipAnswers, type EditionMemory } from './relationships'
import { advanceEditionStation, moveEditionStation, orderEditionCutter, queueEditionPart, transferEditionStores } from './fleet'
import EditionBridgeScreen from './EditionBridgeScreen'
import EditionOperations from './EditionOperations'
import EditionHomestretch, { editionInitials, editionPartyTitle, type EditionShipView } from './EditionHomestretch'
import './edition.css'

const EditionTactics = lazy(() => import('./EditionTactics'))
const previewBoot = async () => ({ firstLaunch: false })
const boardingLabel = { name: 'Uma Cyberpunk', tagline: 'Campaign edition' }

export default function EditionScreen() {
  const auth = useAuth()
  useEffect(() => { markStageRequested() }, [])
  if (installedEditionEnabled && !signInEnabled) {
    return <main className="edition-panel"><p role="alert">This build is missing its sign-in configuration.</p><Link to="/campaign">Back to campaign</Link></main>
  }
  return <BootGates auth={auth} boot={previewBoot} words={boardingLabel}>
    <TurnedStage>{layout => <EditionEntry layout={layout} />}</TurnedStage>
  </BootGates>
}

function EditionEntry({ layout }: { layout: StageLayout }) {
  const auth = useAuth()
  const uid = installedEditionEnabled ? auth.user?.uid : 'local-preview'
  const [state, setState] = useState<{ loaded?: LoadedEdition; failed?: boolean }>({})
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void loadEdition(undefined, uid).then(loaded => { if (active) setState({ loaded }) }, error => {
      if (active) { console.warn('Edition preview:', error); setState({ failed: true }) }
    })
    return () => { active = false }
  }, [attempt, uid])
  if (state.loaded) return <EditionAccount layout={layout} selected={state.loaded} />
  return <main className="edition-panel">
    <h1>Campaign edition</h1>
    {state.failed ? <><p role="alert">Campaign Edition is unavailable. Try again or open the ranked campaign.</p>
      <button onClick={() => { setState({}); setAttempt(value => value + 1) }}>Try again</button></> : <p role="status">Opening the edition…</p>}
    <Link to="/campaign">Live campaign</Link>
  </main>
}

function EditionAccount({ layout, selected }: { layout: StageLayout; selected: LoadedEdition }) {
  const auth = useAuth()
  const slot = editionSaveKey(selected)
  const uid = installedEditionEnabled && !selected.release.frame ? auth.user?.uid : undefined
  const key = uid ? `${slot}.owner.${uid}` : slot
  return <EditionCampaign key={key} layout={layout} selected={selected} deviceKey={key} owner={!!uid} offlineUid={uid ?? 'local-preview'} />
}

function EditionCampaign({ layout, selected: available, deviceKey: key, owner, offlineUid }: {
  layout: StageLayout; selected: LoadedEdition; deviceKey: string; owner: boolean; offlineUid: string
}) {
  const slot = editionSaveKey(available)
  const [progress, setProgress] = useState(() => readEditionProgress(key))
  const pin = progress.book
  const [archiveRead, setArchiveRead] = useState<{
    selected: LoadedEdition; pin?: EditionProgress['book']; archive?: EditionProfileArchive
  }>()
  const [retryArchive, setRetryArchive] = useState(0)
  const read = archiveRead?.selected === available && archiveRead.pin?.release === pin?.release
    && archiveRead.pin?.sha256 === pin?.sha256 ? archiveRead : undefined
  const useSelected = editionProfileUsesSelected(available, pin)
  const profileBook = useSelected ? available : read?.archive?.book
  const selected = useCyberBasePresentation(profileBook ?? available)
  useEffect(() => {
    if (useSelected) return
    let active = true
    void openEditionProfile(available, id => loadEdition(id, offlineUid), pin).then(
      archive => { if (active) setArchiveRead({ selected: available, pin, archive }) },
      () => { if (active) setArchiveRead({ selected: available, pin }) },
    )
    return () => { active = false }
  }, [available, useSelected, offlineUid, pin, retryArchive])
  const saved = useRef(progress)
  const [storageUnavailable, setStorageUnavailable] = useState(false)
  const [opened, setOpened] = useState<{ release: LoadedEdition; plan: EditionChapterPlan }>()
  const openedPresentation = useCyberBasePresentation(opened?.release)
  const [conversation, setConversation] = useState<LoadedEdition>()
  const [memory, setMemory] = useState<{ receipt: EditionMemory; release: LoadedEdition; index: number }>()
  const [destination, setDestination] = useState<'party' | 'ship' | 'operations'>(() =>
    selected.catalog.sorties && editionBoardedPairCount(editionRoster(selected.catalog, progress.completed, progress.flags)) ? 'ship' : 'party')
  const [shipView, setShipView] = useState<EditionShipView>('decks')
  const [operationRegion, setOperationRegion] = useState('all')
  const [operationAct, setOperationAct] = useState<'II' | 'III' | 'IV'>('II')
  const [operationFleet, setOperationFleet] = useState(false)
  const [opening, setOpening] = useState(false)
  const dateStarting = useRef(false)
  const [offer, setOffer] = useState<EditionChapterPlan>()
  const [notice, setNotice] = useState('')
  const backup = useEditionSync({ enabled: owner, slot, scoped: selected.catalog.parties.length === 40, device: key, current: saved, progress, replace: snapshot => {
    setOpened(undefined)
    setConversation(undefined)
    setMemory(undefined)
    persist(snapshot)
    setDestination(editionBoardedPairCount(editionRoster(available.catalog, snapshot.completed, snapshot.flags)) ? 'ship' : 'party')
  } })
  const party = selected.catalog.parties[progress.party - 1] ?? selected.catalog.parties[0]!
  const pair = selected.catalog.pairs.find(row => row.id === party.pair)!
  const member = party.seats.find(seat => seat.id === progress.member) ?? party.seats.find(seat => seat.id === party.leader)!
  const systems = [...new Set(selected.catalog.parties.map(row => row.system))]
  const local = selected.catalog.parties.filter(row => row.system === party.system)

  useEffect(() => {
    if (!profileBook) return
    const before = saved.current
    let after = reconcileEditionProgress(before, profileBook.catalog)
    try {
      after = reconcileEditionBook(read?.archive ?? { book: profileBook, successors: [] }, after, backup.ready, (prior, snapshot) => {
        localStorage.setItem(key + '.before.' + prior.release, JSON.stringify({ ...snapshot, book: prior }))
      })
    } catch { setNotice('Device storage is needed to back up progress before updating the book.') }
    if (after !== before) persist(after)
    // Read and write the current snapshot, including concurrent sync replacements.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileBook, read, backup.ready, progress, key])

  function persist(next: EditionProgress) {
    saved.current = next
    setProgress(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { setStorageUnavailable(true) }
  }

  function update(change: (value: EditionProgress) => EditionProgress) {
    const previous = saved.current
    const result = change(previous)
    if (result === previous) return
    const next = result.housing !== previous.housing || result.engineering !== previous.engineering || result.completed !== previous.completed || result.flags !== previous.flags
      ? reconcileEditionProgress(result, selected.catalog) : result
    persist(pinEditionBook(selected, next))
  }
  function writeRun(run: EditionRun) { update(state => ({ ...state, runs: { ...state.runs, [run.chapter]: run } })) }
  function selectParty(number: number, member?: string) { update(state => ({ ...state, party: number, member })) }
  function goToCrewBook(seat: string) {
    update(state => ({ ...state, resident: seat }))
    setShipView(saved.current.socialWatch === undefined ? 'roster' : 'crew-book')
    setDestination('ship')
    setNotice('')
  }

  function moveCabin(seat: string, room: string) {
    const current = saved.current
    const roster = editionRoster(selected.catalog, current.completed, current.flags)
    const housing = moveEditionCabin(current.housing, roster, seat, room)
    if (housing === current.housing) return false
    update(state => ({ ...state, housing, resident: seat }))
    return true
  }

  function updateEngineering(room?: EditionProject) {
    update(state => {
      const pairs = editionBoardedPairCount(editionRoster(selected.catalog, state.completed, state.flags))
      if (!room) return advanceEditionStation(state, selected.catalog)
      const engineering = startEditionProject(state.engineering, pairs, room)
      return engineering === state.engineering ? state : { ...state, engineering }
    })
  }

  function setDuty(room: EditionDuty, actor?: string) {
    update(state => !actor || editionRoster(selected.catalog, state.completed, state.flags).some(row => row.boarding === 'aboard' && row.seat.id === actor)
      ? { ...state, engineering: editionAssignDuty(state.engineering, room, actor) } : state)
  }

  function setPower(room: EditionServiceRoom) {
    update(state => ({ ...state, engineering: editionSetPower(state.engineering, room) }))
  }

  function setAutoStaff(autoStaff: boolean) {
    update(state => ({ ...state, engineering: { ...state.engineering, autoStaff } }))
  }

  async function open(plan: EditionChapterPlan, pairId?: string, accepted = false, today = false) {
    if (opening || dateStarting.current) return
    if (today && !saved.current.runs[plan.id]) {
      const reason = editionPickedDateBlock(selected, saved.current, plan.id, plan.world)
      if (reason) { setNotice(reason); return }
      dateStarting.current = true
      try {
        const instance = crypto.randomUUID()
        const art = await captureDateArt(selected.manifestSha256 ? {
          lane: 'edition', release: selected.release.release, manifestSha256: selected.manifestSha256,
        } : undefined)
        update(state => startEditionPickedDate(selected, state, plan.id, plan.world, instance, art))
        if (!saved.current.runs[plan.id]) {
          setNotice(editionPickedDateBlock(selected, saved.current, plan.id, plan.world) || 'This date is unavailable.')
          return
        }
      } finally { dateStarting.current = false }
    }
    const snapshot = saved.current
    const run = beginEditionChapter(selected, snapshot, plan, pairId)
    if (!run) {
      setOffer(undefined)
      setNotice(editionChapterBlock(selected, snapshot, plan) ||
        (editionVisitKind(plan) ? editionVisitBlock(snapshot, selected.catalog, plan) : '') || 'This chapter is unavailable.')
      return
    }
    if (!accepted && editionVisitKind(plan) && !saved.current.runs[plan.id]) { setOffer(plan); return }
    setOffer(undefined)
    setOpening(true)
    setNotice('')
    try {
      const archived = await openEditionRun(selected, id => loadEdition(id, offlineUid), run)
      if (saved.current !== snapshot) return
      if (!snapshot.runs[run.chapter]) update(state => editionAcceptRun(state, run, archived.plan, archived.release.catalog))
      if (!saved.current.runs[run.chapter]) return
      setOpened(archived)
    } catch (error) {
      console.warn('Edition chapter:', error)
      setNotice('The saved chapter pack is unavailable. Try again once it is restored.')
    } finally { setOpening(false) }
  }

  async function converse(seat: string, chapter: string) {
    if (opening) return
    setOpening(true)
    setNotice('')
    try {
      update(state => beginEditionRelationship(state, selected, seat, chapter))
      const active = saved.current.relationshipRun
      if (!active || active.seat !== seat || active.chapter !== chapter) return
      const release = await openEditionArchive(selected, id => loadEdition(id, offlineUid), active)
      if (saved.current.relationshipRun !== active) return
      if (!release.story.chapters[chapter] || !release.catalog.relationships?.profiles[seat]?.some(row => row.chapter === chapter)) throw new Error('Conversation not in release')
      setConversation(release)
    } catch {
      setNotice('The saved conversation is unavailable. Try again when its release is available.')
    } finally { setOpening(false) }
  }

  async function replayMemory(id: string) {
    const receipt = saved.current.memories?.[id]
    if (!receipt || opening) return
    setOpening(true)
    setNotice('')
    try {
      const release = await openEditionMemory(selected, id => loadEdition(id, offlineUid), receipt)
      if (saved.current.memories?.[id] !== receipt) return
      setMemory({ receipt, release, index: 0 })
    } catch {
      setNotice('This memory needs the release in which you played it.')
    } finally { setOpening(false) }
  }

  function chooseRole(seat: string, role: Role) {
    update(state => ({ ...state, roles: { ...state.roles, [seat]: role } }))
  }

  function fitRig(seat: string, role: Role, rig?: Rig) {
    if (rig && editionRigProblem(role, rig)) return
    update(state => {
      if (rig && !editionOwnsRig(rig, state.workshop)) return state
      const rigs = { ...state.rigs }
      if (rig) rigs[seat] = rig
      else delete rigs[seat]
      return { ...state, rigs }
    })
  }


  function fabricate(part: EditionRecipe) {
    update(state => queueEditionPart(state, selected.catalog, part))
  }

  function cancelFabrication() {
    update(state => state.workshop ? { ...state, workshop: cancelEditionPart(state.workshop) } : state)
  }

  function bookVisit(plan: EditionChapterPlan, night?: number) {
    update(state => editionScheduleVisit(state, selected, plan, night))
  }

  if (backup.conflict) return <main className="edition-panel">
    <h1>Campaign Edition backup</h1>
    <p>{backup.sameSlot ? 'This phone and your online backup have different progress. Choose which one to use.' : 'The online backup belongs to a different edition catalog.'}</p>
    {backup.error && <p role="status">{backup.error}</p>}
    <div className="edition-nav">
      {backup.sameSlot && <><button onClick={() => void backup.resolveConflict('phone')}>Back up this phone</button>
        <button onClick={() => void backup.resolveConflict('backup')}>Use online backup</button></>}
      <button onClick={backup.dismissConflict}>Continue on this device</button>
    </div>
  </main>

  if (!profileBook) return <main className="edition-panel">
    <h1>Campaign edition</h1>
    {read && !profileBook ? <>
      <p role="alert">The saved book is unavailable. Try again when its archive is restored.</p>
      <button onClick={() => { setArchiveRead(undefined); setRetryArchive(value => value + 1) }}>Try again</button>
    </> : <p role="status">Opening the saved book…</p>}
    <Link to="/campaign">Live campaign</Link>
  </main>

  const social = progress.relationshipRun
  if (conversation && social) {
    const chapter = conversation.story.chapters[social.chapter]!
    const scene = editionChapterScenes(chapter)[social.index]
    const title = conversation.catalog.relationships?.profiles[social.seat]?.find(row => row.chapter === social.chapter)?.title ?? 'Conversation'
    if (scene) return <EditionScene key={social.chapter + ':' + social.index} scene={scene} book={conversation} chapter={chapter.id}
      world={chapter.world} title={title} exit={() => setConversation(undefined)} exitLabel="Pause conversation"
      resume={{ answers: social.answers, save: answers => update(state => saveEditionRelationshipAnswers(state, social, answers)) }}
      finish={(flags, rapport) => {
        update(state => finishEditionRelationshipScene(state, conversation, social, flags, rapport))
        if (!saved.current.relationshipRun) {
          if (conversation.catalog.relationships?.profiles[social.seat]?.find(row => row.chapter === social.chapter)?.accept &&
              saved.current.memories?.[social.chapter + ':declined'] && !saved.current.memories?.[social.chapter]) setNotice('You can revisit this milestone another day.')
          setConversation(undefined)
        }
      }} openBattle={() => setConversation(undefined)} />
    return <main className="edition-panel" role="alert"><p>This conversation could not resume.</p>
      <button onClick={() => setConversation(undefined)}>Back to Homestretch</button></main>
  }

  if (memory) {
    const { receipt, release, index } = memory
    const chapter = release.story.chapters[receipt.chapter]!
    const scene = editionChapterScenes(chapter)[index]!
    const plan = release.catalog.chapters.find(row => row.id === chapter.id)
    const close = () => setMemory(undefined)
    const unavailable = () => { setNotice('This memory could not restore its recorded branch.'); close() }
    return <EditionScene key={receipt.chapter + ':memory:' + index} scene={scene} book={release} chapter={chapter.id} world={chapter.world}
      dateArt={receipt.art} dateVenue={receipt.dateVenue} title={receipt.outcome ? receipt.declined ? 'Memory · Declined' : 'Memory · Stayed' : 'Memory'} exit={close} exitLabel="Close memory" replay={{ answers: decodeEditionAnswers(receipt.scenes[index]!), unavailable }}
      lookContext={plan?.kind === 'shared' || plan?.ending || plan?.date?.watch === 'free' ? 'ship' : plan && !plan.date && editionVisitKind(plan) ? 'cabin' : undefined}
      openBattle={unavailable} finish={() => index + 1 === receipt.scenes.length ? close() : setMemory({ ...memory, index: index + 1 })} />
  }

  if (offer) return <main className="edition-panel">
    <h1>{offer.date?.title ?? EDITION_LABELS[offer.kind]}</h1><p>{offer.date ? 'This date reserves Free watch and Night.' : 'This visit uses the rest of tonight’s watch.'}</p>
    <div className="edition-nav"><button className="edition-primary" onClick={() => void open(offer, undefined, true)}>{offer.date ? 'Start date' : 'Accept visit'}</button>
      <button onClick={() => setOffer(undefined)}>Decide later</button></div>
  </main>

  const active = opened && progress.runs[opened.plan.id]
  if (opened && active) {
    const chapter = opened.release.story.chapters[active.chapter]!
    const title = opened.plan.date?.title ?? opened.plan.ending?.title ?? EDITION_LABELS[opened.plan.kind]
    const exit = () => setOpened(undefined)
    const backLabel = destination === 'party' ? 'Back to party' : destination === 'ship' ? 'Back to Homestretch' : 'Back to Operations'
    if (active.bridge) return <EditionBridgeScreen release={openedPresentation ?? opened.release} plan={opened.plan} progress={progress} run={active}
      update={change => update(state => {
        const next = change(state)
        if (!next.runs[active.chapter]) exit()
        return next
      })} groundRun={(run, mission, state) => prepareEditionGround(opened.release.catalog, opened.plan, mission, state, run)} close={exit} />
    const battle = active.battle
    if (battle) {
      const mission = chapter.missions.find(row => row.id === battle.mission)!
      if (!battle.started) return <main className="edition-panel">
        <button onClick={exit}>{backLabel}</button>
        <h1>{title}</h1>
        <p>{mission.brief}</p>
        <p><strong>{groundObjective(battle.input.objective, battle.input.units)}</strong></p>
        {!opened.release.catalog.scenarios[mission.id] && <p>Preview layout</p>}
        <h2>Deployment · {battle.input.units.filter(unit => unit.side === 'squad').length} seats</h2>
        {opened.plan.act !== 'I' && <p>Issued reinforcement meets the Level {EDITION_LATE_ARMOR_FLOOR} armor standard for this deployment.</p>}
        <ol>{editionFormation(opened.release.catalog, opened.plan, active.pair).map((seat, i) => {
          const kit = battle.input.units.find(row => row.id === `ally-${i}`)
          const role = progress.roles?.[seat.id] ?? seat.role
          const boost = battle.readiness?.[seat.id]
          const standard = cyberBaseActor(openedPresentation?.baseArt, 'edition', seat.id)
          return <li key={seat.id}>
            {standard?.board === seat.board && <CyberBaseBust file={standard.outfits['body-armor']} className="size-10 rounded-md" fallback={null} />}
            <label htmlFor={`edition-class-${i}`}>{seat.name} · {kit?.terminalOnly ? 'Objective Deck issued' : ROLE_NAME[role]}</label>{' '}
            {!battle.locked && <select id={`edition-class-${i}`} aria-label={`Class for ${seat.name}`} value={role} onChange={event => {
              const role = event.target.value as Role
              update(state => {
                const changed = { ...state, roles: { ...state.roles, [seat.id]: role } }
                return { ...changed, runs: { ...state.runs, [active.chapter]: prepareEditionGround(opened.release.catalog, opened.plan, mission, changed, active) } }
              })
            }}>
              {ROLES.map(value => <option key={value} value={value}>{ROLE_NAME[value]}</option>)}
            </select>}
            {boost && <span> · {editionGroundReadinessText(boost)}</span>}
          </li>
        })}</ol>
        <button className="edition-primary" onClick={() => update(state =>
          commitEditionGround(state, opened.release.catalog, opened.plan, mission))}>Deploy</button>
      </main>
      return <Suspense fallback={<p className="edition-panel" role="status">Opening the board…</p>}>
        <EditionTactics layout={layout} battle={battle} close={exit} backLabel={backLabel} sprites={opened.release.catalog.presentation?.sprites}
          backdrop={opened.release.catalog.presentation?.boards?.[battle.mission]}
          reward={opened.plan.act === 'prologue' || progress.groundWins?.includes(mission.id) ? undefined : {
            xp: CAMPAIGN_ACT_XP[({ I: 1, II: 2, III: 3, IV: 4 } as const)[opened.plan.act]],
            materials: editionGroundMaterials(opened.plan.act),
          }}
          retry={() => writeRun(retryEditionGround(active))}
          save={session => {
            const now = saved.current.runs[active.chapter]
            if (now?.battle?.mission === battle.mission) writeRun({ ...now, battle: {
              ...now.battle, actions: session.actions, result: session.state.result?.winner,
            } })
          }}
          continueChapter={() => {
            update(state => finishEditionGround(state, battle, chapter, opened.plan, opened.release.catalog))
            if (!saved.current.runs[active.chapter]) exit()
          }} />
      </Suspense>
    }
    const scenes = editionChapterScenes(chapter)
    const scene = scenes[active.index]
    if (!scene || ('after' in scene.trigger && !active.victories.includes(scene.trigger.after))) {
      return <main className="edition-panel" role="alert"><p>This chapter could not resume.</p><button onClick={exit}>{backLabel}</button></main>
    }
    const deployed = opened.plan.cast === 'any' && active.pair
      ? editionFormation(opened.release.catalog, opened.plan, active.pair).flatMap(seat => typeof seat.speaker === 'number' ? [seat.speaker] : [])
      : undefined
    const signContext = opened.plan.prism?.startsWith('heart-') ? 'cabin'
      : opened.plan.prism?.startsWith('deed-') ? 'bridge' : undefined
    return <EditionScene key={`${active.chapter}:${active.index}`} scene={scene} book={opened.release} chapter={opened.plan.id} world={opened.plan.world} dateArt={active.pickedDate?.art} dateVenue={active.pickedDate?.venue} title={title} exit={exit} squad={deployed}
      exitLabel={backLabel}
      lookContext={signContext ?? (opened.plan.kind === 'shared' || opened.plan.ending || opened.plan.date?.watch === 'free' ? 'ship' : !opened.plan.date && editionVisitKind(opened.plan) ? 'cabin' : undefined)}
      resume={(editionVisitKind(opened.plan) || progress.socialWatch !== undefined && editionTracksMemory(opened.plan)) ? { answers: editionSceneAnswers(active),
        save: answers => update(state => recordEditionSceneAnswers(state, active, answers)) } : undefined}
      openBattle={(id, effects, rapport) => {
        const mission = chapter.missions.find(row => row.id === id)
        if (!mission) { setNotice('This operation has no deployment.'); exit(); return }
        try {
          const run = { ...active, flags: { ...active.flags, ...effects }, rapport: (active.rapport ?? 0) + rapport }
          const pending = attachEditionBridge(opened.release.catalog, saved.current, run, 'deployment', id)
          writeRun(pending.bridge ? pending : prepareEditionGround(opened.release.catalog, opened.plan, mission, saved.current, pending))
        } catch (error) {
          console.warn('Edition operation:', error)
          setNotice('This operation could not open. Try again from the party.')
          exit()
        }
      }}
      finish={(effects, rapport, restCompleted) => {
        const next: EditionRun = { ...active, flags: { ...active.flags, ...effects }, rapport: (active.rapport ?? 0) + rapport,
          ...(restCompleted ? { restCompleted: true } : {}) }
        if (active.index + 1 === scenes.length) {
          const pending = attachEditionBridge(opened.release.catalog, saved.current, next, 'completion')
          if (pending.bridge) { writeRun(pending); return }
        }
        const result = advanceEditionChapter(saved.current, next, chapter, opened.plan, opened.release.catalog)
        if (result === saved.current) { setNotice('The chapter did not record its required outcome.'); exit(); return }
        update(() => result)
        if (!result.runs[chapter.id]) {
          if (opened.plan.date && result.dateReceipts?.[opened.plan.date.seat]?.outcome === 'declined') setNotice('Date recorded · Declined')
          if (opened.plan.duet && !result.completed.includes(chapter.id)) setNotice('The visit can be booked another night.')
          exit()
        }
      }} />
  }

  if (destination === 'operations') return <EditionOperations loaded={selected} progress={progress} busy={opening} notice={notice}
    open={(plan, selectedPair) => void open(plan, selectedPair)} goHome={() => setDestination('ship')} region={operationRegion} changeRegion={setOperationRegion} act={operationAct} changeAct={setOperationAct}
    fleet={operationFleet} changeFleet={setOperationFleet}
    commission={id => update(state => orderEditionCutter(state, selected.catalog, id))} advance={() => updateEngineering()}
    transfer={(id, item, direction) => update(state => transferEditionStores(state, id, item, direction))}
    bookVisit={bookVisit} update={update} />

  if (destination === 'ship') return <EditionHomestretch loaded={selected} progress={progress} notice={notice} storageUnavailable={storageUnavailable}
    opening={opening} close={() => { setDestination('party'); setNotice('') }} select={seat => update(state => ({ ...state, resident: seat }))}
    openParty={(number, seat) => { selectParty(number, seat); setDestination('party'); setNotice('') }}
    discardConversation={chapter => update(state => endEditionRelationship(state, chapter))}
    view={shipView} setView={setShipView} converse={(seat, chapter) => void converse(seat, chapter)} replay={id => void replayMemory(id)}
    advanceCalendar={() => saved.current.socialWatch === undefined ? updateEngineering() : update(advanceEditionRelationshipWatch)}
    move={moveCabin} updateEngineering={updateEngineering} setDuty={setDuty} setPower={setPower} setAutoStaff={setAutoStaff} resumeBoarding={(plan, today) => void open(plan, undefined, false, today)}
    operations={(region, fleet, act) => { setOperationRegion(region ?? 'all'); setOperationFleet(!!fleet); if (act) setOperationAct(act); setDestination('operations') }} chooseRole={chooseRole} fitRig={fitRig} fabricate={fabricate} cancelFabrication={cancelFabrication} bookVisit={bookVisit}
    travel={world => update(state => moveEditionStation(state, selected.catalog, world))}
    portWork={world => update(state => completeEditionPortWork(state, selected.catalog, world))}
    cancelVisit={id => update(state => editionCancelVisit(state, id))}
    shortContact={id => update(state => editionShortContact(state, selected.catalog, id))} />

  const plans = selected.catalog.chapters
  const solo = plans.filter(row => row.party === party.number && row.member === member.id && row.act === 'prologue')
  const group = plans.filter(row => row.party === party.number && (row.kind === 'reunion' || row.act === 'I'))
  const boarding = plans.find(row => row.id === pair.aboard)!
  const boardingStatus = editionBoardingStatus(pair, progress.completed, progress.flags)
  function chapterCard(plan: EditionChapterPlan) {
    const repairing = plan.id === boarding.id && boardingStatus === 'partial'
    const lock = editionChapterBlock(selected, progress, plan)
    const label = lock || (repairing ? 'Resume boarding' : progress.runs[plan.id] ? 'Resume' : 'Ready')
    return <button key={plan.id} disabled={opening || !!lock} onClick={() => void open(plan)} className="edition-chapter">
      <strong>{EDITION_LABELS[plan.kind]}</strong><span>{label}</span>
    </button>
  }

  return <main className="edition-panel edition-home">
    <header className="edition-header">
      <div><h1>Campaign edition</h1><p>{selected.release.frame ? 'Development frame' : 'The Homestretch campaign'}</p></div>
      <nav className="edition-nav" aria-label="Campaign edition">
        <button type="button" onClick={() => { setDestination('ship'); setNotice('') }}>Homestretch</button>
        <button type="button" onClick={() => { setOperationRegion('all'); setOperationFleet(false); setDestination('operations') }}>Operations</button>
        <Link to="/campaign">Live campaign</Link>
      </nav>
    </header>
    {notice && <p role="alert">{notice}</p>}
    {storageUnavailable && <p role="status">Device storage is unavailable. Progress stays in this session.</p>}
    {backup.error && <p role="status">{backup.error}</p>}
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
        <CyberBaseBust file={selected.baseArt?.actors.find(actor => actor.edition === seat.id && actor.board === seat.board)?.outfits.spring}
          className="size-12 rounded-md" fallback={<EditionAvatar file={selected.catalog.looks?.[seat.id]?.street} initials={editionInitials(seat.name)} />} />
        <strong>{seat.id === party.leader && <span aria-hidden="true">★ </span>}{seat.name}</strong>
        <span>{ROLE_NAME[progress.roles?.[seat.id] ?? seat.role]} · {scenePlaceName(seat.job)}</span>
      </button>)}</div>
    </section>
    <label className="edition-field" htmlFor="edition-member-class">Active class for {member.name}
      <select id="edition-member-class" value={progress.roles?.[member.id] ?? member.role} onChange={event => chooseRole(member.id, event.target.value as Role)}>
        {ROLES.map(role => <option key={role} value={role}>{ROLE_NAME[role]}</option>)}
      </select>
    </label>
    <div className="edition-routes">
      <section><h2>{member.name} · Prologue</h2>{solo.map(chapterCard)}</section>
      <section><h2>Reunion and Act I</h2>{group.map(chapterCard)}</section>
      <section><h2>Homestretch</h2>{chapterCard(boarding)}
        {boardingStatus === 'aboard' ? <>
          <p>Both parties are aboard.</p>
          <button type="button" onClick={() => goToCrewBook(member.id)}>{progress.socialWatch === undefined ? 'Open crew profile' : 'Open Crew Book'}</button>
        </> : <p>Board together after both sister parties finish Act I.</p>}
      </section>
    </div>
  </main>
}

function EditionScene({ scene, book: source, chapter, world, title, exit, exitLabel, finish, openBattle, squad, resume, replay, lookContext, dateArt, dateVenue }: {
  scene: Scene; book: LoadedEdition; chapter: string; world: string; title: string; exit: () => void; exitLabel: string
  squad?: number[]
  resume?: SceneResume
  replay?: { answers: readonly number[]; unavailable: () => void }
  lookContext?: LookContext
  dateArt?: SocialMediaPin | null
  dateVenue?: string
  finish: (flags: Record<string, boolean>, rapport: number, restCompleted: boolean) => void
  openBattle: (mission: string, flags: Record<string, boolean>, rapport: number) => void
}) {
  const book = useCyberBasePresentation(source)
  const flags = useRef<Record<string, boolean>>({})
  const sawMorning = useRef(false)
  const morning = replay ? undefined : book.catalog.relationships?.rest[chapter]?.morning
  const morningStep = morning?.scene === scene.id ? [...walkSteps(scene.steps, 'steps')].find(row => row.path === morning.step)?.step : undefined
  const leaving = useRef(false)
  const rapport = useRef(0)
  const plan = book.catalog.chapters.find(row => row.id === chapter)
  const dateCues = useDateArt(book.manifestSha256 ? { lane: 'edition', release: book.release.release, manifestSha256: book.manifestSha256 } : undefined,
    scene, plan?.date ? { dateId: chapter, venueId: dateVenue ?? plan.world, participantIds: [plan.date.seat], art: dateArt } : undefined)
  const presentation = useEditionSceneLooks(book, chapter, world, scene, lookContext, plan?.date ? dateArt ?? null : undefined)
  const effect = (step: EffectStep) => { if (!replay && step.kind === 'flag') flags.current[step.flag] = step.set }
  if (!presentation) return <main className="edition-panel"><p role="status">Opening the scene…</p><button onClick={exit}>{exitLabel}</button></main>
  return <ScenePlayer pack={book.story} scene={scene} squad={squad ?? scene.cast.flatMap(actor => actor.outfit ?? [])}
    onBond={effect => { if (effect.kind === 'rapport') rapport.current += effect.amount }}
    captainOverride={DEFAULT_CAPTAIN} presentation={{ ...presentation, dateCues, dateTracking: !!plan?.date }} heading={{ title }} onEffect={effect}
    onStepComplete={morningStep ? step => { if (step === morningStep) sawMorning.current = true } : undefined}
    battleTitle={() => title} resume={resume} replay={replay} onExit={exit} exitLabel={exitLabel}
    onBattle={async mission => { if (!leaving.current) { leaving.current = true; openBattle(mission, flags.current, rapport.current) } }}
    onDone={() => { if (!leaving.current) { leaving.current = true; finish(flags.current, rapport.current, sawMorning.current) } }} />
}
