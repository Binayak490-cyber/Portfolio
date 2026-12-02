import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import App from './App.jsx'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import './index.css'

// Vercel Web Analytics (visitors, referrers, countries). Live site only, not the artifact preview.
if (import.meta.env.MODE !== 'artifact') inject()

window.__loader?.set(0.75) // code downloaded and running
createRoot(document.getElementById('root')).render(<App />)
