import { markStageRequested } from '@luismlorenzana/uma-stage'
import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { Root } from './Root'
import { campaignAccount, campaignEdition, campaignEntry } from './campaign'
import { canonicalEntryEnabled, installedEditionEnabled } from './edition-config'

const CampaignScreen = /* @__PURE__ */ lazy(() => {
  markStageRequested()
  return import('../campaign/CampaignScreen')
})
const CampaignAccount = /* @__PURE__ */ lazy(() => {
  markStageRequested()
  return import('../campaign/CampaignScreen').then((module) => ({ default: module.CampaignAccount }))
})
const editionPreviewEnabled = installedEditionEnabled || import.meta.env.DEV || import.meta.env.MODE === 'edition-preview'
const EditionScreen = lazy(() => import('../edition/EditionScreen'))
const boarding = <div className="fixed inset-0 flex items-center justify-center bg-[#0b0d17] text-white/60">Boarding…</div>
const fallback = { path: '*', element: <Navigate to={campaignEntry} replace /> }

export const routes: RouteObject[] = canonicalEntryEnabled ? [
  { path: campaignEntry, element: <Suspense fallback={boarding}><EditionScreen canonical /></Suspense> },
  fallback,
] : [
  ...(editionPreviewEnabled ? [{ path: campaignEdition, element: <Suspense fallback={boarding}><EditionScreen /></Suspense> }] : []),
  ...(import.meta.env.DEV ? [{ path: '/play', element: <Suspense fallback={boarding}><EditionScreen canonical /></Suspense> }] : []),
  {
    element: <Root />,
    children: [
      { path: campaignEntry, element: <Suspense fallback={boarding}><CampaignScreen /></Suspense> },
      { path: campaignAccount, element: <Suspense fallback={boarding}><CampaignAccount /></Suspense> },
      ...['/account', '/campaign/pilot/account', '/campaign/four-act/account'].map(path => ({
        path, element: <Navigate to={campaignAccount} replace />,
      })),
    ],
  },
  fallback,
]

export const router = createBrowserRouter(routes)