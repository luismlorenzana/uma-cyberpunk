import type { Step } from '@cyber/domain'

export interface SceneBackdropCue {
  step: Step
  timing?: 'after'
  url?: string
  native?: true
  location?: string
  portraits?: 'show' | 'hide'
}

export function backdropFrame(cue: SceneBackdropCue) {
  return cue.url || cue.native ? cue : undefined
}

/** A closing frame advances the recorded dialogue cursor even when its image has retired. */
export function playClosingBackdrop(cue: SceneBackdropCue | undefined, show: (frame?: SceneBackdropCue) => void,
  advance?: () => Promise<void>) {
  if (!cue) return
  const frame = backdropFrame(cue)
  if (!frame) { show(undefined); return }
  if (!advance) return
  show(frame)
  return advance()
}
