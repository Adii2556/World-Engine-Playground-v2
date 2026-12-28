import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const repository = fileURLToPath(new URL('..', import.meta.url))
const chrome = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync)
const dev = process.env.WEP_SANDBOX_TEST_MODE === 'dev'
const url = `http://127.0.0.1:${dev ? 5174 : 4174}`

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 35_000,
  use: { baseURL: url, launchOptions: { executablePath: chrome } },
  webServer: {
    command: `node node_modules/vite/bin/vite.js ${dev ? '' : 'preview '}--config sandbox/vite.config.ts`,
    cwd: repository, url, reuseExistingServer: false,
  },
})
