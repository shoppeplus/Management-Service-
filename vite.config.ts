import { resolveAppMode } from './src/lib/appMode'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const allowedHosts = process.env.VITE_ALLOWED_HOSTS
  ? process.env.VITE_ALLOWED_HOSTS.split(',')
      .map((host) => host.trim())
      .filter(Boolean)
  : undefined

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'validate-app-mode',
      configResolved(config) {
        resolveAppMode(config.env)
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (
            id.includes('/react/') ||
            id.includes('/react-dom/') ||
            id.includes('/react-router') ||
            id.includes('/scheduler/')
          ) {
            return 'vendor-react'
          }
          if (id.includes('/lucide-react/')) return 'vendor-icons'
          if (id.includes('/zod/') || id.includes('/fflate/')) return 'vendor-utils'
        },
      },
    },
  },
  server: {
    ...(allowedHosts?.length ? { allowedHosts } : {}),
    proxy: {
      '/api/v1': 'http://127.0.0.1:3002',
    },
  },
})
