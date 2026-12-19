// 26 Achievements + Daily Seeded Rewards + Versioned Save Schema (v2) with migration.
// Kept import-free so `node --test` can test progression & save migration directly.

export type AchievementDef = {
  id: string;
  title: string;
  desc: string;
  target: number;
  stat:
    | "totalKills"
    | "bestTime"
    | "bestLevel"
    | "bossesKilled"
    | "evolutions"
    | "synergies"
    | "dailyCompleted"
    | "endlessRuns"
    | "mapsPlayed"
    | "weaponsUsed"
    | "goldEarned"
    | "runsPlayed"
    | "districtsFound"
    | "poisFound"
    | "loreFound"
    | "missionsWon"
    | "flawlessMissions"
    | "escortMissions";
  rewardGold: number;
  unlockLabel?: string;
};

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first_blood", title: "First Blood", desc: "Slay 25 enemies", target: 25, stat: "totalKills", rewardGold: 15 },
  { id: "swarm_breaker", title: "Swarm Breaker", desc: "Slay 250 enemies", target: 250, stat: "totalKills", rewardGold: 30 },
  { id: "vampire_slayer", title: "Vampire Slayer", desc: "Slay 1,000 enemies", target: 1000, stat: "totalKills", rewardGold: 60 },
  { id: "reaper_legend", title: "Reaper Legend", desc: "Slay 5,000 enemies", target: 5000, stat: "totalKills", rewardGold: 150, unlockLabel: "Crimson Aura Variant" },
  { id: "minute_one", title: "Growth Spurt", desc: "Survive 1:00 in a run", target: 60, stat: "bestTime", rewardGold: 15 },
  { id: "three_min", title: "Street Veteran", desc: "Survive 3:00 in a run", target: 180, stat: "bestTime", rewardGold: 35 },
  { id: "five_min", title: "Giant Among Foes", desc: "Survive 5:00 in a run", target: 300, stat: "bestTime", rewardGold: 60 },
  { id: "ten_min", title: "Survivor Supreme", desc: "Survive 10:00 in a run", target: 600, stat: "bestTime", rewardGold: 120, unlockLabel: "Gilded Variant" },
  { id: "lvl_5", title: "Quick Learner", desc: "Reach Level 5 in a run", target: 5, stat: "bestLevel", rewardGold: 15 },
  { id: "lvl_15", title: "Power Surge", desc: "Reach Level 15 in a run", target: 15, stat: "bestLevel", rewardGold: 40 },
  { id: "lvl_30", title: "Ascended", desc: "Reach Level 30 in a run", target: 30, stat: "bestLevel", rewardGold: 90 },
  { id: "boss_1", title: "Boss Hunter", desc: "Defeat 1 Boss", target: 1, stat: "bossesKilled", rewardGold: 30 },
  { id: "boss_5", title: "Sovereign Bane", desc: "Defeat 5 Bosses", target: 5, stat: "bossesKilled", rewardGold: 75 },
  { id: "boss_15", title: "Titan Crusher", desc: "Defeat 15 Bosses", target: 15, stat: "bossesKilled", rewardGold: 150, unlockLabel: "Neon Overlord Trim" },
  { id: "evo_1", title: "First Evolution", desc: "Evolve any weapon at Lv 8", target: 1, stat: "evolutions", rewardGold: 45 },
  { id: "evo_5", title: "Master Forger", desc: "Trigger 5 weapon evolutions", target: 5, stat: "evolutions", rewardGold: 100 },
  { id: "syn_1", title: "Synergist", desc: "Activate a Cross-Weapon Synergy", target: 1, stat: "synergies", rewardGold: 25 },
  { id: "syn_5", title: "Tactician", desc: "Activate 5 Cross-Weapon Synergies", target: 5, stat: "synergies", rewardGold: 75 },
  { id: "daily_1", title: "Daily Challenger", desc: "Complete 1 Daily Seeded Run", target: 1, stat: "dailyCompleted", rewardGold: 40 },
  { id: "daily_5", title: "Daily Champion", desc: "Complete 5 Daily Seeded Runs", target: 5, stat: "dailyCompleted", rewardGold: 110, unlockLabel: "Daily Crown Emblem" },
  { id: "endless_1", title: "Into Overdrive", desc: "Play an Endless Overdrive run", target: 1, stat: "endlessRuns", rewardGold: 30 },
  { id: "globe_trotter", title: "World Hopper", desc: "Play on 3 different maps", target: 3, stat: "mapsPlayed", rewardGold: 35 },
  { id: "all_maps", title: "Atlas Master", desc: "Play on all 6 maps", target: 6, stat: "mapsPlayed", rewardGold: 95, unlockLabel: "Parisian Brass Trim" },
  { id: "arsenal_3", title: "Armed & Ready", desc: "Try 3 starting weapons", target: 3, stat: "weaponsUsed", rewardGold: 25 },
  { id: "arsenal_6", title: "Full Arsenal", desc: "Try all 6 starting weapons", target: 6, stat: "weaponsUsed", rewardGold: 80, unlockLabel: "Overdrive Weapon Sheen" },
  { id: "gold_500", title: "Gilded Vault", desc: "Earn 500 total gold", target: 500, stat: "goldEarned", rewardGold: 50 },
  { id: "dist_6", title: "District Explorer", desc: "Discover 6 named districts", target: 6, stat: "districtsFound", rewardGold: 40 },
  { id: "dist_18", title: "World Cartographer", desc: "Discover 18 districts across maps", target: 18, stat: "districtsFound", rewardGold: 95, unlockLabel: "Cartographer Compass" },
  { id: "dist_36", title: "Master of Realms", desc: "Discover all 36 districts", target: 36, stat: "districtsFound", rewardGold: 180, unlockLabel: "Sovereign Explorer Trim" },
  { id: "poi_10", title: "Secret Hunter", desc: "Discover 10 Points of Interest", target: 10, stat: "poisFound", rewardGold: 45 },
  { id: "poi_40", title: "Master Explorer", desc: "Discover 40 Points of Interest", target: 40, stat: "poisFound", rewardGold: 120, unlockLabel: "Relic Aura" },
  { id: "lore_10", title: "Lore Seeker", desc: "Collect 10 Lore Tablets", target: 10, stat: "loreFound", rewardGold: 40 },
  { id: "lore_32", title: "Grand Archivist", desc: "Collect 32 Lore Tablets", target: 32, stat: "loreFound", rewardGold: 130, unlockLabel: "Archivist Mantle" },
  { id: "mission_1", title: "First Contract", desc: "Complete your first Mission", target: 1, stat: "missionsWon", rewardGold: 45 },
  { id: "mission_6", title: "World Operative", desc: "Complete 6 Missions", target: 6, stat: "missionsWon", rewardGold: 110, unlockLabel: "Operative Visor" },
  { id: "mission_flawless", title: "Flawless Runner", desc: "Complete a Flawless Mission", target: 1, stat: "flawlessMissions", rewardGold: 85, unlockLabel: "Flawless Gold Trim" },
  { id: "mission_escort", title: "Guardian Escort", desc: "Complete an Escort Mission", target: 1, stat: "escortMissions", rewardGold: 65 },
];

