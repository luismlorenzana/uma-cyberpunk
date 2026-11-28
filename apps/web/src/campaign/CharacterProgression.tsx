import { CAMPAIGN_ARMOR_LEVELS, CAMPAIGN_LEVEL_CAP, CAMPAIGN_XP_THRESHOLDS, campaignArmor, campaignLevel,
  SUBCLASS_NAME, type Save, type Speaker } from '@cyber/domain'
import { BattleHelp } from '../battle/BattleHelp'
import { campaignActorXp, campaignArmorForXp } from './progression'
import { campaignLaserTraining } from './training'

import './character-equipment.css'

const laserRanks = ['Standard fire', 'Thermal', 'Impact', 'Rifle damage', 'Area', 'Laser-only kit',
  'Training', 'Rifle damage', 'Rifle accuracy', 'Mastery cap'] as const
const laserBenefits = [
  'Standard rifle fire.', 'Thermal fire ignites the target tile on a hit.', 'Impact fire drains 1 Charge on a hit. Rifle base accuracy also rises by 3 points.',
  'The rifle gains 1 damage per pulse.', 'Area fire can hit a cluster of enemies.', 'The first expedition replaces the subclass with the Laser-only kit.',
  'Ground clears bring the rifle closer to its Rank 8 damage upgrade.', 'The rifle gains 1 damage per pulse.',
  'Rifle base accuracy rises by 2 points.', 'Laser mastery reaches its cap.',
] as const

function xpAt(level: number, curve?: 1) {
  return curve ? CAMPAIGN_XP_THRESHOLDS[level - 1]! : (level - 1) * 100
}

function armorBonus(level: number, curve?: 1) {
  if (!curve) return [5, 10, 15].includes(level) ? '+1 Core HP' : undefined
  const previous = campaignArmor(level - 1), current = campaignArmor(level)
  if (current.core > previous.core) return '+1 Core HP'
  if (current.arms > previous.arms) return '+1 HP per arm'
  if (current.legs > previous.legs) return '+1 Legs HP'
}

export function CharacterProgression({ save, actor, assigned }: { save: Save; actor: Speaker; assigned: boolean }) {
  const xp = campaignActorXp(save, actor)
  const curve = save.campaignCurve
  const level = xp === undefined ? 0 : campaignLevel(xp, curve)
  const armor = campaignArmorForXp(xp ?? 0, curve)
  const capped = level === CAMPAIGN_LEVEL_CAP
  const next = level + 1
  const nextXp = xp !== undefined && !capped ? xpAt(next, curve) - xp : undefined
  const nextBonus = nextXp === undefined ? undefined : armorBonus(next, curve)
  const milestones = curve ? CAMPAIGN_ARMOR_LEVELS.filter(value => value > 1) : [5, 10, 15]
  const nextArmor = milestones.find(value => value > level)
  const catchUp = assigned && typeof actor === 'string' && level < 6
  const laser = typeof actor === 'number' ? campaignLaserTraining(save, actor) : undefined
  const nextRank = laser && laser.rank < 10 ? laser.rank + 1 : undefined

  return <div className="equipment-pane">
    <div className="fit-grid progression-overview">
      <section aria-label="Level and experience" className="fit-card">
        <div className="fit-heading">
          <div><p className="fit-muted">Experience</p><h3>{xp === undefined ? 'Progression pending' : 'Level ' + level}</h3></div>
          <BattleHelp topic="xp" />
        </div>
        {xp !== undefined ? <>
          <p>{xp.toLocaleString()} total XP{capped && ' · Level cap reached'}</p>
          {nextXp !== undefined && <>
            <p className="fit-muted">{nextXp.toLocaleString()} XP to Level {next}</p>
            <progress aria-label="Experience to next level" value={xp - xpAt(level, curve)} max={xpAt(next, curve) - xpAt(level, curve)}
              className="progression-meter" />
          </>}
        </> : <p>{catchUp ? 'Training begins on the first expedition.' : typeof actor === 'number'
          ? 'Recruit this Uma to start earning XP.' : 'XP begins with a combat assignment.'}</p>}
      </section>

      <section aria-label="Next level" className="fit-card fit-preview">
        <p className="fit-muted">{nextXp === undefined ? 'Level rewards' : 'Next level'}</p>
        <h3>{nextXp !== undefined ? 'Level ' + next : capped ? 'Maximum level' : catchUp ? 'Starts at Level 6' : typeof actor === 'number' ? 'Starts at Level 1' : 'Awaiting assignment'}</h3>
        {nextBonus && <p className="progression-reward">{nextBonus}</p>}
        {nextXp !== undefined && !nextBonus && <p>{nextArmor ? 'Next armor upgrade at Level ' + nextArmor : 'All armor upgrades earned.'}</p>}
        {catchUp && <p>First expedition launch raises this character to at least Level 6.</p>}
        {!catchUp && xp === undefined && typeof actor === 'number' && <p>First armor upgrade at Level {nextArmor}.</p>}
      </section>
    </div>

    <section aria-label="Armor milestones" className="fit-card">
      <div className="fit-heading"><div><h3>Armor milestones</h3>
        <p className="fit-muted">Earned · +{armor.core} Core · +{armor.arms} per arm · +{armor.legs} Legs</p></div>
        <BattleHelp topic="armor" />
      </div>
      {nextArmor !== undefined && nextArmor !== next && xp !== undefined && <p className="progression-reward">
        Lv {nextArmor} · {armorBonus(nextArmor, curve)} · {(xpAt(nextArmor, curve) - xp).toLocaleString()} XP away
      </p>}
      <details>
        <summary>All armor levels</summary>
        <ol className="progression-track">
          {milestones.map(at => <li key={at} aria-current={nextArmor === at ? 'step' : undefined} data-earned={at <= level}>
            <strong>Lv {at}{nextArmor === at && ' · Next'}</strong><span>{armorBonus(at, curve)}</span>
          </li>)}
        </ol>
      </details>
    </section>

    {laser && <section aria-label="Laser rank track" className="fit-card">
      <div className="fit-heading">
        <div><h3>Laser mastery</h3>
          <p className="fit-muted">{xp === undefined ? 'Starts at Rank 1 on recruitment'
            : 'Rank ' + laser.rank + '/10 · ' + (laser.focused ? 'Laser-only' : laser.subclass ? SUBCLASS_NAME[laser.subclass] + ' subclass' : 'No subclass')}</p></div>
        <BattleHelp topic="laser" />
      </div>
      {xp !== undefined && nextRank !== undefined && <>
        <p className="progression-reward">Rank {nextRank} · {laserRanks[nextRank - 1]}</p>
        <p>{laserBenefits[nextRank - 1]}{nextRank === 5 && ' A first ground victory earns the next rank.'}</p>
        {nextRank !== 6 && nextRank !== 5 && <p className="fit-muted">Earn ranks with first ground victories.</p>}
      </>}
      <details>
        <summary>All Laser ranks</summary>
        <ol className="progression-track" aria-label="Laser ranks">
          {laserRanks.map((label, index) => <li key={index} aria-current={xp !== undefined && laser.rank === index + 1 ? 'step' : undefined}
            data-earned={xp !== undefined && laser.rank >= index + 1}>
            <strong>Rank {index + 1}</strong><span>{label}</span>
          </li>)}
        </ol>
      </details>
    </section>}
  </div>
}
