import { awayMembers, crewSpeaker, issuedCampaignRig, PARTS_BY_ID, rigStats, STAND_IN_BANDS, shipmentAt, SLOT_NAME, storesAt, type CampaignReleaseFile, type Save } from '@cyber/domain'
import { useEffect, useState } from 'react'
import { updateSave } from '../save/game'
import { RigSheet } from './RigSheet'
import { nameOf } from '../story/runner'
import { campaignImage, type LoadedCampaign } from './load'
import { craftCampaignPart, fitCampaignPart, fittedSummary, partFittingBlock, sendWorkshopAlloy, workshopAt } from './workshop'
import { BattleHelp } from '../battle/BattleHelp'
import { campaignControl } from './CampaignQuestRow'
import { stationOf } from './watch'
import { salvageRecipes, salvageTitle } from './salvage'

const button = 'min-h-11 rounded-lg bg-white/10 px-3 text-sm font-semibold text-white disabled:opacity-50'
const partName = (id: string | null) => id ? PARTS_BY_ID.get(id)?.name : undefined

function RecipeIcon({ image }: { image: CampaignReleaseFile }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    let file: string | undefined
    void campaignImage(image).then((value) => {
      if (!live) { URL.revokeObjectURL(value); return }
      file = value
      setUrl(file)
    }, () => { if (live) setUrl(null) })
    return () => { live = false; if (file) URL.revokeObjectURL(file) }
  }, [image])
  return url ? <img src={url} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" /> : null
}

function LockedRecipes({ recipes, expanded }: { recipes: readonly typeof salvageRecipes[number][]; expanded?: boolean }) {
  if (!recipes.length) return null
  return <details open={expanded || undefined}>
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">Locked recipes · {recipes.length}</summary>
    <ul className="management-card-grid">{recipes.map(recipe => <li key={recipe.part} className="management-row">
      <p className="font-semibold">{PARTS_BY_ID.get(recipe.part)?.name} · {recipe.alloy} Hangar Alloy</p>
      <p className="management-block">Complete {salvageTitle(recipe.contract)}{recipe.contract === 'base-recovery' ? ' at an operating liberation base.' : ' at Homestretch.'}</p>
    </li>)}</ul>
  </details>
}

