import { createRoot } from 'react-dom/client'
import Slice from '../Slice'
import { act, look, start, turn } from './drive'
import { hear } from './hear'

if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __hear: hear, __act: act, __look: look, __start: start, __turn: turn })
createRoot(document.getElementById('root')!).render(<Slice />)
