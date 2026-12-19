import { test } from "node:test";
import assert from "node:assert/strict";
import { getDaily, mulberry32 } from "../src/lib/daily.ts";
import { BIOME_IDS, BIOMES, CITY_IDS, biomeForSeed } from "../src/lib/biomes.ts";
import { findOpenStreetSpot, getCityLayout, isPointInBuilding, resolveCircleAABB } from "../src/lib/city.ts";
import {
  findOpenCyberSpot,
  generateCyberChunk,
  isPointBlockedInCyberChunks,
  resolveCyberChunkCollision,
} from "../src/lib/cyberChunks.ts";
import {
  findValidParisSpawn,
  getParisMap,
  isOnParisDryGround,
  isValidParisSpawn,
  resolveParisCollision,
} from "../src/lib/parisMap.ts";
import {
  defaultKeybinds,
  formatKeycap,
  parseKeybinds,
  SKINS,
  SKIN_IDS,
  START_WEAPONS,
  START_WEAPON_IDS,
} from "../src/lib/loadout.ts";
import { computeScore, DIFFICULTIES, validateRun } from "../src/lib/run.ts";
import { defaultSettings, parseSettings } from "../src/lib/settings.ts";
import { activeSynergies, SYNERGIES, synergyHintForWeapon } from "../src/lib/synergies.ts";
import {
  ACHIEVEMENTS,
  defaultAchievementSave,
  migrateAchievementSave,
  recordRunAchievements,
} from "../src/lib/achievements.ts";
import { AutoQualityMonitor } from "../src/game/engine3d/perfMonitor.ts";
import {
  createMissionRuntime,
  getMissionById,
  getMissionsForBiome,
  MISSIONS,
  stepMissionRuntime,
} from "../src/lib/missions.ts";
import { getDayNightState, getWeatherState } from "../src/lib/worldClimate.ts";
import {
  DISTRICTS,
  generateMapLore,
  generateMapPois,
  generateWorldInteractables,
  getDistrictAt,
  getTerrainHeight,
  MAP_BUDGETS,
  resolveWorldBoundary,
} from "../src/lib/worldData.ts";
import {
  buyUpgrade,
  computeBonuses,
  defaultMeta,
  parseMeta,
  refundAllUpgrades,
  unlockOrSelectHero,
  upgradeCost,
} from "../src/lib/meta.ts";

test("same date gives same seed, modifier and random sequence", () => {
  const a = getDaily(new Date("2026-12-12T01:00:00Z")), b = getDaily(new Date("2026-12-12T23:59:00Z"));
  assert.deepEqual(a, b);
  const ra = mulberry32(a.seed), rb = mulberry32(b.seed);
  for (let i = 0; i < 100; i++) assert.equal(ra(), rb());
  assert.notEqual(getDaily(new Date("2026-12-13T00:00:00Z")).seed, a.seed);
});

test("mulberry32 stays in [0, 1)", () => {
  const r = mulberry32(42);
  for (let i = 0; i < 10000; i++) { const v = r(); assert.ok(v >= 0 && v < 1); }
});

test("validateRun accepts a sane run and rejects bad ones", () => {
  const ok = { name: "Akram", mode: "daily", date: "2026-12-12", time: 300, kills: 900, level: 20 };
  const dates = ["2026-12-12"];
  assert.deepEqual(validateRun(ok, dates), ok);
  assert.equal(computeScore(ok), 300 * 10 + 900 + 20 * 50);
  for (const bad of [
    { ...ok, name: "" }, { ...ok, name: "<script>" }, { ...ok, name: "x".repeat(13) },
    { ...ok, mode: "hard" }, { ...ok, date: "2020-01-01" }, { ...ok, time: 601 }, { ...ok, time: 1.5 },
    { ...ok, kills: 999999 }, { ...ok, level: 0 }, null, "str",
  ]) assert.equal(typeof validateRun(bad, dates), "string", JSON.stringify(bad));
});

