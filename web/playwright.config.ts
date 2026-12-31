import { defineConfig, devices } from "@playwright/test";

const PORT = 4174;
const CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: CI ? 1 : 2,
  // three.js をソフトウェアで描くので、開くまでが遅い
  timeout: 120_000,
  expect: { timeout: 30_000 },
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}/`,
    viewport: { width: 1440, height: 880 },
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 880 },
        // three.js の WebGL を GPU の無い所でも描く
        launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
      },
    },
  ],
  webServer: {
    command: CI
      ? `npx vite build && npx vite preview --port ${PORT} --strictPort`
      : `npx vite --port ${PORT} --strictPort`,
    env: { VITE_BASE: "/" },
    port: PORT,
    reuseExistingServer: !CI,
    timeout: 180_000,
  },
});
