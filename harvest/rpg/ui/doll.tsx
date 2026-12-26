// One picture of a rig, everywhere (§15): four blocks for Core, arms and Legs, seen as she faces you. A forecast draws the
// harm on it, so nobody reads a list of numbers.
import { setupOf, type Mission, type Part, type PartChange } from '@cyber/rules/battle'
import { partName } from '../words'

const BOX: Record<Part, readonly [x: number, y: number, w: number, h: number]> = { core: [33, 4, 54, 44], right: [2, 8, 28, 52], left: [90, 8, 28, 52], legs: [37, 51, 46, 42] }

export function Doll({ mission, id, hp, changes = [], aim, onAim, small, worn }: {
  mission: Mission; id: string; hp: Readonly<Record<Part, number>>; changes?: readonly PartChange[]
  /** The parts she could aim at from here; the rest are out of sight. */
  aim?: readonly Part[]; onAim?: (part: Part) => void; small?: boolean
  /** The arm that's just gone on. */
  worn?: Part | undefined
}) {
  const max = setupOf(mission, id).hp
  return <svg className="rg-doll" viewBox="0 0 120 96" data-small={small || undefined} role={small ? 'presentation' : 'group'} aria-label={small ? undefined : 'Her rig'}>
    {(Object.keys(BOX) as Part[]).map((part) => {
      const [x, y, w, h] = BOX[part], change = changes.find((c) => c.part === part), now = change?.now ?? hp[part], was = hp[part]
      const full = Math.max(0, (h - 4) * (was / max[part])), left = Math.max(0, (h - 4) * (now / max[part])), gone = was <= 0
      const can = !!aim?.includes(part), label = partName(mission, id, part)
      return <g key={part} data-worn={worn === part || undefined} data-gone={gone || undefined} data-hit={!!change || undefined} data-breaks={(change && now <= 0) || undefined} data-dim={(aim && !can && !change) || undefined}
        {...(can && onAim && !gone ? { role: 'button', tabIndex: 0, 'aria-label': `Aim at the ${label}`, onClick: () => onAim(part), onKeyDown: (e: { key: string }) => { if (e.key === 'Enter') onAim(part) } } : {})}>
        <rect className="rg-doll-box" x={x} y={y} width={w} height={h} rx="5" />
        {!gone && <rect className="rg-doll-hp" x={x + 2} y={y + h - 2 - left} width={w - 4} height={left} rx="3" />}
        {!gone && change && <rect className="rg-doll-loss" x={x + 2} y={y + h - 2 - full} width={w - 4} height={full - left} rx="3" />}
        {!small && !gone && <text x={x + w / 2} y={y + h / 2 + 5}>{change ? now : was}</text>}
        {gone && <path className="rg-doll-gone" d={`M${x + 6} ${y + 8}L${x + w - 6} ${y + h - 8}M${x + w - 6} ${y + 8}L${x + 6} ${y + h - 8}`} />}
      </g>
    })}
  </svg>
}
