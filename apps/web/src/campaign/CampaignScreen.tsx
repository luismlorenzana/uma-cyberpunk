import type { StationFocus } from './StationHome'
import type { SceneDecision } from '../story/ScenePlayer'
import { CampaignAvatar } from './CampaignThumbnail'
import { menuPortrait, residentPortrait } from './menu-portraits'
import {
  awayMembers, campaignCaptures, campaignSpeaker, campaignSupport, campaignUpkeep, CORE_CAPTURES, crewSpeaker, developedPort, finaleAllies, finishCampaignNightScene, fleetMobilized, homeOutcome, moduleAt, pairProgress, pairVisit, reactorPips, rehabilitationQuestIds, seeScene, SIGNAL_CAPTURES,
  cancelStationAppointment, sectorNightId, sectorVisit, setFlag, startCampaignNight, startSupply, stationDate, stationRoom, STATION_MODULES,
  type CabinEvening, type CampaignAlly, type CampaignDate, type CampaignDay, type CampaignQuest, type CampaignReleaseFile, type CampaignVisit, type EffectStep, type Save, type Speaker, type StationModule,
} from '@cyber/domain'
import { ContentError } from '@luismlorenzana/uma-kit/content'
import { TurnedStage, type StageLayout } from '@luismlorenzana/uma-stage'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { campaignAccount, campaignEntry, campaignIdentity } from '../app/campaign'
import { APP_BUILD_ID } from '../app/build'
import { onAppForeground } from '../app/foreground'
import { Account } from '../home/Account'
import { applyStep } from '../mission/director'
import { updateSave, useGame } from '../save/game'
import { nameOf } from '../story/runner'
import { accessDenied, loadCampaign, loadDeviceCampaign, type LoadedCampaign } from './load'
import { CampaignConsole, CampaignPageHeading, type CampaignLock, type CampaignView } from './CampaignConsole'
import { CampaignDirectory, type CampaignFeature } from './CampaignDirectory'
import './console.css'
import { CampaignScene } from './CampaignScene'
import { chapterHeading } from './story-labels'
import { locationAvailable, locationState, managementAt } from './management'
import { availableSharedVisit, closePairScene, nextHomeScene, openPairScene, pairAvailable, pairSceneReady, postponeLockedHomeScene, recordPairScene } from './pair'
import { QuartersBookings } from './ResidentVisit'
import { PairPanel } from './PairPanel'
import { HomePanel } from './HomePanel'
import { FinalePanel } from './FinalePanel'
import { FinaleWorkspace } from './FinaleWorkspace'
import { capitalLeads, finishCampaignDialogue, optionalCampaignTraining, personalMissionLead, questAvailable, questComplete, questScene } from './quests'
import { bridgeCrew, missionAshore } from './call-up'
import { ShipHome, homeAreas, type HomeArea } from './ShipHome'
import { campaignControl, campaignPrimary, CampaignQuestRow } from './CampaignQuestRow'
import { careLeadAway, careVenue, isCareSession } from './appointments'
import { closeRecruitment, homestretchCabins, homeQuestTravel, travelForHomeQuest } from './homestretch'
import { combatReadiness, indexCampaignNavigation, nextStoryChapter, type OperationBrowse, type RosterBrowse } from './navigation'
import { initializeCampaignCurve } from './progression'
import { salvageDeployment, salvageOptions, startSalvage } from './salvage'
import { workshopAt, workshopBlock } from './workshop'
import { SectorPanel } from './SectorPanel'
import { ProjectsPanel } from './ProjectsPanel'
import { EngineeringPanel, hangarSections, ManagementTabs, type EngineeringSection, type HangarSection } from './EngineeringPanel'
import { SupplyPanel } from './SupplyPanel'
import { advanceStationWatches, cutterArrival, settleCampaignDay, stationOf, voyageCrew } from './watch'
import { applyCampaignContinuity } from './continuity'
import { chooseDatePath, creditCampaignDates, dateAvailable, dateProgress, dateScene, dateVisitTitle, recordDateScene } from './dates'
import { DatePanel } from './DatePanel'
import { RankedDates } from './RankedDates'
import { useCyberBasePresentation } from '../content/base-art'
import { captureDateArt } from '../content/social-art'
import { SocialStage } from '../content/SocialStage'
import { rankedSocialPeople } from './social-presence'
import { finishRankedDate, rankedDate, rankedSceneRelease, saveRankedDateAnswers, startRankedDate } from './picked-dates'
import type { RankedDateReceipt } from '@cyber/domain'
import { ExpeditionLaunchReview, ExpeditionPanel } from './ExpeditionPanel'
import { expeditionForQuest, expeditionLaunchPrerequisite, expeditionPlan, expeditionQuestBlock } from './expedition'
import { beginCampaignEncounter } from './sortie'
import { finaleActivities, finaleBridgeAllies, finaleRepairOptions, finaleRun,
  finishFinaleActivity, selectFinaleFormation, selectFinaleVoice, workFinaleRepair } from './cy90'
import { cabinVisitors, canBookNightContact, checkInWithLieutenant, closeNight, contactDay, enterNight, finishNightContact,
  nextQueuedMorning, nightActive, nightVisitsLeft, spendNightContact, visitActors, watchesUntilNight } from './night-economy'
import { CutterQuarters } from './CutterQuarters'
import { finishCutterVisit, startCutterVisit } from './cutter-visits'
import { cabinAvailable, chooseCabinOutcome, finishCabinScene, finishSharedConsent, leaveCabinEarly, sharedConsentOffer, startCabinEvening } from './cabins'

const button = 'inline-flex min-h-11 items-center justify-center rounded-lg bg-white/10 px-4 text-sm font-semibold text-white'
const viewport = 'absolute inset-0 overflow-y-auto bg-[#0b0d17] px-4 py-3 text-[#e8ebf5]'
const insets = { margin: 'var(--inset-top) var(--inset-right) var(--inset-bottom) var(--inset-left)' }
const GroundScreen = lazy(() => import('./GroundScreen'))
const ShipCommandScreen = lazy(() => import('./ShipCommandScreen'))
const quartersSections = ['Residents', 'Visits', 'Care'] as const
const WorkshopPanel = lazy(() => import('./WorkshopPanel'))
const LocationScreen = lazy(() => import('./LocationScreen'))
const RosterScreen = lazy(() => import('./RosterScreen'))
const OperationsScreen = lazy(() => import('./OperationsScreen'))
const RecruitCrew = lazy(() => import('./RecruitCrew'))
const StationHome = lazy(() => import('./StationHome'))
const BridgePanel = lazy(() => import('./BridgePanel'))
const StationCalendar = lazy(() => import('./StationCalendar'))
const StationCabins = lazy(() => import('./StationCabins'))
const StationFleet = lazy(() => import('./StationFleet').then(module => ({ default: module.StationFleet })))
const StationCare = lazy(() => import('./StationCare').then(module => ({ default: module.StationCare })))
const Squads = lazy(() => import('../crew/SquadsPanel').then(module => ({ default: module.SquadsPanel })))
type Invitation = { outfit: number; quest: CampaignQuest; release: string; scene: string; effects: readonly EffectStep[] }

export default function CampaignScreen() {
  return <TurnedStage>{(layout) => <Campaign layout={layout} />}</TurnedStage>
}

export function CampaignAccount() {
  return <TurnedStage>{() => <div className={viewport} style={insets}>
    <Link className={button} to={campaignEntry}>Campaign</Link>
    <Account />
    <p className="mt-4 text-center text-xs text-slate-300">Build {APP_BUILD_ID}</p>
  </div>}</TurnedStage>
}