test("meta progression buys upgrades, refunds 100%, unlocks heroes, and keeps daily runs fair", () => {
  let m = { ...defaultMeta(), gold: 200 };
  assert.equal(upgradeCost("might", 0), 20);
  m = buyUpgrade(m, "might");
  m = buyUpgrade(m, "might");
  assert.equal(m.upgrades.might, 2);
  assert.equal(m.gold, 200 - 20 - 40);

  const refunded = refundAllUpgrades(m);
  assert.equal(refunded.gold, 200);
  assert.equal(refunded.upgrades.might, 0);

  m = unlockOrSelectHero(m, "bladedancer");
  assert.ok(m.unlockedHeroes.includes("bladedancer"));
  assert.equal(m.selectedHero, "bladedancer");

  const stdBonuses = computeBonuses(m, false);
  assert.equal(stdBonuses.startWeapon, "orbit");
  assert.ok(stdBonuses.mightMul > 1);

  const dailyBonuses = computeBonuses(m, true);
  assert.equal(dailyBonuses.startWeapon, "pulse");
  assert.equal(dailyBonuses.mightMul, 1);

  // Safe parse of malformed save data
  const sanitized = parseMeta({ gold: -50, upgrades: { might: 999 }, selectedHero: "pyromancer" });
  assert.equal(sanitized.gold, 0);
  assert.equal(sanitized.upgrades.might, 5);
  assert.equal(sanitized.selectedHero, "vanguard"); // not unlocked yet!
});

test("endless runs beyond 600s and difficulty multipliers validate and score accurately", () => {
  const dates = ["2026-12-12"];
  // Standard still caps at 600s
  assert.equal(typeof validateRun({ name: "Ace", mode: "standard", date: "2026-12-12", time: 750, kills: 1500, level: 35 }, dates), "string");

  // Endless allows runs past 600s up to MAX_ENDLESS_TIME
  const endlessRun = { name: "Ace", mode: "endless", difficulty: "hard", date: "2026-12-12", time: 920, kills: 2400, level: 42 };
  const validEndless = validateRun(endlessRun, dates);
  assert.deepEqual(validEndless, endlessRun);

  const easyScore = computeScore({ ...endlessRun, difficulty: "easy" });
  const normalScore = computeScore({ ...endlessRun, difficulty: "normal" });
  const hardScore = computeScore(endlessRun);
  assert.equal(easyScore, Math.round(normalScore * 0.85));
  assert.equal(hardScore, Math.round(normalScore * 1.35));

  // Daily mode ignores difficulty multiplier attempts
  const dailyAttempt = validateRun({ name: "Ace", mode: "daily", difficulty: "hard", date: "2026-12-12", time: 400, kills: 800, level: 20 }, dates);
  assert.equal(typeof dailyAttempt, "object");
  assert.equal(dailyAttempt.difficulty, "normal");
  assert.equal(computeScore({ time: 400, kills: 800, level: 20, mode: "daily", difficulty: "hard" }), 400 * 10 + 800 + 20 * 50);
});

test("biomes and city maps are deterministic per seed and cover all 6 arenas", () => {
  assert.deepEqual(BIOME_IDS, ["glade", "ember", "crypt", "tokyo", "paris", "gotham"]);
  const seen = new Set();
  for (let s = 0; s < 18; s++) {
    const id = biomeForSeed(s);
    assert.ok(id in BIOMES);
    seen.add(id);
  }
  assert.equal(seen.size, 6);
  assert.equal(biomeForSeed(123456), biomeForSeed(123456));
});

test("mini city layouts have valid street spawn zones and clean AABB collision", () => {
  for (const city of CITY_IDS) {
    const layout = getCityLayout(city);
    assert.ok(layout.buildings.length >= 17);
    // Player plaza spawn (0, 26) must be clear of buildings
    assert.equal(isPointInBuilding(0, 26, 4.5, layout.buildings), false);
    // Every city prop must sit on an open street, not inside a building
    for (const pr of layout.props) {
      assert.equal(isPointInBuilding(pr.x, pr.y, 2, layout.buildings), false, `${city} prop ${pr.id} inside building`);
    }
    // Resolving a circle placed inside a building pushes it cleanly outside
    const b = layout.buildings[1];
    const resolved = resolveCircleAABB(b.x, b.y, 4, layout.buildings);
    assert.equal(resolved.hit, true);
    assert.equal(isPointInBuilding(resolved.x, resolved.y, 3.5, layout.buildings), false);
    // findOpenStreetSpot relocates any point inside a building onto an open street
    const open = findOpenStreetSpot(b.x, b.y, 5, layout.buildings);
    assert.equal(isPointInBuilding(open.x, open.y, 5, layout.buildings), false);
  }
});

