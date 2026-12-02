import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'

// Loading screen, inlined first in <body> so it paints before the app code arrives.
const loader = () => ({
  name: 'boot-loader',
  transformIndexHtml: (html) => html.replace('<body>', '<body>\n' + readFileSync(new URL('./loader.html', import.meta.url), 'utf8')),
})

export default defineConfig({
  plugins: [loader(), react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 1300 },
})