export type AchievementSave = {
  version: 4;
  stats: Record<AchievementDef["stat"], number>;
  unlocked: string[];
  mapsSeen: string[];
  weaponsSeen: string[];
  dailyClaimedDates: string[];
  discoveredDistricts: string[];
  discoveredPois: string[];
  collectedLore: string[];
  missionBestTimes: Record<string, number>;
  missionFlawless: string[];
};

export function defaultAchievementSave(): AchievementSave {
  return {
    version: 4,
    stats: {
      totalKills: 0,
      bestTime: 0,
      bestLevel: 0,
      bossesKilled: 0,
      evolutions: 0,
      synergies: 0,
      dailyCompleted: 0,
      endlessRuns: 0,
      mapsPlayed: 0,
      weaponsUsed: 0,
      goldEarned: 0,
      runsPlayed: 0,
      districtsFound: 0,
      poisFound: 0,
      loreFound: 0,
      missionsWon: 0,
      flawlessMissions: 0,
      escortMissions: 0,
    },
    unlocked: [],
    mapsSeen: [],
    weaponsSeen: [],
    dailyClaimedDates: [],
    discoveredDistricts: [],
    discoveredPois: [],
    collectedLore: [],
    missionBestTimes: {},
    missionFlawless: [],
  };
}

/** Migrates v1/v2/v3/partial/corrupt save payloads into the v4 AchievementSave schema. */
export function migrateAchievementSave(raw: unknown): AchievementSave {
  const def = defaultAchievementSave();
  if (!raw || typeof raw !== "object") return def;
  const r = raw as Record<string, unknown>;
  const rawStats = (r.stats && typeof r.stats === "object" ? r.stats : r) as Record<string, unknown>;
  const stats = { ...def.stats };
  for (const k of Object.keys(def.stats) as AchievementDef["stat"][]) {
    const v = rawStats[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) stats[k] = Math.floor(v);
  }
  const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const mapsSeen = Array.from(new Set(strArr(r.mapsSeen)));
  const weaponsSeen = Array.from(new Set(strArr(r.weaponsSeen)));
  const discoveredDistricts = Array.from(new Set(strArr(r.discoveredDistricts)));
  const discoveredPois = Array.from(new Set(strArr(r.discoveredPois)));
  const collectedLore = Array.from(new Set(strArr(r.collectedLore)));
  const missionFlawless = Array.from(new Set(strArr(r.missionFlawless)));
  const missionBestTimes: Record<string, number> = {};
  if (r.missionBestTimes && typeof r.missionBestTimes === "object") {
    for (const [k, v] of Object.entries(r.missionBestTimes as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isFinite(v) && v > 0) missionBestTimes[k] = Math.floor(v);
    }
  }
  stats.mapsPlayed = Math.max(stats.mapsPlayed, mapsSeen.length);
  stats.weaponsUsed = Math.max(stats.weaponsUsed, weaponsSeen.length);
  stats.districtsFound = Math.max(stats.districtsFound, discoveredDistricts.length);
  stats.poisFound = Math.max(stats.poisFound, discoveredPois.length);
  stats.loreFound = Math.max(stats.loreFound, collectedLore.length);
  stats.missionsWon = Math.max(stats.missionsWon, Object.keys(missionBestTimes).length);
  stats.flawlessMissions = Math.max(stats.flawlessMissions, missionFlawless.length);

  return {
    version: 4,
    stats,
    unlocked: Array.from(new Set(strArr(r.unlocked))),
    mapsSeen,
    weaponsSeen,
    dailyClaimedDates: Array.from(new Set(strArr(r.dailyClaimedDates))).slice(-14),
    discoveredDistricts,
    discoveredPois,
    collectedLore,
    missionBestTimes,
    missionFlawless,
  };
}

