// One picture of a rig, everywhere (§15): four blocks for Core, arms and Legs, seen as she faces you. A forecast draws the
// harm on it, so nobody reads a list of numbers.
import { setupOf, type Mission, type Part, type PartChange } from '@cyber/rules/battle'
import { partName } from '../words'

type Box = readonly [x: number, y: number, w: number, h: number]
/** Over her head and on her card, she's drawn in her own proportions. */
const SMALL: Record<Part, Box> = { core: [33, 4, 54, 44], right: [2, 8, 28, 52], left: [90, 8, 28, 52], legs: [37, 51, 46, 42] }
/** In a forecast every part is something to press, so each of them is a thumb wide. */
const LARGE: Record<Part, Box> = { core: [48, 0, 48, 47], right: [0, 4, 46, 60], left: [98, 4, 46, 60], legs: [48, 49, 48, 47] }

export function Doll({ mission, id, hp, changes = [], aim, onAim, small, worn }: {
  mission: Mission; id: string; hp: Readonly<Record<Part, number>>; changes?: readonly PartChange[]
  /** The parts she could aim at from here; the rest are out of sight. */
  aim?: readonly Part[]; onAim?: (part: Part) => void; small?: boolean
  /** The part that's picked, or that's just gone on. */
  worn?: Part | undefined
}) {
  const max = setupOf(mission, id).hp, BOX = small ? SMALL : LARGE
  return <svg className="rg-doll" viewBox={small ? '0 0 120 96' : '0 0 144 96'} data-small={small || undefined} role={small ? 'presentation' : 'group'} aria-label={small ? undefined : 'Her rig'}>
    {(Object.keys(BOX) as Part[]).filter((part) => max[part] > 0).map((part) => {
      const [x, y, w, h] = BOX[part], change = changes.find((c) => c.part === part), now = change?.now ?? hp[part], was = hp[part]
      const full = Math.max(0, (h - 4) * Math.min(1, was / max[part])), left = Math.max(0, (h - 4) * Math.min(1, now / max[part])), gone = was <= 0
      const can = !!aim?.includes(part), label = partName(mission, id, part)
      return <g key={part} data-worn={worn === part || undefined} data-gone={gone || undefined} data-hit={!!change || undefined} data-breaks={(change && now <= 0) || undefined} data-dim={(aim && !can && !change) || undefined}
        {...(can && onAim && !gone ? { role: 'button', tabIndex: 0, 'aria-label': `Aim at the ${label}`, onClick: () => onAim(part), onKeyDown: (e: { key: string }) => { if (e.key === 'Enter') onAim(part) } } : {})}>
        <rect className="rg-doll-box" x={x + 0.8} y={y + 0.8} width={w - 1.6} height={h - 1.6} rx="5" />
        {!gone && <rect className="rg-doll-hp" x={x + 2} y={y + h - 2 - left} width={w - 4} height={left} rx="3" />}
        {!gone && change && <rect className="rg-doll-loss" x={x + 2} y={y + h - 2 - full} width={w - 4} height={Math.max(0, full - left)} rx="3" />}
        {!small && !gone && <text x={x + w / 2} y={y + h / 2 + 5}>{change ? now : was}</text>}
        {gone && <path className="rg-doll-gone" d={`M${x + 6} ${y + 8}L${x + w - 6} ${y + h - 8}M${x + w - 6} ${y + 8}L${x + 6} ${y + h - 8}`} />}
      </g>
    })}
  </svg>
}
