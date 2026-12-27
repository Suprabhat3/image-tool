import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PW_PORT ?? 3217);

/**
 * Browser tests against the production build (run `pnpm build` first).
 * They use the Chrome already installed on this computer, so there is no
 * browser to download. Set PW_CHANNEL=msedge to use Edge instead.
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  // Drawing pages can take a few seconds on a busy computer.
  expect: { timeout: 15_000 },
  // Each worker is a whole Chrome; more than two starves computers that are short of memory.
  workers: 2,
  fullyParallel: true,
  reporter: "list",
  outputDir: "test-results",
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: process.env.PW_CHANNEL ?? "chrome",
    serviceWorkers: "block",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", testIgnore: /mobile-layout/, use: { viewport: { width: 1280, height: 900 } } },
    // The screens where touch or a small display matters most.
    { name: "phone", testMatch: /sign-pdf|passwords|mobile-layout/, use: { ...devices["Pixel 7"], channel: process.env.PW_CHANNEL ?? "chrome" } },
  ],
  webServer: {
    command: `pnpm exec next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