export type RunTelemetry = {
  kills: number;
  time: number;
  level: number;
  gold: number;
  bossesKilled: number;
  evolutions: number;
  synergies: number;
  mode: string;
  biome: string;
  startWeapon: string;
  dailyDate: string;
  discoveredDistricts?: string[];
  discoveredPois?: string[];
  collectedLore?: string[];
  missionId?: string;
  missionWon?: boolean;
  missionFlawless?: boolean;
  missionVariant?: string;
};

/** Applies completed run telemetry, evaluates newly unlocked achievements & daily reward gold. */
export function recordRunAchievements(
  prev: AchievementSave,
  run: RunTelemetry,
): { next: AchievementSave; newlyUnlocked: AchievementDef[]; bonusGold: number } {
  const mapsSeen = prev.mapsSeen.includes(run.biome) ? prev.mapsSeen : [...prev.mapsSeen, run.biome];
  const weaponsSeen = prev.weaponsSeen.includes(run.startWeapon) ? prev.weaponsSeen : [...prev.weaponsSeen, run.startWeapon];
  const discoveredDistricts = Array.from(new Set([...prev.discoveredDistricts, ...(run.discoveredDistricts ?? [])]));
  const discoveredPois = Array.from(new Set([...prev.discoveredPois, ...(run.discoveredPois ?? [])]));
  const collectedLore = Array.from(new Set([...prev.collectedLore, ...(run.collectedLore ?? [])]));
  const missionBestTimes = { ...prev.missionBestTimes };
  const missionFlawless = [...prev.missionFlawless];
  if (run.missionId && run.missionWon) {
    const prevBest = missionBestTimes[run.missionId];
    if (!prevBest || run.time < prevBest) missionBestTimes[run.missionId] = Math.max(1, Math.floor(run.time));
    if (run.missionFlawless && !missionFlawless.includes(run.missionId)) missionFlawless.push(run.missionId);
  }
  const dailyClaimed =
    run.mode === "daily" && !prev.dailyClaimedDates.includes(run.dailyDate)
      ? [...prev.dailyClaimedDates, run.dailyDate].slice(-14)
      : prev.dailyClaimedDates;
  const isNewDaily = dailyClaimed.length > prev.dailyClaimedDates.length;

  const stats: AchievementSave["stats"] = {
    totalKills: prev.stats.totalKills + Math.max(0, run.kills),
    bestTime: Math.max(prev.stats.bestTime, Math.max(0, run.time)),
    bestLevel: Math.max(prev.stats.bestLevel, Math.max(0, run.level)),
    bossesKilled: prev.stats.bossesKilled + Math.max(0, run.bossesKilled),
    evolutions: prev.stats.evolutions + Math.max(0, run.evolutions),
    synergies: prev.stats.synergies + Math.max(0, run.synergies),
    dailyCompleted: prev.stats.dailyCompleted + (run.mode === "daily" ? 1 : 0),
    endlessRuns: prev.stats.endlessRuns + (run.mode === "endless" ? 1 : 0),
    mapsPlayed: mapsSeen.length,
    weaponsUsed: weaponsSeen.length,
    goldEarned: prev.stats.goldEarned + Math.max(0, run.gold),
    runsPlayed: prev.stats.runsPlayed + 1,
    districtsFound: discoveredDistricts.length,
    poisFound: discoveredPois.length,
    loreFound: collectedLore.length,
    missionsWon: prev.stats.missionsWon + (run.missionId && run.missionWon ? 1 : 0),
    flawlessMissions: prev.stats.flawlessMissions + (run.missionId && run.missionWon && run.missionFlawless ? 1 : 0),
    escortMissions: prev.stats.escortMissions + (run.missionId && run.missionWon && run.missionVariant === "escort" ? 1 : 0),
  };

  const unlockedSet = new Set(prev.unlocked);
  const newlyUnlocked: AchievementDef[] = [];
  let bonusGold = isNewDaily ? 25 : 0; // Daily Seeded bonus gold reward

  for (const a of ACHIEVEMENTS) {
    if (!unlockedSet.has(a.id) && stats[a.stat] >= a.target) {
      unlockedSet.add(a.id);
      newlyUnlocked.push(a);
      bonusGold += a.rewardGold;
    }
  }

  return {
    next: {
      version: 4,
      stats,
      unlocked: Array.from(unlockedSet),
      mapsSeen,
      weaponsSeen,
      dailyClaimedDates: dailyClaimed,
      discoveredDistricts,
      discoveredPois,
      collectedLore,
      missionBestTimes,
      missionFlawless,
    },
    newlyUnlocked,
    bonusGold,
  };
}
