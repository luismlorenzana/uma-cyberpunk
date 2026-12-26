import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { registerSW } from 'virtual:pwa-register'
import Game from './Game'

createRoot(document.getElementById('root')!).render(
  <BrowserRouter><Routes><Route path="/*" element={<Game registerSW={registerSW} />} /></Routes></BrowserRouter>)
