// The new edition at `/next` (uma-platform P260): the shared shell with this game's look and words. It loads on demand, isn't
// linked from the live game, and keeps its own save family, so nothing here reads or writes a live save.
import '@luismlorenzana/uma-engine/engine.css'
import '@luismlorenzana/uma-engine/themes/cyberpunk.css'
import '@luismlorenzana/uma-life/life.css'
import '@luismlorenzana/uma-life/cyberpunk.css'
import { NextApp } from '@luismlorenzana/uma-engine/react'
import { samplePack } from '@luismlorenzana/uma-engine/sample'
import { idToken, useAuth } from '@luismlorenzana/uma-kit/auth'
import { BootGates, UpdateNotice } from '@luismlorenzana/uma-kit/places'
import { KitStage } from '@luismlorenzana/uma-kit/ui'
import { use } from 'react'
import { FIREBASE, signInEnabled } from '../app/firebase-config'
import { EXTENSIONS, GAME, WORDS } from './settings'

/** An invented scene, played until a stand-in story is published. */
const sample = samplePack(GAME)
const boot = async () => ({ firstLaunch: false })

async function headers(): Promise<Record<string, string>> {
  const token = await idToken(FIREBASE)
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export default function NextGame() {
  const auth = useAuth()
  const { ref, read } = use(sample)
  // Never run a production build signed out: every API call would fail.
  if (import.meta.env.PROD && !signInEnabled) return <p role="alert">This build is missing its sign-in configuration.</p>
  return (
    <>
      <UpdateNotice />
      <BootGates auth={auth} boot={boot} words={{ name: WORDS.title, tagline: WORDS.tagline }}>
        {auth.user && (
          <NextApp game={GAME} words={WORDS} extensions={EXTENSIONS} owner={auth.user.uid} headers={headers} sample={{ ref, read }}
            dress={(layout, children) => <KitStage layout="landscape" turn={layout.turned ? 90 : 0}>{children}</KitStage>} />
        )}
      </BootGates>
    </>
  )
}
