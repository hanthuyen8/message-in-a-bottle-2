import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Provider, getDefaultStore } from 'jotai'
import { Shell } from './components/Shell'
import { initializeThemeAtom } from './atoms/theme'
import { initializeLocaleAtom } from './atoms/locale'
import services from './services'
import type { FeedbackWithReply, InventoryData } from './services/IServerService'
import { setFeedbackListAtom } from './atoms/feedback'
import { syncInventoryWithServerAtom } from './atoms/inventory'
import './index.css'
import './i18n'
import './styles/globals.css'
import App from './App.tsx'

// Initialize services and atoms once
const store = getDefaultStore()

// Set up service callbacks
services.serverService.setOnFeedbackLoadCallback((feedback: FeedbackWithReply[]) => {
  store.set(setFeedbackListAtom, feedback)
})

services.serverService.setOnInventoryLoadCallback((inventory: InventoryData) => {
  store.set(syncInventoryWithServerAtom, inventory)
})

// Initialize settings immediately
store.set(initializeThemeAtom)
store.set(initializeLocaleAtom)

// Set up mailbox navigation callback - this will be handled by the App component
// We'll need to set this up after the App component mounts
// For now, initialize services without this callback
services.initialize()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <Shell>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Routes>
            <Route path="/" element={<App />} />
          </Routes>
        </BrowserRouter>
      </Shell>
    </Provider>
  </StrictMode>,
)