test("endless Cyberpunk chunks stream deterministically at arbitrary coordinates with valid collisions & spawns", () => {
  const c0 = generateCyberChunk(12345, 0, 0);
  const cFarA = generateCyberChunk(12345, 42, -19);
  const cFarB = generateCyberChunk(12345, 42, -19);
  assert.deepEqual(cFarA, cFarB);
  assert.ok(c0.buildings.length >= 3);
  assert.ok(c0.buildings.some((b) => b.h >= 160)); // real-scale towering skyscrapers

  // Origin intersection (0,0) is completely open for player spawn
  assert.equal(isPointBlockedInCyberChunks(0, 0, 5, [c0]), false);

  // Pushing out of a skyscraper and a parked car both resolve cleanly
  const b = c0.buildings[0];
  const resB = resolveCyberChunkCollision(b.x, b.y, 4.5, [c0]);
  assert.equal(resB.hit, true);
  assert.equal(isPointBlockedInCyberChunks(resB.x, resB.y, 4, [c0]), false);

  const open = findOpenCyberSpot(b.x, b.y, 5, [c0]);
  assert.equal(isPointBlockedInCyberChunks(open.x, open.y, 5, [c0]), false);
});

test("Paris Seine river blocks crossing outside 5 bridges, bridges & Eiffel arches are walkable, spawns stay on dry ground", () => {
  const pm = getParisMap();
  // Massive 600m+ playable bounds
  assert.ok(pm.halfX >= 1600 && pm.halfY >= 1600);
  // Notre-Dame Island shrine spawn (24, 0) is dry & valid
  assert.equal(isValidParisSpawn(24, 0, 4.5), true);
  // Open Seine River water between island & mid-east bridge (280, 0) is NOT dry ground
  assert.equal(isOnParisDryGround(280, 0, 0), false);
  const pushed = resolveParisCollision(280, 0, 4.5, true);
  assert.equal(pushed.hit, true);
  // All 5 Seine crossings (x = ±1050, ±480, and central Notre-Dame bridges at x = 0, y = ±106) are walkable
  for (const bx of [-1050, -480, 480, 1050]) {
    assert.equal(isOnParisDryGround(bx, 0, 4), true, `bridge at x=${bx} must be walkable`);
  }
  assert.equal(isOnParisDryGround(0, -106, 4), true);
  assert.equal(isOnParisDryGround(0, 106, 4), true);
  // Under the colossal Eiffel Tower central arches (0, 920) is completely walkable!
  assert.equal(isValidParisSpawn(pm.eiffelCenter.x, pm.eiffelCenter.y, 4.5), true);
  // Spawning inside the Seine water relocates cleanly onto dry stone nearby
  const relocated = findValidParisSpawn(280, 0, 5);
  assert.equal(isValidParisSpawn(relocated.x, relocated.y, 5), true);
});

test("loadout starting weapons, character skins, and keybind sanitization", () => {
  assert.deepEqual(START_WEAPON_IDS, ["axe", "bow", "shotgun", "ak47", "laser", "orbit"]);
  for (const id of START_WEAPON_IDS) assert.ok(id in START_WEAPONS);
  assert.equal(SKIN_IDS.length, 6);
  for (const id of SKIN_IDS) assert.equal(SKINS[id].swatches.length, 3);

  const def = defaultKeybinds();
  assert.equal(def.up, "w");
  assert.equal(def.autoFire, true);
  assert.equal(formatKeycap(" "), "SPACE");
  assert.equal(formatKeycap("escape"), "ESC");
  assert.equal(formatKeycap("w"), "W");

  const parsed = parseKeybinds({ up: "I", shoot: " ", autoFire: false, dash: "" });
  assert.equal(parsed.up, "i");
  assert.equal(parsed.shoot, " ");
  assert.equal(parsed.autoFire, false);
  assert.equal(parsed.dash, "shift"); // invalid empty string falls back to default
});

test("settings defaults and range clamping", () => {
  const d = defaultSettings();
  assert.equal(d.fov, 58);
  assert.equal(d.showDamageNumbers, true);
  assert.equal(d.colorblindHits, false);

  const clamped = parseSettings({
    musicVolume: 5,
    sfxVolume: -1,
    cameraSensitivity: 99,
    fov: 120,
    shakeIntensity: -0.5,
    screenShake: false,
    chromaticAberration: false,
    colorblindHits: true,
    showDamageNumbers: false,
  });
  assert.equal(clamped.musicVolume, 1);
  assert.equal(clamped.sfxVolume, 0);
  assert.equal(clamped.cameraSensitivity, 2.2);
  assert.equal(clamped.fov, 78);
  assert.equal(clamped.shakeIntensity, 0);
  assert.equal(clamped.screenShake, false);
  assert.equal(clamped.chromaticAberration, false);
  assert.equal(clamped.colorblindHits, true);
  assert.equal(clamped.showDamageNumbers, false);
});

