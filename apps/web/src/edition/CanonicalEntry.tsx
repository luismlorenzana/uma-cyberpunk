import { CAPTAIN_NAME_MAX, PRONOUNS, parseCaptainIdentity, type CaptainIdentity, type Pronouns } from '@cyber/domain'
import { AppearanceCard } from '@luismlorenzana/uma-kit/places'
import { useState } from 'react'
import type { RetiredDeviceSavesResult } from '../save/retired-device'
import { recommendedOpening, type CanonicalOpening } from './canonical'

export type CanonicalDestination = 'district' | 'decks' | 'calendar' | 'crew-book' | 'party' | 'operations'
const pronounLabels = { they: 'They / them', she: 'She / her', he: 'He / him' }

function CaptainForm({ initial, save, browse }: {
  initial?: CaptainIdentity
  save: (captain: CaptainIdentity) => void
  browse?: (captain: CaptainIdentity) => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [pronouns, setPronouns] = useState<Pronouns>(initial?.pronouns ?? 'they')
  const identity = parseCaptainIdentity({ name, pronouns })
  return <form onSubmit={event => { event.preventDefault(); if (identity) save(identity) }}>
    <label className="edition-field">Captain’s name
      <input autoComplete="off" required maxLength={CAPTAIN_NAME_MAX} value={name} onChange={event => setName(event.target.value)} />
    </label>
    <label className="edition-field">Pronouns
      <select value={pronouns} onChange={event => setPronouns(event.target.value as Pronouns)}>
        {PRONOUNS.map(value => <option key={value} value={value}>{pronounLabels[value]}</option>)}
      </select>
    </label>
    {!initial && <p>Your name and pronouns appear where the story addresses the Captain.</p>}
    <div className="edition-nav">
      <button type="submit" className="edition-primary" disabled={!identity}>{initial ? 'Save profile' : 'Begin prologue'}</button>
      {browse && <button type="button" disabled={!identity} onClick={() => { if (identity) browse(identity) }}>Choose a prologue</button>}
    </div>
  </form>
}

export function CanonicalCaptainSetup({ begin, browse, back, place }: {
  begin: (captain: CaptainIdentity) => void
  browse: (captain: CaptainIdentity) => void
  back: () => void
  place: string
}) {
  return <main className="edition-panel canonical-launch">
    <section>
      <h1>Name your Captain</h1>
      <p>{place}</p>
      <CaptainForm save={begin} browse={browse} />
      <button type="button" onClick={back}>Back</button>
    </section>
  </main>
}

export function CanonicalTitle({ captain, place, waiting, play, continueGame, saveProfile, owner, syncError, retry, retireDeviceSaves, signOut }: {
  captain?: CaptainIdentity
  place: string
  waiting: boolean
  play: () => void
  continueGame: () => void
  saveProfile: (value: CaptainIdentity) => void
  owner: boolean
  syncError: string
  retry: () => void
  retireDeviceSaves?: () => Promise<RetiredDeviceSavesResult | undefined>
  signOut?: () => void
}) {
  const [removing, setRemoving] = useState(false)
  const [retirementStatus, setRetirementStatus] = useState('')
  async function removeRetiredSaves() {
    if (!retireDeviceSaves || removing) return
    setRemoving(true)
    setRetirementStatus('')
    try {
      const result = await retireDeviceSaves()
      setRetirementStatus(!result ? 'Confirm your current online backup and try again.'
        : result.incomplete ? 'Some retired saves could not be removed. Try again.'
        : result.removed ? 'Retired saves removed from this device.' : 'No retired saves found on this device.')
    } catch {
      setRetirementStatus('Confirm your current online backup and try again.')
    } finally {
      setRemoving(false)
    }
  }
  return <main className="edition-panel canonical-launch">
    <section>
      <h1>Uma Cyberpunk</h1>
      <p>{place}</p>
      <div className="edition-nav">
        <button type="button" className="edition-primary" disabled={waiting} onClick={captain ? continueGame : play}>
          {captain ? 'Continue' : 'Play'}
        </button>
      </div>
      {waiting && <p role="status">Checking your saved campaign…</p>}
      {captain && <details><summary>Profile</summary><CaptainForm initial={captain} save={saveProfile} /></details>}
      <details><summary>Settings</summary><AppearanceCard /></details>
      <details><summary>Save &amp; Sync</summary>
        <p role="status">{syncError || (waiting ? 'Checking online backup…' : owner ? 'Online backup ready.' : 'Saved on this device.')}</p>
        {owner && <button type="button" onClick={retry} disabled={removing}>Check backup</button>}
        {captain && retireDeviceSaves && <details>
          <summary>Retired device saves</summary>
          <p>Remove old Campaign and Edition progress and recovery copies from this device.</p>
          <button type="button" onClick={() => void removeRetiredSaves()} disabled={waiting || removing}>Remove retired saves</button>
          {retirementStatus && <p role="status">{retirementStatus}</p>}
        </details>}
        {signOut && <button type="button" onClick={signOut} disabled={removing}>Sign out</button>}
      </details>
    </section>
  </main>
}

export function CanonicalNavigation({ current, select, aboard, title }: {
  current?: CanonicalDestination
  select: (destination: CanonicalDestination) => void
  aboard: boolean
  title: () => void
}) {
  const destinations = [
    [aboard ? 'decks' : 'district', aboard ? 'Homestretch' : 'District'],
    ['calendar', 'Calendar'], ['crew-book', 'Heroines'], ['party', 'Chapters'],
  ] as const
  return <nav className="edition-nav canonical-nav" aria-label="Campaign">
    {destinations.map(([destination, label]) =>
      <button key={destination} type="button" aria-current={current === destination ? 'page' : undefined}
        onClick={() => select(destination)}>{label}</button>)}
    <button type="button" onClick={title}>Menu</button>
  </nav>
}

export function CanonicalOpenings({ openings, busy, choose, show, recommend }: {
  openings: readonly CanonicalOpening[]
  busy: boolean
  recommend: boolean
  choose: (opening: CanonicalOpening) => void
  show: (opening: CanonicalOpening) => void
}) {
  const [seat, setSeat] = useState('')
  const recommended = recommend ? recommendedOpening(openings) : undefined
  const selected = openings.find(row => row.seat.id === seat)
  return <section className="canonical-openings" aria-label="Authored prologues">
    {recommended && <div className="canonical-recommended">
      <div><h2>Recommended opening</h2><p>{recommended.seat.name}</p></div>
      <button type="button" className="edition-primary" disabled={busy} onClick={() => choose(recommended)}>Play prologue</button>
    </div>}
    <details>
      <summary>Browse all {openings.length} prologues</summary>
      <div className="edition-picker">
        <label className="edition-field">Heroine
          <select value={seat} onChange={event => setSeat(event.target.value)}>
            <option value="">Choose a heroine</option>
            {openings.map(row => <option key={row.seat.id} value={row.seat.id}>{row.seat.name} · Party {row.party.number}</option>)}
          </select>
        </label>
        <button type="button" disabled={!selected || busy} onClick={() => { if (selected) show(selected) }}>View chapters</button>
      </div>
    </details>
  </section>
}