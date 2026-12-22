import { createRoot } from 'react-dom/client'
import Slice from '../Slice'
import { act, look } from './drive'
import { hear } from './hear'

if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __hear: hear, __act: act, __look: look })
createRoot(document.getElementById('root')!).render(<Slice />)
