import { createRoot } from 'react-dom/client'
import Slice from '../Slice'
import { hear } from './hear'

if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __hear: hear })
createRoot(document.getElementById('root')!).render(<Slice />)
