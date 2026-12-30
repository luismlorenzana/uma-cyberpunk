import { Picture } from '@luismlorenzana/uma-engine/react'

/** A battle can open while a date is still in the save. Ask for the combat look explicitly. */
export function combatPortrait(subject: string) {
  return <Picture slot={{ kind: 'portrait', subject, look: 'combat', mood: 'determined' }} />
}
