import { FullFramePortrait, type DialoguePortraitChoice } from '@luismlorenzana/uma-stage/dialogue'
import { readNativeDialogueFrame, type NativeDialogueArt } from '../content/dialogue-art'
import { useDateFrame } from '../content/date-art'
import type { SocialImage } from '../content/social-art'
import { backdropFrame, playClosingBackdrop, type SceneBackdropCue } from './backdrop-cues'
import { lookFor, placeLookContext, type Look, type LookContext } from '@cyber/domain'
import { LookPortrait } from '../looks/looks'
// The scene player (CY9, TC36): a text box with the speaker's name and bust over the place's backdrop. A tap moves on; an
// interjection slot plays the first squad lead's line; choices are one-tap buttons, a Lead marked as one; a Call shows the
// voters' arguments. **Auto** moves on by the line's length, **Skip** passes to the next choice or the end, **Log** shows
// the scene so far. Busts: master data's by outfit id once the album is wired (CY11); stand-in cards now. CY13: the
// captain's choices (a tone each) and Trust or Heart in bond scenes, and the captain's name and pronouns in every line.
import { DEFAULT_CAPTAIN, fillCaptain, type BondPath, type Call, type Captain, type CampaignComposition, type CaptainOption, type ChoiceOption, type Scene, type Speaker, type Step, type StoryPack } from '@cyber/domain'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useGame } from '../save/game'
import { nameOf, playScene, slotLine, type BondEffect, type SceneUi } from './runner'
import { ScenePortrait, selectScenePortrait, type ScenePortraitImage } from './ScenePortrait'
import './scene-player.css'

type Prompt =
  | { kind: 'line'; speaker: Speaker | null; text: string; style: 'line' | 'thought' | 'narrate' }
  | { kind: 'choice'; options: readonly ChoiceOption[] }
  | { kind: 'call'; call: Call }
  | { kind: 'battle'; mission: string }
  | { kind: 'captain'; options: readonly CaptainOption[] }
  | { kind: 'path' }

const TONE: Record<CaptainOption['tone'], { mark: string; name: string }> = { warm: { mark: '♥', name: 'Warm' }, steady: { mark: '◆', name: 'Steady' }, wry: { mark: '~', name: 'Wry' } }

const HUE = ['#2ee6ff', '#ff3dc8', '#7ef0b0', '#ffb84d', '#a78bfa']
const hueOf = (s: Speaker) => HUE[Math.abs([...String(s)].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)) % HUE.length]!

