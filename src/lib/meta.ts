// Permanent between-run progression (Gold, Armory upgrades, Hero classes).
// Kept import-free so `node --test` can load and verify all math directly.

export type HeroId = "vanguard" | "bladedancer" | "arcanist" | "pyromancer";
export type StartWeaponId = "pulse" | "orbit" | "arc" | "meteor";

export type HeroDef = {
  id: HeroId;
  name: string;
  cost: number;
  weapon: StartWeaponId;
  weaponName: string;
  perk: string;
  might?: number;
  speed?: number;
  cd?: number;
  area?: number;
  dur?: number;
};

export const HEROES: Record<HeroId, HeroDef> = {
  vanguard: {
    id: "vanguard",
    name: "Vanguard",
    cost: 0,
    weapon: "pulse",
    weaponName: "Pulse Rifle",
    perk: "+5% weapon damage",
    might: 1.05,
  },
  bladedancer: {
    id: "bladedancer",
    name: "Blade Dancer",
    cost: 45,
    weapon: "orbit",
    weaponName: "Orbit Blades",
    perk: "+15% move speed",
    speed: 1.15,
  },
  arcanist: {
    id: "arcanist",
    name: "Arcanist",
    cost: 75,
    weapon: "arc",
    weaponName: "Chain Arc",
    perk: "-10% cooldown, +10% area",
    cd: 0.9,
    area: 1.1,
  },
  pyromancer: {
    id: "pyromancer",
    name: "Pyromancer",
    cost: 110,
    weapon: "meteor",
    weaponName: "Skyfire Tome",
    perk: "+15% damage, +15% duration",
    might: 1.15,
    dur: 1.15,
  },
};

export const HERO_IDS = Object.keys(HEROES) as HeroId[];

export type MetaUpgradeId =
  | "might"
  | "vitality"
  | "haste"
  | "swiftness"
  | "greed"
  | "wisdom"
  | "magnetism"
  | "reroll"
  | "revival";

export type MetaUpgradeDef = {
  id: MetaUpgradeId;
  name: string;
  desc: string;
  maxRank: number;
  baseCost: number;
};

export const META_UPGRADES: Record<MetaUpgradeId, MetaUpgradeDef> = {
  might: { id: "might", name: "Power Seal", desc: "+6% damage per rank", maxRank: 5, baseCost: 20 },
  vitality: { id: "vitality", name: "Heartstone", desc: "+15% HP & +0.25/s regen", maxRank: 5, baseCost: 18 },
  haste: { id: "haste", name: "Quickcast", desc: "-5% weapon cooldown", maxRank: 5, baseCost: 25 },
  swiftness: { id: "swiftness", name: "Windboots", desc: "+6% move speed", maxRank: 4, baseCost: 18 },
  greed: { id: "greed", name: "Golden Idol", desc: "+20% gold found", maxRank: 5, baseCost: 15 },
  wisdom: { id: "wisdom", name: "Scholar Crest", desc: "+8% XP gained", maxRank: 5, baseCost: 20 },
  magnetism: { id: "magnetism", name: "Lodestone Ring", desc: "+20% pickup range", maxRank: 4, baseCost: 15 },
  reroll: { id: "reroll", name: "Fate Dice", desc: "+1 level-up reroll", maxRank: 3, baseCost: 30 },
  revival: { id: "revival", name: "Phoenix Sigil", desc: "+1 revival at 50% HP", maxRank: 1, baseCost: 120 },
};

export const META_UPGRADE_IDS = Object.keys(META_UPGRADES) as MetaUpgradeId[];

export type MetaState = {
  gold: number;
  upgrades: Record<MetaUpgradeId, number>;
  unlockedHeroes: HeroId[];
  selectedHero: HeroId;
  totalKills: number;
  bestTime: number;
};

export function defaultMeta(): MetaState {
  return {
    gold: 0,
    upgrades: Object.fromEntries(META_UPGRADE_IDS.map((id) => [id, 0])) as Record<MetaUpgradeId, number>,
    unlockedHeroes: ["vanguard"],
    selectedHero: "vanguard",
    totalKills: 0,
    bestTime: 0,
  };
}

