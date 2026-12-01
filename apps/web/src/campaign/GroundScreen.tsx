import { signatureSplashFiles } from './action-art'
import { capacityOf, EXPEDITION_RULES_VERSION, loadOf, maxHpOf, moveOf, type BattleAction, type BattleInput, type Loadout } from '@cyber/battle'
import { awayMembers, bandsOf, campaignLevel, chooseSubclass, COMBAT_SUBCLASSES, FORMATION_NAME, SUBCLASS_NAME, trainingOf, crewSpeaker, groundCueScenes, groundOpponentScenes, lieutenantCombatProfile, lieutenantRole, PARTS_BY_ID, resting, seeScene, type CampaignRelease, type CampaignReleaseFile, type GroundEncounter, type Mission, type Save, type StoryPack } from '@cyber/domain'
import type { StageLayout } from '@luismlorenzana/uma-stage'
import { useEffect, useRef, useState } from 'react'
import { BattleView } from '../battle/BattleView'
import { resume } from '../battle/session'
import { deploy, finishBattle, finishMission, recordAction, retry, setSquad, toDeploy } from '../mission/director'
import { updateSave } from '../save/game'
import { closeCampaignBriefing } from './sortie'
import { lifeAboardInput, SCENARIOS } from '../mission/battleInput'
import { moveToSquad } from '../crew/squads'
import { groundCleared, settleGround } from './ground'
import { retryCampaignAttempt, withdrawCampaignAttempt } from './cy90'
import { campaignImage, type LoadedCampaign } from './load'
import { CampaignScene } from './CampaignScene'
import { nameOf } from '../story/runner'
import { campaignRefitParts, campaignSquadInput, expeditionGroundInput, groundInput, groundSquadCapacity, settleTraining, TRAINING_EXPANSION, TRAINING_MAIN } from './training'
import { campaignActorXp, campaignBattleProgression, focusExpeditionCrew, initializeCampaignCurve } from './progression'
import { fittedGroundRig, fittedSummary } from './workshop'
import { formationReady, specialistInput } from './specialist-input'
import { useMaster } from '../master/master'
import type { CombatReadiness } from './navigation'
import { closeSalvage } from './salvage'
import { BattleHelp } from '../battle/BattleHelp'
import { groundObjective } from '../battle/ground-objective'
import { campaignDebrief, DebriefProgress, SortieFacts, SortieHeader } from './SortiePanels'

const action = 'min-h-11 rounded-lg bg-white/10 px-4 text-sm font-bold text-white'
const primary = 'min-h-11 rounded-lg bg-[#2ee6ff] px-4 font-bold text-[#0b0d17]'
const panel = 'absolute inset-0 overflow-auto bg-[#0b0d17] p-4 text-[#e8ebf5]'
const insets = { margin: 'var(--inset-top) var(--inset-right) var(--inset-bottom) var(--inset-left)' }

function loadoutSummary({ leftHand, rightHand, back }: Loadout) {
  const handName = (item: Loadout['leftHand']) => item?.kind === 'shield' ? 'shield'
    : item?.kind === 'weapon' ? { melee: 'blade', short: 'short-range weapon', long: 'long-range weapon' }[item.band] : undefined
  const gear = [
    rightHand && ('Right hand: ' + handName(rightHand)),
    leftHand && ('Left hand: ' + handName(leftHand)),
    back.kind !== 'none' && { launcher: 'Back launcher', bulwark: 'Back armor', thruster: 'Back thruster', deck: 'Back hack deck', med: 'Back med kit' }[back.kind],
  ].filter(Boolean)
  return gear.join(' · ') || 'Unarmed'
}

