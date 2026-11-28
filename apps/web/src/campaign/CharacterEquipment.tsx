import { useState } from 'react'
import { MAX_PRESETS, PARTS_BY_ID, PRESET_NAME_MAX, SLOT_KIND, SLOT_NAME,
  type CampaignBook, type Rig, type RigStats, type Save } from '@cyber/domain'
import { BattleHelp } from '../battle/BattleHelp'
import { updateSave } from '../save/game'
import { nameOf } from '../story/runner'
import { armorFrom, characterBuild, characterFitBlock, characterRigProblem, equippedBy, fitCharacterRig,
  saveCharacterLoadout, wearCharacterLoadout, type CharacterBuildContext } from './character-build'
import { campaignControl, campaignPrimary } from './CampaignQuestRow'
import { salvageRecipes, salvageTitle } from './salvage'
import { CAMPAIGN_ARMOR_SLOTS, campaignRefitParts } from './training'
import { craftCampaignPart, workshopAt, workshopBlock } from './workshop'
import { questComplete } from './quests'
import { formationRoleName } from './player-labels'

import './character-equipment.css'

const disabled = ' disabled:cursor-default disabled:opacity-45'
const partName = (part: string | null) => part ? PARTS_BY_ID.get(part)?.name ?? 'Unknown part' : 'Empty'
const views = ['Armor', 'Role kit', 'Saved loadouts'] as const
type FitView = typeof views[number]
type ArmorSlot = typeof CAMPAIGN_ARMOR_SLOTS[number]

function StatComparison({ current, preview }: { current: RigStats; preview: RigStats }) {
  const rows = [
    ['Core HP', current.hp.core, preview.hp.core], ['Left arm HP', current.hp.leftArm, preview.hp.leftArm],
    ['Right arm HP', current.hp.rightArm, preview.hp.rightArm], ['Legs HP', current.hp.legs, preview.hp.legs],
    ['Move', current.move, preview.move], ['Load', current.load, preview.load],
    ['Capacity', current.capacity, preview.capacity], ['Guard', current.guard, preview.guard],
  ] as const
  const changes = rows.filter(([, before, after]) => before !== after)
  const row = ([label, before, after]: typeof rows[number]) => {
    const delta = after - before
    const unit = label === 'Guard' ? '%' : ''
    const positive = label === 'Load' ? delta < 0 : delta > 0
    return <tr key={label}>
      <th scope="row">{label}</th><td>{before}{unit}</td><td>{after}{unit}</td>
      <td data-change={delta === 0 ? 'same' : positive ? 'gain' : 'cost'}>
        {delta === 0 ? '—' : (delta > 0 ? '+' : '') + delta + unit}
      </td>
    </tr>
  }
  const table = (stats: ReadonlyArray<typeof rows[number]>, label: string) =>
    <table className="equipment-comparison" aria-label={label}>
      <thead><tr><th scope="col">Stat</th><th scope="col">Now</th><th scope="col">New</th><th scope="col">Change</th></tr></thead>
      <tbody>{stats.map(row)}</tbody>
    </table>
  return <>
    {changes.length ? table(changes, 'Equipment comparison') : <p className="fit-muted">Same HP, movement, load and guard as the current rig.</p>}
    {current.light !== preview.light && <p>{preview.light ? 'Enables' : 'Drops'} the light-load bonus of +1 Move.</p>}
    {changes.length < rows.length && <details>
      <summary>All combat stats</summary>
      {table(rows, 'Full equipment comparison')}
      <BattleHelp topic="capacity" />
    </details>}
  </>
}

