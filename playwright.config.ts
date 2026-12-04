import { defineConfig, devices } from "@playwright/test";

// Not 4321, the astro dev default: a running dev server must never be tested in place of the built dist/.
const PORT = 4322;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Same command as `pnpm preview` (package.json). --ignore-lock keeps astro preview in the foreground:
    // Astro 7 auto-backgrounds when it detects a coding agent, which makes Playwright see an early exit.
    command: `astro preview --ignore-lock --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
