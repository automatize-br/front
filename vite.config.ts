import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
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