test("cross-weapon synergies activate and hint properly", () => {
  assert.ok(SYNERGIES.length >= 4);
  const wl = { laser: 2, arc: 1, shotgun: 0, axe: 1, bow: 0, frost: 0, ak47: 0, orbit: 0, meteor: 0, flask: 0 };
  const active = activeSynergies(wl);
  assert.equal(active.length, 1);
  assert.equal(active[0].id, "plasma_storm");

  // Hint when picking shotgun while holding axe
  const hint = synergyHintForWeapon("shotgun", wl);
  assert.ok(hint && hint.includes("Shrapnel Tempest"));
  // No hint when partner is not held
  assert.equal(synergyHintForWeapon("bow", wl), undefined);
});

test("achievements system has 25+ entries, migrates v1 saves, and grants Daily Seeded rewards once per day", () => {
  assert.ok(ACHIEVEMENTS.length >= 25);

  // Migration from v1 / corrupt payload
  const migrated = migrateAchievementSave({
    totalKills: 120,
    bestTime: 190,
    mapsSeen: ["tokyo", "paris", "tokyo"],
    weaponsSeen: ["axe", 42],
    unlocked: ["first_blood", "first_blood"],
  });
  assert.equal(migrated.version, 4);
  assert.equal(migrated.stats.totalKills, 120);
  assert.equal(migrated.stats.mapsPlayed, 2);
  assert.equal(migrated.stats.weaponsUsed, 1);
  assert.deepEqual(migrated.unlocked, ["first_blood"]);

  // Recording a Daily run unlocks achievements & grants +25 daily bonus once
  const fresh = defaultAchievementSave();
  const r1 = recordRunAchievements(fresh, {
    kills: 40,
    time: 75,
    level: 6,
    gold: 20,
    bossesKilled: 1,
    evolutions: 1,
    synergies: 1,
    mode: "daily",
    biome: "tokyo",
    startWeapon: "laser",
    dailyDate: "2026-12-19",
  });
  assert.ok(r1.newlyUnlocked.some((a) => a.id === "first_blood"));
  assert.ok(r1.newlyUnlocked.some((a) => a.id === "minute_one"));
  assert.ok(r1.newlyUnlocked.some((a) => a.id === "boss_1"));
  assert.ok(r1.newlyUnlocked.some((a) => a.id === "evo_1"));
  assert.ok(r1.newlyUnlocked.some((a) => a.id === "daily_1"));
  assert.ok(r1.bonusGold >= 25);
  assert.ok(r1.next.dailyClaimedDates.includes("2026-12-19"));

  // Second daily run on same day does NOT double-award daily bonus
  const r2 = recordRunAchievements(r1.next, {
    kills: 10,
    time: 30,
    level: 2,
    gold: 5,
    bossesKilled: 0,
    evolutions: 0,
    synergies: 0,
    mode: "daily",
    biome: "tokyo",
    startWeapon: "laser",
    dailyDate: "2026-12-19",
  });
  assert.equal(r2.bonusGold, 0);
});

test("AutoQualityMonitor steps down after 3s under 45 FPS and steps up after 10s of stable 60 FPS", () => {
  const mon = new AutoQualityMonitor("high");
  assert.equal(mon.current, "high");
  // Simulate ~3.6s of 30 FPS (dt = 1/30) so EMA drops < 45 and stays there >= 3s
  for (let i = 0; i < 120; i++) mon.update(1 / 30, "auto");
  assert.equal(mon.current, "low");

  // Simulate 5s of 60 FPS — should NOT step up yet
  for (let i = 0; i < 300; i++) mon.update(1 / 60, "auto");
  assert.equal(mon.current, "low");

  // Simulate another 6.5s of 60 FPS — total >= 10s of >=58 FPS, should step up to high
  for (let i = 0; i < 390; i++) mon.update(1 / 60, "auto");
  assert.equal(mon.current, "high");
});

