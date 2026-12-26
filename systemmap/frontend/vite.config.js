import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Sozlamalar loyiha ildigidagi .env faylidan o'qiladi (backend bilan umumiy manba).
// loadEnv uchinchi argumenti '' — prefiks filtri siz, barcha o'zgaruvchilarni oladi.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '..', '')
  const apiPort = env.PORT || '8080'
  const devPort = Number(env.DEV_PORT) || 5173

  return {
    plugins: [react()],
    build: { outDir: '../web', emptyOutDir: true },
    server: {
      port: devPort,
      proxy: { '/api': `http://127.0.0.1:${apiPort}` },
    },
  }
})
