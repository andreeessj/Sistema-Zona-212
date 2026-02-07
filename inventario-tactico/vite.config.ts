import { defineConfig } from 'vite'
import path from 'node:path'
import electron from 'vite-plugin-electron/simple'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    react(),
    electron({
      main: {
        entry: 'electron/main.ts',
        vite: {
          build: {
            rollupOptions: {
              // ESTO ES VITAL: Mantiene a sqlite fuera del empaquetado
              external: ['better-sqlite3', 'sqlite3', 'node:sqlite']
            }
          },
          resolve: {
            // Truco de seguridad por si alguna librería pide 'node:sqlite'
            alias: {
              'node:sqlite': 'better-sqlite3'
            }
          }
        }
      },
      preload: {
        input: path.join(__dirname, 'electron/preload.ts'),
      },
      renderer: {},
    }),
  ],
})