export function parseMeta(raw: unknown): MetaState {
  const base = defaultMeta();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.gold === "number" && Number.isFinite(obj.gold) && obj.gold >= 0) {
    base.gold = Math.floor(obj.gold);
  }
  if (obj.upgrades && typeof obj.upgrades === "object") {
    const u = obj.upgrades as Record<string, unknown>;
    for (const id of META_UPGRADE_IDS) {
      const v = u[id];
      if (typeof v === "number" && Number.isInteger(v) && v >= 0) {
        base.upgrades[id] = Math.min(META_UPGRADES[id].maxRank, v);
      }
    }
  }
  if (Array.isArray(obj.unlockedHeroes)) {
    const valid = obj.unlockedHeroes.filter((h): h is HeroId => typeof h === "string" && h in HEROES);
    base.unlockedHeroes = Array.from(new Set<HeroId>(["vanguard", ...valid]));
  }
  if (typeof obj.selectedHero === "string" && obj.selectedHero in HEROES && base.unlockedHeroes.includes(obj.selectedHero as HeroId)) {
    base.selectedHero = obj.selectedHero as HeroId;
  }
  if (typeof obj.totalKills === "number" && obj.totalKills >= 0) base.totalKills = Math.floor(obj.totalKills);
  if (typeof obj.bestTime === "number" && obj.bestTime >= 0) base.bestTime = Math.floor(obj.bestTime);
  return base;
}

export function upgradeCost(id: MetaUpgradeId, rank: number): number | null {
  const def = META_UPGRADES[id];
  if (rank >= def.maxRank) return null;
  return def.baseCost * (rank + 1);
}

export function buyUpgrade(state: MetaState, id: MetaUpgradeId): MetaState {
  const rank = state.upgrades[id];
  const cost = upgradeCost(id, rank);
  if (cost === null || state.gold < cost) return state;
  return {
    ...state,
    gold: state.gold - cost,
    upgrades: { ...state.upgrades, [id]: rank + 1 },
  };
}

export function refundAllUpgrades(state: MetaState): MetaState {
  let refund = 0;
  const fresh = Object.fromEntries(META_UPGRADE_IDS.map((id) => [id, 0])) as Record<MetaUpgradeId, number>;
  for (const id of META_UPGRADE_IDS) {
    const rank = state.upgrades[id];
    for (let r = 0; r < rank; r++) refund += META_UPGRADES[id].baseCost * (r + 1);
  }
  return { ...state, gold: state.gold + refund, upgrades: fresh };
}

export function unlockOrSelectHero(state: MetaState, id: HeroId): MetaState {
  if (state.unlockedHeroes.includes(id)) {
    return { ...state, selectedHero: id };
  }
  const cost = HEROES[id].cost;
  if (state.gold < cost) return state;
  return {
    ...state,
    gold: state.gold - cost,
    unlockedHeroes: [...state.unlockedHeroes, id],
    selectedHero: id,
  };
}

export type RunBonuses = {
  heroId: HeroId;
  startWeapon: StartWeaponId;
  mightMul: number;
  maxHpMul: number;
  regenAdd: number;
  cdMul: number;
  speedMul: number;
  areaMul: number;
  durMul: number;
  goldMul: number;
  xpMul: number;
  magnetMul: number;
  rerolls: number;
  revives: number;
};

export function computeBonuses(state: MetaState, isDaily: boolean): RunBonuses {
  if (isDaily) {
    // Daily seeded runs keep combat stats fair for all players while still letting Greed boost gold banked!
    return {
      heroId: "vanguard",
      startWeapon: "pulse",
      mightMul: 1,
      maxHpMul: 1,
      regenAdd: 0,
      cdMul: 1,
      speedMul: 1,
      areaMul: 1,
      durMul: 1,
      goldMul: 1 + 0.2 * state.upgrades.greed,
      xpMul: 1,
      magnetMul: 1,
      rerolls: 0,
      revives: 0,
    };
  }
  const u = state.upgrades;
  const h = HEROES[state.selectedHero];
  return {
    heroId: h.id,
    startWeapon: h.weapon,
    mightMul: (1 + 0.06 * u.might) * (h.might ?? 1),
    maxHpMul: 1 + 0.15 * u.vitality,
    regenAdd: 0.25 * u.vitality,
    cdMul: Math.pow(0.95, u.haste) * (h.cd ?? 1),
    speedMul: (1 + 0.06 * u.swiftness) * (h.speed ?? 1),
    areaMul: h.area ?? 1,
    durMul: h.dur ?? 1,
    goldMul: 1 + 0.2 * u.greed,
    xpMul: 1 + 0.08 * u.wisdom,
    magnetMul: 1 + 0.2 * u.magnetism,
    rerolls: u.reroll,
    revives: u.revival,
  };
}
