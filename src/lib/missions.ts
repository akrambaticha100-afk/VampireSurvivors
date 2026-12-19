// Phase B: Mission System — 30 hand-designed missions (5 per map across all 6 maps)
// Variants: Reach Point B, Timed Dash, Escort/Deliver, Gauntlet, Boss Gate.
// Kept import-free so `node --test` can verify the mission state machine, fail/win conditions & determinism.

export type MissionBiomeId = "glade" | "ember" | "crypt" | "tokyo" | "paris" | "gotham";
export type MissionVariant = "reach" | "timed" | "escort" | "gauntlet" | "boss_gate";

export type MissionDef = {
  id: string;
  biome: MissionBiomeId;
  variant: MissionVariant;
  title: string;
  briefing: string;
  startX: number;
  startY: number;
  goalX: number;
  goalY: number;
  goalRadius: number;
  timeLimit?: number; // seconds for Timed Dash
  escortMaxHp?: number; // HP for Escort NPC
  rewardGold: number;
  gateBossName?: string;
};

export type MissionStatus = "active" | "won" | "failed";

export type MissionRuntime = {
  def: MissionDef;
  flawless: boolean;
  showPath: boolean;
  status: MissionStatus;
  failReason: string;
  elapsed: number;
  timeLeft: number; // >0 for timed
  distance: number;
  escortX: number;
  escortY: number;
  escortHp: number;
  escortMaxHp: number;
  gateBossSpawned: boolean;
  gateBossDefeated: boolean;
  checkpointX: number;
  checkpointY: number;
  checkpointName: string;
};

export const MISSION_VARIANT_LABELS: Record<MissionVariant, string> = {
  reach: "Reach Point B",
  timed: "Timed Dash",
  escort: "Escort / Deliver",
  gauntlet: "Hazard Gauntlet",
  boss_gate: "Boss Gate",
};