function RoleKit({ build, role, context, save }: {
  build: NonNullable<ReturnType<typeof characterBuild>>; role: string; context: CharacterBuildContext; save: Save
}) {
  const { loadout, rig, stats } = build
  const personal = typeof context.actor === 'number'
  const refits = context.assignment && !personal ? campaignRefitParts(save) : []
  const mounts = [['Right hand', 'rightHand', loadout.rightHand], ['Left hand', 'leftHand', loadout.leftHand],
    ['Back unit', 'back', loadout.back.weapon]] as const
  return <div className="fit-grid">
    <section className="fit-card" aria-label="Issued weapons and utility">
      <h3>{role}</h3>
      <dl className="fit-kit">
        {mounts.map(([label, slot, item]) => {
          const line = stats.weapons.find(weapon => weapon.mount === label)
          const part = rig[slot] && PARTS_BY_ID.get(rig[slot])
          const twoHanded = slot === 'leftHand' && loadout.rightHand?.kind === 'weapon' && loadout.rightHand.twoHanded
          return <div key={slot}><dt>{label}</dt>
            <dd><strong>{twoHanded ? 'Used by the two-handed weapon' : partName(rig[slot])}</strong>
              {line && item?.kind === 'weapon' ? <p>{item.range[0] === item.range[1] ? item.range[0] : item.range.join('–')} tile range · {line.hit}% base hit · {line.hits} × {line.damage} damage
                {slot === 'back' && loadout.back.ammo !== undefined && ' · ' + loadout.back.ammo + ' shots'}</p>
                : part && <p>{part.note}</p>}
            </dd>
          </div>
        })}
      </dl>
      {personal && <p className="fit-muted">Subclass and alternate weapons are chosen in ground deployment.</p>}
    </section>
    <section className="fit-card" aria-label="Armor on this kit">
      <h3>Armor on this kit</h3>
      <dl className="fit-kit fit-armor-summary">
        {CAMPAIGN_ARMOR_SLOTS.map(slot => <div key={slot}><dt>{SLOT_NAME[slot]}</dt><dd>{partName(rig[slot])}</dd></div>)}
      </dl>
      {!!context.assignment && !personal && <details>
        <summary>Expedition armor refits</summary>
        <p className="fit-muted">Choose a crafted refit during expedition deployment.</p>
        {!refits.length && <p>No crafted refits on hand.</p>}
        {refits.map(({ slot, part }) => {
          const preview = build.compare({ ...build.equipped, [slot]: part })
          return <details key={part}>
            <summary>{partName(part)}</summary>
            <StatComparison current={stats} preview={preview} />
            {preview.problem && <p className="fit-warning">{preview.problem}</p>}
          </details>
        })}
      </details>}
    </section>
  </div>
}

