import { defineConfig, devices } from "@playwright/test";

// 設定ページの見本（?demo）を本物のブラウザで操作する試験（e2e/）。 開発サーバーを別の番号で立てる
const PORT = 4174;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 2,
  // three.js をソフトウェアで描くので、開くまでが遅い
  expect: { timeout: 15_000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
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
    command: `npx vite --port ${PORT} --strictPort`,
    env: { VITE_BASE: "/" },
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
});