export const MISSIONS: MissionDef[] = [
  // --- NEO-TOKYO (5) ---
  {
    id: "tokyo_m1_reach",
    biome: "tokyo",
    variant: "reach",
    title: "Neon Night Run",
    briefing: "Cross from Neon Market to Corporate Spire Plaza without falling.",
    startX: 0, startY: 0, goalX: 0, goalY: -576, goalRadius: 52, rewardGold: 45,
  },
  {
    id: "tokyo_m2_timed",
    biome: "tokyo",
    variant: "timed",
    title: "Monorail Express",
    briefing: "Sprint to Industrial Docks before the grid locks down. POIs add +12s.",
    startX: 0, startY: 0, goalX: 576, goalY: 0, goalRadius: 52, timeLimit: 48, rewardGold: 55,
  },
  {
    id: "tokyo_m3_escort",
    biome: "tokyo",
    variant: "escort",
    title: "Data Courier",
    briefing: "Escort the cyber-courier safely to Old Town Shrine Alleys.",
    startX: 0, startY: 0, goalX: -576, goalY: 0, goalRadius: 56, escortMaxHp: 140, rewardGold: 65,
  },
  {
    id: "tokyo_m4_gauntlet",
    biome: "tokyo",
    variant: "gauntlet",
    title: "Voltage Corridor",
    briefing: "Survive rapid hover-traffic power surges down to Underground Metro Hub.",
    startX: 0, startY: 0, goalX: 0, goalY: 576, goalRadius: 52, rewardGold: 60,
  },
  {
    id: "tokyo_m5_boss",
    biome: "tokyo",
    variant: "boss_gate",
    title: "Sky-Garden Takedown",
    briefing: "Reach Rooftop Gardens and defeat the Sky-Garden Mantis to extract.",
    startX: 0, startY: 0, goalX: 576, goalY: -576, goalRadius: 56, rewardGold: 85, gateBossName: "SKY-GARDEN MANTIS",
  },

  // --- LUMIÈRE / PARIS (5) ---
  {
    id: "paris_m1_reach",
    biome: "paris",
    variant: "reach",
    title: "March to the Eiffel",
    briefing: "Cross the Seine from Notre-Dame and reach the Eiffel Tower arch.",
    startX: 24, startY: 0, goalX: 0, goalY: 920, goalRadius: 64, rewardGold: 50,
  },
  {
    id: "paris_m2_timed",
    biome: "paris",
    variant: "timed",
    title: "Twilight Louvre Sprint",
    briefing: "Reach the Louvre Glass Pyramid before curfew. POIs add +12s.",
    startX: 24, startY: 0, goalX: 0, goalY: -480, goalRadius: 60, timeLimit: 42, rewardGold: 55,
  },
  {
    id: "paris_m3_escort",
    biome: "paris",
    variant: "escort",
    title: "Expedition Envoy",
    briefing: "Escort the painter envoy up Montmartre Hill to the white basilica.",
    startX: 24, startY: 0, goalX: -1180, goalY: -980, goalRadius: 68, escortMaxHp: 160, rewardGold: 75,
  },
  {
    id: "paris_m4_gauntlet",
    biome: "paris",
    variant: "gauntlet",
    title: "Opera Fog Run",
    briefing: "Brave Seine fog surges across the eastern bridges to the Opera Quarter.",
    startX: 24, startY: 0, goalX: 1180, goalY: -860, goalRadius: 68, rewardGold: 70,
  },
  {
    id: "paris_m5_boss",
    biome: "paris",
    variant: "boss_gate",
    title: "Catacombs Reckoning",
    briefing: "Reach the Paris Catacombs entrance and defeat the Ossuary Knight.",
    startX: 24, startY: 0, goalX: -1120, goalY: 920, goalRadius: 64, rewardGold: 90, gateBossName: "OSSUARY KNIGHT",
  },

  // --- NEW YORK / GOTHAM (5) ---
  {
    id: "gotham_m1_reach",
    biome: "gotham",
    variant: "reach",
    title: "Midnight Precinct",
    briefing: "Fight through rain-soaked avenues from Cathedral Square to Midtown Rooftops.",
    startX: 0, startY: 26, goalX: 0, goalY: -500, goalRadius: 52, rewardGold: 45,
  },
  {
    id: "gotham_m2_timed",
    biome: "gotham",
    variant: "timed",
    title: "Chinatown Dead Drop",
    briefing: "Reach Chinatown-Noir Alleys before the spotlight lockdown. POIs add +12s.",
    startX: 0, startY: 26, goalX: -420, goalY: -320, goalRadius: 54, timeLimit: 45, rewardGold: 55,
  },
  {
    id: "gotham_m3_escort",
    biome: "gotham",
    variant: "escort",
    title: "Harbor Witness",
    briefing: "Escort the informant safely to Gotham Harbor & Pier.",
    startX: 0, startY: 26, goalX: 460, goalY: 360, goalRadius: 56, escortMaxHp: 150, rewardGold: 65,
  },
  {
    id: "gotham_m4_gauntlet",
    biome: "gotham",
    variant: "gauntlet",
    title: "Subway Blackout",
    briefing: "Survive cab explosions & searchlights down to Subway & Elevated Rail.",
    startX: 0, startY: 26, goalX: -420, goalY: 360, goalRadius: 56, rewardGold: 60,
  },
  {
    id: "gotham_m5_boss",
    biome: "gotham",
    variant: "boss_gate",
    title: "Park Shadow Gate",
    briefing: "Reach Gothic Central Park and vanquish the Park Shadow Stalker.",
    startX: 0, startY: 26, goalX: 420, goalY: -360, goalRadius: 56, rewardGold: 85, gateBossName: "PARK SHADOW STALKER",
  },

  // --- EMERALD GLADE (5) ---
  {
    id: "glade_m1_reach",
    biome: "glade",
    variant: "reach",
    title: "Pilgrimage of Roots",
    briefing: "Traverse Ancient Heartwood to the Sunken Ruined Temple.",
    startX: 0, startY: 0, goalX: 0, goalY: -1020, goalRadius: 62, rewardGold: 45,
  },
  {
    id: "glade_m2_timed",
    biome: "glade",
    variant: "timed",
    title: "Cascade Dash",
    briefing: "Race to Waterfall River Crossing before the mist closes in. POIs add +12s.",
    startX: 0, startY: 0, goalX: 980, goalY: 0, goalRadius: 62, timeLimit: 52, rewardGold: 55,
  },
  {
    id: "glade_m3_escort",
    biome: "glade",
    variant: "escort",
    title: "Druid Seedbearer",
    briefing: "Escort the forest spirit safely to Druid Mushroom Grove.",
    startX: 0, startY: 0, goalX: -980, goalY: -360, goalRadius: 64, escortMaxHp: 150, rewardGold: 70,
  },
  {
    id: "glade_m4_gauntlet",
    biome: "glade",
    variant: "gauntlet",
    title: "Highland Ridge Gauntlet",
    briefing: "Endure dense spore storms up to Highland Cliff Paths.",
    startX: 0, startY: 0, goalX: 880, goalY: 960, goalRadius: 64, rewardGold: 65,
  },
  {
    id: "glade_m5_boss",
    biome: "glade",
    variant: "boss_gate",
    title: "Cavern Seal",
    briefing: "Reach Hidden Moss Cavern and defeat the Cavern Broodmother.",
    startX: 0, startY: 0, goalX: -920, goalY: 960, goalRadius: 64, rewardGold: 85, gateBossName: "CAVERN BROODMOTHER",
  },

  // --- EMBER WASTES (5) ---
  {
    id: "ember_m1_reach",
    biome: "ember",
    variant: "reach",
    title: "Obsidian March",
    briefing: "Cross Magma Bridges to the Obsidian Fortress Ruin.",
    startX: 0, startY: 0, goalX: 0, goalY: -1020, goalRadius: 64, rewardGold: 50,
  },
  {
    id: "ember_m2_timed",
    biome: "ember",
    variant: "timed",
    title: "Geyser Rush",
    briefing: "Beat the eruption timer to Scalding Geyser Fields. POIs add +12s.",
    startX: 0, startY: 0, goalX: 980, goalY: -200, goalRadius: 64, timeLimit: 50, rewardGold: 60,
  },
  {
    id: "ember_m3_escort",
    biome: "ember",
    variant: "escort",
    title: "Ashen Relic",
    briefing: "Escort the relic bearer to Charred Ash Village.",
    startX: 0, startY: 0, goalX: -880, goalY: 940, goalRadius: 64, escortMaxHp: 150, rewardGold: 70,
  },
  {
    id: "ember_m4_gauntlet",
    biome: "ember",
    variant: "gauntlet",
    title: "Caldera Firestorm",
    briefing: "Survive nonstop volcanic eruptions to Ember Vent Caldera.",
    startX: 0, startY: 0, goalX: 900, goalY: 940, goalRadius: 64, rewardGold: 65,
  },
  {
    id: "ember_m5_boss",
    biome: "ember",
    variant: "boss_gate",
    title: "Wyrmbone Gate",
    briefing: "Reach Wyrmbone Graveyard and defeat the Bonewyrm Revenant.",
    startX: 0, startY: 0, goalX: -980, goalY: -260, goalRadius: 64, rewardGold: 90, gateBossName: "BONEWYRM REVENANT",
  },

  // --- FROZEN CRYPT (5) ---
  {
    id: "crypt_m1_reach",
    biome: "crypt",
    variant: "reach",
    title: "Aurora Pilgrimage",
    briefing: "Cross Glacier Caverns to the Buried Cathedral Crypt.",
    startX: 0, startY: 0, goalX: 0, goalY: -1020, goalRadius: 64, rewardGold: 50,
  },
  {
    id: "crypt_m2_timed",
    biome: "crypt",
    variant: "timed",
    title: "Thin-Ice Sprint",
    briefing: "Dash across Thin-Ice Frozen Lake before the blizzard freezes you. POIs add +12s.",
    startX: 0, startY: 0, goalX: 980, goalY: 0, goalRadius: 64, timeLimit: 50, rewardGold: 60,
  },
  {
    id: "crypt_m3_escort",
    biome: "crypt",
    variant: "escort",
    title: "Lantern Keeper",
    briefing: "Protect the warmth-bearer all the way to Ice-Sculpture Gardens.",
    startX: 0, startY: 0, goalX: -980, goalY: -300, goalRadius: 64, escortMaxHp: 150, rewardGold: 70,
  },
  {
    id: "crypt_m4_gauntlet",
    biome: "crypt",
    variant: "gauntlet",
    title: "Sarcophagus Gauntlet",
    briefing: "Endure freezing crypt hazards down to Sarcophagus Halls.",
    startX: 0, startY: 0, goalX: -880, goalY: 940, goalRadius: 64, rewardGold: 65,
  },
  {
    id: "crypt_m5_boss",
    biome: "crypt",
    variant: "boss_gate",
    title: "Treasury Unlock",
    briefing: "Reach Hidden Frost Treasury and defeat the Vault Frost-Warden.",
    startX: 0, startY: 0, goalX: 900, goalY: 940, goalRadius: 64, rewardGold: 90, gateBossName: "VAULT FROST-WARDEN",
  },
];