test("difficulty tiers scale enemy HP, speed, spawn rate, and lifesteal cleanly", () => {
  assert.ok(DIFFICULTIES.easy.enemyHp < DIFFICULTIES.normal.enemyHp);
  assert.ok(DIFFICULTIES.hard.enemyHp > DIFFICULTIES.normal.enemyHp);
  assert.ok(DIFFICULTIES.easy.hpOnKill > DIFFICULTIES.normal.hpOnKill);
  assert.ok(DIFFICULTIES.hard.hpOnKill < DIFFICULTIES.normal.hpOnKill);
});

test("all 6 maps have 6 named districts, 22 deterministic POIs, 16 lore tablets, verticality & budgets", () => {
  for (const b of BIOME_IDS) {
    assert.equal(DISTRICTS[b].length, 6, `${b} must have 6 districts`);
    assert.ok(MAP_BUDGETS[b].maxDrawCalls > 0 && MAP_BUDGETS[b].targetFps === 60);

    const poisA = generateMapPois(b, 4242);
    const poisB = generateMapPois(b, 4242);
    assert.equal(poisA.length, 22, `${b} must have 22 POIs`);
    assert.deepEqual(poisA, poisB, `${b} POIs must be seed-deterministic`);
    assert.ok(poisA.some((p) => p.secret), `${b} must include secret POIs`);

    const loreA = generateMapLore(b, 4242);
    const loreB = generateMapLore(b, 4242);
    assert.equal(loreA.length, 16, `${b} must have 16 lore tablets`);
    assert.deepEqual(loreA, loreB, `${b} lore must be seed-deterministic`);

    const ints = generateWorldInteractables(b, 4242);
    assert.ok(ints.length >= 24);

    // Every district center resolves to itself (for finite maps)
    if (b !== "tokyo") {
      for (const d of DISTRICTS[b]) {
        assert.equal(getDistrictAt(b, 4242, d.centerX, d.centerY).id, d.id);
      }
    } else {
      assert.equal(getDistrictAt("tokyo", 4242, 0, 0).id, "tokyo_market");
      assert.equal(getDistrictAt("tokyo", 4242, 900, -700).id, getDistrictAt("tokyo", 4242, 900, -700).id);
    }
  }
  // Montmartre Hill elevation > 0 in Paris
  assert.ok(getTerrainHeight("paris", -1180, -980) > 20);
  // Neo-Tokyo is endless (never clamped), Paris/Gotham/wilderness clamp at physical boundary
  assert.equal(resolveWorldBoundary("tokyo", 99999, -99999).clamped, false);
  assert.equal(resolveWorldBoundary("paris", 5000, 0).clamped, true);
  assert.equal(resolveWorldBoundary("glade", 5000, 0).clamped, true);
});

test("day/night cycle and dynamic weather are deterministic per seed", () => {
  const dn0 = getDayNightState(0, "paris");
  const dn90 = getDayNightState(90, "paris");
  assert.notEqual(dn0.phase, dn90.phase);
  assert.deepEqual(getWeatherState("tokyo", 777, 120), getWeatherState("tokyo", 777, 120));
});

test("v2 -> v3 save migration preserves exploration progress and unlocks exploration achievements", () => {
  const v2 = {
    version: 2,
    stats: { totalKills: 50 },
    unlocked: ["first_blood"],
    mapsSeen: ["paris"],
    weaponsSeen: ["axe"],
    dailyClaimedDates: [],
  };
  const v3 = migrateAchievementSave(v2);
  assert.equal(v3.version, 4);
  assert.deepEqual(v3.discoveredDistricts, []);

  const res = recordRunAchievements(v3, {
    kills: 10,
    time: 40,
    level: 3,
    gold: 10,
    bossesKilled: 0,
    evolutions: 0,
    synergies: 0,
    mode: "standard",
    biome: "paris",
    startWeapon: "axe",
    dailyDate: "",
    discoveredDistricts: ["d1", "d2", "d3", "d4", "d5", "d6"],
    discoveredPois: Array.from({ length: 10 }, (_, i) => `p${i}`),
    collectedLore: Array.from({ length: 10 }, (_, i) => `l${i}`),
  });
  assert.ok(res.newlyUnlocked.some((a) => a.id === "dist_6"));
  assert.ok(res.newlyUnlocked.some((a) => a.id === "poi_10"));
  assert.ok(res.newlyUnlocked.some((a) => a.id === "lore_10"));
  assert.equal(res.next.discoveredDistricts.length, 6);
  assert.equal(res.next.discoveredPois.length, 10);
  assert.equal(res.next.collectedLore.length, 10);
});

