import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  use: { launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined } },
})
