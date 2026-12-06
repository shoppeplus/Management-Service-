import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const allowedHosts = process.env.VITE_ALLOWED_HOSTS
  ? process.env.VITE_ALLOWED_HOSTS.split(',')
      .map((host) => host.trim())
      .filter(Boolean)
  : undefined

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    ...(allowedHosts?.length ? { allowedHosts } : {}),
    proxy: {
      '/api/v1': 'http://127.0.0.1:3002',
    },
  },
})
