import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { VITE_INSFORGE_URL } = loadEnv(mode, process.cwd(), 'VITE_')
  const platform = VITE_INSFORGE_URL || 'https://w93up4vk.us-east.insforge.app'
  let target = 'http://127.0.0.1:8000'
  if (mode === 'insforge') {
    const { BLASTRADIUS_API_URL } = loadEnv(mode, process.cwd(), 'BLASTRADIUS_')
    if (!BLASTRADIUS_API_URL) {
      throw new Error('Set BLASTRADIUS_API_URL in frontend/.env.insforge.local to start the hosted-backend preview.')
    }
    const remote = new URL(BLASTRADIUS_API_URL)
    if (remote.protocol !== 'https:' || remote.username || remote.password || remote.search || remote.hash || remote.pathname !== '/') {
      throw new Error('BLASTRADIUS_API_URL must be an HTTPS origin.')
    }
    target = remote.origin
  }

  return {
    plugins: [react(), tailwindcss()],
    server: { proxy: {
      '/api/auth': { target: platform, changeOrigin: true, cookieDomainRewrite: '', cookiePathRewrite: '/' },
      '/api/database/records/repository_inspections': { target: platform, changeOrigin: true },
      '/functions/inspect-repository': { target: platform, changeOrigin: true },
      '/api': { target, changeOrigin: mode === 'insforge' },
    } },
    build: {
      rollupOptions: {
        output: {
          manualChunks: { graph: ['@xyflow/react'], charts: ['recharts'], motion: ['gsap'] },
        },
      },
    },
  }
})