export function CharacterEquipment({ book, save, context, build }: {
  book: CampaignBook; save: Save; context: CharacterBuildContext; build?: ReturnType<typeof characterBuild>
}) {
  const personal = typeof context.actor === 'number'
  const [view, setView] = useState<FitView>(personal ? 'Armor' : 'Role kit')
  const [slot, setSlot] = useState<ArmorSlot>('core')
  const [filter, setFilter] = useState<'owned' | 'all'>('all')
  const [choice, setChoice] = useState<string | null>()
  const [presetIndex, setPresetIndex] = useState(0)
  const [presetName, setPresetName] = useState('')
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  if (!build) return <section className="fit-card"><h3>Equipment</h3><p>This character has no assigned combat kit.</p></section>

  const { member, equipped, rig, stats, issued, compare } = build
  const workshop = workshopAt(save, book)
  const blocked = characterFitBlock(save, book, context.actor)
  const owned = save.campaignGear.parts
  const catalog = new Set([...book.workshop?.recipes.map(row => row.part) ?? [], ...salvageRecipes.map(row => row.part)])
  const choices = [...new Set([equipped[slot], rig[slot], issued[slot], ...[...PARTS_BY_ID.values()]
    .filter(entry => entry.slot === SLOT_KIND[slot] && (owned.includes(entry.id) || filter === 'all' && catalog.has(entry.id)))
    .map(entry => entry.id)])]
  const selected = choice !== undefined && choices.includes(choice) ? choice : equipped[slot]
  const presets = member?.presets ?? []
  const preset = presets[presetIndex]
  const armorView = view === 'Armor'
  const desired: Rig = armorView ? { ...equipped, [slot]: selected } : view === 'Saved loadouts' && preset ? armorFrom(equipped, preset.rig) : equipped
  const changed = CAMPAIGN_ARMOR_SLOTS.filter(key => equipped[key] !== desired[key])
  const fallback = CAMPAIGN_ARMOR_SLOTS.some(key => rig[key] !== equipped[key])
  const canSave = !!member && !member.expeditionOnly && !save.mission && presetIndex <= presets.length
  const fitIssue = changed.length ? characterRigProblem(save, book, context, desired) : undefined
  const candidate = armorView ? partAvailability(selected) : undefined
  const recipe = candidate?.craft
  const preview = changed.length ? compare(desired) : stats
  const role = personal ? 'Uma role kit' : context.assignment ? formationRoleName[context.assignment.role] + ' expedition kit' : 'Issued role kit'

  function run(change: (current: Save) => Save, success: string) {
    setBusy(true)
    let applied = false
    void updateSave(current => {
      const next = change(current)
      applied = next !== current
      return next
    }).then(() => setFeedback(applied ? success : 'Availability changed. Check the fit and try again.'))
      .catch(() => setFeedback('The change could not be saved.')).finally(() => setBusy(false))
  }

  function partAvailability(id: string | null): { status: string; detail?: string; craft?: { part: string; alloy: number } } {
    if (id === rig[slot]) return { status: 'Equipped' }
    if (id === issued[slot]) return { status: 'Issued' }
    if (id === null) return { status: 'Unavailable' }
    if (id === equipped[slot]) return { status: 'Saved fit', detail: 'The issued rig is in use.' }
    const holder = equippedBy(save, context.actor, id)
    if (holder !== undefined) return { status: 'In use', detail: 'Fitted to ' + nameOf(book.story, holder) + '.' }
    if (owned.includes(id)) return { status: 'Owned' }
    const available = workshop?.recipes.find(row => row.part === id)
    if (available) {
      const missing = Math.max(0, available.alloy - save.campaignGear.alloy)
      return { status: missing ? 'Need ' + missing + ' Alloy' : 'Ready to craft', craft: available }
    }
    const salvage = salvageRecipes.find(row => row.part === id)
    if (salvage && !save.salvage?.clears[salvage.contract]) {
      return { status: 'Recipe locked', detail: 'Clear the salvage contract “' + salvageTitle(salvage.contract) + '”.' }
    }
    const recipeBook = book.workshop
    if (recipeBook?.recipes.some(row => row.part === id)) {
      const unlock = book.quests.find(row => row.id === recipeBook.after)
      if (unlock && !questComplete(save, unlock, book)) return { status: 'Recipe locked', detail: 'Complete “' + unlock.title + '”.' }
      const location = book.supply?.ports.find(row => row.id === recipeBook.port)?.name
      if (location) return { status: 'Workshop recipe', detail: 'Use the Workshop at ' + location + '.' }
    }
    return { status: 'Workshop recipe', detail: workshopBlock(save, book).reason }
  }

  return <div className="equipment-pane" aria-busy={busy}>
    <div className="fit-toolbar">
      {personal && <div className="fit-switcher" role="group" aria-label="Equipment views">
        {views.map(key => <button type="button" key={key} aria-pressed={view === key}
          className={campaignControl} onClick={() => { setView(key); setFeedback('') }}>{key}</button>)}
      </div>}
      <dl className="fit-readings" aria-label="Current rig">
        <div><dt>Load</dt><dd>{stats.load}/{stats.capacity}</dd></div>
        <div><dt>Move</dt><dd>{stats.move}</dd></div>
        <div><dt>Core HP</dt><dd>{stats.hp.core}</dd></div>
      </dl>
    </div>

    {blocked && view !== 'Role kit' && <p className="fit-notice">{blocked}</p>}
    {fallback && <p className="fit-notice">The saved armor is over Capacity. Current stats show the issued rig.</p>}
    {view === 'Role kit' ? <RoleKit build={build} role={role} context={context} save={save} /> : <div className="fit-grid">
      {armorView ? <section className="fit-card" aria-label="Armor parts">
        <div className="fit-slot-controls">
          <label>Slot
            <select className="fit-select" aria-label="Armor slot" value={slot} onChange={event => {
              const next = CAMPAIGN_ARMOR_SLOTS.find(key => key === event.currentTarget.value)
              if (!next) return
              setSlot(next); setChoice(undefined); setFeedback('')
            }}>
              {CAMPAIGN_ARMOR_SLOTS.map(key => <option key={key} value={key}>{SLOT_NAME[key]}</option>)}
            </select>
          </label>
          <label>Show
            <select aria-label="Filter parts" value={filter} className="fit-select"
              onChange={event => { setFilter(event.currentTarget.value === 'all' ? 'all' : 'owned'); setChoice(undefined); setFeedback('') }}>
              <option value="all">All parts</option><option value="owned">Equipped &amp; owned</option>
            </select>
          </label>
        </div>
        <div className="fit-options" role="group" aria-label={SLOT_NAME[slot] + ' parts'}>
          {choices.map(id => {
            const availability = partAvailability(id)
            return <button key={id ?? 'empty'} type="button" aria-pressed={selected === id} className="fit-option"
              onClick={() => { setChoice(id); setFeedback('') }}>
              <strong>{partName(id)}</strong><span>{availability.status}</span>
            </button>
          })}
        </div>
      </section> : <section aria-label="Saved loadouts" className="fit-card">
        <h3>Saved armor loadouts</h3>
        <div className="fit-options">
          {Array.from({ length: MAX_PRESETS }, (_, index) => <button key={index} type="button" aria-pressed={presetIndex === index}
            className="fit-option" onClick={() => { setPresetIndex(index); setPresetName(presets[index]?.name ?? ''); setFeedback('') }}>
            <strong>{presets[index]?.name ?? 'Empty slot'}</strong><span>Loadout {index + 1}</span>
          </button>)}
        </div>
        <p className="fit-muted">Saved loadouts keep armor. Weapons follow the active role.</p>
        {canSave ? <div className="fit-options">
          <input aria-label="Loadout name" placeholder={preset?.name ?? 'Loadout ' + (presetIndex + 1)} maxLength={PRESET_NAME_MAX}
            value={presetName} onChange={event => setPresetName(event.currentTarget.value)} className="campaign-field" />
          <button type="button" disabled={busy || fallback} className={campaignControl + disabled}
            onClick={() => run(current => saveCharacterLoadout(current, context, presetIndex, presetName || preset?.name || ''), 'Loadout saved.')}>
            {preset ? 'Replace with equipped' : 'Save equipped'}</button>
        </div> : <p className="fit-muted">{!member ? 'Recruit this Uma to save loadouts.' : save.mission ? 'Finish the sortie to save a loadout.' : 'Fill earlier loadout slots first.'}</p>}
      </section>}

      {(armorView || preset) && <section aria-label="Fit preview" className="fit-card fit-preview">
        <div className="fit-heading">
          <div><p className="fit-muted">{armorView ? SLOT_NAME[slot] : 'Saved loadout'}</p><h3>{armorView ? partName(selected) : preset?.name}</h3></div>
          {candidate && <span className="fit-status">{candidate.status}</span>}
        </div>
        {armorView && selected && <p>{PARTS_BY_ID.get(selected)?.note}</p>}
        {armorView && changed.length > 0 && <p className="fit-muted">Current · {partName(rig[slot])}</p>}
        {!armorView && changed.length > 0 && <ul className="fit-preset-changes">
          {changed.map(key => <li key={key}>{SLOT_NAME[key]} · {partName(rig[key])} → {partName(desired[key])}</li>)}
        </ul>}
        <StatComparison current={stats} preview={preview} />
        {candidate?.detail && <p className="fit-muted">{candidate.detail}</p>}
        {fitIssue && !candidate?.detail && !recipe && fitIssue !== blocked && fitIssue !== preview.problem && <p className="fit-warning">{fitIssue}</p>}
        {preview.problem && <p className="fit-warning">{preview.problem}</p>}
        {recipe && <p className="fit-muted">Hangar Alloy · {save.campaignGear.alloy} on hand</p>}
        {changed.length > 0 && <div className="fit-actions">
          {recipe ? <button type="button" className={campaignControl + disabled} disabled={busy || save.campaignGear.alloy < recipe.alloy}
            onClick={() => run(current => craftCampaignPart(current, book, recipe.part), 'Part crafted.')}>Craft · {recipe.alloy} Alloy</button>
            : <button type="button" className={campaignPrimary + disabled} disabled={busy || !!fitIssue}
              onClick={() => run(current => {
                if (!armorView) return wearCharacterLoadout(current, book, context, presetIndex)
                const currentRig = characterBuild(current, context)?.equipped
                return currentRig ? fitCharacterRig(current, book, context, { ...currentRig, [slot]: selected }) : current
              }, armorView ? 'Part fitted.' : 'Loadout equipped.')}>
              {armorView ? selected === issued[slot] ? 'Use issued part' : 'Fit part' : 'Equip loadout'}</button>}
        </div>}
      </section>}
    </div>}
    {feedback && <p role="status" className="fit-notice">{feedback}</p>}
  </div>
}