/** A stand-in bust: a card in the speaker's colour with her initials. */
function Bust({ name, speaker }: { name: string; speaker: Speaker }) {
  return (
    <div data-bust className="flex h-40 w-32 flex-col items-center justify-end rounded-xl border-2 pb-2 font-display text-[13px] font-bold"
      style={{ borderColor: hueOf(speaker), color: hueOf(speaker), background: `linear-gradient(180deg, ${hueOf(speaker)}22, transparent)` }}>
      <span className="mb-auto mt-4 text-[34px]">{name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
      {name}
    </div>
  )
}

export interface SceneHeading {
  title: string
  chapter?: string
}

export function scenePlaceName(place: string) {
  return /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(place)
    ? place.split('-').map(part => part[0]!.toUpperCase() + part.slice(1)).join(' ') : place
}

export interface ScenePresentation {
  location?: string
  backdrop?: string
  backdropCues?: SceneBackdropCue[]
  dateCues?: readonly { step: Step; file: SocialImage }[]
  dateTracking?: boolean
  dialogue?: NativeDialogueArt
  portraits: ScenePortraitImage[]
  illustrations?: Record<string, string>
  composition?: Omit<CampaignComposition, 'layers'> & { layers: (CampaignComposition['layers'][number] & { url: string })[] }
}

export function CompositionLayer({ layer }: { layer: NonNullable<ScenePresentation['composition']>['layers'][number] }) {
  const [failed, setFailed] = useState(false)
  return failed ? null : <image href={layer.url} x={layer.x} y={layer.y} width={layer.width} height={layer.height}
    opacity={layer.opacity / 100} preserveAspectRatio={layer.fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'}
    onError={() => setFailed(true)} data-scene-layer={layer.asset} />
}

export interface SceneResume {
  answers: readonly number[]
  save: (answers: number[]) => void
}

export interface SceneDecision { kind?: 'choice' | 'path'; selected?: number; commit: (index: number) => Promise<void> }

export function ScenePlayer({ pack, scene, squad, onEffect, onStepComplete, onBattle, onDone, onBond, presentation, pathFooter, decision, resume, replay, onExit, exitLabel, lookContext, battleTitle, heading, friendsOnlyFlag, captainOverride, portraitSpeakers }: {
  pack: StoryPack
  scene: Scene | { id: string; place: string; steps: Step[]; look?: Look }
  squad: readonly number[]
  onEffect: Parameters<typeof playScene>[1]['effect']
  onStepComplete?: (step: Step) => void
  battleTitle?: (mission: string) => string
  heading?: SceneHeading
  onBattle: (mission: string) => Promise<void>
  onDone: () => void
  /** A bond scene's effects: a captain's choice's rapport, the path chosen (CY13). */
  onBond?: (effect: BondEffect) => void
  presentation?: ScenePresentation
  lookContext?: LookContext
  pathFooter?: string
  captainOverride?: Captain
  portraitSpeakers?: ReadonlySet<Speaker>
  friendsOnlyFlag?: string
  decision?: SceneDecision
  resume?: SceneResume
  replay?: { answers: readonly number[]; unavailable: () => void }
  onExit?: () => void
  exitLabel?: string
}) {
  const captain = useGame((g) => captainOverride ?? g.save?.captain) ?? DEFAULT_CAPTAIN
  const fill = (text: string) => fillCaptain(text, captain)
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [expressions, setExpressions] = useState<Partial<Record<Speaker, string>>>({})
  const [illustration, setIllustration] = useState<string | null>(null)
  const [dateBeat, setDateBeat] = useState<Step>()
  const sceneBeat = useRef<Step | undefined>(undefined)
  const dateFrame = useDateFrame(presentation?.dateCues, dateBeat)
  const dateCues = useRef(presentation?.dateCues)
  dateCues.current = presentation?.dateCues
  const [splash, setSplash] = useState<NonNullable<ScenePresentation['backdropCues']>[number]>()
  const [log, setLog] = useState<Extract<Prompt, { kind: 'line' }>[]>([])
  const [said, setSaid] = useState<Extract<Prompt, { kind: 'line' }>>()
  const speakerName = (speaker: Speaker | null) => speaker === null ? 'Narration' : speaker === 'captain' ? captain.name : nameOf(pack, speaker)
  const saidLine = said && <div className="scene-previous" data-said>
    <strong>{speakerName(said.speaker)}{said.style === 'thought' && ' · Thought'}</strong>
    <p>{fill(said.text)}</p>
  </div>
  const [recordedChoice, setRecordedChoice] = useState<number>()
  const [auto, setAuto] = useState(false)
  const [showLog, setShowLog] = useState(false)
  const logButton = useRef<HTMLButtonElement>(null)
  const closeLog = useRef<HTMLButtonElement>(null)
  const [savingChoice, setSavingChoice] = useState(false)
  const [choiceError, setChoiceError] = useState<string | null>(null)
  const decisionRef = useRef(decision)
  decisionRef.current = decision
  const skipping = useRef(false)
  const resolve = useRef<((v: number) => void) | null>(null)

  const advance = (v = 0) => {
    const next = resolve.current
    resolve.current = null
    next?.(v)
  }

  useEffect(() => {
    if (!auto || showLog || prompt?.kind !== 'line') return
    const pending = resolve.current
    const timer = window.setTimeout(() => {
      if (pending === resolve.current) advance()
    }, 900 + prompt.text.length * 45)
    return () => window.clearTimeout(timer)
  }, [auto, prompt, showLog])

  useEffect(() => {
    if (showLog) closeLog.current?.focus()
  }, [showLog])

  const dismissLog = () => {
    setShowLog(false)
    requestAnimationFrame(() => logButton.current?.focus())
  }

  useEffect(() => {
    let live = true
    setSplash(undefined)
    const cuts = new Map(presentation?.backdropCues?.filter(cue => !cue.timing).map(cue => [cue.step, cue]))
    const closings = new Map(presentation?.backdropCues?.filter(cue => cue.timing === 'after').map(cue => [cue.step, cue]))
    let lastLine: Extract<Prompt, { kind: 'line' }> | undefined
    const answers = [...resume?.answers ?? []]
    let answered = 0
    let replayIndex = 0
    const restoring = () => answered < answers.length
    const ask = (p: Prompt) => new Promise<number>(r => {
      if (!live) return
      const recorded = replay?.answers[replayIndex++]
      if (replay) {
        const count = p.kind === 'choice' || p.kind === 'captain' ? p.options.length : p.kind === 'call' ? p.call.branches.length : p.kind === 'path' ? 2 : 1
        if (recorded === undefined || !Number.isSafeInteger(recorded) || recorded < 0 || recorded >= count || p.kind === 'battle') {
          replay.unavailable()
          return
        }
        setRecordedChoice(p.kind === 'line' ? undefined : recorded)
      }
      if (resume && restoring()) { r(answers[answered++]!); return }
      const confirm = (answer: number) => {
        if (resume && live) {
          answers.push(answer)
          answered++
          resume.save([...answers])
        }
        r(recorded ?? answer)
      }
      // Count skipped lines as well so restoring follows the same prompts and branch choices.
      if (resume && skipping.current && p.kind === 'line') { confirm(0); return }
      resolve.current = confirm
      if (p.kind !== 'line') setSaid(lastLine)
      setPrompt({ ...p })
    })
    const choose = async (kind: 'choice' | 'path', prompt: Prompt) => {
      const decision = () => {
        const current = decisionRef.current
        return current && (current.kind ?? 'choice') === kind ? current : undefined
      }
      const saved = decision()?.selected
      if (saved !== undefined) return saved
      while (live) {
        const index = await ask(prompt)
        if (!live) return index
        try {
          setSavingChoice(true)
          await decision()?.commit(index)
          setChoiceError(null)
          return index
        } catch (error) { console.warn('Scene choice:', error); setChoiceError('Could not save your choice. Try again.') }
        finally { if (live) setSavingChoice(false) }
      }
      return 0
    }
    const ui: SceneUi = {
      beforeStep: (step) => {
        if (live) sceneBeat.current = step
        if (live && (dateCues.current?.some(cue => cue.step === step) || presentation?.dateTracking && !dateCues.current)) setDateBeat(step)
        const cue = cuts.get(step)
        if (live && cue) setSplash(backdropFrame(cue))
        // A fast-forwarded line can still be the question the player is about to answer.
        if (!skipping.current) return
        if (step.kind === 'line' || step.kind === 'thought') lastLine = { ...step, kind: 'line', style: step.kind }
        if (step.kind === 'narrate') lastLine = { kind: 'line', speaker: null, text: step.text, style: 'narrate' }
        if (step.kind === 'slot') {
          const line = slotLine(step, squad)
          lastLine = { ...line, kind: 'line', style: line.speaker === null ? 'narrate' : 'line' }
        }
      },
      afterStep: step => {
        if (!live) return
        onStepComplete?.(step)
        const line = lastLine
        const advance = line && (resume || replay || !skipping.current) ? () => ask(line).then(() => {}) : undefined
        return playClosingBackdrop(closings.get(step), setSplash, advance)
      },
      line: async (speaker, text, style) => {
        // React's development double-mount starts a second run; only the live one writes the Log.
        if (!live) return new Promise<void>(() => {})
        const line = { kind: 'line' as const, speaker, text, style }
        setLog(rows => [...rows, line])
        lastLine = line
        await ask(line)
      },
      emote: async (actor, emote) => {
        if (live && presentation) setExpressions((old) => ({ ...old, [actor]: emote }))
        if (!restoring() && !skipping.current) await new Promise((r) => setTimeout(r, 300))
      },
      illustration: (asset) => { if (live) setIllustration(asset) },
      wait: async (ms) => { if (!restoring() && !skipping.current) await new Promise((r) => setTimeout(r, Math.min(ms, 2000))) },
      choose: (options) => choose('choice', { kind: 'choice', options }),
      call: (call) => ask({ kind: 'call', call }),
      battle: async (mission) => { await ask({ kind: 'battle', mission }); await onBattle(mission) },
      effect: (step) => { if (live) onEffect(step) },
      captain: async options => {
        if (captain.romance !== 'friends' || !friendsOnlyFlag) return ask({ kind: 'captain', options })
        const available = options.flatMap((option, index) => option.then.some(step =>
          step.kind === 'flag' && step.set && step.flag === friendsOnlyFlag) ? [] : [{ option, index }])
        if (!available.length) return ask({ kind: 'captain', options })
        if (available.length === 1) return available[0]!.index
        return available[await ask({ kind: 'captain', options: available.map(row => row.option) })]!.index
      },
      path: async () => ((await choose('path', { kind: 'path' })) === 1 ? 'heart' : 'trust') as BondPath,
      bond: (e) => { if (live) onBond?.(e) },
    }
    void playScene(scene, ui, { pack, squad, skipping: () => !resume && !replay && skipping.current, stopSkipping: () => { skipping.current = false }, romance: captain.romance }).then(() => { if (live) onDone() })
    return () => { live = false }
    // One run a scene.
  }, [scene.id])

  const skip = () => {
    if (replay || prompt?.kind !== 'line') return
    skipping.current = true
    advance()
  }
  const speaker = prompt?.kind === 'line' ? prompt.speaker
    : prompt && (prompt.kind === 'choice' || prompt.kind === 'captain' || prompt.kind === 'path') ? said?.speaker ?? null : null
  const image = illustration && presentation?.illustrations?.[illustration]
  const dialogue = presentation?.dialogue
  const portraitSpeaker = speaker !== null && (!portraitSpeakers || portraitSpeakers.has(speaker)) ? speaker : null
  const expression = portraitSpeaker === null ? undefined : expressions[portraitSpeaker]
  const choices = useMemo<readonly DialoguePortraitChoice[]>(() => dialogue && portraitSpeaker !== null ? dialogue.choose(portraitSpeaker, expression ?? 'neutral') : [],
    [dialogue, portraitSpeaker, expression])
  const currentIndex = sceneBeat.current ? scene.steps.indexOf(sceneBeat.current) : -1
  const following = currentIndex >= 0 ? scene.steps[currentIndex + 1] : undefined
  const preload = dialogue && following?.kind === 'line' && following.speaker !== null && (!portraitSpeakers || portraitSpeakers.has(following.speaker))
    ? dialogue.choose(following.speaker, expressions[following.speaker] ?? 'neutral')[0]?.frame : undefined
  const portrait = portraitSpeaker === null || !presentation ? null : selectScenePortrait(presentation.portraits, portraitSpeaker, dialogue ? undefined : expression)
  const composition = presentation?.composition
  const showPortrait = splash && !image ? splash.portraits !== 'hide' : composition ? composition.portraits === 'show' : !image
  const place = scenePlaceName(splash?.location ?? presentation?.location ?? scene.place)
  const speakerLabel = speakerName(speaker)
  return (
    <div data-scene={scene.id} className="absolute inset-0 select-none bg-gradient-to-b from-[#141827] via-[#0e1222] to-[#05060c] text-[#e8ebf5]">
      {image ? <img alt="" src={image} className="absolute inset-0 size-full object-cover" data-scene-illustration />
        : dateFrame ? <img key={dateFrame} src={dateFrame} alt="" className="absolute inset-0 size-full object-contain" data-date-cue />
        : splash?.url ? <img key={splash.url} alt="" src={splash.url} className="absolute inset-0 size-full object-contain" data-scene-timed-splash
          onError={() => setSplash(current => current === splash ? undefined : current)} />
        : presentation?.backdrop && <img alt="" src={presentation.backdrop} className="absolute inset-0 size-full object-cover opacity-70" data-scene-backdrop />}
      {!image && !dateFrame && !splash?.url && composition && <svg aria-hidden className="pointer-events-none absolute inset-0 size-full" viewBox={`0 0 ${composition.width} ${composition.height}`}
        preserveAspectRatio="xMidYMid meet" data-scene-composition>
        {composition.layers.map((layer) => <CompositionLayer key={layer.url + ':' + layer.asset} layer={layer} />)}
      </svg>}
      <div className="scene-interface" inert={showLog}>
        <header className="scene-header">
          <div className="scene-heading">
            {heading?.chapter && <p data-scene-chapter>{heading.chapter}</p>}
            <h1 data-scene-title>{heading?.title ?? 'Dialogue'}</h1>
            {place && place !== heading?.title && <p data-scene-location>{place}</p>}
          </div>
          <div className="scene-toolbar" role="group" aria-label="Dialogue controls">
            {onExit && <button type="button" onClick={onExit}>{exitLabel ?? 'Leave tonight'}</button>}
            <button type="button" aria-pressed={auto} onClick={() => setAuto(value => !value)}>Auto</button>
            <button type="button" disabled={!!replay || prompt?.kind !== 'line'} onClick={skip}>Skip</button>
            <button ref={logButton} type="button" onClick={() => setShowLog(true)}>Log</button>
          </div>
        </header>
        <div className="scene-stage">
          {showPortrait && portraitSpeaker !== null && <div className="scene-portrait">
            {dialogue ? <FullFramePortrait identity={JSON.stringify([dialogue.identity, scene.id, portraitSpeaker, expression])}
              label={speakerLabel} choices={choices} read={readNativeDialogueFrame} preload={preload}
              className="scene-full-frame" fallback={portrait ? <ScenePortrait image={portrait.image} /> : <Bust name={speakerLabel} speaker={portraitSpeaker} />} />
              : portrait ? <ScenePortrait key={portrait.image.url} image={portrait.image} face={portrait.face} />
              : typeof portraitSpeaker === 'number' && !presentation ? <LookPortrait outfit={portraitSpeaker} name={speakerLabel}
                look={lookFor(lookContext ?? placeLookContext(scene.place), scene.look)} mode="bust" className="h-40 w-32"
                fallback={<Bust name={speakerLabel} speaker={portraitSpeaker} />} /> : <Bust name={speakerLabel} speaker={portraitSpeaker} />}
          </div>}
          {prompt?.kind === 'line' && <section className="scene-prompt scene-line" data-line aria-label="Current dialogue">
            <div className="scene-line-reading" aria-live="polite" aria-atomic="true"
              onClick={() => { if (!window.getSelection()?.toString()) advance() }}>
              <div className="scene-speaker" data-speaker style={speaker === null ? undefined : { color: hueOf(speaker) }}>
                {speakerLabel}{prompt.style === 'thought' && <span>Thought</span>}
              </div>
              <p className={prompt.style === 'thought' ? 'italic' : undefined}>{fill(prompt.text)}</p>
            </div>
            <button type="button" className="scene-primary" onClick={() => advance()}>Continue</button>
          </section>}
          {prompt?.kind === 'choice' && <section data-choice className="scene-prompt scene-decisions" aria-label="Story choice">
            {saidLine}
            <h2>{replay ? 'Recorded response' : 'Choose a response'}</h2>
            {choiceError && <p role="alert">{choiceError}</p>}
            <div className="scene-options">{prompt.options.map((option, index) =>
              <button key={index} type="button" disabled={savingChoice || (replay !== undefined && index !== recordedChoice)} onClick={() => advance(index)}>
                {fill(option.text)}{option.lead && <span className="scene-choice-tag">Lead</span>}
              </button>)}</div>
          </section>}
          {prompt?.kind === 'call' && <section data-call className="scene-prompt scene-decisions" aria-label="Crew call">
            <h2>{fill(prompt.call.question)}</h2>
            {prompt.call.voters.map(voter => <div key={voter.outfit} className="scene-previous">
              <strong>{speakerName(voter.outfit)}</strong><p>{fill(voter.argument)}</p>
            </div>)}
            <div className="scene-options">{prompt.call.branches.map((branch, index) =>
              <button key={branch.id} type="button" disabled={replay !== undefined && index !== recordedChoice} onClick={() => advance(index)}>{fill(branch.text)}</button>)}</div>
          </section>}
          {prompt?.kind === 'battle' && <section data-battle-step className="scene-prompt scene-operation" aria-label="Next operation">
            <div><p>Next operation</p><h2>{battleTitle?.(prompt.mission) ?? 'Prepare for battle'}</h2></div>
            <button type="button" className="scene-primary" onClick={() => advance()}>Deploy</button>
          </section>}
          {prompt?.kind === 'captain' && <section data-captain className="scene-prompt scene-decisions" aria-label="Captain’s response">
            {saidLine}
            <h2>{replay ? 'Recorded response' : captain.name + '’s response'}</h2>
            <div className="scene-options">{prompt.options.map((option, index) =>
              <button key={index} type="button" data-tone={option.tone} disabled={replay !== undefined && index !== recordedChoice} onClick={() => advance(index)}>
                <span className="scene-choice-tag">{TONE[option.tone].mark} {TONE[option.tone].name}</span> {fill(option.text)}
              </button>)}</div>
          </section>}
          {prompt?.kind === 'path' && <section data-path className="scene-prompt scene-decisions" aria-label="Relationship choice">
            {saidLine}
            <h2>What do you answer?</h2>
            <div className="scene-options scene-paths">
              <button type="button" disabled={savingChoice || (replay !== undefined && recordedChoice !== 0)} data-choose="trust" onClick={() => advance(0)}>
                Trust<span>Choose friendship</span>
              </button>
              <button type="button" disabled={savingChoice || (replay !== undefined && recordedChoice !== 1)} data-choose="heart" onClick={() => advance(1)}>
                Heart<span>Choose romance</span>
              </button>
            </div>
            <p>{pathFooter ?? 'Both are equal in battle, and a later scene can change it.'}</p>
            {choiceError && <p role="alert">{choiceError}</p>}
          </section>}
        </div>
      </div>
      {showLog && <div className="scene-log-shade">
        <section data-log className="scene-log" role="dialog" aria-modal="true" aria-label="Dialogue log"
          onKeyDown={event => { if (event.key === 'Escape') dismissLog() }}>
          <header><div><h2>Dialogue log</h2>{heading && <p>{heading.title}</p>}</div>
            <button ref={closeLog} type="button" onClick={dismissLog}>Close log</button>
          </header>
          <ol className="scene-log-lines" tabIndex={0} aria-label="Lines heard in this scene">
            {log.map((line, i) => <li key={i}><strong>{speakerName(line.speaker)}{line.style === 'thought' && ' · Thought'}</strong><p>{fill(line.text)}</p></li>)}
          </ol>
          {!log.length && <p className="scene-log-empty">Dialogue will appear here as you read.</p>}
        </section>
      </div>}
    </div>
  )
}
