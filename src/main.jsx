import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import './index.css'

window.__loader?.set(0.75) // code downloaded and running
createRoot(document.getElementById('root')).render(<App />)
