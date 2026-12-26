// A story scene's `battle` step: `{ battle: 'last-lift' }`, with the Heroine whose scene it is in the first seat.
import type { Report } from '@cyber/rules-battle'
import { useEffect, useMemo } from 'react'
import { Battle } from './Battle'
import { fightSounds } from './sound'

export default function StoryBattle({ encounter, heroine, onDone }: { encounter: string; heroine?: string; onDone: (report: Report) => void }) {
  const sounds = useMemo(() => fightSounds(), []), who = useMemo((): Record<string, string> => (heroine ? { her: heroine } : {}), [heroine])
  useEffect(() => () => sounds.close(), [sounds])
  return <Battle encounter={encounter} who={who} sounds={sounds} onDone={onDone} />
}
