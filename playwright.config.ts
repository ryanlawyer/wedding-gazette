import { defineConfig } from '@playwright/test'

// Each worktree runs e2e on its own port (E2E_PORT); 3000 is only the fallback when none is set.
const port = Number(process.env.E2E_PORT || 3000)

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  // One dev server, a login rate limit (5 per 15 min), and on-demand compiles: parallel specs make it flaky.
  workers: 1,
  fullyParallel: false,
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', viewport: { width: 1400, height: 900 } },
  // INTERNAL_URL points PDF export and Polish screenshots at this server, not whatever is on port 3000.
  webServer: {
    command: `npm run dev -- -p ${port}`,
    url: `http://localhost:${port}/login`,
    reuseExistingServer: true,
    timeout: 180_000,
    env: { INTERNAL_URL: `http://127.0.0.1:${port}` },
  },
})