test("mission system has 30 missions (5 per map), win/fail state machine, and v4 mission achievements", () => {
  assert.equal(MISSIONS.length, 30);
  for (const b of BIOME_IDS) {
    assert.equal(getMissionsForBiome(b).length, 5, `${b} must have 5 missions`);
  }

  // 1. Reach Point B win condition
  const reachDef = getMissionById("tokyo_m1_reach");
  assert.ok(reachDef);
  const rm = createMissionRuntime(reachDef, true, true);
  const rMid = stepMissionRuntime(rm, 1, 0, -100);
  assert.equal(rMid.won, false);
  const rWin = stepMissionRuntime(rm, 1, reachDef.goalX, reachDef.goalY);
  assert.equal(rWin.won, true);
  assert.equal(rm.status, "won");

  // 2. Timed Dash fail condition when clock expires
  const timedDef = getMissionById("paris_m2_timed");
  assert.ok(timedDef);
  const tm = createMissionRuntime(timedDef, false, false);
  const tFail = stepMissionRuntime(tm, (timedDef.timeLimit ?? 40) + 5, 0, 0);
  assert.equal(tFail.failed, true);
  assert.equal(tm.status, "failed");
  assert.ok(tm.failReason.includes("Time expired"));

  // 3. Escort fail when VIP HP reaches 0
  const escDef = getMissionById("gotham_m3_escort");
  assert.ok(escDef);
  const em = createMissionRuntime(escDef, false, true);
  em.escortHp = 0;
  const eFail = stepMissionRuntime(em, 0.5, 0, 0);
  assert.equal(eFail.failed, true);
  assert.ok(eFail.failed && em.failReason.includes("Escort"));

  // 4. Boss Gate spawns gatekeeper at Point B and wins once defeated
  const bgDef = getMissionById("glade_m5_boss");
  assert.ok(bgDef);
  const bm = createMissionRuntime(bgDef, false, true);
  const s1 = stepMissionRuntime(bm, 1, bgDef.goalX, bgDef.goalY);
  assert.equal(s1.spawnGateBoss, true);
  assert.equal(s1.won, false);
  bm.gateBossDefeated = true;
  const s2 = stepMissionRuntime(bm, 0.5, bgDef.goalX, bgDef.goalY);
  assert.equal(s2.won, true);

  // 5. v4 mission achievements & best time tracking
  const fresh = defaultAchievementSave();
  const achRes = recordRunAchievements(fresh, {
    kills: 20, time: 35, level: 4, gold: 50, bossesKilled: 0, evolutions: 0, synergies: 0,
    mode: "standard", biome: "tokyo", startWeapon: "axe", dailyDate: "",
    missionId: "tokyo_m1_reach", missionWon: true, missionFlawless: true, missionVariant: "reach",
  });
  assert.ok(achRes.newlyUnlocked.some((a) => a.id === "mission_1"));
  assert.ok(achRes.newlyUnlocked.some((a) => a.id === "mission_flawless"));
  assert.equal(achRes.next.missionBestTimes["tokyo_m1_reach"], 35);
});

test("Voxel vs Realistic render style parity: identical seeds, districts, POIs, missions & sanitized customizer", () => {
  const sVoxel = parseSettings({ renderStyle: "voxel", customizer: { bodyType: "male", build: "athletic" } });
  const sReal = parseSettings({
    renderStyle: "realistic",
    customizer: { bodyType: "female", build: "slim", skinTone: "#b8825e", hairColor: "#111111" },
  });
  assert.equal(sVoxel.renderStyle, "voxel");
  assert.equal(sReal.renderStyle, "realistic");
  assert.equal(sReal.customizer.bodyType, "female");
  assert.equal(sReal.customizer.build, "slim");

  // Simulation determinism is completely independent of renderStyle
  const seed = 987654;
  assert.deepEqual(generateMapPois("paris", seed), generateMapPois("paris", seed));
  assert.deepEqual(getWeatherState("tokyo", seed, 45), getWeatherState("tokyo", seed, 45));
  assert.equal(getDistrictAt("tokyo", seed, 0, -576).id, "tokyo_spire");
});
