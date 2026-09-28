import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure', viewport: { width: 1400, height: 900 } },
  webServer: { command: 'npm run dev', url: 'http://localhost:3000/login', reuseExistingServer: true, timeout: 180_000 },
})
