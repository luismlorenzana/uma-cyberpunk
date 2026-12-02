import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { campaignAccount } from '../app/campaign'

const tabs = ['Home', 'Roster', 'Operations', 'Features'] as const
export type CampaignView = typeof tabs[number] | 'Recruit' | 'Calendar' | 'Expeditions' | 'Finale'
export type CampaignLock = { label: string; reason: string }

export function CampaignConsole({ view, choose, navigation, atNavigation, lock, date, stores, cargo, port }: {
  view: CampaignView
  choose: (view: CampaignView) => void
  navigation: () => void
  atNavigation: boolean
  lock?: string
  date?: { month: string; day: number; phase: string; hour: string }
  stores?: { fuel: number; provisions: number; alloy: number; expedition: boolean }
  cargo?: () => void
  port?: string
}) {
  return <header className="campaign-console" aria-label="Campaign command bar">
    <div className="campaign-console-inner">
      <nav aria-label="Campaign navigation">
        {tabs.map(tab => <button key={tab} type="button"
          aria-current={(view === tab && (tab !== 'Home' || !atNavigation)) || tab === 'Operations' && (view === 'Expeditions' || view === 'Finale') ? 'page' : undefined}
          onClick={() => choose(tab)}>{tab === 'Features' ? 'Menu' : tab}</button>)}
        <button type="button" aria-current={atNavigation ? 'page' : undefined} onClick={navigation}>Star map</button>
      </nav>
      <div className="campaign-telemetry" aria-label="Calendar and supplies">
        <button type="button" className="campaign-date" aria-label={date
          ? `Calendar, ${date.month} ${date.day}, ${date.phase} watch at ${date.hour}` : 'Calendar'}
          title={lock ?? 'Captain’s Calendar'} onClick={() => choose('Calendar')} aria-current={view === 'Calendar' ? 'page' : undefined}>
          <CalendarIcon />
          {date ? <span><strong>{date.month} {date.day}</strong><small>{date.phase} {date.hour}</small></span> : 'Calendar'}
        </button>
        <button type="button" className="campaign-stores" onClick={cargo} disabled={!cargo} aria-label={stores
          ? `${stores.expedition ? 'Expedition' : 'Cutter'} stores, ${stores.fuel} fuel, ${stores.provisions} provisions, ${stores.alloy} ship alloy`
          : 'Cargo and supplies'} title={stores?.expedition ? 'Expedition stores' : port ?? lock ?? 'Cutter and station supplies'}>
          <Store icon="fuel" label="Fuel" amount={stores?.fuel} />
          <Store icon="provisions" label="Rations" amount={stores?.provisions} />
          <Store icon="alloy" label="Alloy" amount={stores?.alloy} />
        </button>
      </div>
      <Link to={campaignAccount} className="campaign-account" aria-label="Account" title="Account">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="12" cy="8" r="3" /><path d="M5 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" />
        </svg>
      </Link>
    </div>
  </header>
}

function CalendarIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
    <rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v5m10-5v5M3 11h18m-14 5h4m2 0h4" />
  </svg>
}

function Store({ icon, label, amount }: { icon: 'fuel' | 'provisions' | 'alloy'; label: string; amount?: number }) {
  return <span className="campaign-store">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      {icon === 'fuel' ? <path d="M13 2 5 14h6l-1 8 9-12h-6l1-8Z" />
        : icon === 'provisions' ? <path d="M4 8h16v12H4zm3-4h10l3 4M7 4 4 8m8-3v6" />
          : <path d="m12 3 9 5v8l-9 5-9-5V8zm0 10 9-5m-9 5-9-5m9 5v8" />}
    </svg>
    <span className="campaign-store-label">{label}</span><strong>{amount ?? '—'}</strong>
  </span>
}

export function CampaignPageHeading({ title, id, children }: { title: string; id?: string; children?: ReactNode }) {
  return <header className="campaign-page-heading"><h1 id={id}>{title}</h1>{children}</header>
}
