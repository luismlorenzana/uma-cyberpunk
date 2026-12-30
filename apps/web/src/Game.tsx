// The game: uma-kit's shell with this game's look, words and parts. Everything it does alike in all three games is there.
import '@luismlorenzana/uma-engine/engine.css'
import '@luismlorenzana/uma-engine/themes/cyberpunk.css'
import '@luismlorenzana/uma-life/life.css'
import '@luismlorenzana/uma-life/cyberpunk.css'
import './look.css'
import './dates.css'
import { GameShell, type GameShellProps } from '@luismlorenzana/uma-kit/game'
import { use } from 'react'
import { FIREBASE, LOCAL_OPENING } from './firebase'
import { EXTENSIONS, GAME, WORDS } from './settings'

// Phone tests and local development are the only callers of the sample.
const invented = LOCAL_OPENING ? import('./sample').then(({ sample }) => sample()) : undefined

const record = () => import('./sides')

export default function Game({ registerSW }: Pick<GameShellProps, 'registerSW'>) {
  return <GameShell record={record} game={GAME} opening="story/first-day/scene" words={WORDS} extensions={EXTENSIONS} firebase={FIREBASE} {...(invented && { sample: use(invented) })} {...(registerSW && { registerSW })} />
}
