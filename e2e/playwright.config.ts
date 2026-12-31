import { defineConfig, devices } from "@playwright/test"

const chrome = process.env.E2E_CHROME
const browser = { ...devices["Desktop Chrome"], ...(chrome && { launchOptions: { executablePath: chrome } }) }

/** The website must be running already: E2E_BASE_URL, with the data of seed.ts. */
export default defineConfig({
  testDir: "./tests",
  outputDir: "./results",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: [["list"], ["html", { outputFolder: "report", open: "never" }], ...(process.env.CI ? ([["github"]] as [["github"]]) : [])],
  use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3060", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "computer", use: { ...browser, viewport: { width: 1280, height: 900 } } },
    // Only the checks that depend on the width.
    { name: "phone", use: { ...browser, viewport: { width: 390, height: 844 }, hasTouch: true }, testMatch: /accessibility|layout|finding/ },
  ],
})
