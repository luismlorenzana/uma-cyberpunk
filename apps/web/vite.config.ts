import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { CAMPAIGN_ENTRY } from './src/app/campaign'
import { localCombatSpriteReview } from './local-combat-sprite-review'

const buildId = (process.env.VITE_APP_BUILD_ID ?? process.env.GITHUB_SHA ?? 'local').slice(0, 12)

/** Writes which source modules each chunk renders to dist/.vite/chunks.json (never deployed or precached), so the size
 * check can refuse a lazy module in the initial JS (scripts/check-size.mjs, copied from uma-rpg). */
function chunkModules(): Plugin {
  let root = ''
  return {
    name: 'cyber-chunk-modules',
    apply: 'build',
    configResolved(config) { root = config.root },
    writeBundle(options, bundle) {
      const chunks: Record<string, string[]> = {}
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue
        chunks[output.fileName] = Object.entries(output.modules).filter(([id, m]) => m.renderedLength > 0 && !id.startsWith('\0'))
          .map(([id]) => relative(root, id.split('?')[0]!).split(sep).join('/'))
      }
      const dir = join(options.dir ?? join(root, 'dist'), '.vite')
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'chunks.json'), `${JSON.stringify(chunks, null, 1)}\n`)
    },
  }
}

export default defineConfig(({ mode }) => {
  const privateRelease = mode === 'development' && existsSync(resolve(process.cwd(),
    process.env.UMA_PLATFORM_GAME_RELEASES ?? '../../../uma-platform/content/authoring/game-releases', 'uma-cyberpunk/edition/selected.json'))
  const combatReview = mode === 'development' ? process.env.CYBER_COMBAT_SPRITE_REVIEW : undefined
  // A production build without the Firebase web config would run signed out and every API call would get a 401
  // (uma-rpg D42). Fail the build instead: apps/web/.env.production is committed.
  if (mode === 'production') {
    const env = loadEnv(mode, process.cwd(), 'VITE_')
    const missing = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID'].filter((k) => !env[k])
    if (missing.length > 0) throw new Error(`Production build is missing ${missing.join(', ')} (apps/web/.env.production)`)
  }
  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
      'import.meta.env.CYBER_COMBAT_SPRITE_REVIEW': JSON.stringify(!!combatReview),
      ...(privateRelease && process.env.VITE_CYBER_INSTALLED_EDITION === undefined ?
        { 'import.meta.env.VITE_CYBER_INSTALLED_EDITION': '"1"' } : {}),
    },
    plugins: [
      react(),
      tailwindcss(),
      chunkModules(),
      ...(combatReview ? [localCombatSpriteReview(combatReview)] : []),
      VitePWA({
        // The kit's "Update ready · Restart" prompt instead of a silent reload (watchAppUpdates in main.tsx).
        registerType: 'prompt',
        injectRegister: null,
        // Approved branding uses versioned URLs; iOS may keep the image selected at Add to Home Screen.
        includeAssets: ['icons/uma-cyberpunk-v1-64.png', 'icons/uma-cyberpunk-v1-touch-180.png'],
        includeManifestIcons: false,
        manifest: {
          name: 'Uma Cyberpunk',
          short_name: 'Uma Cyberpunk',
          description: 'Personal sci-fi tactics RPG',
          display: 'standalone',
          // iOS can't lock a web app's orientation; the turned stage (CY7, TC1) draws landscape either way.
          orientation: 'any',
          id: '/',
          scope: '/',
          start_url: CAMPAIGN_ENTRY,
          background_color: '#0b0d17',
          theme_color: '#0b0d17',
          icons: [
            { src: '/icons/uma-cyberpunk-v1-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/uma-cyberpunk-v1-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/uma-cyberpunk-v1-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          // Large installation icons are requested by the installer, outside the offline game shell.
          globIgnores: ['icons/*512.png', 'retired-save-clients-v1.js'],
          importScripts: ['retired-save-clients-v1.js'],
          // three.js arrives as a lazy chunk in CY7: precache it too, so the game opens offline after install.
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          navigateFallback: '/index.html',
          // /__/ is Firebase Hosting's reserved space (the sign-in handler): never answer it with the app shell.
          navigateFallbackDenylist: [/^\/api\//, /^\/__\//],
          runtimeCaching: [
            {
              // Master data files are named by hash: cache forever on the device once downloaded.
              urlPattern: ({ url }) => url.pathname.startsWith('/api/master/files/') || url.pathname.startsWith('/api/master/manifests/'),
              handler: 'CacheFirst',
              options: { cacheName: 'cyber-master-files', expiration: { maxEntries: 4000 } },
            },
            {
              // The channel pointer changes with each release: prefer the network, fall back to the last one offline.
              urlPattern: ({ url }) => url.pathname.startsWith('/api/master/channels/'),
              handler: 'NetworkFirst',
              options: { cacheName: 'cyber-master-channel', networkTimeoutSeconds: 4 },
            },
          ],
        },
      }),
    ],
    resolve: {
      // uma-kit's peers resolve to this app's copies.
      dedupe: ['react', 'react-dom', 'react-router', 'motion'],
    },
    // The preload polyfill is for browsers older than iOS 17. Leaving it out keeps the first load inside its 180 KB.
    build: { target: 'es2022', manifest: true, modulePreload: { polyfill: false } },
    server: { port: 5214, strictPort: true, host: combatReview || privateRelease ? '127.0.0.1' : true, proxy: { '/api': process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:8121' } },
    preview: { port: 5214, proxy: { '/api': 'http://127.0.0.1:8121' } },
    // uma-kit goes through Vite in tests, so it shares this app's react-router instance (and its context).
    test: { environment: 'node', server: { deps: { inline: ['@luismlorenzana/uma-kit', '@luismlorenzana/uma-engine', '@luismlorenzana/uma-life'] } } },
  }
})
