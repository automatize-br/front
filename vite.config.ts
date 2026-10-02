import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Separa vendors grandes em chunks próprios (melhora cache entre deploys)
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined
          if (/node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/.test(id)) return 'react'
          if (id.includes('@tanstack')) return 'query'
          if (id.includes('lucide-react') || id.includes('sonner')) return 'ui'
          return undefined
        },
      },
    },
  },
  server: {
    // Dev: /api/* → API local (evita CORS e centraliza a base URL)
    proxy: {
      '/api': {
        target: 'http://localhost:2222',
        changeOrigin: true,
      },
    },
  },
})