export default function WorkshopPanel({ save, loaded, ashore, operations, travel }: {
  save: Save; loaded: LoadedCampaign; ashore: ReadonlySet<number>; operations?: (kind: 'Ground' | 'Salvage') => void; travel?: (port: string) => void
}) {
  const [selection, setSelection] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const at = workshopAt(save, loaded.book)
  const station = stationOf(save, loaded.book)
  if (!at) {
    if (!operations) return null
    const cleared = save.worlds.missions.some(id => loaded.book.ground.has(id))
    return <section className="management-detail" aria-label="Workshop">
      <div className="management-heading"><h2>Workshop</h2><strong className="management-status" data-state="blocked">Closed</strong></div>
      <p>{save.campaignGear.alloy} Hangar Alloy</p>
      <p className="management-block">{save.expedition ? 'Park or complete the expedition to use the Workshop.'
        : !cleared ? 'Clear a campaign ground battle to unlock the Workshop.' : 'Dock at Homestretch or an operating liberation base.'}</p>
      <div className="management-actions">
        {!cleared && !save.expedition && <button type="button" className={campaignControl} onClick={() => operations('Ground')}>Browse ground operations</button>}
        {cleared && !save.expedition && travel && <button type="button" className={campaignControl} onClick={() => travel(station.anchor)}>Plot return to Homestretch</button>}
      </div>
      {loaded.book.fourAct && <LockedRecipes recipes={salvageRecipes.filter(recipe => !save.salvage?.clears[recipe.contract] && !save.campaignGear.parts.includes(recipe.part))} />}
    </section>
  }
  const crew = save.crew.filter(({ outfit, expeditionOnly }) => !expeditionOnly && !ashore.has(outfit) && !awayMembers(save.operations, save.squads).includes(outfit))
  const member = crew.find(({ outfit }) => outfit === selection) ?? crew[0]
  const rig = member?.rig ?? issuedCampaignRig()
  const currentStats = rigStats(rig, STAND_IN_BANDS)
  const gear = save.campaignGear
  const shipment = shipmentAt(at.cargo, at.port, 'alloy')
  const lockedRecipes = loaded.book.fourAct ? salvageRecipes.filter(recipe => !at.recipes.some(row => row.part === recipe.part)) : []
  function change(fn: (save: Save) => Save) {
    setBusy(true)
    void updateSave(fn).finally(() => setBusy(false))
  }
  return <section className="space-y-2 rounded-xl border border-white/15 bg-white/5 p-3" aria-label="Campaign Hangar" aria-busy={busy}>
    <div className="management-heading"><h2>Workshop</h2><p>{at.port.name}</p></div>
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>Hangar Alloy {gear.alloy} · Ship Alloy {save.wallet.alloy}{at.legacy ? ` · Port Alloy ${storesAt(at.cargo, at.port).alloy}` : ''}</span>
      <BattleHelp topic="salvage" />
      {at.legacy && <button type="button" className={button} disabled={busy || sendWorkshopAlloy(save, loaded.book) === save}
        onClick={() => change((s) => sendWorkshopAlloy(s, loaded.book))}>Send {shipment} Alloy to Hangar</button>}
    </div>
    {member && <label className="flex flex-wrap items-center gap-2 text-sm">
      Crew
      <select className="min-h-11 rounded-lg bg-[#182238] px-2" value={member.outfit} onChange={(event) => setSelection(Number(event.currentTarget.value))}>
        {crew.map(member => <option key={member.outfit} value={member.outfit}>{nameOf(loaded.book.story, crewSpeaker(member))}</option>)}
      </select>
      <span>{fittedSummary(rig)}</span>
    </label>}
    {member && <details><summary className="min-h-11 cursor-pointer py-2 font-semibold">Current rig stats</summary>
      <RigSheet rig={rig} xp={member.xp} curve={save.campaignCurve} />
    </details>}
    <div className="flex flex-wrap items-center text-sm">Workshop reference · Load {currentStats.load}/{currentStats.capacity} · Move {currentStats.move} · Core HP {currentStats.hp.core} · Guard {currentStats.guard}<BattleHelp topic="capacity" /><BattleHelp topic="equipment" /></div>
    {at.recipes.length === 0 && <p className="text-sm">Complete a salvage operation to unlock your first recipe.</p>}
    {operations && at.recipes.length === 0 && <button type="button" className={campaignControl} onClick={() => operations('Salvage')}>Browse salvage operations</button>}
    <ul className="management-card-grid">
      {at.recipes.map((recipe) => {
        const preview = rigStats({ ...rig, [recipe.slot]: recipe.part }, STAND_IN_BANDS)
        const installed = partName(rig[recipe.slot]) ?? 'Empty'
        const owned = gear.parts.includes(recipe.part)
        const fitted = rig[recipe.slot] === recipe.part
        const icon = loaded.assets.get(recipe.icon)
        const name = partName(recipe.part)!
        const fit = member && ((s: Save) => fitCampaignPart(s, loaded.book, member.outfit, recipe.part, !fitted))
        const blocked = owned && (member ? partFittingBlock(save, loaded.book, member.outfit, recipe.part, !fitted) : 'Choose an available crew member to fit this part.')
        return <li className="management-row" key={recipe.part}>
          <div className="flex items-center gap-2">
            {icon && <RecipeIcon image={icon} />}
            <div><p className="font-semibold">{name}</p><p>{SLOT_NAME[recipe.slot]} · {fitted ? 'Fitted' : owned ? 'In stock' : PARTS_BY_ID.get(recipe.part)?.note}</p></div>
          </div>
          <p className="text-white/75">{fitted ? 'Installed' : 'Replaces ' + installed} · Load {preview.load}/{preview.capacity} · Move {preview.move} · HP {preview.hp.core}/{preview.hp.leftArm}/{preview.hp.rightArm}/{preview.hp.legs} · Guard {preview.guard}</p>
          {preview.weapons.filter(weapon => weapon.name === name).map(weapon => <p key={weapon.mount}>{weapon.band} range · {weapon.hit}% base hit · {weapon.hits} × {weapon.damage} damage</p>)}
          {!owned && gear.alloy < recipe.alloy && <p className="management-block">Need {recipe.alloy - gear.alloy} more Hangar Alloy. Earn it in salvage operations.</p>}
          {blocked && <p className="management-block">{blocked}</p>}
          {!owned ? <button type="button" className={button} disabled={busy || gear.alloy < recipe.alloy}
            onClick={() => change((s) => craftCampaignPart(s, loaded.book, recipe.part))}>Build {name} · {recipe.alloy} Hangar Alloy</button>
            : <button type="button" className={button} disabled={busy || !!blocked}
              onClick={() => fit && change(fit)}>{fitted ? 'Remove' : 'Fit'} {name}</button>}
        </li>
      })}
    </ul>
    <LockedRecipes recipes={lockedRecipes} expanded={!at.recipes.length} />
  </section>
}