export function getMissionById(id: string): MissionDef | undefined {
  return MISSIONS.find((m) => m.id === id);
}

export function getMissionsForBiome(biome: MissionBiomeId): MissionDef[] {
  return MISSIONS.filter((m) => m.biome === biome);
}

export function createMissionRuntime(def: MissionDef, flawless: boolean, showPath: boolean): MissionRuntime {
  const dist = Math.hypot(def.goalX - def.startX, def.goalY - def.startY);
  return {
    def,
    flawless,
    showPath,
    status: "active",
    failReason: "",
    elapsed: 0,
    timeLeft: def.timeLimit ?? 0,
    distance: dist,
    escortX: def.startX + 12,
    escortY: def.startY,
    escortHp: def.escortMaxHp ?? 0,
    escortMaxHp: def.escortMaxHp ?? 0,
    gateBossSpawned: false,
    gateBossDefeated: false,
    checkpointX: def.startX,
    checkpointY: def.startY,
    checkpointName: "Start",
  };
}

/** Pure mission state machine step for unit tests & simulation. */
export function stepMissionRuntime(
  ms: MissionRuntime,
  dt: number,
  playerX: number,
  playerY: number,
): { spawnGateBoss: boolean; won: boolean; failed: boolean } {
  if (ms.status !== "active") return { spawnGateBoss: false, won: false, failed: false };
  ms.elapsed += dt;
  ms.distance = Math.hypot(ms.def.goalX - playerX, ms.def.goalY - playerY);

  // Timed Dash countdown
  if (ms.def.variant === "timed") {
    ms.timeLeft = Math.max(0, ms.timeLeft - dt);
    if (ms.timeLeft <= 0) {
      ms.status = "failed";
      ms.failReason = "Time expired before reaching Point B";
      return { spawnGateBoss: false, won: false, failed: true };
    }
  }

  // Escort NPC moves toward goal when player is within 140px
  if (ms.def.variant === "escort") {
    if (ms.escortHp <= 0) {
      ms.status = "failed";
      ms.failReason = "Escort target was defeated";
      return { spawnGateBoss: false, won: false, failed: true };
    }
    const pDist = Math.hypot(playerX - ms.escortX, playerY - ms.escortY);
    if (pDist < 150) {
      const gx = ms.def.goalX - ms.escortX;
      const gy = ms.def.goalY - ms.escortY;
      const gd = Math.hypot(gx, gy) || 1;
      const spd = 46;
      ms.escortX += (gx / gd) * spd * dt;
      ms.escortY += (gy / gd) * spd * dt;
    }
    const escortGoalDist = Math.hypot(ms.def.goalX - ms.escortX, ms.def.goalY - ms.escortY);
    if (escortGoalDist <= ms.def.goalRadius && ms.distance <= ms.def.goalRadius * 1.6) {
      ms.status = "won";
      return { spawnGateBoss: false, won: true, failed: false };
    }
    return { spawnGateBoss: false, won: false, failed: false };
  }

  // Boss Gate: reaching Point B spawns the Gatekeeper; defeating it wins!
  if (ms.def.variant === "boss_gate") {
    if (!ms.gateBossSpawned && ms.distance <= ms.def.goalRadius + 30) {
      ms.gateBossSpawned = true;
      return { spawnGateBoss: true, won: false, failed: false };
    }
    if (ms.gateBossSpawned && ms.gateBossDefeated) {
      ms.status = "won";
      return { spawnGateBoss: false, won: true, failed: false };
    }
    return { spawnGateBoss: false, won: false, failed: false };
  }

  // Reach Point B / Timed Dash / Gauntlet win check
  if (ms.distance <= ms.def.goalRadius) {
    ms.status = "won";
    return { spawnGateBoss: false, won: true, failed: false };
  }

  return { spawnGateBoss: false, won: false, failed: false };
}
