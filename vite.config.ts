import { resolveAppMode } from './src/lib/appMode'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const allowedHosts = env.VITE_ALLOWED_HOSTS
    ? env.VITE_ALLOWED_HOSTS.split(',')
        .map((host) => host.trim())
        .filter(Boolean)
    : undefined
  const apiProxyTarget = env.VITE_API_PROXY_TARGET?.trim() || 'http://127.0.0.1:3002'
  const webhookProxyTarget = env.VITE_WEBHOOK_PROXY_TARGET?.trim() || 'http://127.0.0.1:3003'

  return {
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
        '/api/v1': apiProxyTarget,
        '/webhooks/facebook': webhookProxyTarget,
      },
    },
  }
})
