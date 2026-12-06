import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const baseURL = process.env.BASE_URL ?? `http://localhost:${PORT}`;

/** e2e + axe — ใช้ Chrome ในเครื่อง (DECISIONS D-005), viewport 390px */
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  timeout: 45_000,
  use: {
    baseURL,
    channel: "chrome",
    locale: "th-TH",
    trace: "retain-on-failure",
    ...devices["Pixel 7"],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  },
  projects: [{ name: "mobile-chrome" }],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: `npm run start -- -p ${PORT}`,
        url: baseURL,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
