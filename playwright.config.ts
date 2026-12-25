import { defineConfig } from '@playwright/test'

// The tests open the built site, the same files that go online.
export default defineConfig({
  testDir: './e2e',
  retries: process.env.CI ? 1 : 0,
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  use: { baseURL: 'http://localhost:4173' },
})
