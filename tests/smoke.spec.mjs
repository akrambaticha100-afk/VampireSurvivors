// Playwright E2E smoke test: loads each of the 6 Pixel Swarm maps on http://localhost:3077,
// visits every district on each map, checks F3 debug budgets & M-key full-screen map,
// logs real per-map FPS & draw-call telemetry, and asserts zero console or uncaught page errors.
// Run with: npx playwright test tests/smoke.spec.mjs

import { test, expect } from "@playwright/test";

const BASE_URL = process.env.PIXEL_SWARM_URL ?? "http://localhost:3077";

const MAP_DISTRICTS = [
  {
    id: "tokyo",
    label: "Neo-Tokyo",
    spots: [
      [0, 0], [576, 0], [0, -576], [-576, 0], [0, 576], [576, -576],
    ],
  },
  {
    id: "paris",
    label: "Lumière / Paris",
    spots: [
      [0, 0], [0, -540], [0, 920], [-1180, -980], [1180, -860], [-1120, 920],
    ],
  },
  {
    id: "gotham",
    label: "New York / Gotham",
    spots: [
      [0, 0], [-420, -320], [460, 360], [-420, 360], [420, -360], [0, -500],
    ],
  },
  {
    id: "glade",
    label: "Emerald Glade",
    spots: [
      [0, 0], [980, 0], [0, -1020], [-980, -360], [880, 960], [-920, 960],
    ],
  },
  {
    id: "ember",
    label: "Ember Wastes",
    spots: [
      [0, 0], [0, -1020], [980, -200], [-980, -260], [-880, 940], [900, 940],
    ],
  },
  {
    id: "crypt",
    label: "Frozen Crypt",
    spots: [
      [0, 0], [980, 0], [0, -1020], [-980, -300], [-880, 940], [900, 940],
    ],
  },
];

for (const map of MAP_DISTRICTS) {
  test(`world-e2e: ${map.label} (${map.id}) visits all 6 districts, M-map, F3 overlay with 0 console errors`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(`${BASE_URL}/?biome=${map.id}`, { waitUntil: "networkidle" });
    const playBtn = page.getByRole("button", { name: /PLAY/i });
    await expect(playBtn).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(map.label).first()).toBeVisible({ timeout: 5000 });
    // Ensure the requested biome card is active before clicking PLAY
    await page.getByRole("button", { name: new RegExp(map.label, "i") }).first().click();
    await playBtn.click();

    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(700);

    // Toggle F3 debug overlay
    await page.keyboard.press("F3");
    await page.waitForTimeout(350);

    // Visit every district on this map
    const visitedNames = new Set();
    for (const [x, y] of map.spots) {
      await page.evaluate(([tx, ty]) => {
        window.__pixelSwarmDebug?.teleportTo(tx, ty);
      }, [x, y]);
      await page.waitForTimeout(320);
      const dName = await page.evaluate(() => window.__pixelSwarmDebug?.district ?? "");
      if (dName) visitedNames.add(dName);
    }

    // Open & close M-key Full-Screen World Map
    await page.keyboard.press("m");
    await expect(page.getByRole("dialog", { name: /World Map/i })).toBeVisible({ timeout: 5000 });
    await page.keyboard.press("m");

    const metrics = await page.evaluate(() => {
      const d = window.__pixelSwarmDebug;
      return d ? { biome: d.biome, fps: d.fps, calls: d.calls, maxDrawCalls: d.maxDrawCalls, tris: d.triangles } : null;
    });
    console.log(
      `[METRICS] ${map.id}: Biome=${metrics?.biome} FPS=${metrics?.fps ?? "?"} Draws=${metrics?.calls ?? "?"}/${metrics?.maxDrawCalls ?? "?"} Tris=${metrics?.tris ?? "?"} UniqueDistricts=${visitedNames.size} (${Array.from(visitedNames).join(" -> ")})`,
    );

    expect(metrics).not.toBeNull();
    expect(metrics.biome).toBe(map.id);
    expect(visitedNames.size, `${map.id} must visit all 6 unique districts`).toBe(6);
    expect(metrics.calls).toBeLessThanOrEqual(metrics.maxDrawCalls);
    expect(errors, `Unexpected errors on ${map.id}: ${errors.join("; ")}`).toEqual([]);
  });
}
