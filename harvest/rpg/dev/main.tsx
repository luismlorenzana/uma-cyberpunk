import { createRoot } from 'react-dom/client'
import Slice from '../Slice'
import { act, fly, look, start, turn } from './drive'
import { hear } from './hear'

if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __hear: hear, __act: act, __look: look, __start: start, __turn: turn, __fly: fly })
createRoot(document.getElementById('root')!).render(<Slice />)
