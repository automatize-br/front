import { defineConfig } from 'vitest/config'

// Configuração dos testes unitários do FRONT (Vitest).
// Os arquivos de teste ficam ao lado do código (`src/**/*.test.ts(x)`).
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts'],
    restoreMocks: true,
  },
})
