import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 90_000,
  retries: 0,
  workers: 1,
  projects: [
    {
      name: "chromium-headless",
      use: { browserName: "chromium", headless: true },
    },
    {
      name: "chromium-gpu",
      use: {
        browserName: "chromium",
        headless: false,
        viewport: { width: 1280, height: 720 },
        launchOptions: {
          args: [
            "--use-angle=default",
            "--enable-gpu-rasterization",
            "--ignore-gpu-blocklist",
          ],
        },
      },
    },
  ],
});
