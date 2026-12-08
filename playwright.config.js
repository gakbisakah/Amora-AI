import fs from 'node:fs'
import { defineConfig } from '@playwright/test'

const useSystemEdge =
  !process.env.CI &&
  process.platform === 'win32' &&
  fs.existsSync('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe')

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    screenshot: 'only-on-failure',
    ...(useSystemEdge ? { channel: 'msedge' } : {}),
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 60000,
  },
})
