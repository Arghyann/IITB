import { defineConfig, devices } from "@playwright/test";

// The evaluator starts the UI and API itself, so there is deliberately no `webServer` here.
const baseURL = process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:5173";

export default defineConfig({
  testDir: "./tests",
  // Tests share one warehouse (24 cells), so run serially to avoid fighting over locations.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [
    ["list"],
    ["json", { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || "report.json" }],
  ],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