function Campaign({ layout }: { layout: StageLayout }) {
  const save = useGame((g) => g.save)
  const owner = useGame((g) => g.uid)
  const sceneRelease = rankedSceneRelease(save)
  const [loadedSource, setLoaded] = useState<LoadedCampaign | null>(null)
  const loaded = useCyberBasePresentation(loadedSource)
  const [readyRelease, setReadyRelease] = useState<LoadedCampaign | null>(null)
  const [location, setLocation] = useState<string | null>(null)
  const [groundReports, setGroundReports] = useState<{ scene: string; squad: readonly number[] }[]>([])
  const [reportScene, setReportScene] = useState<string | null>(null)
  const [finaleScene, setFinaleScene] = useState<string | null>(null)
  const [sharedConsent, setSharedConsent] = useState<{ ally: CampaignAlly; quest: CampaignQuest; day: number } | null>(null)
  const [active, setActive] = useState<CampaignQuest | null>(null)
  const [chapterReceipt, setChapterReceipt] = useState<string>()
  const [launchReview, setLaunchReview] = useState<CampaignQuest | null>(null)
  const [stationScene, setStationScene] = useState<{ scene: string; flag?: string; after?: () => void } | null>(null)
  const [invitation, setInvitation] = useState<Invitation | null>(null)
  const [newRecruit, setNewRecruit] = useState<number>()
  const [error, setError] = useState<string | null>(null)
  const [loadIssue, setLoadIssue] = useState<string | null>(null)
  const [check, setCheck] = useState(0)
  const [eveningOpen, setEveningOpen] = useState(false)
  const [datePicker, setDatePicker] = useState<{ actor?: Speaker }>()
  const [dateReplay, setDateReplay] = useState<{ receipt: RankedDateReceipt; book: LoadedCampaign; morning?: true }>()
  const [eveningRole, setEveningRole] = useState<'Uma' | 'General' | 'Lieutenant' | 'Shared'>('Uma')
  const [eveningSearch, setEveningSearch] = useState('')
  const [groundPaused, setGroundPaused] = useState(false)
  const [savingScene, setSavingScene] = useState(false)
  const [view, setView] = useState<CampaignView>('Home')
  const [portTarget, setPortTarget] = useState<string>()
  const [travelChapter, setTravelChapter] = useState<string>()
  const [recruitSystem, setRecruitSystem] = useState<string>()
  const [homeArea, setHomeArea] = useState<HomeArea>('Deck')
  const [engineeringSection, setEngineeringSection] = useState<EngineeringSection>('Construction')
  const [engineeringRoom, setEngineeringRoom] = useState<StationModule>('habitat-a')
  const [residentSelection, setResidentSelection] = useState<Speaker>()
  const [quartersSection, setQuartersSection] = useState<typeof quartersSections[number]>('Residents')
  const [hangarSection, setHangarSection] = useState<HangarSection>('Fleet')
  const [fleetSelection, setFleetSelection] = useState<string>()
  const [stationFocus, setStationFocus] = useState<StationFocus>({ zoom: 1 })
  const [rosterBrowse, setRosterBrowse] = useState<RosterBrowse>({ kind: 'Uma', search: '', page: 0 })
  const [operationBrowse, setOperationBrowse] = useState<OperationBrowse>({ type: 'All', act: 'All acts', state: 'Ready', search: '', page: 0 })
  const screen = useRef<HTMLDivElement>(null)
  const dateStarting = useRef(false)
  const debriefMission = useRef<string | undefined>(undefined)
  const restoredRecruit = useRef(false)
  const interacted = useRef(false)
  const loadedFor = useRef<{ owner: typeof owner; check: number; pinned?: string; value: LoadedCampaign } | undefined>(undefined)
  const invitationChoice = useRef<number | undefined>(undefined)
  const complete = useMemo(() => new Set(save && loaded ? loaded.book.quests.filter(q => questComplete(save, q, loaded.book)).map(q => q.id) : []), [save, loaded])
  const navigation = useMemo(() => loaded && indexCampaignNavigation(loaded.book), [loaded])
  function selectView(next: CampaignView, area: HomeArea = 'Deck') {
    setChapterReceipt(undefined)
    setNewRecruit(undefined)
    if (next !== 'Home' || area !== 'Navigation') setTravelChapter(undefined)
    if (next === 'Recruit') setRecruitSystem(undefined)
    setView(next)
    setHomeArea(area)
    setEveningOpen(false)
    screen.current?.scrollTo(0, 0)
  }
  useEffect(() => { if (active) setChapterReceipt(undefined) }, [active])
  useEffect(() => {
    const prior = debriefMission.current
    debriefMission.current = save?.mission?.won ? save.mission.id : undefined
    if (!prior || !save || save.mission || !loaded) return
    const quest = loaded.book.quests.find(row => row.encounter === prior)
    if (quest && complete.has(quest.id)) setChapterReceipt(quest.id)
  }, [save, loaded, complete])
  useEffect(() => {
    const previous = loadedFor.current
    if (previous && previous.owner === owner && previous.check === check && previous.pinned === sceneRelease) return
    let live = true
    let checked = false
    const sameOwner = previous?.owner === owner
    const device = previous && sameOwner && (!sceneRelease || sceneRelease === previous.value.release.release)
      ? Promise.resolve(previous.value)
      : owner && !sameOwner ? loadDeviceCampaign(owner, campaignIdentity, sceneRelease).catch(() => null) : undefined
    if (!sameOwner) {
      loadedFor.current = undefined
      interacted.current = false
      setLoaded(null)
      setReadyRelease(null)
    }
    setLoadIssue(null)
    function show(value: LoadedCampaign) {
      loadedFor.current = { owner, check, pinned: sceneRelease, value }
      setLoaded(value)
      setReadyRelease(null)
    }
    void device?.then(value => {
      if (live && !checked && !loadedFor.current && value) show(value)
    })
    void loadCampaign(undefined, owner ?? undefined, campaignIdentity, sceneRelease, device).then(value => {
      checked = true
      if (!live) return
      const visible = loadedFor.current?.value
      const current = useGame.getState().save
      if (!visible || sceneRelease || (!interacted.current && !current?.mission && !current?.pairScene && !current?.campaignDay.pending)) {
        show(value)
      } else {
        loadedFor.current = { owner, check, pinned: sceneRelease, value: visible }
        setReadyRelease(visible.release.release === value.release.release ? null : value)
      }
    }, (err: unknown) => {
      checked = true
      if (!live) return
      if (loadedFor.current && !sceneRelease && !accessDenied(err)) return
      if (accessDenied(err)) { loadedFor.current = undefined; setLoaded(null); setReadyRelease(null) }
      console.warn('Campaign content:', err)
      setLoadIssue(err instanceof ContentError && err.status === 404 ? 'Campaign unavailable.'
        : accessDenied(err) ? 'Sign in with the campaign account to continue.' : 'Could not open the campaign. Check your connection and try again.')
    })
    return () => { live = false }
  }, [check, owner, sceneRelease])
  useEffect(() => onAppForeground(() => { if (!sceneRelease) setCheck(count => count + 1) }), [sceneRelease])
  useEffect(() => {
    if (loaded && save) {
      const { book } = loaded
      void updateSave(current => creditCampaignDates(initializeCampaignCurve(applyCampaignContinuity(current, book), book), book),
        { preserveForMigration: !!book.continuity && !save.story.flags.includes(book.continuity.marker) })
    }
  }, [loaded, save])
  useEffect(() => {
    if (restoredRecruit.current || !loaded || !save || sceneRelease && loaded.release.release !== sceneRelease) return
    restoredRecruit.current = true
    const selected = save.station?.recruit && navigation?.quests.get(save.station.recruit)
    if (selected && loaded.book.recruits?.some(row => row.signOn === selected.id)
      && questAvailable(save, loaded.book, selected, save.campaignSupply?.port ?? loaded.book.supply?.start)) {
      setView('Recruit')
      setActive(selected)
    }
  }, [loaded, navigation, save, sceneRelease])
  function commitScene(change: (save: Save) => Save) {
    setSavingScene(true)
    return updateSave(change).finally(() => setSavingScene(false))
  }
  if (savingScene) return <div className={viewport} style={insets} role="status">Saving…</div>
  if (sceneRelease && loaded && sceneRelease !== loaded.release.release) {
    return <div className={viewport} style={insets}>
      <p role={loadIssue ? 'alert' : 'status'}>{loadIssue ?? 'Resuming scene…'}</p>
      {loadIssue && <button type="button" className={campaignControl + ' mt-3'} onClick={() => setCheck(n => n + 1)}>Try again</button>}
    </div>
  }
  function openCrew(outfit: number) {
    setRosterBrowse({ kind: 'Uma', search: '', page: 0, selected: outfit, tab: 'Story' })
    selectView('Roster')
  }
  function showStationStory(key: string, after?: () => void, repeat = false): boolean {
    const scene = loaded?.book.stationStory?.transition.get(key)
    if (!scene || !save || (!repeat && useGame.getState().save?.story.seen.includes(scene))) return false
    setStationScene({ scene, after })
    return true
  }
  function startRecruitTrip(quest: CampaignQuest) {
    if (!loaded || !save) return
    const trip = homeQuestTravel(save, loaded.book, quest)
    const example = loaded.book.stationStory?.opening
    const signOn = loaded.book.recruits?.find(row => row.signOn === quest.id)
    const travel = () => void meetQuest(quest)
    if (trip?.affordable && trip.watches > 0 && signOn && signOn.outfit === example?.actor && trip.destination === example.port) {
      const depart = () => { if (!showStationStory('depart', travel)) travel() }
      if (!showStationStory('call', depart)) depart()
    } else travel()
  }
  function deferInvitation(offer: Invitation) {
    void updateSave(s => closeRecruitment(s, offer.quest.id))
    setInvitation(null)
    setError(null)
  }
  async function meetQuest(quest: CampaignQuest) {
    if (!loaded || savingScene) return
    setSavingScene(true)
    setError(null)
    try {
      await updateSave(current => travelForHomeQuest(current, loaded.book, quest, loaded.release.release))
      const now = useGame.getState().save
      const arrival = now && homeQuestTravel(now, loaded.book, quest)
      if (!arrival || arrival.fuel !== 0) {
        setError('Check the available route and fuel.')
        return
      }
      setNewRecruit(undefined)
      setActive(quest)
    } catch {
      setError('Could not save the trip. Try again.')
    } finally {
      setSavingScene(false)
    }
  }
  async function inviteAboard(offer: Invitation) {
    if (!loaded || savingScene) return
    setSavingScene(true)
    setError(null)
    try {
      await updateSave(current => {
        if (offer.release !== loaded.release.release || questScene(current, offer.quest, loaded.book) !== offer.scene) return current
        const invited = finishCampaignDialogue(current, loaded.book, offer.quest, offer.effects, current.campaignSupply?.port ?? loaded.book.supply?.start)
        return invited === current ? current : closeRecruitment(cutterArrival(invited, loaded.book, offer.outfit), offer.quest.id)
      })
      if (!useGame.getState().save?.crew.some(member => member.outfit === offer.outfit)) {
        setError('The invitation expired. Meet her again to continue.')
        setInvitation(null)
        return
      }
      setInvitation(null)
      openCrew(offer.outfit)
      setNewRecruit(offer.outfit)
      if (offer.outfit === loaded.book.stationStory?.opening?.actor) showStationStory('berth-assigned')
    } catch {
      setError('Could not save the invitation. Try again.')
    } finally {
      setSavingScene(false)
    }
  }
  const reduceEffects = (s: Save, effects: readonly EffectStep[]): Save =>
    loaded ? effects.reduce((state, step) => applyStep(state, loaded.book.story, step), s) : s
  const day = save?.campaignDay
  const night = day?.pending
  const pendingPair = save?.pairScene
  const catalog = loaded?.book.fourAct
  const network = loaded?.book.supply
  const supply = network && complete.has(network.after) ? save?.campaignSupply ?? startSupply(network) : undefined
  const port = supply && network?.ports.find((p) => p.id === supply.port)
  const pairs = loaded && save ? loaded.book.pairs.filter((pair) => pairAvailable(save, loaded.book, pair)) : []
  const dates = loaded && save ? (loaded.book.dates ?? []).filter((date) => dateAvailable(save, loaded.book, date)) : []
  const expedition = save?.expedition
  const support = loaded && save ? campaignSupport(loaded.book, save) : null
  const missionState = save?.mission
  const sortieAshore = loaded && save && missionState?.callUp ? missionAshore(loaded.book, save) : support?.ashore
  const missionChapter = missionState && loaded?.book.story.chapters[missionState.chapter]
  const salvage = save && salvageDeployment(save)
  const mission = salvage?.mission ?? missionChapter?.missions.find((m) => m.id === missionState?.id)
  const training = mission?.scenario === 'training'
  const trainingQuest = training ? loaded?.book.quests.find(({ encounter }) => encounter === mission.id) : undefined
  const optionalTraining = !!(trainingQuest && loaded && optionalCampaignTraining(loaded.book, trainingQuest))
  const missionQuest = mission && loaded?.book.quests.find(({ encounter }) => encounter === mission.id)
  const battleReadiness = loaded && navigation ? combatReadiness(loaded.book, navigation, missionQuest ?? undefined) : undefined
  const expeditionFight = loaded && missionQuest ? expeditionForQuest(loaded.book, missionQuest.id, save?.expedition?.duo) : undefined
  const personalLead = loaded && missionQuest ? personalMissionLead(loaded.book, missionQuest) : undefined
  const capitalSquad = loaded && save && missionQuest ? capitalLeads(save, loaded.book, missionQuest.id) : []
  const command = mission && loaded?.book.commands.get(mission.id)
  const ground = salvage?.ground ?? (mission && loaded?.book.ground.get(mission.id))
  const hush = loaded && save && ground && loaded.book.fourActFinale?.ground.includes(ground.id) ? finaleRun(save, loaded.book) : undefined
  const trainee = personalLead ?? missionState?.squad[0] ?? missionChapter?.leads[0]
  if (loaded && groundReports[0]) {
    const { scene, squad } = groundReports[0]
    const advance = () => setGroundReports(scenes => scenes.slice(1))
    return <CampaignScene key={scene} loaded={loaded} sceneId={scene} heading={{ title: 'Crew debrief' }} squad={squad} finish={advance} fail={advance} />
  }
  if (loaded && save && mission && (training || ground) && trainee !== undefined && !sortieAshore?.has(trainee) && !groundPaused) {
    return <Suspense fallback={<div className={viewport} style={insets} role="status">Loading mission…</div>}>
      <GroundScreen key={mission.id} loaded={loaded} save={save} mission={capitalSquad.length ? { ...mission, fixedSquad: [...capitalSquad] } : mission} layout={layout} trainee={trainee} label={nameOf(loaded.book.story, trainee)}
        expedition={hush ? 'Hush expedition' : expeditionFight?.expedition?.route?.name} formationRun={hush} ground={ground || undefined} pack={loaded.book.story} bossArt={ground && ground.boss ? loaded.assets.get(ground.boss.portrait) : undefined}
        combatSprites={loaded.visualCombatSprites ?? loaded.release.combatSprites}
        combatShift={loaded.book.combatShift} readiness={battleReadiness}
        acceptsFitted={!!ground && !ground.combat && !expeditionFight && !hush && (!!loaded.book.fourAct || loaded.book.workshop?.missions.includes(mission.id))}
        ashore={sortieAshore} requiredLead={personalLead}
        editableSquad={!!ground && (!!loaded.book.sectors?.length || !!missionState?.callUp || personalLead !== undefined)}
        onSettled={(scenes, squad) => setGroundReports(scenes.map(scene => ({ scene, squad })))}
        close={() => setGroundPaused(true)} />
    </Suspense>
  }
  if (loaded && save && mission && command && supply && support) {
    const quest = missionQuest
    const bridgeAshore = missionAshore(loaded.book, save)
    const art = loaded.book.art.find((entry) => entry.scene === quest?.scene)
    const commandArt = loaded.book.commandArt?.get(command.id)
    const backdrop = commandArt?.backdrop ?? art?.backdrop
    const home = pairs.find(({ home }) => home?.defense === quest?.id)?.home
    const homeDefense = home && port ? { name: port.name, relay: homeOutcome(home, save.story) === 'resettle' ? home.support.relay : 0 } : undefined
    const operation = loaded.book.finale
    const finale = operation && operation.approach === quest?.id
      ? { allies: finaleAllies(loaded.book, save.story), preparation: operation.preparation,
        ...(operation.muster ? { contributions: fleetMobilized(loaded.book, save.story).map((sector) => `${sector.title} · ${sector.contribution}`) } : {}) } : undefined
    const emitterRoute = command.assault && [...loaded.book.ground.values()]
      .find(({ alternate }) => alternate?.flag === command.assault?.disabledFlag)?.alternate?.label
    const portraits = new Map<Speaker, CampaignReleaseFile>()
    const profiles = new Map<Speaker, CampaignReleaseFile>()
    for (const entry of loaded.book.art) for (const { speaker, asset, emote, profile } of entry.portraits) {
      if (typeof speaker !== 'number' || emote !== undefined) continue
      const image = loaded.assets.get(profile ?? asset)
      if (image) (profile ? profiles : portraits).set(speaker, image)
    }
    for (const member of save.crew) {
      const speaker = crewSpeaker(member)
      const look = loaded.book.wardrobe?.members.find(row => row.speaker === speaker)
      const image = menuPortrait(look, loaded.assets, member.heroine ? ['combat-station'] : ['pilot'])
      if (image) profiles.set(speaker, image)
    }
    return <Suspense fallback={<div className={viewport} style={insets} role="status">Opening the bridge…</div>}>
      <ShipCommandScreen loaded={loaded} save={save} mission={mission} encounter={command} supply={supply}
        backToRoute={() => openNavigation()} cargo={() => selectView('Home', 'Cargo')}
        backdrop={backdrop ? loaded.assets.get(backdrop) : undefined}
        objectiveArt={commandArt?.objective ? loaded.assets.get(commandArt.objective) : undefined}
        objectiveLabel={commandArt?.objectiveLabel}
        ashore={bridgeAshore} requiredLead={personalLead} homeDefense={homeDefense} finale={finale} emitterRoute={emitterRoute} readiness={battleReadiness}
        qualifications={new Map(loaded.book.sectors?.map((sector) => [sector.officer, sector.qualification]))}
        portraits={new Map([...portraits, ...profiles])}
        names={new Map(bridgeCrew(save, bridgeAshore, battleReadiness?.act === 4 ? finaleBridgeAllies(save, loaded.book) : undefined, personalLead)
          .map(member => [member.outfit, nameOf(loaded.book.story, crewSpeaker(member))]))} />
    </Suspense>
  }
  if (loaded && save && finaleScene && loaded.book.scenes.has(finaleScene)) {
    return <CampaignScene key={finaleScene} loaded={loaded} sceneId={finaleScene} heading={{ title: 'Finale report', chapter: 'Act IV' }}
      fail={message => { setError(message); setFinaleScene(null) }} onExit={() => setFinaleScene(null)} exitLabel="Back"
      finish={effects => { commitScene(current => finishFinaleActivity(current, loaded.book, finaleScene, effects)); setFinaleScene(null) }} />
  }
  if (loaded && save && reportScene && loaded.book.scenes.has(reportScene)) {
    return <CampaignScene key={reportScene} loaded={loaded} sceneId={reportScene}
      squad={save.expedition?.members.flatMap(member => member.role === 'uma' ? [member.outfit] : [])}
      fail={message => { setError(message); setReportScene(null) }} onExit={() => setReportScene(null)} exitLabel="Back"
      finish={() => {
        void updateSave(current => ({ ...current, story: seeScene(current.story, reportScene) }))
          .finally(() => setReportScene(null))
      }} />
  }
  if (loaded && sharedConsent) return <CampaignScene key={sharedConsent.quest.scene} loaded={loaded} sceneId={sharedConsent.quest.scene}
    fail={(message) => { setError(message); setSharedConsent(null) }}
    decision={{ commit: async index => {
      const current = useGame.getState().save
      if (index === 0 && (!current || current.campaignDay.day !== sharedConsent.day
        || !sharedConsentOffer(current, loaded.book, sharedConsent.ally))) throw new Error('This invitation is unavailable now.')
    } }}
    finish={(effects) => {
      commitScene(s => finishSharedConsent(s, loaded.book, sharedConsent.ally, sharedConsent.day, effects))
      setSharedConsent(null)
    }} />

  const speaker = save?.finaleProgress?.speaker
  const finalBook = loaded?.book.fourActFinale
  const activeScene = active && save ? questScene(save, active, loaded?.book) : undefined
  const voice = active && finalBook && active.id === finalBook.speakerAt
    ? speaker === 'captain' ? finalBook.bridge : speaker === undefined ? undefined : finalBook.speakers.get(speaker) : undefined
  const signOn = active && loaded?.book.fourAct && loaded.book.recruits?.find(row => row.signOn === active.id)
  const portArrival = loaded && save && port && !night && !pendingPair && !missionState && !error
    && !save.story.seen.includes(port.scene) ? port : undefined
  const specialArrival = portArrival && signOn && signOn.outfit === loaded?.book.stationStory?.opening?.actor
    && portArrival.id === loaded.book.stationStory.opening.port ? loaded.book.stationStory.transition.get('arrive') : undefined
  if (loaded && save && stationScene) return <CampaignScene key={stationScene.scene} loaded={loaded} sceneId={stationScene.scene}
    fail={message => { setError(message); setStationScene(null) }} onExit={() => setStationScene(null)} exitLabel="Back"
    finish={effects => {
      setSavingScene(true)
      void updateSave(current => {
        if (stationScene.flag && current.story.flags.includes(stationScene.flag)) return current
        const next = reduceEffects(current, effects)
        const seen = seeScene(next.story, stationScene.scene)
        return { ...next, story: stationScene.flag ? setFlag(seen, stationScene.flag) : seen }
      }).then(() => {
        setStationScene(null)
        setSavingScene(false)
        stationScene.after?.()
      }, () => {
        setStationScene(null)
        setSavingScene(false)
        setError('Could not save this scene. Try again.')
      })
    }} />
  const authoredOffer = invitation && invitation.outfit === loaded?.book.stationStory?.opening?.actor
    ? loaded.book.stationStory.transition.get('offer') : undefined
  if (invitation && loaded && authoredOffer && !error) return <CampaignScene key={authoredOffer} loaded={loaded} sceneId={authoredOffer}
    heading={{ title: 'Invitation aboard', chapter: nameOf(loaded.book.story, invitation.outfit) }}
    decision={{ commit: async index => { invitationChoice.current = index } }}
    onExit={() => deferInvitation(invitation)} exitLabel="Defer invitation" fail={setError}
    finish={() => {
      if (invitationChoice.current === 0) void inviteAboard(invitation)
      else deferInvitation(invitation)
    }} />
  if (invitation && loaded) return <main className={viewport} style={insets} data-recruit-invitation>
    <section className="mx-auto mt-6 max-w-lg space-y-4 rounded-xl border border-cyan-200/20 bg-[#101e32] p-5" aria-labelledby="invite-title">
      <h1 id="invite-title" className="font-display text-2xl font-bold">{nameOf(loaded.book.story, invitation.outfit)}</h1>
      {error && <p role="alert" className="text-rose-200">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={campaignPrimary} onClick={() => void inviteAboard(invitation)}>Invite aboard</button>
        <button type="button" className={campaignControl} onClick={() => deferInvitation(invitation)}>Back</button>
      </div>
    </section>
  </main>
  const launchDuo = loaded && launchReview && expeditionForQuest(loaded.book, launchReview.id)
  if (loaded && save && launchReview && launchDuo) {
    const ready = questAvailable(save, loaded.book, launchReview, port?.id) && !save.mission && !save.campaignDay.pending && !save.pairScene
    const prerequisite = expeditionLaunchPrerequisite(loaded.book, launchReview.id, complete)
    const block = ready ? undefined : expeditionQuestBlock(save, loaded.book, launchReview.id, launchDuo, q => complete.has(q.id))
      ?? (prerequisite ? undefined : 'Continue the campaign to unlock this departure.')
    return <main key={launchReview.id} className={viewport} style={insets}>
      <ExpeditionLaunchReview book={loaded.book} save={save} duo={launchDuo} complete={complete} block={block} ready={ready}
        prerequisite={prerequisite} requiredOperation={prerequisite ? () => {
          setLaunchReview(null)
          browseOperations('All', 'All acts', prerequisite.title)
        } : undefined}
        launch={() => { if (ready) { setLaunchReview(null); setActive(launchReview) } }}
        cargo={() => { setLaunchReview(null); selectView('Home', 'Cargo') }}
        travel={launchReview.port && launchReview.port !== port?.id ? () => { setLaunchReview(null); openNavigation(launchReview.port) } : undefined}
        back={() => setLaunchReview(null)} />
    </main>
  }
  if (loaded && active && activeScene
    && !(signOn && portArrival && active.port === portArrival.id && activeScene !== portArrival.scene)) return <CampaignScene
    key={voice ?? activeScene} loaded={loaded} sceneId={voice ?? activeScene}
    heading={chapterHeading(loaded.book, active, navigation ?? undefined)}
    placeLabel={active.id === loaded.book.opening ? 'Homestretch'
      : active.port ? loaded.book.supply?.ports.find(row => row.id === active.port)?.name ?? '' : ''}
    onExit={signOn ? () => {
      void updateSave(s => closeRecruitment(s, active.id))
      setActive(null)
    } : undefined}
    exitLabel={signOn ? 'Leave meeting' : undefined}
    squad={(save?.expedition ?? (save && active.id.startsWith('fa-finale-') ? finaleRun(save, loaded.book) : undefined))
      ?.members.flatMap(member => member.role === 'uma' ? [member.outfit] : []) ?? (save ? capitalLeads(save, loaded.book, active.id) : [])}
    battle={async (id, effects) => {
      const chapter = Object.values(loaded.book.story.chapters).find((c) => c.scenes.some((scene) => scene.id === active.scene))
      const mission = chapter?.missions.find((m) => m.id === active.encounter && m.id === id)
      const training = mission?.scenario === 'training' && chapter && (mission.fixedSquad ?? chapter.leads).length === 1
      if (!chapter || !mission || (!training && !loaded.book.commands.has(id) && !loaded.book.ground.has(id))) {
        setError('Could not start this operation. Return to Operations and try again.')
      } else {
        await updateSave((s) => beginCampaignEncounter(s, loaded.book, active, chapter, mission, effects, s.campaignSupply?.port ?? supply?.port))
        setGroundPaused(false)
      }
      setActive(null)
    }}
    finish={(effects) => {
      if (signOn) {
        invitationChoice.current = undefined
        setInvitation({ outfit: signOn.outfit, quest: active, scene: activeScene, release: loaded.release.release, effects })
        setActive(null)
        return
      }
      setSavingScene(true)
      void updateSave((s) => {
        if (questScene(s, active, loaded.book) !== activeScene) return s
        const next = finishCampaignDialogue(s, loaded.book, active, effects, s.campaignSupply?.port ?? supply?.port)
        return next !== s && next.station ? { ...next, station: cancelStationAppointment(next.station, { quest: active.id }) } : next
      }).then(() => {
        const current = useGame.getState().save
        if (!current || !questComplete(current, active, loaded.book)) {
          setError('Could not record this chapter. Open it again to continue.')
          return
        }
        const origin = loaded.book.recruits?.find(row => row.origin === active.id)
        const nextMeeting = origin && loaded.book.quests.find(row => row.id === origin.signOn)
        if (nextMeeting) {
          void meetQuest(nextMeeting)
          return
        }
        setChapterReceipt(active.id)
        const pilot = loaded.book.stationStory?.opening?.actor
        if (pilot && loaded.book.fourAct?.arcs.get(pilot)?.capture?.custody === active.id) showStationStory('intake')
      }, () => setError('Could not save this chapter. Open it again to continue.'))
        .finally(() => { setActive(null); setSavingScene(false) })
    }}
    fail={(message) => { setError(message); setActive(null) }} />

  const pairScene = pendingPair && pairs.find((pair) => pair.id === pendingPair.pair)
  if (loaded && save && pendingPair && pairScene && !error && loaded.book.scenes.has(pendingPair.scene)
    && pairSceneReady(save, loaded.book, pairScene, pendingPair.scene)) {
    return <CampaignScene key={pendingPair.scene} loaded={loaded} sceneId={pendingPair.scene} heading={{ title: 'Shared quarters' }} fail={setError}
      finish={(effects) => commitScene((s) => closePairScene(s, loaded.book, pairScene, pendingPair.scene, effects))} />
  }
  if (loaded && save && pairScene && postponeLockedHomeScene(save, loaded.book, pairScene) !== save) {
    return <main className={viewport} style={insets}>
      <p className="mb-3 text-sm">Share two evenings before discussing a move ashore.</p>
      <button type="button" className={button} onClick={() => commitScene((s) => postponeLockedHomeScene(s, loaded.book, pairScene))}>Return to campaign</button>
    </main>
  }

  function pinEvening(s: Save): Save {
    if (!loaded?.book.stationStory || !s.campaignDay.pending) return s
    const station = stationOf(s, loaded.book)
    if (station.sceneRelease === loaded.release.release) return s
    return { ...s, station: { ...station, sceneRelease: loaded.release.release } }
  }
  function settleDay(s: Save, campaignDay: CampaignDay): Save {
    return pinEvening(supply && loaded ? settleCampaignDay(s, campaignDay, loaded.book) : { ...s, campaignDay })
  }
  if (loaded && save && night?.kind === 'cutter-visit' && !error && loaded.book.scenes.has(night.scene)) {
    const dayNumber = save.campaignDay.day
    const visit = loaded.book.cutterVisits?.get(night.scene)
    const route = visit && loaded.book.fourAct?.duos.get(visit.duo)?.expedition?.route
    return <CampaignScene key={night.scene} loaded={loaded} sceneId={night.scene} fail={setError}
      heading={{ title: 'Night visit', chapter: 'Act III' }} placeLabel={route?.name}
      finish={effects => {
        commitScene(s => finishCutterVisit(s, loaded.book, night.scene, dayNumber, effects))
        openQuarters('Visits')
      }} />
  }
  if (loaded && save && night?.kind === 'cabin' && !error && loaded.book.scenes.has(night.scene)) {
    const invite = night.plan.invitation, dayNumber = save.campaignDay.day
    const decision: SceneDecision | undefined = night.phase === 'invitation' && invite ? {
      selected: night.choice ?? undefined,
      commit: async (index) => {
        let accepted = false
        await updateSave((s) => {
          const next = chooseCabinOutcome(s, loaded.book, dayNumber, night, index)
          const p = next.campaignDay.pending
          accepted = next !== s || (p?.kind === 'cabin' && p.id === night.id && p.phase === 'invitation' && p.round === night.round
            && s.campaignDay.day === dayNumber && (index === invite.wait && p.outcome === null || p.outcome !== null && p.choice === index))
          return accepted ? { ...next } : s // Also retries a failed device write before continuing the branch.
        })
        if (!accepted) throw new Error('This choice is unavailable. You can leave tonight.')
      },
    } : undefined
    return <CampaignScene key={`${dayNumber}:${night.id}:${night.phase}:${night.scene}:${night.round}`} loaded={loaded} sceneId={night.scene}
      fail={setError} decision={decision}
      heading={{ title: night.phase === 'morning' ? 'Morning after the visit' : night.plan.location === 'ashore' ? 'Home visit' : 'Cabin visit' }}
      placeLabel={night.phase === 'morning' && night.outcome === 'leave' ? 'Personal call' : night.plan.location === 'ashore' ? 'Ashore' : 'Homestretch'}
      onExit={night.phase === 'bed' ? () => commitScene(s => leaveCabinEarly(s, dayNumber, night)) : undefined}
      finish={(effects) => commitScene(s => finishCabinScene(s, loaded.book, dayNumber, night, effects))} />
  }
  if (dateReplay) {
    const { receipt, book, morning } = dateReplay
    const route = rankedDate(book, receipt.route)?.route
    const scene = morning ? route?.morning : route?.scene
    if (route?.venues.includes(receipt.venue) && scene) return <CampaignScene key={receipt.instance + ':' + scene} loaded={book} sceneId={scene}
      captainDate date={{ dateId: receipt.route, venueId: receipt.venue, art: receipt.art }} fail={message => { setDateReplay(undefined); setError(message) }}
      onExit={() => setDateReplay(undefined)} exitLabel="Return to dates"
      replay={{ answers: morning || !receipt.evening ? receipt.answers : receipt.evening,
        unavailable: () => { setDateReplay(undefined); setError('The saved date cannot be replayed.') } }}
      finish={() => !morning && receipt.evening && route.morning ? setDateReplay({ receipt, book, morning: true }) : setDateReplay(undefined)} />
  }
  if (loaded && day && night && (night.kind === 'visit' || night.kind === 'morning') && night.picked && !error) {
    const { picked, scene } = night
    const row = rankedDate(loaded, picked.route)
    const route = row?.route
    if (row?.date.companion === night.companion && route?.venues.includes(picked.venue) &&
        scene === (night.kind === 'morning' ? route.morning : route.scene) && loaded.book.scenes.has(scene)) return <CampaignScene key={picked.instance + ':' + scene} loaded={loaded}
      sceneId={scene} captainDate date={{ dateId: picked.route, venueId: picked.venue, art: picked.art }} fail={setError} heading={{ title: route.title }}
      resume={{ answers: picked.answers, save: answers => { void updateSave(s => saveRankedDateAnswers(s, loaded, scene, picked.instance, answers)) } }}
      onExit={night.kind === 'visit' ? () => commitScene(s => finishRankedDate(s, loaded, scene, picked.instance, [], true)) : undefined}
      exitLabel="Leave date" finish={effects => commitScene(s => finishRankedDate(s, loaded, scene, picked.instance, effects))} />
  }
  const nightPair = night && 'pair' in night ? pairs.find((pair) => pair.id === night.pair) : undefined
  const nightSector = night && 'pair' in night ? loaded?.book.sectors?.find((sector) => sectorNightId(sector) === night.pair
    && (sector.shared?.visit === night.scene || sector.shared?.morning === night.scene)) : undefined
  const nightDate = night && 'companion' in night
    ? loaded?.book.dates?.find((date) => date.companion === night.companion && dateScene(date, night.scene)) : undefined
  if (loaded && day && night && night.kind !== 'cabin' && night.kind !== 'cutter-visit' && !error && loaded.book.scenes.has(night.scene) && (!('pair' in night) || nightPair || nightSector)) {
    const dateDecision: SceneDecision | undefined = nightDate && night.kind === 'visit' ? { kind: 'path',
      selected: night.pathChoice === undefined ? undefined : night.pathChoice === 'heart' ? 1 : 0,
      commit: async (index) => {
        const path = index === 1 ? 'heart' : 'trust'
        let accepted = false
        await updateSave(s => {
          const next = chooseDatePath(s, loaded.book, nightDate, day.day, night.scene, path)
          const pending = next.campaignDay.pending
          accepted = pending?.kind === 'visit' && next.campaignDay.day === day.day && pending.scene === night.scene
            && pending.companion === nightDate.companion && pending.pathChoice === path
          return accepted ? { ...next } : s
        })
        if (!accepted) throw new Error('This relationship choice is unavailable.')
      } } : undefined
    return <CampaignScene key={`${day.day}:${night.kind}:${night.scene}`} loaded={loaded} sceneId={night.scene}
      fail={setError} captainDate={!!nightDate} decision={dateDecision}
      friendsOnlyFlag={nightDate?.milestones.find(visit => visit.scene === night.scene)?.relationship?.heart}
      finish={(effects, bondEffects) => (nightPair || nightDate || nightSector ? commitScene : updateSave)((s) => {
        const campaignDay = finishCampaignNightScene(s.campaignDay, day.day, night)
        if (campaignDay === s.campaignDay) return s
        const next = nightPair ? recordPairScene(s, loaded.book, nightPair, night.scene, effects)
          : nightDate ? recordDateScene(s, loaded.book, nightDate, night.scene, effects, bondEffects) : reduceEffects(s, effects)
        const recorded = nightSector ? { ...next, story: seeScene(next.story, night.scene) } : next
        if (!loaded.book.stationStory) return settleDay(recorded, campaignDay)
        if (night.kind === 'morning' || night.kind === 'pair-morning') return nextQueuedMorning(recorded)
        return finishNightContact(recorded, loaded.book, visitActors(loaded.book, night,
          nightSector ? [nightSector.officer, nightSector.former!.speaker] : undefined), campaignDay.pending)
      })} />
  }
  if (loaded && portArrival) {
    return <CampaignScene key={specialArrival ?? portArrival.scene} loaded={loaded} sceneId={specialArrival ?? portArrival.scene} fail={setError}
      finish={(effects) => void updateSave((s) => {
        if (s.story.seen.includes(portArrival.scene)) return s
        const next = reduceEffects(s, effects)
        const arrived = seeScene(next.story, portArrival.scene)
        return { ...next, story: specialArrival ? seeScene(arrived, specialArrival) : arrived }
      })} />
  }

  if (!expedition && location && loaded && save && managementAt(save, loaded.book)) {
    const room = loaded.book.management?.locations.find(({ id }) => id === location)
    if (room && locationAvailable(save, loaded.book, room)) return <Suspense fallback={<div className={viewport}>Opening location…</div>}>
      <LocationScreen key={room.id} loaded={loaded} save={save} location={room} back={() => setLocation(null)}
        crewProfile={actor => { setLocation(null); openResidentProfile(actor) }}
        error={error} />
    </Suspense>
  }

  const opened = !!loaded && complete.has(loaded.book.opening)
  const insideEvening = !!save && !expedition && nightActive(save)
  const showingEvening = eveningOpen || insideEvening
  const menuReady = opened && !night && !pendingPair
  const activityLock = !!(night || pendingPair || missionState || insideEvening)
  const currentView = activityLock && view !== 'Features' ? 'Home' : view
  const bridge = currentView === 'Home' && !insideEvening && (!menuReady || homeArea === 'Deck' || homeArea === 'Bridge' || !!missionState)
  const commandBridge = bridge && menuReady && homeArea === 'Bridge' && !missionState && !!loaded?.book.fourAct
  const deck = menuReady && currentView === 'Home' && homeArea === 'Deck' && !insideEvening && !expedition && !missionState
  const systems = currentView === 'Home' && !bridge && !insideEvening && homeArea === 'Engineering'
  const hangar = currentView === 'Home' && !bridge && !insideEvening && homeArea === 'Hangar'
  const cargoRoom = currentView === 'Home' && !bridge && !insideEvening && homeArea === 'Cargo'
  const cabins = loaded && save && (deck || homeArea === 'Quarters' || newRecruit !== undefined) ? homestretchCabins(loaded.book, save) : []
  const newChapter = newRecruit === undefined ? undefined : loaded?.book.recruits?.find(row => row.outfit === newRecruit)?.story[0]
  const startChapter = newChapter ? navigation?.quests.get(newChapter) : undefined
  const startTrip = startChapter && loaded && save && homeQuestTravel(save, loaded.book, startChapter)
  const quarters = currentView === 'Home' && !bridge && (homeArea === 'Quarters' || insideEvening)
  const showOperationsProgress = (bridge || currentView === 'Operations' || currentView === 'Finale') && menuReady && !missionState
  const managedQuests = new Set((loaded?.book.recruits ?? []).flatMap(({ outfit, signOn, story }) =>
    [signOn, ...story, ...rehabilitationQuestIds(catalog?.arcs.get(outfit))]))
  const finalActivities = loaded && save ? finaleActivities(save, loaded.book) : []
  const repairs = loaded && save ? finaleRepairOptions(save, loaded.book) : []
  const available = bridge && !commandBridge && loaded && save && !night && !pendingPair && !missionState
    ? loaded.book.quests.filter(q => !managedQuests.has(q.id) && questAvailable(save, loaded.book, q, supply?.port)).slice(0, 3) : []
  const evening = loaded?.book.evening
  const canRest = !expedition && !!(day && !night && !pendingPair && !missionState && evening && complete.has(evening.after))
  function openNavigation(destination?: string, quest?: CampaignQuest) {
    setPortTarget(destination)
    setTravelChapter(quest?.id)
    selectView('Home', 'Navigation')
  }
  const supplyPanel = !expedition && loaded && save && supply && network && port && support && !night && !pendingPair && !missionState && !eveningOpen
    ? <SupplyPanel showMap={!cargoRoom} save={save} network={network} supply={supply} port={developedPort(loaded.book, save, port)} worlds={loaded.book.story.worlds}
      upkeep={campaignUpkeep(loaded.book, save, support.ashore)} book={loaded.book} assets={loaded.assets}
      open={id => { const quest = navigation?.quests.get(id); if (quest && questAvailable(save, loaded.book, quest, port.id)) openCampaignQuest(quest); else selectView('Operations') }}
      locate={() => setLocation(port.id)} destination={portTarget} selectDestination={setPortTarget}
      browse={name => browseOperations('All', 'All acts', name)}
      recruit={system => { selectView('Recruit'); setRecruitSystem(system) }}
      projects={() => openEngineering('Port projects')} cargo={() => selectView('Home', 'Cargo')} travel={openNavigation}
      engineering={() => openEngineering('Cutter refits')} watch={canRest ? () => {
        if (loaded.book.stationStory) void updateSave(s => s.mission || s.expedition || s.campaignDay.pending || s.pairScene
          || nightActive(s) ? s : advanceStationWatches(s, loaded.book, 1))
        else chooseEvening(null)
      } : undefined} /> : null
  const basePanels = !expedition && loaded && save && port && !night && !pendingPair && !missionState && !eveningOpen ? pairs.flatMap((pair) => {
    const home = pair.home
    if (!home || home.port !== port.id || !complete.has(home.base)) return []
    return [<HomePanel key={pair.id} pair={pair} home={home} name={port.name} story={save.story} pack={loaded.book.story}
      next={nextHomeScene(save, loaded.book, pair)} defended={complete.has(home.defense)}
      open={(scene) => commitScene((s) => openPairScene(s, loaded.book, pair, scene))} />]
  }) : []
  const pairPanels = !expedition && loaded && save && !night && !pendingPair && !missionState && !eveningOpen ? pairs.filter((pair) =>
    !pair.members.some(({ outfit }) => support?.ashore.has(outfit))).map((pair) => (
    <PairPanel key={pair.id} pair={pair} story={save.story} pack={loaded.book.story} book={loaded.book} assets={loaded.assets}
      open={(scene) => commitScene((s) => openPairScene(s, loaded.book, pair, scene))} />
  )) : []
  const datePanel = !expedition && loaded && save && dates.length > 0 && !night && !pendingPair && !missionState && !eveningOpen
    ? <DatePanel save={save} book={loaded.book} dates={dates} /> : null
  const visitOptions = canRest ? evening?.visits.filter((v) => !support?.ashore.has(v.companion) && save?.crew.some((crew) => crew.outfit === v.companion)) ?? [] : []
  const dateOptions = loaded && save && canRest ? dates.filter(date =>
    canBookNightContact(save, loaded.book, [campaignSpeaker(loaded.book.allies, date.companion)]))
    .sort((a, b) => contactDay(save, campaignSpeaker(loaded.book.allies, a.companion))
      - contactDay(save, campaignSpeaker(loaded.book.allies, b.companion))).map((date) => {
    const visit = dateProgress(save, loaded.book, date).visit
    const cabin = visit === date.regular ? loaded.book.cabinEvenings?.find(c => 'companion' in c.source && c.source.companion === date.companion) : undefined
    return { visit: { kind: 'visit' as const, companion: date.companion, scene: visit.scene, morning: visit.morning }, title: dateVisitTitle(visit), cabin,
      established: !!save.crew.find(row => row.outfit === date.companion)?.bond.path }
  }) : []
  const sharedCabins = loaded && save && canRest ? loaded.book.cabinEvenings?.filter(c => !('companion' in c.source) && cabinAvailable(save, loaded.book, c) && canBookNightContact(save, loaded.book, cabinVisitors(loaded.book, c))) ?? [] : []
  const consentOffers = quarters && loaded && save && canRest ? loaded.book.allies?.flatMap(ally => {
    const quest = sharedConsentOffer(save, loaded.book, ally)
    return quest ? [{ ally, quest }] : []
  }) ?? [] : []
  function chooseCabin(cabin: CabinEvening) {
    if (!loaded || !day || !canRest) return
    setEveningOpen(false)
    commitScene(s => {
      const next = pinEvening(startCabinEvening(s, loaded.book, cabin, day.day))
      return next !== s && next.station && 'companion' in cabin.source
        ? { ...next, station: cancelStationAppointment(next.station, { actor: cabin.source.companion }) } : next
    })
  }
  const pairVisits = loaded && save && canRest ? pairs.flatMap((pair) => {
    const visit = pairVisit(pair, save.story, save.crew.flatMap(({ outfit }) => support?.ashore.has(outfit) ? [] : [outfit]))
    if (!visit) return []
    const shared = availableSharedVisit(save, pair)
    const progress = pairProgress(pair, save.story)
    const [first, second] = pair.members.map(({ outfit }) => nameOf(loaded.book.story, outfit))
    const label = !progress.released ? `Visit ${second} in the brig` : progress.residency === 'shared' ? `Visit ${first} and ${second}` : `Visit ${second}’s cabin`
    return shared ? [{ visit: shared, label: `Share an evening with ${first} and ${second}` }, { visit, label }] : [{ visit, label }]
  }) : []
  const sectorVisits = loaded && save && canRest ? (loaded.book.sectors ?? []).flatMap((sector) => {
    const visit = sectorVisit(loaded.book, save, sector)
    return visit ? [{ visit, label: `Share an evening with ${nameOf(loaded.book.story, sector.officer)} and ${nameOf(loaded.book.story, sector.former!.speaker)}` }] : []
  }) : []
  function chooseEvening(visit: CampaignVisit | null) {
    setEveningOpen(false)
    void (visit ? commitScene : updateSave)((s) => {
      if (!canRest || s.campaignDay.day !== day?.day || s.pairScene || s.mission) return s
      if (!loaded) return s
      const { ashore } = campaignSupport(loaded.book, s)
      if (visit?.kind === 'visit' && !s.crew.some((crew) => crew.outfit === visit.companion)) return s
      if (visit?.kind === 'visit' && loaded) {
        const date = loaded.book.dates?.find(({ companion }) => companion === visit.companion)
        if (date) {
          if (!dateAvailable(s, loaded.book, date)) return s
          const ready = dateProgress(s, loaded.book, date).visit
          if (ready.scene !== visit.scene || ready.morning !== visit.morning) return s
        } else if (ashore.has(visit.companion)) return s
      }
      if (!visit && loaded.book.stationStory) return pinEvening(closeNight(s, loaded.book))
      let actors = visit ? visitActors(loaded.book, visit) : []
      if (visit?.kind === 'pair-visit') {
        const sector = loaded.book.sectors?.find((row) => sectorNightId(row) === visit.pair)
        if (sector) {
          const eligible = sectorVisit(loaded.book, s, sector)
          if (!eligible || eligible.scene !== visit.scene || eligible.morning !== visit.morning) return s
          actors = [sector.officer, sector.former!.speaker]
          if (!canBookNightContact(s, loaded.book, actors)) return s
          const entered = spendNightContact(s, loaded.book, actors)
          return settleDay(entered, startCampaignNight(entered.campaignDay, visit))
        }
        const pair = loaded?.book.pairs.find((pair) => pair.id === visit.pair)
        if (!pair || !loaded || !pairAvailable(s, loaded.book, pair)) return s
        const cabin = pairVisit(pair, s.story, s.crew.flatMap(({ outfit }) => ashore.has(outfit) ? [] : [outfit]))
        if (![cabin, availableSharedVisit(s, pair)].some((option) => option?.scene === visit.scene && option.morning === visit.morning)) return s
      }
      if (visit && !canBookNightContact(s, loaded.book, actors)) return s
      const entered = visit ? spendNightContact(s, loaded.book, actors) : s
      if (visit?.kind === 'visit') {
        const date = loaded.book.dates?.find(row => row.companion === visit.companion)
        if (date && !dateAvailable(entered, loaded.book, date)) return s
      }
      const campaignDay = startCampaignNight(entered.campaignDay, visit)
      if (campaignDay === entered.campaignDay) return s
      const next = settleDay(entered, campaignDay)
      return next.station && visit?.kind === 'visit'
        ? { ...next, station: cancelStationAppointment(next.station, { actor: visit.companion }) } : next
    })
  }
  function visitFromRoster(date: CampaignDate) {
    const option = dateOptions.find(({ visit }) => visit.companion === date.companion)
    if (!option) return
    const visit = () => { if (option.cabin) chooseCabin(option.cabin); else chooseEvening(option.visit) }
    if (loaded && save && date.companion === loaded.book.stationStory?.opening?.actor
      && supply?.port === stationOf(save, loaded.book).anchor && stationDate(stationOf(save, loaded.book).absoluteWatch).phase !== 'Duty'
      && showStationStory('free-watch', visit)) return
    visit()
  }
  function openResidentVisit(actor: Speaker, keepRoster = false) {
    if (!loaded || !save || !canRest) return
    if (typeof actor === 'string') {
      if (!keepRoster) openQuarters('Visits')
      void updateSave(current => checkInWithLieutenant(current, loaded.book, actor))
      return
    }
    const date = dates.find(row => row.companion === actor)
    if (date) {
      if (!keepRoster) openQuarters('Visits')
      visitFromRoster(date)
    }
  }
  function openResidentProfile(actor: Speaker) {
    const kind = navigation?.roster.find(row => row.speaker === actor)?.kind
    if (!kind) return
    setRosterBrowse({ kind, search: '', page: 0, selected: actor, tab: 'Relationships' })
    selectView('Roster')
  }
  function openQuarters(section: typeof quartersSections[number]) {
    setQuartersSection(section)
    selectView('Home', 'Quarters')
  }
  function openStationPanel(panel: NonNullable<StationFocus['panel']>) {
    setStationFocus({ panel, zoom: 1 })
    selectView('Home')
  }
  function openEngineering(section: EngineeringSection, room?: StationModule) {
    setEngineeringSection(section)
    if (room) setEngineeringRoom(room)
    selectView('Home', 'Engineering')
  }
  function openHangar(section: HangarSection) {
    setHangarSection(section)
    selectView('Home', 'Hangar')
  }
  function openShipyard() {
    if (station && stationRoom(station, 'shipyard') === 'off') focusStationRoom('shipyard')
    else openEngineering('Construction', 'shipyard')
  }
  function focusStationRoom(room: StationModule) {
    setStationFocus({ room, deck: STATION_MODULES[room].deck, zoom: 1 })
    selectView('Home')
  }
  function openCampaignQuest(quest: CampaignQuest) {
    setError(null)
    const duo = loaded && expeditionForQuest(loaded.book, quest.id)
    if (duo?.expedition?.route?.launch === quest.id) {
      setFleetSelection(duo.id)
      setLaunchReview(quest)
    } else if (loaded && isCareSession(loaded.book, quest.id)) openCare(quest)
    else setActive(quest)
  }
  function reviewExpeditionLaunch(id: string) {
    const quest = navigation?.quests.get(id)
    if (quest) openCampaignQuest(quest)
  }
  function openCare(quest: CampaignQuest, missed = false) {
    if (!loaded || !save) return
    if (careLeadAway(save, loaded.book, quest.id)) {
      selectView('Home', 'Quarters')
      return
    }
    const venue = isCareSession(loaded.book, quest.id) ? careVenue(loaded.book, save, quest.id) : quest.port
    const arc = loaded.book.stationStory?.opening && catalog?.arcs.get(loaded.book.stationStory.opening.actor)
    const prelude = arc?.rehabilitation?.sessions.includes(quest.id) ? 'rehab-next' : undefined
    const open = () => {
      if (venue && venue !== port?.id) openNavigation(venue, quest)
      else if (questAvailable(save, loaded.book, quest, port?.id)) {
        if (!prelude || !showStationStory(prelude, () => setActive(quest))) setActive(quest)
      } else selectView('Home', 'Quarters')
    }
    if (!missed || !prelude || !showStationStory('rehab-missed', open)) open()
  }
  function sharedFromRoster(actor: Speaker) {
    const ally = loaded?.book.allies?.find(row => row.heroine === actor || row.partner === actor)
    const cabin = ally && sharedCabins.find(row => 'trio' in row.source && row.source.trio === ally.heroine)
    return cabin ? () => chooseCabin(cabin) : undefined
  }
  function discussSharedEvening(actor: Speaker) {
    if (!loaded || !save || !day || !canRest) return
    const ally = loaded.book.allies?.find(row => row.heroine === actor || row.partner === actor)
    const quest = ally && sharedConsentOffer(save, loaded.book, ally)
    if (ally && quest) setSharedConsent({ ally, quest, day: day.day })
  }
  const activePlan = loaded && save ? expeditionPlan(save, loaded.book, complete) : null
  const activeShip = expedition && !expedition.berthed ? catalog?.duos.get(expedition.duo)?.expedition?.route?.name ?? expedition.ship : 'Homestretch'
  const station = save && loaded ? stationOf(save, loaded.book) : undefined
  const atStation = !!(station && supply?.port === station.anchor)
  const stationStory = loaded?.book.stationStory
  function openExpeditionQuest(quest: CampaignQuest) {
    const open = () => openCampaignQuest(quest)
    if (expedition && expedition.ship === stationStory?.pilotShip && activePlan?.route.stops[0] === quest.id
      && showStationStory('errand-brief', open)) return
    open()
  }
  const homeSignals = deck && atStation && loaded && save && stationStory ? [
    ...(save.crew.some(member => member.outfit === stationStory.opening?.actor) ? ['first-home'] : []),
    ...(stationRoom(stationOf(save, loaded.book), 'habitat-a') === 'active'
      && !['room-ready','room-ready-fallback'].some(key => save.story.seen.includes(stationStory.transition.get(key) ?? ''))
      ? [save.station?.report?.workers.includes(stationStory.opening?.actor ?? -1) ? 'room-ready' : 'room-ready-fallback'] : []),
    ...(stationRoom(stationOf(save, loaded.book), 'shipyard') === 'active' ? ['yard-open'] : []),
    ...(finalBook && save.story.flags.includes(finalBook.returnToPlay) ? ['lark-home'] : []),
  ].flatMap(key => {
    const scene = stationStory.transition.get(key)
    return scene && !save.story.seen.includes(scene) ? [{ key, scene }] : []
  }) : []

  const firstWatch = 'Complete First Watch from Home.'
  const lockedByActivity = 'Finish the current activity to return to ship management.'
  const navLock = activityLock ? lockedByActivity : !opened ? firstWatch : undefined
  const blocked: CampaignLock | undefined = navLock && currentView !== 'Home' && currentView !== 'Features'
    ? { label: currentView === 'Calendar' ? 'Captain’s Calendar' : currentView === 'Recruit' ? 'Recruit crew' : currentView, reason: navLock } : undefined
  const showDirectory = currentView === 'Features' || !!blocked
  const expeditionStores = expedition
  const shownStores = expeditionStores ?? supply
  const shownDate = station && stationDate(station.absoluteWatch)
  const hasCrew = !!save?.crew.some(row => !row.expeditionOnly)
  const hasCapturedGeneral = [...catalog?.arcs.values() ?? []].some(arc => arc.capture && complete.has(arc.capture.custody))
  const crewLock = !hasCrew ? 'Invite your first recruit aboard.' : undefined
  const awayLock = expedition ? 'Return to Homestretch or park the expedition at its launch berth.' : undefined
  const featureLocks: Partial<Record<CampaignFeature, string>> = {}
  if (showDirectory && !navLock && loaded && save) {
    Object.assign(featureLocks, {
      recruit: awayLock, map: awayLock, duties: awayLock ?? crewLock, construction: awayLock, power: awayLock,
      cargo: awayLock, quarters: expedition && loaded.book.cutterVisits ? undefined : awayLock ?? crewLock, squads: awayLock ?? crewLock,
      night: expedition && loaded.book.cutterVisits ? undefined : awayLock ?? crewLock ?? (!canRest ? 'Open an eligible relationship and return at Night.' : undefined),
      workshop: awayLock ?? (!workshopAt(save, loaded.book) ? workshopBlock(save, loaded.book).reason : undefined),
      care: awayLock ?? (!hasCapturedGeneral
        ? 'Bring a General into custody in Act I.' : undefined),
      yard: awayLock, planets: awayLock ?? (!port ? 'Reach a landing port.' : undefined),
      shipCombat: crewLock, groundCombat: crewLock, training: awayLock ?? crewLock,
      salvage: awayLock ?? (!salvageOptions(save, loaded.book).length ? 'Clear a ground battle, then dock at Homestretch or an operating base.' : undefined),
      liberation: !hasCapturedGeneral
        ? 'Resolve a personal Act I conflict to begin Act II.' : undefined,
      expeditions: !catalog ? 'Expeditions are unavailable in this campaign.' : undefined,
      finale: !finalBook ? 'The finale is unavailable in this campaign.' : undefined,
    })
  }
  function browseOperations(type: OperationBrowse['type'] = 'All', act: OperationBrowse['act'] = 'All acts', search = '') {
    setOperationBrowse({ type, act, search, state: 'All', page: 0 })
    selectView('Operations')
  }
  function openExpeditions(duo?: string) {
    if (duo) setFleetSelection(duo)
    selectView('Expeditions')
  }
  function browseCrew(tab: RosterBrowse['tab']) {
    setRosterBrowse(current => ({ ...current, tab }))
    selectView('Roster')
  }
  function openFeature(feature: CampaignFeature) {
    switch (feature) {
      case 'recruit': return selectView('Recruit')
      case 'story': return browseCrew('Story')
      case 'equipment': return browseCrew('Equipment')
      case 'progression': return browseCrew('Progression')
      case 'relationships': return browseCrew('Relationships')
      case 'map':
        setStationFocus({ zoom: 1 })
        return selectView('Home')
      case 'duties': return openStationPanel('duties')
      case 'construction': return openEngineering('Construction')
      case 'power': return openStationPanel('power')
      case 'cargo': return selectView('Home', 'Cargo')
      case 'workshop': return openHangar('Workshop')
      case 'squads': return openHangar('Squads')
      case 'yard': return openHangar('Fleet')
      case 'quarters': return openQuarters('Residents')
      case 'care': return openQuarters('Care')
      case 'night': return openQuarters('Visits')
      case 'calendar': return selectView('Calendar')
      case 'navigation': return openNavigation()
      case 'planets': return openEngineering('Port projects')
      case 'operations': return browseOperations()
      case 'shipCombat': return browseOperations('Ship')
      case 'groundCombat': return browseOperations('Ground')
      case 'training': return browseOperations('Ground', 'All acts', 'Training')
      case 'salvage': return browseOperations('Salvage')
      case 'liberation': return browseOperations('All', 'Act II')
      case 'expeditions': return openExpeditions(expedition?.duo)
      case 'finale': return selectView('Finale')
    }
  }
  function chooseFromConsole(next: CampaignView) {
    if (activityLock && next !== 'Home') return selectView('Features')
    if (next === 'Home') setStationFocus({ zoom: 1 })
    selectView(next, next === 'Home' && insideEvening ? 'Quarters' : 'Deck')
  }
  const cargo = menuReady && !activityLock
    ? () => selectView('Home', 'Cargo') : undefined
  function applyReadyRelease() {
    if (!readyRelease || activityLock || sceneRelease || loadedFor.current?.owner !== owner) return
    loadedFor.current = { owner, check, value: readyRelease }
    setReadyRelease(null)
    setLoaded(readyRelease)
    chooseFromConsole('Home')
  }

  const completedChapter = chapterReceipt && complete.has(chapterReceipt) ? navigation?.quests.get(chapterReceipt) : undefined
  const firstWatchComplete = completedChapter?.id === loaded?.book.opening
  const chapterAct = completedChapter && navigation?.acts.get(completedChapter.id)
  const routeReturned = completedChapter && loaded
    && expeditionForQuest(loaded.book, completedChapter.id)?.expedition?.route?.return === completedChapter.id
  const underwayChapter = travelChapter && !complete.has(travelChapter) ? navigation?.quests.get(travelChapter) : undefined
  const nextChapter = completedChapter && !firstWatchComplete && loaded && save && navigation
    ? nextStoryChapter(completedChapter, loaded.book, save, port?.id, complete, navigation) : undefined
  return (
    <main className="campaign-shell" style={{ ...insets, '--campaign-stage-height': `${layout.height}px` } as CSSProperties} data-campaign data-campaign-release={loaded?.release.release}
      data-campaign-build={APP_BUILD_ID}
      onPointerDownCapture={() => { interacted.current = true }} onKeyDownCapture={() => { interacted.current = true }}>
      <CampaignConsole view={currentView} choose={chooseFromConsole}
        navigation={() => navLock ? selectView('Features') : openNavigation()} atNavigation={!navLock && currentView === 'Home' && homeArea === 'Navigation'}
        lock={navLock} date={shownDate}
        stores={shownStores && save ? { fuel: shownStores.fuel, provisions: shownStores.provisions, alloy: save.wallet.alloy, expedition: !!expeditionStores } : undefined}
        cargo={cargo} port={port?.name} />
      <div ref={screen} className="campaign-body">
      <div className="mx-auto max-w-6xl space-y-3">
        {readyRelease && !sceneRelease && <section className="campaign-notice" aria-label="Campaign update">
          <p>{activityLock ? 'A campaign update is ready. Finish your current activity to open it.' : 'A campaign update is ready.'}</p>
          {!activityLock && <button type="button" className={campaignPrimary} onClick={applyReadyRelease}>Open latest campaign</button>}
        </section>}
        {completedChapter && loaded && save && navigation && !activityLock && <section className="chapter-receipt" aria-label="Chapter complete">
          <div className="chapter-receipt-heading">
            <div><p>Chapter complete</p><h2>{completedChapter.title}</h2></div>
            <button type="button" className={campaignControl} onClick={() => setChapterReceipt(undefined)}>Dismiss</button>
          </div>
          {firstWatchComplete ? <div className="chapter-receipt-next">
            <p>Next · Meet your crew across the five systems.</p>
            <button type="button" className={campaignPrimary} onClick={() => selectView('Recruit')}>Open recruitment</button>
          </div> : chapterAct === 'Act IV' || routeReturned ? <div className="chapter-receipt-next">
            <p>{routeReturned ? 'Voyage complete. Check which court endings are still needed for Act IV.' : 'Open the Finale for the next Act IV operation.'}</p>
            <button type="button" className={campaignPrimary} onClick={() => selectView('Finale')}>{routeReturned ? 'Check Act IV readiness' : 'Continue in Finale'}</button>
            {routeReturned && <button type="button" className={campaignControl} onClick={() => openExpeditions()}>Other expeditions</button>}
          </div> : nextChapter ? <>
            <p className="chapter-receipt-next">Next chapter{navigation.acts.get(nextChapter.id) && navigation.acts.get(nextChapter.id) !== 'Shared'
              ? ' · ' + navigation.acts.get(nextChapter.id) : ''}</p>
            <ol><CampaignQuestRow quest={nextChapter} book={loaded.book} save={save} port={port?.id} complete={complete} navigation={navigation}
              open={expedition ? openExpeditionQuest : openCampaignQuest} travel={openNavigation}
              title={nextChapter.encounter ? 'Review operation' : 'Continue story'} /></ol>
            {isCareSession(loaded.book, nextChapter.id) && <button type="button" className={campaignControl}
              onClick={() => openQuarters('Care')}>Open rehabilitation</button>}
          </> : <div className="chapter-receipt-next">
            <p>Choose another chapter from Roster or find an operation on the Bridge.</p>
            {currentView !== 'Roster' && <button type="button" className={campaignControl} onClick={() => browseCrew('Story')}>Open Story</button>}
            {currentView !== 'Operations' && <button type="button" className={campaignControl} onClick={() => browseOperations()}>Open Operations</button>}
          </div>}
        </section>}
        {!loaded && !showDirectory && <section className="mx-auto max-w-sm py-12 text-center" aria-live="polite">
          <h1 className="font-display text-2xl font-bold">Homestretch</h1>
          <p className="mt-2 text-sm text-slate-300">{loadIssue ?? 'Boarding…'}</p>
          {loadIssue && <button type="button" className={campaignControl + ' mt-3'} onClick={() => setCheck(n => n + 1)}>Try again</button>}
        </section>}
        {loaded && !opened && !showDirectory && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-200/20 bg-[#132338] px-3 py-2">
          <p className="text-sm text-slate-200">Complete First Watch to take command of Homestretch.</p>
          <button type="button" className={campaignControl} onClick={() => selectView('Features')}>Open campaign menu</button>
        </div>}
        {showDirectory && <CampaignDirectory locks={featureLocks} allLocked={navLock} blocked={blocked} open={openFeature}
          back={navLock ? { label: activityLock ? 'Resume activity' : 'Back to First Watch', open: () => chooseFromConsole('Home') } : undefined} />}
        {menuReady && currentView === 'Home' && !insideEvening && !missionState && <nav aria-label="Ship areas" className="campaign-ship-nav">
          {homeAreas.filter(area => area !== 'Navigation').map(area => <button key={area} type="button" className={campaignControl}
            aria-pressed={area === homeArea} onClick={() => {
              if (area === 'Deck') setStationFocus({ zoom: 1 })
              selectView('Home', area)
            }}>{area === 'Deck' ? expedition ? 'Cutter' : 'Ship map' : area}</button>)}
        </nav>}
        {deck && loaded && save && loaded.book.fourAct && <Suspense fallback={<p role="status">Opening Homestretch…</p>}>
          <StationHome layout={layout} book={loaded.book} save={save} focus={stationFocus} onFocus={setStationFocus} open={area => selectView('Home', area)}
            recruit={() => selectView('Recruit')} calendar={() => selectView('Calendar')}
            relocation={delayed => { showStationStory(delayed ? 'translation-delayed' : 'translation', undefined, delayed) }}
            returnHome={() => openNavigation(stationOf(save, loaded.book).anchor)} />
        </Suspense>}
        {homeSignals.length > 0 && <section className="flex flex-wrap gap-2" aria-label="Station reports">
          {homeSignals.map(({ key, scene }) => <button key={key} type="button" className={campaignControl}
            onClick={() => setStationScene({ scene })}>{key === 'first-home' ? 'Report to the berth' : key === 'yard-open' ? 'Inspect the new shipyard'
              : key === 'lark-home' ? 'Report to Homestretch' : 'Open Habitat A'}</button>)}
        </section>}
        {bridge && !commandBridge && loaded && save && (!deck || !loaded.book.fourAct) && <ShipHome ship={activeShip}
          location={expedition?.berthed ? 'Expedition at launch berth' : expedition ? activePlan?.current?.title ?? 'Expedition underway' : port?.name} day={day?.day}
          cargo={(expedition && !expedition.berthed ? expedition : undefined) ?? (supply && { fuel: supply.fuel, provisions: supply.provisions, alloy: save.wallet.alloy })}
          backdrop={expedition && !expedition.berthed ? undefined : loaded.assets.get('homestretch-bridge')}
          ready={available} open={setActive}
          deck={deck ? { open: room => selectView('Home', room), crew: cabins.length, reactor: reactorPips(save.ship), hangar: moduleAt(save.ship, 'hangar')?.level ?? 0 } : undefined}
          recruit={menuReady && !expedition && !missionState && loaded.book.recruits?.length ? () => selectView('Recruit') : undefined}
          navigation={deck ? () => openNavigation() : undefined}
          roster={menuReady && !missionState ? () => selectView('Roster') : undefined}
          operations={menuReady && !missionState ? () => selectView('Operations') : undefined} />}
        {deck && loaded && save && <SocialStage title="Deck crew" scene="ship-deck"
          scope={loaded.manifestSha256 ? { lane: 'ranked', release: loaded.release.release, manifestSha256: loaded.manifestSha256 } : undefined}
          people={rankedSocialPeople(save, loaded.book)}
          choose={actor => openResidentProfile(Number(actor))} />}
        {commandBridge && loaded && save && navigation && <Suspense fallback={<p role="status">Opening bridge…</p>}>
          <BridgePanel book={loaded.book} save={save} port={port?.id} complete={complete} navigation={navigation}
            open={expedition ? openExpeditionQuest : openCampaignQuest} travel={openNavigation} navigate={() => openNavigation()}
            operations={(type, state) => { setOperationBrowse({ type, act: 'All acts', state, search: '', page: 0 }); selectView('Operations') }}
            cargo={() => selectView('Home', 'Cargo')} roster={() => selectView('Roster')}
            calendar={() => selectView('Calendar')} recruit={() => selectView('Recruit')} />
        </Suspense>}
        {menuReady && currentView === 'Recruit' && loaded && save && <Suspense fallback={<p role="status">Opening recruitment…</p>}>
          <RecruitCrew initialSystem={recruitSystem} book={loaded.book} save={save} assets={loaded.assets}
            meet={startRecruitTrip} cargo={() => selectView('Home', 'Cargo')} />
        </Suspense>}
        {menuReady && datePicker && loaded && save && <details open>
          <summary className="min-h-11 cursor-pointer">Date catalogue</summary>
          <RankedDates loaded={loaded} save={save} actor={datePicker.actor}
            start={async (route, venue) => {
              if (dateStarting.current) return
              dateStarting.current = true
              try {
                const instance = crypto.randomUUID()
                const art = await captureDateArt(loaded.manifestSha256 ? {
                  lane: 'ranked', release: loaded.release.release, manifestSha256: loaded.manifestSha256,
                } : undefined)
                await commitScene(s => startRankedDate(s, loaded, route, venue, instance, art))
              } finally { dateStarting.current = false }
            }}
            replay={receipt => { void (receipt.release === loaded.release.release ? Promise.resolve(loaded) :
              loadCampaign(undefined, owner ?? undefined, 'four-act', receipt.release)).then(book => {
                if (rankedDate(book, receipt.route)?.route.venues.includes(receipt.venue)) setDateReplay({ receipt, book })
                else setError('The saved date is unavailable.')
              }, () => setError('The saved date book is unavailable.')) }} />
          <button type="button" className={campaignControl} onClick={() => setDatePicker(undefined)}>Close dates</button>
        </details>}
        {menuReady && currentView === 'Calendar' && loaded && save && <Suspense fallback={<p role="status">Opening calendar…</p>}>
          <StationCalendar book={loaded.book} save={save} dates={() => setDatePicker({})} travel={openNavigation} room={focusStationRoom} quarters={() => openQuarters('Visits')}
            observance={(scene, flag) => setStationScene({ scene, flag })}
            openCare={(id, missed) => { const quest = navigation?.quests.get(id); if (quest) openCare(quest, missed) }}
            openVisit={openResidentVisit} />
        </Suspense>}
        {currentView === 'Roster' && newRecruit !== undefined && loaded && <section aria-label="Recruit aboard"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-200/30 bg-[#101e32] p-3">
          <div><h2 className="font-display text-xl font-bold">{nameOf(loaded.book.story, newRecruit)} is aboard</h2>
            <p className="text-sm text-cyan-200">Quarters · {cabins.find(cabin => cabin.outfit === newRecruit)?.temporary ? 'Guest room' : 'Cabin'} {cabins.find(cabin => cabin.outfit === newRecruit)?.berth ?? 'pending'}</p></div>
          {startChapter && startTrip && (startTrip.affordable
            ? <button type="button" className={campaignPrimary} onClick={() => void meetQuest(startChapter)}>
              Start Act I{startTrip.fuel ? ' · ' + startTrip.fuel + ' fuel' : ''}</button>
            : <div className="management-actions">
              <p className="text-sm text-amber-200">Need {startTrip.fuel - (supply?.fuel ?? 0)} more fuel to start Act I.</p>
              <button type="button" className={campaignControl} onClick={() => selectView('Home', 'Cargo')}>Open Cargo</button>
            </div>)}
        </section>}
        {menuReady && currentView === 'Roster' && navigation && loaded && save && <Suspense fallback={<p role="status">Opening roster…</p>}>
          <RosterScreen book={loaded.book} save={save} assets={loaded.assets} baseArt={loaded.baseArt} complete={complete} navigation={navigation}
            port={port?.id} open={openCampaignQuest} travel={openNavigation}
            relationshipActions={{ canVisit: canRest, visit: actor => openResidentVisit(actor, true), shared: sharedFromRoster,
              discuss: discussSharedEvening, dates: actor => setDatePicker({ actor }), report: setReportScene, calendar: () => selectView('Calendar'), quarters: () => openQuarters('Residents') }}
            browse={rosterBrowse} onBrowse={setRosterBrowse} />
        </Suspense>}
        {menuReady && currentView === 'Operations' && navigation && loaded && save && <Suspense fallback={<p role="status">Opening operations…</p>}>
          <OperationsScreen book={loaded.book} save={save} port={port?.id} complete={complete} navigation={navigation}
            open={openCampaignQuest} travel={openNavigation} browse={operationBrowse} onBrowse={setOperationBrowse}
            expeditions={catalog ? () => openExpeditions(expedition?.duo) : undefined}
            finale={finalBook ? () => selectView('Finale') : undefined}
            startSalvage={(contract, outfit) => {
              setGroundPaused(false)
              void updateSave(current => startSalvage(current, loaded.book, loaded.release.release, contract, outfit))
            }} />
        </Suspense>}
        {menuReady && currentView === 'Expeditions' && loaded && save && catalog &&
          <section aria-label="Expeditions" className="management-console">
            <CampaignPageHeading title="Expeditions">
              <button type="button" className={campaignControl} onClick={() => browseOperations('All', 'Act II')}>Liberation operations</button>
              {finalBook && <button type="button" className={campaignControl} onClick={() => selectView('Finale')}>Finale readiness</button>}
            </CampaignPageHeading>
            <Suspense fallback={<p role="status">Opening expeditions…</p>}>
              <StationFleet book={loaded.book} save={save} complete={complete} navigation={openNavigation} reviewLaunch={reviewExpeditionLaunch} operations
                yardRoom={openShipyard} inspect={() => showStationStory('errand-commission')}
                selection={fleetSelection} select={setFleetSelection} browseRequirement={title => browseOperations('All', 'All acts', title)} />
            </Suspense>
          </section>}
        {menuReady && currentView === 'Finale' && navigation && loaded && save && finalBook &&
          <section aria-label="Finale" className="management-console">
            <CampaignPageHeading title="Finale">
              <button type="button" className={campaignControl} onClick={() => openExpeditions(expedition?.duo)}>Expeditions</button>
              <button type="button" className={campaignControl} onClick={() => browseOperations('All', 'Act IV')}>Act IV operations</button>
            </CampaignPageHeading>
            <FinaleWorkspace book={loaded.book} save={save} port={port?.id} complete={complete} navigation={navigation}
              open={openCampaignQuest} travel={openNavigation} expeditions={openExpeditions} liberation={title => browseOperations('All', 'Act II', title)}
              formation={duo => commitScene(s => selectFinaleFormation(s, loaded.book, duo))}
              voice={actor => commitScene(s => selectFinaleVoice(s, loaded.book, actor))} report={setFinaleScene} />
          </section>}
        <div className="space-y-3">
          {loadIssue && loaded && <div role="alert" className="flex items-center gap-3 text-[#ffa7b7]">
            <p>{loadIssue}</p><button type="button" className={button} onClick={() => setCheck(n => n + 1)}>Try again</button>
          </div>}
          {bridge && loaded && save && complete.has(loaded.book.opening) && loaded.book.tiers?.map((tier, index) => {
            const prior = loaded.book.tiers?.[index - 1]?.core
            if (index > 0 && (!prior || !complete.has(prior.settles))) return null
            const captures = campaignCaptures(tier, save)
            return <section key={tier.number} aria-label={`Tier ${tier.number} captures`} className="rounded-lg border border-white/15 p-2 text-sm">
              <p className="font-semibold">Tier {tier.number} · {captures}/{CORE_CAPTURES} captures</p>
              <p className="mt-1 text-white/75">{complete.has(tier.signal) ? 'Signal heard' : `Signal at ${SIGNAL_CAPTURES} captures`}</p>
              {tier.core && <p className="text-white/75">{complete.has(tier.core.settles) ? 'Core cleared' : `Core at ${CORE_CAPTURES} captures`}</p>}
            </section>
          })}
          {expedition && loaded && save && navigation && !missionState && currentView === 'Home' && !commandBridge && !quarters && !showDirectory && <ExpeditionPanel
            book={loaded.book} save={save} port={port?.id} complete={complete} navigation={navigation} open={openExpeditionQuest}
            report={setReportScene} travel={openNavigation} systems={systems} cargoMode={cargoRoom}
            routeOpen={currentView === 'Home' && homeArea === 'Navigation'} parked={ship => {
              if (ship === stationStory?.pilotShip) showStationStory('errand-park', undefined, true)
            }} />}
          {error && <p role="alert" className="break-words text-[#ffa7b7]">{error}</p>}
          {(night || pendingPair) && loaded && !loadIssue && !error && <p role="alert" className="text-[#ffa7b7]">This release is missing the saved scene.</p>}
          {supply && !port && <p role="alert" className="text-[#ffa7b7]">This release is missing the saved port.</p>}
          {missionState && (training || ground) && <button type="button" className={button} onClick={() => setGroundPaused(false)}>Resume {ground?.title ?? 'Training'}</button>}
          {missionState && optionalTraining && <button type="button" className={button} onClick={() => void updateSave((s) =>
            s.mission === missionState ? { ...s, mission: null } : s
          )}>Leave Training</button>}
          {missionState && loaded && !training && !ground && <p role="alert" className="text-[#ffa7b7]">This release is missing the saved encounter.</p>}
          {quarters && loaded && save && expedition && loaded.book.cutterVisits &&
            <CutterQuarters key={expedition.ship} book={loaded.book} save={save} complete={complete} route={() => openNavigation()}
              accept={(id, day) => {
                setError(null)
                commitScene(s => {
                  const done = new Set(loaded.book.quests.filter(quest => questComplete(s, quest, loaded.book)).map(quest => quest.id))
                  const started = startCutterVisit(s, loaded.book, id, day, done)
                  return started === s ? s : pinEvening(started)
                })
              }} />}
          {quarters && loaded && save && !showingEvening && (!expedition || !loaded.book.cutterVisits) && <section className="management-console" aria-label="Quarters">
            <div className="management-header">
              <h1 className="campaign-screen-title">Quarters</h1>
              <button type="button" className={campaignControl} onClick={() => selectView('Calendar')}>View calendar</button>
            </div>
            <ManagementTabs label="Quarters areas" sections={quartersSections} active={quartersSection} select={setQuartersSection} />
            {quartersSection === 'Residents' && <Suspense fallback={<p role="status">Opening resident directory…</p>}>
              <StationCabins cabins={cabins} book={loaded.book} assets={loaded.assets} save={save} open={openResidentProfile}
                selected={residentSelection} select={setResidentSelection}
                build={room => openEngineering('Construction', room)} recruit={() => selectView('Recruit')}
                travel={openNavigation} visit={openResidentVisit} canVisit={canRest} calendar={() => selectView('Calendar')} />
            </Suspense>}
            {quartersSection === 'Visits' && <>
              {canRest ? <div className="management-actions">
                <button type="button" className={campaignPrimary} onClick={() => {
                  void updateSave(current => current.mission || current.expedition || current.campaignDay.pending || current.pairScene
                    ? current : enterNight(current, loaded.book)).then(() => setEveningOpen(true))
                }}>{loaded.book.stationStory ? (watchesUntilNight(save, loaded.book)
                  ? 'Start night · ' + watchesUntilNight(save, loaded.book) + ' watches' : 'Open evening') : 'End day'}</button>
                <p className="text-sm text-slate-300">Two short visits or one overnight.</p>
              </div> : <p className="management-block text-sm">{expedition ? 'Return to Homestretch or park the expedition to visit residents.'
                : 'Complete ' + (evening && navigation?.quests.get(evening.after)?.title || 'the current chapter') + ' to open evenings.'}</p>}
              <QuartersBookings book={loaded.book} save={save} canVisit={canRest} visit={openResidentVisit} travel={openNavigation} />
              {datePanel && <details><summary className="min-h-11 cursor-pointer py-2 font-semibold">Relationship progress</summary>{datePanel}</details>}
              {pairPanels.length > 0 && <details><summary className="min-h-11 cursor-pointer py-2 font-semibold">Shared quarters</summary>{pairPanels}</details>}
            </>}
            {quartersSection === 'Care' && <Suspense fallback={<p role="status">Opening care records…</p>}>
              <StationCare book={loaded.book} assets={loaded.assets} save={save} port={port?.id} open={openCare} travel={openNavigation} />
            </Suspense>}
          </section>}
          {quarters && (showingEvening || quartersSection === 'Visits') && loaded && day && consentOffers.length > 0 && <section aria-label="Shared evening invitations" className="flex flex-wrap gap-2">
            {consentOffers.map(({ ally, quest }) => <button key={quest.id} type="button" className={button}
              onClick={() => setSharedConsent({ ally, quest, day: day.day })}>
              Talk about a shared evening with {nameOf(loaded.book.story, ally.partner)} and {nameOf(loaded.book.story, ally.heroine)}
            </button>)}
          </section>}
          {quarters && canRest && showingEvening && loaded && save && <section aria-label="Evening" className="space-y-2 rounded-xl border border-white/15 p-3">
            {loaded.book.stationStory && <>
              <h2 className="font-display text-lg">2200 · Off duty</h2>
              <p className="text-sm">{nightVisitsLeft(save)} {nightVisitsLeft(save) === 1 ? 'visit' : 'visits'} left · Staying overnight ends the night</p>
              <nav aria-label="Evening crew" className="flex flex-wrap gap-2">
                {(['Uma', 'General', 'Lieutenant', 'Shared'] as const).map(role => <button key={role} type="button" className={button}
                  aria-pressed={eveningRole === role} onClick={() => setEveningRole(role)}>{role}</button>)}
              </nav>
              <input type="search" aria-label="Find someone to visit" placeholder="Find someone to visit" value={eveningSearch}
                onChange={event => setEveningSearch(event.currentTarget.value)} className="min-h-11 rounded bg-white/10 px-3 text-sm" />
            </>}
            <div className="flex flex-wrap gap-2">
            {visitOptions.map((visit) => <button key={visit.companion} type="button" className={button}
              onClick={() => chooseEvening({ kind: 'visit', ...visit })}>Visit {nameOf(loaded.book.story, visit.companion)}</button>)}
            {dateOptions.flatMap(({ visit, title, cabin, established }) => {
              const actor = campaignSpeaker(loaded.book.allies, visit.companion)
              const name = nameOf(loaded.book.story, actor)
              if (loaded.book.stationStory && ((typeof actor === 'number' ? 'Uma' : 'General') !== eveningRole
                || !name.toLocaleLowerCase().includes(eveningSearch.trim().toLocaleLowerCase()))) return []
              const last = contactDay(save, actor)
              return [<button key={visit.companion} type="button" className={button + ' flex-col items-start py-2'}
                onClick={() => cabin ? chooseCabin(cabin) : chooseEvening(visit)}>
                <span className="flex items-center gap-2"><CampaignAvatar asset={residentPortrait(loaded.book, loaded.assets, actor)} name={name} className="size-8 rounded" />{name} · {title}</span>
                {loaded.book.stationStory && <span className="text-xs text-cyan-200">
                  {last ? 'Last visit · ' + (save.campaignDay.day - last) + ' nights ago' : 'First visit'}{established && ' · Established bond'}
                </span>}
              </button>]
            })}
            {eveningRole === 'Lieutenant' && loaded.book.stationStory && (save.station?.lieutenantResidents ?? []).flatMap(actor => {
              const name = nameOf(loaded.book.story, actor)
              if (!atStation || voyageCrew(save).has(actor) || !canBookNightContact(save, loaded.book, [actor])
                || !name.toLocaleLowerCase().includes(eveningSearch.trim().toLocaleLowerCase())) return []
              const last = contactDay(save, actor)
              return [<button key={actor} type="button" className={button + ' flex-col items-start py-2'}
                onClick={() => void updateSave(current => checkInWithLieutenant(current, loaded.book, actor))}>
                <span className="flex items-center gap-2"><CampaignAvatar asset={residentPortrait(loaded.book, loaded.assets, actor)} name={name} className="size-8 rounded" />Check in with {name}</span>
                <span className="text-xs text-cyan-200">{last ? 'Last check-in · ' + (save.campaignDay.day - last) + ' nights ago' : 'First check-in'}</span>
              </button>]
            })}
            {(!loaded.book.stationStory || eveningRole === 'Shared') && sharedCabins.map(cabin => {
              const source = cabin.source
              if ('trio' in source) {
                const ally = loaded.book.allies?.find(row => row.heroine === source.trio)
                return ally && <button key={cabin.id} type="button" className={button} onClick={() => chooseCabin(cabin)}>
                  Evening with {nameOf(loaded.book.story, ally.partner)} and {nameOf(loaded.book.story, ally.heroine)}
                </button>
              }
              const officer = 'sector' in source ? loaded.book.sectors?.find(s => s.id === source.sector)?.officer
                : 'pair' in source ? loaded.book.pairs.find(p => p.id === source.pair)?.members[0].outfit : undefined
              return <button key={cabin.id} type="button" className={button} onClick={() => chooseCabin(cabin)}>Shared cabin evening · {officer ? nameOf(loaded.book.story, officer) : 'Crew'}</button>
            })}
            {[...pairVisits, ...sectorVisits].map(({ visit, label }) => <button key={visit.scene} type="button" className={button} onClick={() => chooseEvening(visit)}>{label}</button>)}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => chooseEvening(null)}>{loaded.book.stationStory ? 'End night' : 'My quarters'}</button>
              {!insideEvening && <button type="button" className={button} onClick={() => setEveningOpen(false)}>Back</button>}
            </div>
          </section>}
        </div>
        <div className="space-y-3">
          {systems && loaded && save && <EngineeringPanel
            book={loaded.book} save={save} section={engineeringSection} choose={setEngineeringSection}
            selectedRoom={engineeringRoom} chooseRoom={setEngineeringRoom} roomControls={focusStationRoom}
            duties={() => openStationPanel('duties')} power={() => openStationPanel('power')} schedule={() => selectView('Calendar')}>
            {port && <ProjectsPanel key={engineeringSection} book={loaded.book} save={save} port={port} showReport={setReportScene}
              mode={engineeringSection === 'Port projects' ? 'projects' : 'refits'} />}
            {engineeringSection === 'Port projects' && !expedition && <>
              <SectorPanel book={loaded.book} save={save} />
              {basePanels}
            </>}
          </EngineeringPanel>}
          {systems && loaded && save && !expedition && !eveningOpen && managementAt(save, loaded.book) && <details className="rounded-xl border border-white/15 p-2">
            <summary className="min-h-11 cursor-pointer px-2 py-2 font-semibold">Ship and port locations</summary>
            <div className="grid grid-cols-2 gap-2">
              {loaded.book.management?.locations.filter(room => locationAvailable(save, loaded.book, room)).map(room =>
                <button key={room.id} type="button" className={button} onClick={() => setLocation(room.id)}>
                  {room.title}<span className="ml-2 text-xs capitalize text-white/60">{locationState(save, loaded.book, room)}</span>
                </button>)}
            </div>
          </details>}
          {showOperationsProgress && loaded && save && repairs.map(({ quest, active, label, reports }) => <section key={quest}
            aria-label="Civilian repair" className="space-y-2 rounded-lg border border-white/15 p-3 text-sm">
            <p>{label}</p>
            <p>{active?.progress ?? 0} / 2 work stages{active?.paused && ' · Paused'}</p>
            {active?.paused
              ? <button type="button" className={button} onClick={() => {
                void updateSave(s => workFinaleRepair(s, loaded.book, quest, 'resume')).then(() => {
                  if (!showStationStory('repair-resume', () => setReportScene(reports.retry), true)) setReportScene(reports.retry)
                })
              }}>Resume work</button>
              : <>
                {(active?.progress ?? 0) < 2 && <button type="button" className={button} disabled={!save.campaignSupply?.provisions}
                  onClick={() => commitScene(s => workFinaleRepair(s, loaded.book, quest, 'work'))}>Work · 1 provision</button>}
                {active && active.progress < 2 && <button type="button" className={button} onClick={() => {
                  void updateSave(s => workFinaleRepair(s, loaded.book, quest, 'pause')).then(() => setReportScene(reports.withdrawal))
                }}>Pause work</button>}
              </>}
          </section>)}
          {bridge && finalActivities.length > 0 && <section aria-label="Visits and homecoming" className="flex flex-wrap gap-2">
            {finalActivities.map(activity => <button key={activity.scene} type="button" className={button}
              onClick={() => setFinaleScene(activity.scene)}>{activity.title}</button>)}
          </section>}
          {bridge && loaded?.book.finale && save && supply && !night && !pendingPair && !missionState && !eveningOpen &&
            <FinalePanel book={loaded.book} story={save.story} complete={complete.has(loaded.book.finale.lastWatch ?? loaded.book.finale.ending)} />}
          {hangar && loaded && save && <section aria-label="Hangar" className="management-console">
            <header className="management-header">
              <h1 className="campaign-screen-title">Hangar</h1>
              <div className="management-actions">
                {!expedition && <button type="button" className={campaignControl} onClick={() => browseCrew('Equipment')}>Crew rigs</button>}
                {catalog && <button type="button" className={campaignControl} onClick={() => openExpeditions(expedition?.duo)}>Expeditions</button>}
              </div>
            </header>
            <ManagementTabs label="Hangar areas" sections={hangarSections} active={hangarSection} select={setHangarSection} />
            {hangarSection === 'Fleet' && (loaded.book.fourAct ? <Suspense fallback={<p role="status">Opening cutter berth…</p>}>
              <StationFleet book={loaded.book} save={save} complete={complete} navigation={openNavigation} reviewLaunch={reviewExpeditionLaunch}
                yardRoom={openShipyard} inspect={() => showStationStory('errand-commission')}
                selection={fleetSelection} select={setFleetSelection} browseRequirement={title => browseOperations('All', 'All acts', title)} browseShip={() => browseOperations('Ship')} openSortie={openCampaignQuest} cargo={() => selectView('Home', 'Cargo')} />
            </Suspense> : <button type="button" className={campaignPrimary} onClick={() => openNavigation()}>Plot cutter route</button>)}
            {hangarSection === 'Workshop' && support && <Suspense fallback={<p role="status">Opening Workshop…</p>}>
              <WorkshopPanel save={save} loaded={loaded} ashore={support.ashore} operations={kind => browseOperations(kind)} travel={openNavigation} />
            </Suspense>}
            {hangarSection === 'Squads' && <section className="management-detail" aria-label="Squads">
              {expedition ? <>
                <p>The expedition deploys its own ten-person formation.</p>
                <button type="button" className={campaignControl} onClick={() => openNavigation()}>Open expedition route</button>
              </> : hasCrew ? <Suspense fallback={<p role="status">Opening squads…</p>}>
                <Squads save={{ ...save, crew: save.crew.filter(member => !member.expeditionOnly) }}
                  nameOf={outfit => { const member = save.crew.find(row => row.outfit === outfit); return nameOf(loaded.book.story, member ? crewSpeaker(member) : outfit) }} />
              </Suspense> : <>
                <p>Invite your first recruit aboard to build a squad.</p>
                <button type="button" className={campaignPrimary} onClick={() => selectView('Recruit')}>Recruit crew</button>
              </>}
            </section>}
          </section>}
          {currentView === 'Home' && !bridge && homeArea === 'Navigation' && underwayChapter && navigation && loaded && save &&
            <section className="management-detail" aria-label="Plotted operation">
              <h2>Plotted operation</h2>
              <ol><CampaignQuestRow quest={underwayChapter} book={loaded.book} save={save} port={port?.id} complete={complete} navigation={navigation}
                open={openCampaignQuest} travel={openNavigation} showRoute={false}
                title={underwayChapter.encounter ? 'Review operation' : 'Continue story'} /></ol>
            </section>}
          {currentView === 'Home' && !bridge && (homeArea === 'Navigation' || cargoRoom) && supplyPanel}
          {menuReady && currentView === 'Operations' && loaded && save && Object.keys(save.story.files).length > 0 && <section aria-label="Evidence" className="space-y-2 rounded-xl border border-white/15 p-3">
            <h2 className="font-display text-lg font-bold">Evidence</h2>
            {Object.entries(save.story.files).map(([id, indices]) => {
              const evidence = loaded.book.story.files[id]
              return evidence && <ul key={id} aria-label="Evidence record" className="space-y-1 text-sm">
                {indices.map((index) => evidence.lines[index] && <li key={index}>{evidence.lines[index]!.text}</li>)}
              </ul>
            })}
          </section>}
        </div>
      </div>
      </div>
    </main>
  )
}
