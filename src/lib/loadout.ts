// Pre-game loadout configuration: selectable starting weapons, character skins, and rebindable controls.
// Kept import-free so `node --test` can load and verify persistence & sanitization directly.

export type StartWeaponId = "axe" | "bow" | "shotgun" | "ak47" | "laser" | "orbit";

export type StartWeaponDef = {
  id: StartWeaponId;
  name: string;
  desc: string;
  dmgTag: string;
  rateTag: string;
  rangeTag: string;
  color: string;
};

export const START_WEAPONS: Record<StartWeaponId, StartWeaponDef> = {
  axe: {
    id: "axe",
    name: "Battle Axe",
    desc: "Heavy spinning thrown voxel axe with high knockback",
    dmgTag: "DMG High",
    rateTag: "RATE Med",
    rangeTag: "Cleave",
    color: "#ef7d57",
  },
  bow: {
    id: "bow",
    name: "Hunter Bow",
    desc: "Fast aimed energy arrows that pierce through foes",
    dmgTag: "DMG Med",
    rateTag: "RATE Fast",
    rangeTag: "Pierce",
    color: "#a7f070",
  },
  shotgun: {
    id: "shotgun",
    name: "Shotgun",
    desc: "Wide short-range pellet spread with heavy knockback",
    dmgTag: "DMG High",
    rateTag: "RATE Slow",
    rangeTag: "Spread",
    color: "#ffcd75",
  },
  ak47: {
    id: "ak47",
    name: "AK-47",
    desc: "Rapid-fire automatic ballistic bullets with slight spread",
    dmgTag: "DMG Med",
    rateTag: "RATE Rapid",
    rangeTag: "Auto",
    color: "#f4f4f4",
  },
  laser: {
    id: "laser",
    name: "Ion Laser",
    desc: "Instant glowing energy beam piercing enemies in a line",
    dmgTag: "DMG High",
    rateTag: "RATE Med",
    rangeTag: "Line Beam",
    color: "#73eff7",
  },
  orbit: {
    id: "orbit",
    name: "Orbit Blades",
    desc: "Spinning 3D voxel blades slicing everything around you",
    dmgTag: "DMG Med",
    rateTag: "RATE Orbit",
    rangeTag: "360° Aura",
    color: "#41a6f6",
  },
};

export const START_WEAPON_IDS = Object.keys(START_WEAPONS) as StartWeaponId[];

export type SkinId = "cyber" | "crimson" | "emerald" | "golden" | "shadow" | "frost";

export type SkinDef = {
  id: SkinId;
  name: string;
  subtitle: string;
  swatches: [string, string, string];
};

export const SKINS: Record<SkinId, SkinDef> = {
  cyber: {
    id: "cyber",
    name: "Cyber Blue",
    subtitle: "Armored visor helm",
    swatches: ["#3b5dc9", "#41a6f6", "#73eff7"],
  },
  crimson: {
    id: "crimson",
    name: "Crimson Hunter",
    subtitle: "Scarlet hood & embers",
    swatches: ["#b13e53", "#ef7d57", "#ffcd75"],
  },
  emerald: {
    id: "emerald",
    name: "Emerald Ranger",
    subtitle: "Woodland scarf & blades",
    swatches: ["#38b764", "#a7f070", "#ffcd75"],
  },
  golden: {
    id: "golden",
    name: "Golden Knight",
    subtitle: "Crowned royal plate",
    swatches: ["#ffcd75", "#ef7d57", "#f4f4f4"],
  },
  shadow: {
    id: "shadow",
    name: "Shadow Ninja",
    subtitle: "Obsidian shinobi cowl",
    swatches: ["#1a1c2c", "#5d275d", "#b13e53"],
  },
  frost: {
    id: "frost",
    name: "Frost Mage",
    subtitle: "Glacial spire hat",
    swatches: ["#29366f", "#73eff7", "#f4f4f4"],
  },
};

export const SKIN_IDS = Object.keys(SKINS) as SkinId[];

export type BindAction = "up" | "down" | "left" | "right" | "dash" | "shoot" | "pause" | "mute";

export type Keybinds = {
  up: string;
  down: string;
  left: string;
  right: string;
  dash: string;
  shoot: string;
  pause: string;
  mute: string;
  autoFire: boolean;
};

export function defaultKeybinds(): Keybinds {
  return {
    up: "w",
    down: "s",
    left: "a",
    right: "d",
    dash: "shift",
    shoot: " ",
    pause: "escape",
    mute: "m",
    autoFire: false,
  };
}

export function parseKeybinds(raw: unknown): Keybinds {
  const base = defaultKeybinds();
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const keys: BindAction[] = ["up", "down", "left", "right", "dash", "shoot", "pause", "mute"];
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.length > 0 && v.length <= 16) {
      base[k] = v.toLowerCase();
    }
  }
  // Manual shooting is always enforced; weapons never auto-fire on their own.
  base.autoFire = false;
  return base;
}

export function formatKeycap(key: string): string {
  const k = key.toLowerCase();
  if (k === " ") return "SPACE";
  if (k === "escape") return "ESC";
  if (k === "shift") return "SHIFT";
  if (k === "control") return "CTRL";
  if (k === "arrowup") return "↑";
  if (k === "arrowdown") return "↓";
  if (k === "arrowleft") return "←";
  if (k === "arrowright") return "→";
  return k.length === 1 ? k.toUpperCase() : k.toUpperCase();
}
