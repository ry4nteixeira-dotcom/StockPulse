import { defineConfig } from '@playwright/test'

// Roda contra a aplicação no ar (`docker compose up`). Guia: README, "Testes e qualidade".
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts', // o Vitest não pega estes arquivos
  reporter: 'list',
  timeout: 90_000,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    locale: 'pt-BR',
  },
})
