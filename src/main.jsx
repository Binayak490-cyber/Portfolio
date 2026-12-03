import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import App from './App.jsx'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import './index.css'

// Every load or reload starts the ride from the clouds, not where the browser last scrolled to.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
window.scrollTo(0, 0)

// Vercel Web Analytics (visitors, referrers, countries). Live site only, not the artifact preview.
if (import.meta.env.MODE !== 'artifact') inject()

window.__loader?.set(0.75) // code downloaded and running
createRoot(document.getElementById('root')).render(<App />)
