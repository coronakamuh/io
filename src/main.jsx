import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { mulaiPasang } from './lib/pasang.js'

mulaiPasang()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Splash animasi: tahan sebentar supaya animasi terlihat, lalu pudar.
const splash = document.getElementById('splash')
if (splash) {
  setTimeout(() => {
    splash.style.opacity = '0'
    setTimeout(() => splash.remove(), 500)
  }, 1100)
}
