import { defineConfig } from '@playwright/test'

// Each parallel worktree runs on its own port (E2E_PORT); the canonical checkout uses 3000.
const port = Number(process.env.E2E_PORT || 3000)

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  // One dev server, a login rate limit (5 per 15 min), and on-demand compiles: parallel specs make it flaky.
  workers: 1,
  fullyParallel: false,
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', viewport: { width: 1400, height: 900 } },
  webServer: { command: `npm run dev -- -p ${port}`, url: `http://localhost:${port}/login`, reuseExistingServer: true, timeout: 180_000 },
})
