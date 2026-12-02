import { CampaignPageHeading, type CampaignLock } from './CampaignConsole'

const sections = [
  { title: 'Crew', features: [
    ['recruit', 'Recruit crew', '50 sign-ons across five systems'],
    ['story', 'Character stories', 'Personal chapters and duo operations'],
    ['equipment', 'Stats & equipment', 'Loadouts, parts and combat stats'],
    ['progression', 'Level & mastery', 'XP, armor milestones and Laser ranks'],
    ['relationships', 'Relationships', 'Rapport, visits and next milestones'],
    ['squads', 'Squads', 'Manage crew and sortie teams'],
    ['quarters', 'Cabins & residents', 'Find residents and assign quarters'],
    ['night', 'Night visits', 'Captain visits and overnight choices'],
  ] },
  { title: 'Station', features: [
    ['map', 'Ship map', 'Four decks and every room'],
    ['duties', 'Duty assignments', 'Staff the Reactor and production rooms'],
    ['construction', 'Room construction', 'Build habitats and expand the station'],
    ['power', 'Power allocation', 'Reactor Bank and powered rooms'],
    ['cargo', 'Cargo & reserves', 'Cutter stores, station rations and deliveries'],
    ['workshop', 'Workshop', 'Craft and fit armor'],
    ['calendar', 'Captain’s Calendar', 'Watches, appointments and forecasts'],
    ['care', 'Custody & rehabilitation', 'Schedule a General’s rehabilitation'],
    ['yard', 'Shipyard & fleet', 'Starter cutter and expedition ships'],
  ] },
  { title: 'Campaign', features: [
    ['navigation', 'Star map & travel', 'Five systems, ports and flight plans'],
    ['planets', 'Planet services & projects', 'Port facilities and production projects'],
    ['operations', 'Operation log', 'Browse missions by act and status'],
    ['shipCombat', 'Ship battles', 'Bridge stations, orders and ship encounters'],
    ['groundCombat', 'Ground battles', 'Tactical missions and boarding actions'],
    ['training', 'Training Deck', 'Optional training inside the campaign'],
    ['salvage', 'Salvage', 'Recover parts, recipes and Hangar Alloy'],
    ['liberation', 'Liberation & returns', 'Local bases, Lieutenant returns and capitals'],
    ['expeditions', 'Expeditions', 'Field ten crew on a dedicated cutter'],
    ['finale', 'Final operation', 'Court outcomes and Act IV readiness'],
  ] },
] as const

export type CampaignFeature = typeof sections[number]['features'][number][0]

export function CampaignDirectory({ locks, open, blocked, allLocked, back }: {
  locks: Partial<Record<CampaignFeature, string>>
  open: (feature: CampaignFeature) => void
  blocked?: CampaignLock
  allLocked?: string
  back?: { label: string; open: () => void }
}) {
  return <section className="campaign-directory space-y-4" aria-labelledby="campaign-features">
    <CampaignPageHeading id="campaign-features" title={blocked?.label ?? 'Campaign menu'}>
      {back && <button type="button" className="campaign-menu-back" onClick={back.open}>{back.label}</button>}
    </CampaignPageHeading>
    {(blocked?.reason ?? allLocked) && <p className="text-sm text-amber-200">{blocked?.reason ?? allLocked}</p>}
    {sections.map(({ title, features }) => <section key={title} aria-label={title}>
      <h2>{title}</h2>
      <ul>{features.map(([id, name, description]) => {
        const reason = allLocked ?? locks[id]
        const text = <><span><span className="campaign-feature-title">{name}</span>
          <span className="campaign-feature-reason">{allLocked ? description : reason ?? description}</span></span>
          <span className="campaign-feature-state">{reason ? 'Locked' : 'Open ›'}</span></>
        return <li key={id} data-campaign-feature={id}>{reason
          ? <div className="campaign-feature" data-locked="true">{text}</div>
          : <button type="button" className="campaign-feature" aria-label={name} onClick={() => open(id)}>{text}</button>}</li>
      })}</ul>
    </section>)}
  </section>
}
