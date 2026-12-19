// Phase A GPU Performance Profiler & 36-District Visual QA Screenshot Suite.
// Run headed with GPU: npx playwright test tests/perf-qa.spec.mjs --project=chromium-gpu
// Records avg FPS, 1% low FPS, draw calls, triangles & GPU renderer label into perf-report.json,
// and captures 36 district entrance screenshots in tests/screenshots/<map>-<district>.png.

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";

const BASE_URL = process.env.PIXEL_SWARM_URL ?? "http://localhost:3077";
const SHOT_DIR = path.join(process.cwd(), "tests", "screenshots");
const REPORT_PATH = path.join(process.cwd(), "perf-report.json");

const MAPS = [
  {
    id: "tokyo",
    label: "Neo-Tokyo",
    districts: [
      { id: "tokyo_market", x: 0, y: 0 },
      { id: "tokyo_docks", x: 576, y: 0 },
      { id: "tokyo_spire", x: 0, y: -576 },
      { id: "tokyo_shrine", x: -576, y: 0 },
      { id: "tokyo_metro", x: 0, y: 576 },
      { id: "tokyo_rooftops", x: 576, y: -576 },
    ],
  },
  {
    id: "paris",
    label: "Lumière / Paris",
    districts: [
      { id: "paris_seine", x: 0, y: 0 },
      { id: "paris_louvre", x: 0, y: -540 },
      { id: "paris_eiffel", x: 0, y: 920 },
      { id: "paris_montmartre", x: -1180, y: -980 },
      { id: "paris_opera", x: 1180, y: -860 },
      { id: "paris_catacombs", x: -1120, y: 920 },
    ],
  },
  {
    id: "gotham",
    label: "New York / Gotham",
    districts: [
      { id: "gotham_cathedral", x: 0, y: 0 },
      { id: "gotham_chinatown", x: -420, y: -320 },
      { id: "gotham_harbor", x: 460, y: 360 },
      { id: "gotham_subway", x: -420, y: 360 },
      { id: "gotham_park", x: 420, y: -360 },
      { id: "gotham_rooftops", x: 0, y: -500 },
    ],
  },
  {
    id: "glade",
    label: "Emerald Glade",
    districts: [
      { id: "glade_heartwood", x: 0, y: 0 },
      { id: "glade_waterfall", x: 980, y: 0 },
      { id: "glade_temple", x: 0, y: -1020 },
      { id: "glade_druid", x: -980, y: -360 },
      { id: "glade_cliffs", x: 880, y: 960 },
      { id: "glade_cave", x: -920, y: 960 },
    ],
  },
  {
    id: "ember",
    label: "Ember Wastes",
    districts: [
      { id: "ember_bridges", x: 0, y: 0 },
      { id: "ember_fortress", x: 0, y: -1020 },
      { id: "ember_geysers", x: 980, y: -200 },
      { id: "ember_graveyard", x: -980, y: -260 },
      { id: "ember_village", x: -880, y: 940 },
      { id: "ember_vents", x: 900, y: 940 },
    ],
  },
  {
    id: "crypt",
    label: "Frozen Crypt",
    districts: [
      { id: "crypt_caverns", x: 0, y: 0 },
      { id: "crypt_lake", x: 980, y: 0 },
      { id: "crypt_cathedral", x: 0, y: -1020 },
      { id: "crypt_garden", x: -980, y: -300 },
      { id: "crypt_sarcophagus", x: -880, y: 940 },
      { id: "crypt_treasury", x: 900, y: 940 },
    ],
  },
];

const report = {
  generatedAt: new Date().toISOString(),
  renderer: "unknown",
  isHardwareGpu: false,
  maps: {},
};

test.beforeAll(() => {
  mkdirSync(SHOT_DIR, { recursive: true });
});

test.afterAll(() => {
  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");
});

for (const map of MAPS) {
  test(`perf-qa: ${map.label} (${map.id}) — 6 districts, 5-point perf profile & 6 screenshots`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(`${BASE_URL}/?biome=${map.id}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: new RegExp(map.label, "i") }).first().click();
    await page.getByRole("button", { name: /PLAY/i }).click();
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(800);

    // Detect WebGL renderer (GPU vs SwiftShader)
    const glInfo = await page.evaluate(() => {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") || c.getContext("webgl");
      if (!gl) return "no-webgl";
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    });
    report.renderer = glInfo;
    report.isHardwareGpu = !/swiftshader|llvmpipe|software/i.test(glInfo);

    const visitedIds = new Set();
    const samples = [];
    const fpsPool = [];

    for (let i = 0; i < map.districts.length; i++) {
      const d = map.districts[i];
      await page.evaluate(([tx, ty]) => {
        window.__pixelSwarmDebug?.teleportTo(tx, ty);
      }, [d.x, d.y]);
      await page.waitForTimeout(450);

      // Save district entrance screenshot
      const shotPath = path.join(SHOT_DIR, `${map.id}-${d.id}.png`);
      await page.screenshot({ path: shotPath });

      // Measure 5 points per map (first 5 districts)
      const dbg = await page.evaluate(() => {
        const w = window.__pixelSwarmDebug;
        return w ? { biome: w.biome, districtId: w.districtId, fps: w.fps, calls: w.calls, tris: w.triangles, maxCalls: w.maxDrawCalls } : null;
      });
      if (dbg?.districtId) visitedIds.add(dbg.districtId);
      if (dbg && i < 5) {
        samples.push({ district: d.id, fps: dbg.fps, calls: dbg.calls, tris: dbg.tris });
        fpsPool.push(dbg.fps);
      }
    }

    fpsPool.sort((a, b) => a - b);
    const avgFps = Math.round(fpsPool.reduce((s, v) => s + v, 0) / Math.max(1, fpsPool.length));
    const low1Pct = fpsPool[0] ?? 0;
    const avgCalls = Math.round(samples.reduce((s, v) => s + v.calls, 0) / Math.max(1, samples.length));
    const avgTris = Math.round(samples.reduce((s, v) => s + v.tris, 0) / Math.max(1, samples.length));

    report.maps[map.id] = {
      districtsVisited: visitedIds.size,
      avgFps,
      low1PctFps: low1Pct,
      avgDrawCalls: avgCalls,
      avgTriangles: avgTris,
      samples,
    };

    expect(visitedIds.size, `${map.id} must visit all 6 unique districts`).toBe(6);
    expect(errors, `Zero console errors on ${map.id}`).toEqual([]);
  });
}
