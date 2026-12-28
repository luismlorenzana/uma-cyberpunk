import type { FirebaseConfig } from '@luismlorenzana/uma-kit/auth'

const { VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID } = import.meta.env as Record<string, string | undefined>

/**
 * The web app's public config, from apps/web/.env.production: safe in a build, since the API checks who's asking. While
 * developing there's none, and the API on this computer has its sign-in off.
 */
/** Phone scripts build into their own local cache. Normal builds always require the account. */
export const LOCAL_OPENING = import.meta.env.DEV || (import.meta.env.MODE === 'phone-check' && ['localhost', '127.0.0.1'].includes(location.hostname))
export const FIREBASE: FirebaseConfig | 'local' = !LOCAL_OPENING
  ? { apiKey: VITE_FIREBASE_API_KEY, authDomain: VITE_FIREBASE_AUTH_DOMAIN, projectId: VITE_FIREBASE_PROJECT_ID, appId: VITE_FIREBASE_APP_ID }
  : 'local'
