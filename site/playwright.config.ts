import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  use: { ...(process.env.CI ? {} : { channel: 'chrome' }), baseURL: `http://localhost:4397${(process.env.BASE_PATH || '/').replace(/\/$/, '')}` },
  webServer: { command: 'PORT=4397 node scripts/serve.mjs', port: 4397, reuseExistingServer: true },
});
