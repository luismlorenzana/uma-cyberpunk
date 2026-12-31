// How she fights, a tab on her page (docs/rpg/definition.md §9; uma-platform's pillars, U1): her sheet from the pack, as the fight reads
// it once it's checked: her role and what her unit does, her five stats, her habit, her signature, and the rank she's reached in her own
// job. A party whose sheets the check took out shows what she fights on instead, her seat's own.
import { ranksFor, STATS, type RpgState, type Sheet, type Stat } from '@cyber/rules/battle'
import { useGame } from '@luismlorenzana/uma-engine/react'
import { useEffect, useState } from 'react'
import { sheetsFor } from './going'
import { HABIT, PART, SHAPE, SIGN, TWIST } from './words'

/** Each stat, and what it does for her (§9). */
export const STAT_SAYS: Readonly<Record<Stat, { name: string; does: string }>> = {
  speed: { name: 'Speed', does: 'How soon her turn comes round' },
  stamina: { name: 'Stamina', does: 'How much every part can take' },
  power: { name: 'Power', does: 'How much she can carry' },
  guts: { name: 'Guts', does: 'What she takes when she Covers' },
  wit: { name: 'Wit', does: 'How far her hacks reach' },
}

export default function HowSheFights({ heroine }: { heroine: string }) {
  const { library, person, state } = useGame(), [sheet, setSheet] = useState<Sheet | null>()
  useEffect(() => { let live = true; void sheetsFor(library, [heroine], person).then((all) => { if (live) setSheet(all[heroine] ?? null) }, () => { if (live) setSheet(null) }); return () => { live = false } }, [library, heroine]) // eslint-disable-line react-hooks/exhaustive-deps -- once a page
  if (sheet === undefined) return <div className="ue-wait" role="status"><i /></div>
  return <section className="cp-fights" data-sheet={sheet ? 'hers' : 'seat'} aria-label="How she fights">
    <h2>How she fights</h2>
    {sheet ? <SheetOf sheet={sheet} rank={ranksFor(state<RpgState>('rpg')?.crew, heroine)[sheet.role]} /> : <p>She fights in her seat’s own rig until her sheet is ready.</p>}
  </section>
}

/** Her sheet, in the fight's own words. */
export function SheetOf({ sheet, rank }: { sheet: Sheet; rank?: number | undefined }) {
  const role = PART[sheet.role]
  return <>
    <p data-role><b>{role?.name ?? sheet.role}</b>{rank ? ` · Rank ${rank}` : ''}<small>{role?.does}</small></p>
    <ul className="cp-stats">{STATS.map((s) => <li key={s} data-stat={s}><b>{STAT_SAYS[s].name} {sheet.stats[s]}</b><small>{STAT_SAYS[s].does}</small></li>)}</ul>
    <p data-habit><b>{HABIT[sheet.habit]}</b><small>Her habit</small></p>
    <p data-signature><b>{SIGN[sheet.signature.shape]}</b><small>{SHAPE[sheet.signature.shape]} · {TWIST[sheet.signature.twist]}</small></p>
  </>
}
