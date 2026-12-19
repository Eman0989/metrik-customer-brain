import { defineConfig } from "@playwright/test";
import { frontend } from "./preflight.mjs";
export default defineConfig({
  testDir: ".",
  testMatch: "demo.spec.mjs",
  globalSetup: "./setup.mjs",
  workers: 1,
  retries: 0,
  timeout: 35000,
  expect: { timeout: 8000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "report" }]],
  use: {
    baseURL: frontend,
    browserName: "chromium",
    channel: process.env.METRIK_BROWSER || undefined,
    viewport: { width: 1440, height: 960 },
    serviceWorkers: "block",
    trace: "off",
    screenshot: "only-on-failure",
    video: "off",
  },
});