export default function GroundScreen({ save, mission, layout, trainee, label, close, ground, pack, bossArt, combatSprites, acceptsFitted, ashore, editableSquad, requiredLead, loaded, expedition, formationRun, combatShift, onSettled, readiness }: {
  save: Save; mission: Mission; layout: StageLayout; trainee: number; label: string; close: () => void
  ground?: GroundEncounter; pack: StoryPack; bossArt?: CampaignReleaseFile
  combatSprites?: CampaignRelease['combatSprites']
  acceptsFitted?: boolean
  ashore?: ReadonlySet<number>
  editableSquad?: boolean
  requiredLead?: number
  expedition?: string
  formationRun?: Save['expedition']
  loaded?: LoadedCampaign
  onSettled?: (scenes: string[], squad: readonly number[]) => void
  combatShift?: string
  readiness?: CombatReadiness
}) {
  const master = useMaster()
  const baseBands = (outfit: number) => {
    const base = master.status === 'ready' ? master.view.info.get(outfit) : undefined
    return base && bandsOf(base.stats)
  }
  const state = save.mission
  const salvage = save.salvage?.active?.id === mission.id ? save.salvage.active : undefined
  const parts = (ids: readonly string[]) => ids.map((id) => ({ id, name: PARTS_BY_ID.get(id)!.name, details: PARTS_BY_ID.get(id)!.note }))
  const weapons = ground?.kit ? parts(ground.kit.weapons) : TRAINING_MAIN
  const expansions = ground?.kit ? parts(ground.kit.expansions) : TRAINING_EXPANSION
  const [main, setMain] = useState<string>(weapons[0]!.id)
  const [expansion, setExpansion] = useState<string>(expansions[0]!.id)
  const [useFitted, setUseFitted] = useState(true)
  const [refitPart, setRefitPart] = useState('')
  const [refitActor, setRefitActor] = useState(0)
  const [launching, setLaunching] = useState(false)
  const [settling, setSettling] = useState(false)
  const [specialistTraining, setSpecialistTraining] = useState(false)
  const [alternateFit, setAlternateFit] = useState<Record<number, boolean>>({})
  const [deploymentError, setDeploymentError] = useState<string | null>(null)
  const [portrait, setPortrait] = useState<string | null>()
  const [dialogue, setDialogue] = useState<{ scenes: string[]; done: () => void } | null>(null)
  const playedCues = useRef(new Set<string>())
  const present = (scenes: string[]) => scenes.length && loaded ? new Promise<void>(done => setDialogue({ scenes, done })) : Promise.resolve()
  function advanceDialogue() {
    if (!dialogue) return
    if (dialogue.scenes.length > 1) setDialogue({ ...dialogue, scenes: dialogue.scenes.slice(1) })
    else { setDialogue(null); dialogue.done() }
  }
  const overlay = dialogue && loaded && <div role="dialog" aria-label="Battle dialogue" className="absolute inset-0 z-50 bg-[#0b0d17]">
    <CampaignScene key={dialogue.scenes[0]} loaded={loaded} sceneId={dialogue.scenes[0]!} heading={{ title: ground?.title ?? 'Training', chapter: 'Ground tactics' }} squad={state?.squad} fail={advanceDialogue} finish={advanceDialogue} />
  </div>
  useEffect(() => {
    if (!bossArt) return
    let live = true
    let url: string | undefined
    void campaignImage(bossArt).then((value) => {
      if (!live) { URL.revokeObjectURL(value); return }
      url = value
      setPortrait(value)
    }, () => { if (live) setPortrait(null) })
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [bossArt])
  if (!state) return null
  const reports = loaded?.book.fourActFinale?.reports.get(mission.id)
  const formationState = formationRun ?? save.expedition
  const hushCrew = formationRun && loaded?.book.fourActFinale?.hushCrews.get(formationRun.duo)
  const voices = loaded?.book.fourActFinale?.voices
  const withdrew = save.finaleProgress?.withdrawn === mission.id
  const title = ground?.title ?? 'Training'
  const alternate = ground?.alternate && save.story.flags.includes(ground.alternate.flag) ? ground.alternate : undefined
  const scenario = alternate?.scenario ?? mission.scenario
  const formation = ground?.formation
  const formationMember = (s: Save) => s.crew.find(member => member.heroine === formation?.ally.heroine && !!formation)
  const readyFormation = (s: Save) => {
    if (!formation) return true
    const ally = formationMember(s)
    return !!ally && (formation.advisory || eligible(s, ally.outfit)) && s.mission?.squad[0] === formation.lead.outfit && s.story.flags.includes(formation.ally.released)
  }
  const combat = ground?.combat ?? (specialistTraining && scenario === 'training' ? { kind: 'uma' as const } : undefined)
  const campaignSpecialists = !!(loaded?.book.fourAct && ground && !combat && (!ground.kit || ground.kit.weapons.includes('hand-rifle')))
  const shifted = !!combatShift && save.story.flags.includes(combatShift)
  const fitted = acceptsFitted && scenario
    ? fittedGroundRig(save.crew.find(({ outfit }) => outfit === trainee)?.rig, scenario, ground?.expansion) : null
  const approach = ground?.alternate ? alternate?.label ?? ground.alternate.closedLabel ?? 'Cargo airlock' : undefined
  const capacity = combat?.kind === 'uma' ? Math.min(5, SCENARIOS[scenario ?? '']?.input.units.filter(({ side }) => side === 'squad').length ?? 1)
    : groundSquadCapacity(scenario)
  const eligible = (s: Save, outfit: number) => !ashore?.has(outfit) && !awayMembers(s.operations, s.squads).includes(outfit)
    && s.crew.some((member) => member.outfit === outfit && !member.expeditionOnly && (requiredLead === undefined || !member.heroine)
      && (outfit === requiredLead || loaded?.book.fourAct && mission.fixedSquad?.includes(outfit) || !resting(member)))
  if (launching) return <div className={panel} style={insets} role="status">Saving deployment…</div>
  if (state.step === 'battle' && state.battle) {
    if (bossArt && portrait === undefined) return <div className={panel} style={insets} role="status">Preparing the battle…</div>
    const input = state.battle.input as BattleInput
    const campaignPortraits = new Map<string, CampaignReleaseFile>()
    if (loaded) for (const unit of input.units) {
      const actor = unit.ref?.kind === 'uma' ? Number(unit.ref.id) : unit.ref?.id
      if (actor === undefined) continue
      const looks = loaded.book.wardrobe?.members.find(row => row.speaker === actor)?.looks
      const armor = looks?.['armor-helmet'] ?? looks?.['helmeted-full-combat-armor']
      const station = looks?.['combat-station'] ?? looks?.pilot
      const id = armor?.portrait ?? armor?.profile ?? station?.portrait ?? station?.profile
      const asset = id ? loaded.assets.get(id) : typeof actor === 'string' && actor.startsWith('seraine-')
        ? loaded.assets.get(actor + '-joined-approved') ?? loaded.assets.get(actor + '-joined-base') : undefined
      if (asset) campaignPortraits.set(unit.id, asset)
    }
    return <><GroundBattle layout={layout} input={input} actions={state.battle.actions as BattleAction[]} close={close} campaignPortraits={campaignPortraits}
      combatSprites={combatSprites} signatureSplashes={loaded ? signatureSplashFiles(loaded, input, ground) : undefined}
      withdraw={salvage ? () => void updateSave(s => closeSalvage(s, mission.id, false))
        : reports ? () => void updateSave(s => withdrawCampaignAttempt(s, mission.id)) : undefined}
      onStoryCues={ground?.cues || hushCrew || voices ? cues => {
        const input = state.battle!.input as BattleInput
        const scenes = ground?.cues ? groundCueScenes(ground.cues, cues, input) : []
        const savedHush = [] as string[]
        if (hushCrew || voices) for (const cue of cues) {
          if (!('unit' in cue)) continue
          const unit = input.units.find(unit => unit.id === cue.unit && unit.side === 'squad')
          const speaker = unit?.ref?.kind === 'uma' ? Number(unit.ref.id) : unit?.ref?.id
          const line = speaker === undefined ? undefined : hushCrew?.roster.get(speaker)
          const voice = speaker === undefined ? undefined : voices?.get(speaker)
          if (!line && !voice) continue
          const role = lieutenantRole(line?.role)
          const profile = role && lieutenantCombatProfile(role)
          const reported = line?.role === 'officer' ? cue.kind === 'attack' && cue.band === 'short' || cue.kind === 'cover'
            : line?.role === 'general' ? cue.kind === 'attack' && cue.band === 'melee'
            : profile === 'melee-shield' ? cue.kind === 'guard' || cue.kind === 'barrier' || cue.kind === 'cover'
            : profile === 'ranged-medic' ? cue.kind === 'mended' || cue.kind === 'rebooted'
            : profile === 'long-range' && cue.kind === 'attack' && cue.with === 'back'
          if (line && reported && !save.story.seen.includes(line.ground)) {
            scenes.push(line.ground); savedHush.push(line.ground); continue
          }
          if (!voice || voice.expeditionOnly && !formationState?.members.some(member => member.role !== 'uma' && member.heroine === speaker)) continue
          const key = cue.kind === 'attack' ? cue.signature ? 'signature' : cue.with === 'back' ? 'mounted' : cue.aim ? 'aim' : cue.band === 'melee' ? 'melee' : 'ranged'
            : cue.kind === 'mended' ? 'heal' : cue.kind === 'rebooted' ? 'reboot' : cue.kind === 'hacked' ? 'hack'
            : cue.kind === 'rigBreak' ? 'rig-break' : cue.kind
          const scene = key === 'signature' ? voice.signature.execute : voice.ground[key]
          if (scene && !playedCues.current.has(scene)) {
            playedCues.current.add(scene)
            scenes.push(scene)
          }
        }
        const distinct = [...new Set(scenes)]
        return present(distinct).then(() => {
          if (savedHush.length) void updateSave(s => ({ ...s, story: savedHush.reduce(seeScene, s.story) }), { quiet: true })
        })
      } : undefined}
      onTalkReply={ground?.cues?.talk || ground?.cues?.refusal ? (target, reason) => {
        const refusal = ground.cues?.refusal
        const scene = ground.cues?.talk?.find(row => row.target === target)?.[reason] ?? (refusal?.target === target ? refusal.scene : undefined)
        if (scene) void present([scene])
      } : undefined}
      mission={mission.id} contactRequired={ground?.contactRequired} interior={!!ground} portrait={portrait && ground?.boss ? { url: portrait, unit: ground.boss.unit } : undefined} />{overlay}</>
  }
  if (state.step === 'deploy' && !readyFormation(save)) return <main className={panel} style={insets}>
    <p role="alert">This sortie needs its named pair.</p><button type="button" className={action} onClick={leaveBriefing}>Back to campaign</button>
  </main>
  if (!scenario || !Object.hasOwn(SCENARIOS, scenario)) return <main className={panel} style={insets}>
    <p role="alert">The battle layout is unavailable.</p><button type="button" className={action} onClick={leaveBriefing}>Back to campaign</button>
  </main>
  function prepare(s: Save) {
    const selected = s.mission!.squad.filter(outfit => eligible(s, outfit))
    const prepareCrew = (input: BattleInput) => {
      const aboard = editableSquad || formation ? lifeAboardInput(input, s, () => null) : input
      return loaded?.book.fourAct ? campaignBattleProgression(aboard, s) : aboard
    }
    if (combat) {
      const ready = !!combatShift && s.story.flags.includes(combatShift)
      if (combat.kind === 'combined' && !formationReady(s, combat, ready, ashore)) throw new Error('The assigned formation is unavailable.')
      return prepareCrew(specialistInput({ scenario: scenario!, combat, save: s, story: pack, outfits: selected, shifted: ready,
        alternate: alternateFit, expansion: ground?.expansion, boss: ground?.boss }))
    }
    const issueIfUnfitted = !!s.mission!.callUp || requiredLead !== undefined || !!loaded?.book.fourAct && !!mission.fixedSquad
    const companions = s.mission!.squad.slice(1).filter(outfit => eligible(s, outfit)).flatMap(outfit => {
      const member = s.crew.find(candidate => candidate.outfit === outfit)
      return member ? [{ outfit, heroine: member.heroine, label: nameOf(pack, crewSpeaker(member)), rig: member.rig, issueIfUnfitted }] : []
    })
    const rig = !campaignSpecialists && fitted && useFitted ? fittedGroundRig(s.crew.find(({ outfit }) => outfit === trainee)?.rig, scenario!, ground?.expansion) : null
    const base = groundInput(scenario!, trainee, label, main, ground?.expansion ?? expansion, ground?.boss, companions, rig ?? undefined,
      ground, s.story.flags, formationMember(s)?.rig ?? undefined)
    return prepareCrew(campaignSpecialists ? campaignSquadInput(base, s, {
      bandsOf: baseBands, alternate: alternateFit, useFitted, expansion: ground?.expansion,
    }) : base)
  }
  const currentSave = (s: Save) => loaded ? initializeCampaignCurve(s, loaded.book) : s
  function leaveBriefing() {
    if (!loaded || salvage) { close(); return }
    void updateSave(s => closeCampaignBriefing(s, mission.id))
      .catch(() => setDeploymentError('Could not leave the briefing. Try again.'))
  }
  const prepareExpedition = (s: Save, run: NonNullable<Save['expedition']>) => {
    const member = run.members[refitActor]
    const refit = member && refitPart ? { actor: member.role === 'uma' ? member.outfit : member.heroine, part: refitPart } : undefined
    return campaignBattleProgression(expeditionGroundInput(mission, run, pack, s, baseBands, useFitted, ground, refit), s)
  }
  const prepareOrdinary = (s: Save) => {
    let prepared = currentSave(s)
    if (campaignSpecialists) for (const outfit of s.mission!.squad) {
      if (eligible(s, outfit) && !s.combatTraining?.[outfit]) prepared = chooseSubclass(prepared, outfit, 'heal')
    }
    return { save: prepared, input: prepare(prepared) }
  }
  let deployment: BattleInput | undefined
  if (state.step === 'deploy' || state.step === 'briefing') {
    try {
      deployment = expedition && formationState
        ? prepareExpedition(focusExpeditionCrew(currentSave(save), formationState.members), formationState)
        : prepareOrdinary(save).input
    } catch { /* The briefing below reports an unavailable fit or formation. */ }
  }
  const launchCrew = deployment?.units.filter(unit => unit.side === 'squad') ?? []
  const missingLead = !expedition && requiredLead !== undefined && (state.squad[0] !== requiredLead || !eligible(save, requiredLead))
  const incompleteSquad = !expedition && loaded?.book.fourAct && mission.fixedSquad?.some(outfit => !state.squad.includes(outfit) || !eligible(save, outfit))
  const launchBlocked = missingLead ? 'The mission lead must be available.' : incompleteSquad ? 'The assigned squad must be available.'
    : !launchCrew.length || expedition && launchCrew.length !== 10 ? 'An eligible squad could not be fielded.' : undefined
  const fielded = <section className="sortie-card" aria-label="Fielded squad">
    <div className="sortie-card-heading"><h2>Fielded squad · {launchCrew.length}/{expedition ? 10 : capacity}</h2><BattleHelp topic="equipment" /></div>
    {launchBlocked && <p role="status" className="text-amber-200">{launchBlocked}</p>}
    <ul className="deployment-manifest">{launchCrew.map(unit => {
      const hp = maxHpOf(unit)
      const actor = unit.ref?.kind === 'uma' ? Number(unit.ref.id) : unit.ref?.id
      const xp = actor !== undefined ? campaignActorXp(save, actor) : undefined
      const minimum = unit.ref?.kind === 'uma' ? readiness?.minimum : readiness?.support
      const level = campaignLevel(xp ?? 0, save.campaignCurve)
      const rig = unit.frozenRig && Object.values(unit.frozenRig).flatMap(id => id && PARTS_BY_ID.get(id)?.name || [])
      return <li key={unit.id}><strong>{unit.label ?? nameOf(pack, unit.ref?.kind === 'uma' ? Number(unit.ref.id) : unit.ref?.id ?? null)}</strong>
        {xp !== undefined && <p>Lv {level}{minimum && level < minimum && <span className="text-amber-200"> · Recommended Lv {minimum}</span>}</p>}
        <p>{rig?.length ? rig.join(' · ') : loadoutSummary(unit.loadout)}</p>
        <p>Core {hp.core} · Load {loadOf(unit.loadout)}/{capacityOf(unit)} · Move {moveOf(unit, { hp })}</p>
      </li>
    })}</ul>
  </section>
  const offeredRefits = expedition ? campaignRefitParts(save) : []
  const refitted = deployment?.units.filter(unit => unit.side === 'squad')[refitActor]?.frozenRig
  const deploymentStats = deployment && <details className="rounded-lg border border-white/10 px-3">
    <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Effective sortie stats</summary>
    <div className="flex gap-1"><BattleHelp topic="armor" /><BattleHelp topic="capacity" /><BattleHelp topic="equipment" /></div>
    <ul className="space-y-2 pb-2 text-sm">{deployment.units.filter(unit => unit.side === 'squad').map(unit => {
      const hp = maxHpOf(unit)
      return <li key={unit.id}><b>{unit.label ?? nameOf(pack, unit.ref?.kind === 'uma' ? Number(unit.ref.id) : unit.ref?.id ?? null)}</b>
        <p>Load {loadOf(unit.loadout)}/{capacityOf(unit)} · Move {moveOf(unit, { hp })} · Core {hp.core} · Arms {hp.leftArm}/{hp.rightArm} · Legs {hp.legs}</p>
        <p>Speed {unit.bands.speed} · Stamina {unit.bands.stamina} · Power {unit.bands.power} · Guts {unit.bands.guts} · Wit {unit.bands.wit}</p>
        {unit.specialty?.kind === 'laser' && <p>Laser Rank {unit.specialty.rank}{unit.specialty.subclass && ` · ${SUBCLASS_NAME[unit.specialty.subclass]}`}</p>}
        {unit.frozenRig && <p className="text-slate-300">{Object.values(unit.frozenRig).flatMap(id => id && PARTS_BY_ID.get(id)?.name || []).join(' · ')}</p>}
      </li>
    })}</ul>
  </details>
  const reviewing = state.step === 'results'
  const frozen = state.battle?.input as BattleInput | undefined
  const goal = deployment ?? frozen ?? SCENARIOS[scenario]!.input
  const replay = reviewing && frozen ? resume(frozen, state.battle!.actions as BattleAction[]) : undefined
  const final = replay && !('error' in replay) ? replay.state : undefined
  const projected = reviewing && state.won ? salvage ? closeSalvage(save, mission.id, true)
    : ground ? settleGround(currentSave(save), ground, pack, !!loaded?.book.fourAct, loaded?.book, readiness?.act) : settleTraining(save) : undefined
  const awarded = projected?.mission === null
  const alloy = awarded ? projected.campaignGear.alloy - save.campaignGear.alloy : 0
  const evidence = ground?.win.file && projected?.story.files[ground.win.file]?.length
    && projected.story.files[ground.win.file]!.length > (save.story.files[ground.win.file]?.length ?? 0)
  const review = awarded && loaded ? campaignDebrief(loaded.book, save, projected, mission.id) : undefined
  return (<>
    <main className="sortie-shell" style={insets} data-training={state.step}>
      <div className="sortie-frame">
        <SortieHeader mode="Ground tactics" phase={reviewing ? 'Debrief' : state.step === 'deploy' ? 'Deployment' : 'Briefing'}
          title={reviewing ? state.won ? ground ? 'Objective secured' : 'Exercise passed'
            : withdrew ? 'Squad withdrawn' : 'Objective lost' : title}
          objective={reviewing ? title : groundObjective(goal.objective, goal.units)} />
        {state.step === 'deploy' && fielded}
        {!reviewing && (approach || salvage || readiness) && <section className="sortie-card" aria-label="Sortie conditions">
          {approach && <p>{approach}</p>}
          {salvage && <div className="flex items-center">{salvage.alloy} Hangar Alloy on victory <BattleHelp topic="salvage" /></div>}
          {readiness && <div className="flex items-center">Recommended Lv {readiness.minimum}–{readiness.maximum}
            {readiness.support && ' · Support Lv ' + readiness.support + '+'}<BattleHelp topic="readiness" /></div>}
        </section>}
        {state.step === 'briefing' && <>
          <section className="sortie-card" aria-label="Mission briefing"><p>{mission.brief}</p></section>
          <div className="sortie-footer">
            <BattleHelp />
            <button type="button" className={primary} onClick={() => void (async () => {
              const binding = ground?.cues
              const warning = binding?.opponents?.length && formationState
                ? groundOpponentScenes(binding, prepareExpedition(currentSave(save), formationState), 'warning') : []
              await present([...(binding?.preparation ? [binding.preparation] : []), ...warning])
              await updateSave(toDeploy)
            })()}>Prepare gear</button>
            <button type="button" className={action} onClick={close}>Campaign</button>
          </div>
        </>}
        {state.step === 'deploy' && expedition && formationState && <>
          <button type="button" className={action} aria-pressed={useFitted} onClick={() => setUseFitted(!useFitted)}>{useFitted ? 'Use fitted armor' : 'Use issued armor'}</button>
          {offeredRefits.length > 0 && <fieldset className="flex flex-wrap gap-2 rounded-lg border border-white/10 p-2">
            <legend className="text-sm">Sortie refit</legend>
            <select className={action} aria-label="Crafted part" value={refitPart} onChange={event => setRefitPart(event.currentTarget.value)}>
              <option value="">Use issued part</option>
              {offeredRefits.map(recipe => <option key={recipe.part} value={recipe.part}>{PARTS_BY_ID.get(recipe.part)?.name}</option>)}
            </select>
            <select className={action} aria-label="Refit crew member" value={refitActor} onChange={event => setRefitActor(Number(event.currentTarget.value))}>
              {formationState.members.map((member, index) => <option key={index} value={index}>{nameOf(pack, member.role === 'uma' ? member.outfit : member.heroine)}</option>)}
            </select>
            {refitPart && refitted && !Object.values(refitted).includes(refitPart)
              && <p className="w-full text-sm text-amber-200">This crew member uses the issued part to stay within Capacity.</p>}
          </fieldset>}
          {deploymentStats}
          <div className="sortie-footer"><button type="button" className={primary} disabled={!!launchBlocked} onClick={() => {
            setLaunching(true)
            void updateSave(s => {
              const run = formationRun ?? s.expedition
              if (!run || s.mission?.id !== mission.id || s.mission.step !== 'deploy') return s
              const prepared = focusExpeditionCrew(currentSave(s), run.members)
              return deploy(prepared, prepareExpedition(prepared, run), formationRun ?? undefined)
            }).catch((error: unknown) => { console.warn('Ground operation:', error); setDeploymentError('Could not save deployment. Try again.') })
              .finally(() => setLaunching(false))
          }}>Deploy all ten</button><button type="button" className={action} onClick={close}>Campaign</button></div>
          {deploymentError && <p role="alert" className="text-sm text-red-300">{deploymentError}</p>}
        </>}
        {state.step === 'deploy' && !expedition && <>
          {scenario === 'training' && <button type="button" className={action} aria-pressed={specialistTraining}
            onClick={() => setSpecialistTraining(!specialistTraining)}>Laser specialist practice</button>}
          {combat?.kind === 'combined' && <div className="grid grid-cols-2 gap-2" aria-label="Combined formation">
            {combat.members.map(({ role, outfit, heroine }) => <p key={outfit ?? heroine} className="rounded bg-white/5 p-2 text-sm">
              <b>{FORMATION_NAME[role]}</b> · {nameOf(pack, outfit ?? heroine ?? null)}
            </p>)}
          </div>}
          {ground?.formation && <p className="text-sm text-cyan-200">{ground.formation.advisory ? 'Adviser' : 'Fighting alongside'} · {ground.formation.ally.label}</p>}
          {(editableSquad || combat?.kind === 'uma') && !ground?.formation && combat?.kind !== 'combined' && <details className="rounded-lg bg-white/5 p-2">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">Squad · {state.squad.length}/{capacity}</summary>
            <div className="flex flex-wrap gap-2">
              {save.crew.map((member) => {
                const active = state.squad.includes(member.outfit)
                const reason = member.outfit === trainee ? 'Mission lead' : member.expeditionOnly || requiredLead !== undefined && member.heroine ? 'Story only'
                  : ashore?.has(member.outfit) ? 'Ashore'
                  : resting(member) ? 'Resting' : awayMembers(save.operations, save.squads).includes(member.outfit) ? 'Away' : null
                return <button type="button" key={member.outfit} className={`${action} disabled:opacity-60 aria-pressed:ring-2 aria-pressed:ring-cyan-300`}
                  aria-pressed={active} disabled={!!reason || (!active && state.squad.length >= capacity)} onClick={() => void updateSave((current) => {
                    if (current.mission?.id !== mission.id || current.mission.step !== 'deploy' || !eligible(current, member.outfit)) return current
                    const squad = current.mission.squad
                    return squad.includes(member.outfit) ? setSquad(current, squad.filter((outfit) => outfit !== member.outfit))
                      : squad.length < capacity ? setSquad(current, [...squad, member.outfit]) : current
                  })}>{nameOf(pack, crewSpeaker(member))} · {reason ?? member.role ?? pack.casting.roles?.[member.outfit] ?? 'Crew'}</button>
              })}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {save.squads.map((squad) => <button type="button" className={action} key={squad.id} onClick={() => void updateSave((current) => {
                if (current.mission?.id !== mission.id || current.mission.step !== 'deploy') return current
                const selected = current.squads.find(({ id }) => id === squad.id)
                return selected ? setSquad(current, [...new Set([trainee, ...selected.members.filter((outfit) => eligible(current, outfit))])].slice(0, capacity)) : current
              })}>Use {squad.name}</button>)}
              {state.squad.length > 1 && <button type="button" className={action} onClick={() => void updateSave((current) => {
                if (current.mission?.id !== mission.id || current.mission.step !== 'deploy') return current
                const available = current.mission.squad.filter((outfit) => eligible(current, outfit))
                const [lead, ...members] = available
                if (!lead) return current
                const created = moveToSquad(current, lead, 'new')
                const id = created === current ? undefined : created.squads.at(-1)?.id
                return id ? members.reduce((next, outfit) => moveToSquad(next, outfit, id), created) : current
              })}>Save as squad</button>}
            </div>
          </details>}
          {(combat?.kind === 'uma' || campaignSpecialists) && <div className="space-y-2" aria-label="Laser training">
            <div className="flex gap-1"><BattleHelp topic="laser" /><BattleHelp topic="subclass" /></div>
            {state.squad.filter((outfit) => eligible(save, outfit) && !save.crew.find(member => member.outfit === outfit)?.heroine).map((outfit) => {
              const progress = campaignSpecialists && !save.combatTraining?.[outfit]
                ? { rank: 1, subclass: 'heal' as const, focused: undefined } : trainingOf(save, outfit, shifted)
              return <div className="flex flex-wrap items-center gap-2" key={outfit}>
                <span className="text-sm font-semibold">{nameOf(pack, outfit)} · Laser {progress.rank}</span>
                {!shifted && !progress.focused && <select className={action} aria-label={`Subclass for ${nameOf(pack, outfit)}`} value={progress.subclass ?? ''}
                  onChange={(event) => {
                    const choice = COMBAT_SUBCLASSES.find((key) => key === event.currentTarget.value) ?? null
                    void updateSave((current) => current.mission?.id === mission.id && current.mission.step === 'deploy'
                      ? chooseSubclass(current, outfit, choice) : current)
                  }}>
                  <option value="">No subclass</option>
                  {COMBAT_SUBCLASSES.map((key) => <option key={key} value={key}>{SUBCLASS_NAME[key]}{campaignSpecialists && key === 'heal' ? ' · Recommended solo' : ''}</option>)}
                </select>}
                {!shifted && !progress.focused && (progress.subclass === 'melee' || progress.subclass === 'shield') && <button type="button" className={action}
                  aria-pressed={!!alternateFit[outfit]} onClick={() => setAlternateFit({ ...alternateFit, [outfit]: !alternateFit[outfit] })}>
                  {alternateFit[outfit] ? progress.subclass === 'shield' ? 'Blade and shield' : 'Great blade' : 'Laser rifle'}
                </button>}
              </div>
            })}
            {ground?.expansion && <p className="text-sm">Mission gear · {PARTS_BY_ID.get(ground.expansion)?.name}</p>}
          </div>}
          {!combat && (fitted || campaignSpecialists && save.campaignGear.parts.length > 0) && <div className="flex flex-wrap gap-2" aria-label="Rig for this sortie">
            <button type="button" className={action} aria-pressed={useFitted} onClick={() => setUseFitted(true)}>Use fitted rig</button>
            <button type="button" className={action} aria-pressed={!useFitted} onClick={() => setUseFitted(false)}>Use issued kit</button>
          </div>}
          {!combat && !campaignSpecialists && (fitted && useFitted ? <p className="text-sm text-cyan-200">{fittedSummary(fitted)}</p> : <div className="grid gap-3 sm:grid-cols-2">
            <fieldset className="space-y-2"><legend className="text-sm text-white/70">Main weapon</legend>
              {weapons.map((option) => <button key={option.id} type="button" aria-pressed={main === option.id}
                className={`${action} block w-full text-left aria-pressed:ring-2 aria-pressed:ring-cyan-300`} onClick={() => setMain(option.id)}>
                {option.name} <span className="font-normal text-white/70">· {option.details}</span>
              </button>)}
            </fieldset>
            {ground?.expansion ? <div className="space-y-2">
              <p className="text-sm text-white/70">Required armor expansion</p>
              <p className="font-semibold">{PARTS_BY_ID.get(ground.expansion)?.name}</p>
            </div> : <fieldset className="space-y-2"><legend className="text-sm text-white/70">Armor expansion</legend>
              {expansions.map((option) => <button key={option.id} type="button" aria-pressed={expansion === option.id}
                className={`${action} block w-full text-left aria-pressed:ring-2 aria-pressed:ring-cyan-300`} onClick={() => setExpansion(option.id)}>
                {option.name} <span className="font-normal text-white/70">· {option.details}</span>
              </button>)}
            </fieldset>}
          </div>)}
          {deploymentStats}
          {deploymentError && <p role="alert" className="text-sm text-red-300">{deploymentError}</p>}
          <div className="sortie-footer">
            <button type="button" className={primary} disabled={!!launchBlocked} onClick={() => {
              setLaunching(true)
              setDeploymentError(null)
              void updateSave((s) => {
                if (s.mission?.step !== 'deploy' || s.mission.id !== mission.id) return s
                if (!readyFormation(s)) return s
                if (loaded?.book.fourAct && mission.fixedSquad?.some(outfit => !s.mission!.squad.includes(outfit) || !eligible(s, outfit))) return s
                if (requiredLead !== undefined && (s.mission.squad[0] !== requiredLead || !eligible(s, requiredLead))) return s
                const { save: prepared, input } = prepareOrdinary(s)
                const squad = input.units.flatMap((unit) => {
                  if (unit.side !== 'squad') return []
                  if (unit.ref?.kind === 'uma') return [Number(unit.ref.id)]
                  if (combat) return []
                  const ally = s.crew.find(member => member.heroine && unit.ref?.kind === 'heroine' && member.heroine === unit.ref.id)
                  return ally ? [ally.outfit] : []
                })
                return deploy(setSquad(prepared, squad), input)
              }).catch((error: unknown) => { console.warn('Ground deployment:', error); setDeploymentError('Could not deploy the squad. Try again.') })
                .finally(() => setLaunching(false))
            }}>Deploy</button>
            <button type="button" className={action} onClick={close}>Campaign</button>
          </div>
        </>}
        {reviewing && <section className="sortie-card" aria-label="Ground battle results">
          <h2>After the fight</h2>
          {final && <SortieFacts label="Final readings" rows={[
            ['Turns', final.turn],
            ['Squad operational', final.units.filter(unit => unit.side === 'squad' && unit.status === 'active').length
              + '/' + final.input.units.filter(unit => unit.side === 'squad').length],
          ]} />}
          {state.won ? <p>{awarded ? 'Debrief records this clear and returns you to the campaign.' : 'This clear could not be verified.'}
            {awarded && (projected.station?.absoluteWatch ?? 0) > (save.station?.absoluteWatch ?? 0) && ' Debrief advances one watch.'}</p>
            : <p>{ground?.contactRequired && final?.result?.winner === 'squad'
              ? 'The lieutenant hasn’t agreed to return. Retry and reach her with Talk.'
              : 'Retry keeps this operation open. Campaign returns you to the ship.'}</p>}
          {!!alloy && <p>Recovered · +{alloy} Hangar Alloy</p>}
          {!!evidence && <p>Evidence added to the Captain’s files.</p>}
          {awarded && ground?.win.reward && !save.worlds.missions.includes(mission.id) && <SortieFacts label="Mission rewards"
            rows={(['credits', 'alloy', 'data'] as const).flatMap(kind => {
              const amount = projected.wallet[kind] - save.wallet[kind]
              return amount > 0 ? [[
              kind[0]!.toUpperCase() + kind.slice(1), '+' + amount] as const] : []
            })} />}
        </section>}
        {reviewing && <DebriefProgress review={review} />}
        {reviewing && <div className="sortie-footer">
          <BattleHelp topic="results" />
          {state.won ? <button type="button" className={primary} disabled={settling} onClick={() => {
            setSettling(true)
            const victory = ground?.cues?.victory ?? (hushCrew && mission.id === loaded?.book.fourActFinale?.ground.at(-1) ? hushCrew.secured : undefined)
            const debrief = async () => {
              if (victory) await present([victory])
              let released: string[] = []
              await updateSave(s => {
                if (salvage) return closeSalvage(s, mission.id, true)
                if (!ground) return settleTraining(s)
                const settled = settleGround(currentSave(s), ground, pack, !!loaded?.book.fourAct, loaded?.book, readiness?.act)
                if (s.worlds.missions.includes(ground.id) || !settled.worlds.missions.includes(ground.id) || !s.mission?.battle || !ground.cues) return settled
                released = groundOpponentScenes(ground.cues, s.mission.battle.input as BattleInput, 'released')
                  .filter(scene => !settled.story.seen.includes(scene))
                return released.length ? { ...settled, story: released.reduce(seeScene, settled.story) } : settled
              })
              if (released.length) onSettled?.(released, state.squad)
            }
            void debrief().catch((error: unknown) => { console.warn('Ground debrief:', error); setDeploymentError('Could not save the debrief. Try again.') })
              .finally(() => setSettling(false))
          }}>Debrief</button>
            : <button type="button" className={primary} onClick={() => void (async () => {
              await present([reports?.retry ?? ground?.cues?.retry].filter((id): id is string => !!id))
              await updateSave(retryCampaignAttempt)
            })()}>Retry</button>}
          {!state.won && reports && <button type="button" className={action}
            onClick={() => void present(withdrew ? [reports.withdrawal, ...(hushCrew ? [hushCrew.withdrawal] : [])] : [reports.failure])}>Crew report</button>}
          <button type="button" className={action} onClick={close}>Campaign</button>
        </div>}
        {state.callUp && !state.won && <button type="button" className={action} onClick={() => void updateSave((current) =>
          current.mission?.id === mission.id && current.mission.step !== 'battle' && !current.mission.won
            ? salvage ? closeSalvage(current, mission.id, false) : finishMission(current) : current)}>Return to port</button>}
      </div>
    </main>{overlay}</>
  )
}

function GroundBattle({ layout, input, actions, close, mission, portrait, interior, combatSprites, campaignPortraits, signatureSplashes, onStoryCues, onTalkReply, withdraw, contactRequired }: {
  layout: StageLayout; input: BattleInput; actions: BattleAction[]; close: () => void; mission: string; portrait?: { url: string; unit: string }; interior: boolean
  combatSprites?: CampaignRelease['combatSprites']
  onStoryCues?: import('../battle/BattleView').BattleViewProps['onStoryCues']
  onTalkReply?: import('../battle/BattleView').BattleViewProps['onTalkReply']
  withdraw?: () => void
  contactRequired?: string
  campaignPortraits?: ReadonlyMap<string, CampaignReleaseFile>
  signatureSplashes?: readonly (readonly [string, CampaignReleaseFile])[]
}) {
  const [session] = useState(() => resume(input, actions))
  if ('error' in session) return <div className={panel} style={insets}>
    <p role="alert">The battle can’t resume.</p>
    <button type="button" className={primary} onClick={() => void updateSave((save) => toDeploy(retry(save)))}>Prepare again</button>
  </div>
  const objective = input.objective
  const goal = groundObjective(objective, input.units)
  const preserve = input.units.find(unit => unit.id === input.preserve || input.protect?.includes(unit.id))
  const expeditionObjective = input.rulesVersion === EXPEDITION_RULES_VERSION
    ? objective.kind === 'hack' && objective.last ? 'Separate the five last-pulse channels, then break the Collar before either Seraine falls'
      : preserve?.label ? goal + '. Keep ' + preserve.label + ' alive.' : undefined
    : undefined
  const objectiveLabel = expeditionObjective ?? goal
  return <BattleView layout={layout} session={session} control={{ squad: 'player', enemy: 'ai' }} debug={false} training fitBoard combatSprites={combatSprites ?? []} portrait={portrait} campaignPortraits={campaignPortraits} objectiveLabel={objectiveLabel}
    onStoryCues={onStoryCues} onTalkReply={onTalkReply} signatureSplashes={signatureSplashes}
    standInKit={interior ? 'town' : undefined}
    onCommit={(next) => {
      const action = next.actions.at(-1)
      if (action) void updateSave((save) => save.mission?.step === 'battle' && save.mission.id === mission ? recordAction(save, action) : save, { quiet: true })
    }}
    onEnd={(next) => void updateSave((save) => save.mission?.step === 'battle' && save.mission.id === mission ? finishBattle(save, groundCleared(next.state.result, contactRequired)) : save)}
    quitLabel={withdraw ? 'Withdraw' : 'Pause'} onQuit={withdraw ?? close} />
}
