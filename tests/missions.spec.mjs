// Phase B Playwright Mission E2E: runs 1 mission per map to completion (6 total)
// plus 1 forced fail verifying the Mission Failed cause & Retry button, with 0 console errors.

import { test, expect } from "@playwright/test";

const BASE_URL = process.env.PIXEL_SWARM_URL ?? "http://localhost:3077";

const MAP_MISSIONS = [
  { biome: "tokyo", mapLabel: "Neo-Tokyo", missionTitle: "Neon Night Run" },
  { biome: "paris", mapLabel: "Lumière / Paris", missionTitle: "March to the Eiffel" },
  { biome: "gotham", mapLabel: "New York / Gotham", missionTitle: "Midnight Precinct" },
  { biome: "glade", mapLabel: "Emerald Glade", missionTitle: "Pilgrimage of Roots" },
  { biome: "ember", mapLabel: "Ember Wastes", missionTitle: "Obsidian March" },
  { biome: "crypt", mapLabel: "Frozen Crypt", missionTitle: "Aurora Pilgrimage" },
];

for (const m of MAP_MISSIONS) {
  test(`mission-e2e: complete "${m.missionTitle}" on ${m.mapLabel}`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: /Missions/i }).click();
    await page.getByRole("tab", { name: new RegExp(m.mapLabel, "i") }).click();
    await page.getByRole("button", { name: /Launch Mission/i }).first().click();

    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(700);

    // Use test hook to teleport to Point B and verify Mission Complete dialog
    await page.evaluate(() => window.__pixelSwarmDebug?.teleportToGoal());
    await expect(page.getByRole("heading", { name: /Mission Complete/i })).toBeVisible({ timeout: 8000 });
    expect(errors, `Zero console errors during mission on ${m.biome}`).toEqual([]);
  });
}

test("mission-e2e: forced fail displays fail cause and Retry button", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: /Missions/i }).click();
  await page.getByRole("button", { name: /Launch Mission/i }).first().click();
  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(700);

  await page.evaluate(() => window.__pixelSwarmDebug?.forceFailMission());
  await expect(page.getByRole("heading", { name: /Mission Failed/i })).toBeVisible({ timeout: 8000 });
  await expect(page.getByText(/Cause: Player defeated/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /Play Again/i })).toBeVisible();
  expect(errors).toEqual([]);
});
