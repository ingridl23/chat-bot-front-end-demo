import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Rutas de App.jsx que se pueden abrir directo (p. ej. el enlace del mail de recuperación).
const ROUTES = [
  'login', 'forgot-password', 'reset-password', 'dashboard', 'documents',
  'chat', 'profile', 'company', 'platform',
]

// Copia index.html en cada ruta: un hosting estático sin rewrite de /* a /index.html daría 404.
function staticRoutes() {
  let outDir
  return {
    name: 'static-routes',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir) },
    closeBundle() {
      for (const route of ROUTES) {
        mkdirSync(resolve(outDir, route), { recursive: true })
        copyFileSync(resolve(outDir, 'index.html'), resolve(outDir, route, 'index.html'))
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), staticRoutes()],
})
