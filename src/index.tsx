import React from 'react'
import { createRoot } from 'react-dom/client'

import App from './App'
import './index.css'

// The game has one route. Invite and OAuth state are query parameters on it.
if (/^\/+$/u.test(window.location.pathname)) {
    createRoot(document.getElementById('root')!).render(<App />)
}
