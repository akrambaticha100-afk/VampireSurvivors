// Selectable 3D Arena Biomes & Stylized Mini City Maps.
// Kept import-free so `node --test` can load and verify biome/city selection directly.

export type BiomeId = "glade" | "ember" | "crypt" | "tokyo" | "paris" | "gotham";
export type CityId = "tokyo" | "paris" | "gotham";

export type BiomeDef = {
  id: BiomeId;
  category: "biome" | "city";
  name: string;
  subtitle: string;
  desc: string;
  accent: string;
  bg: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
  heroLight: string;
  groundBase: string;
  groundTile: string;
  groundPatchA: string;
  groundPatchB: string;
  speckleA: string;
  speckleB: string;
  speckleC: string;
  ambientParticle: string;
};

export const BIOMES: Record<BiomeId, BiomeDef> = {
  glade: {
    id: "glade",
    category: "biome",
    name: "Emerald Glade",
    subtitle: "Wilderness",
    desc: "Mossy ruins & pine meadow",
    accent: "#a7f070",
    bg: "#1a1c2c",
    fogColor: "#1a1c2c",
    fogNear: 40,
    fogFar: 78,
    hemiSky: "#eaf6ff",
    hemiGround: "#3a4f5e",
    hemiIntensity: 1.55,
    sunColor: "#fff3dc",
    sunIntensity: 2.35,
    heroLight: "#ffcd75",
    groundBase: "#1e3a34",
    groundTile: "rgba(37,113,121,0.18)",
    groundPatchA: "rgba(37,113,121,0.55)",
    groundPatchB: "rgba(26,28,44,0.25)",
    speckleA: "#257179",
    speckleB: "#38b764",
    speckleC: "#a7f070",
    ambientParticle: "#a7f070",
  },
  ember: {
    id: "ember",
    category: "biome",
    name: "Ember Wastes",
    subtitle: "Volcanic",
    desc: "Volcanic basalt & lava fissures",
    accent: "#ef7d57",
    bg: "#1b1016",
    fogColor: "#1f1218",
    fogNear: 36,
    fogFar: 72,
    hemiSky: "#ffd4bd",
    hemiGround: "#5d275d",
    hemiIntensity: 1.45,
    sunColor: "#ffaa77",
    sunIntensity: 2.45,
    heroLight: "#ef7d57",
    groundBase: "#241921",
    groundTile: "rgba(93,39,93,0.2)",
    groundPatchA: "rgba(177,62,83,0.38)",
    groundPatchB: "rgba(26,28,44,0.4)",
    speckleA: "#5d275d",
    speckleB: "#ef7d57",
    speckleC: "#ffcd75",
    ambientParticle: "#ef7d57",
  },
  crypt: {
    id: "crypt",
    category: "biome",
    name: "Frozen Crypt",
    subtitle: "Glacial",
    desc: "Glacial flagstones & ice obelisks",
    accent: "#73eff7",
    bg: "#11192b",
    fogColor: "#131e33",
    fogNear: 38,
    fogFar: 76,
    hemiSky: "#d8f5ff",
    hemiGround: "#29366f",
    hemiIntensity: 1.65,
    sunColor: "#d9f0ff",
    sunIntensity: 2.25,
    heroLight: "#73eff7",
    groundBase: "#1b2842",
    groundTile: "rgba(65,166,246,0.16)",
    groundPatchA: "rgba(148,176,194,0.3)",
    groundPatchB: "rgba(26,28,44,0.3)",
    speckleA: "#3b5dc9",
    speckleB: "#94b0c2",
    speckleC: "#73eff7",
    ambientParticle: "#f4f4f4",
  },
  tokyo: {
    id: "tokyo",
    category: "city",
    name: "Neo-Tokyo",
    subtitle: "Endless Cyberpunk",
    desc: "Infinite real-scale neon streets & parked cars",
    accent: "#ff4fd8",
    bg: "#110f24",
    fogColor: "#171430",
    fogNear: 34,
    fogFar: 72,
    hemiSky: "#8be9ff",
    hemiGround: "#3b174a",
    hemiIntensity: 1.5,
    sunColor: "#c8b8ff",
    sunIntensity: 1.9,
    heroLight: "#73eff7",
    groundBase: "#151724",
    groundTile: "rgba(28,32,52,0.45)",
    groundPatchA: "rgba(115,239,247,0.12)",
    groundPatchB: "rgba(255,79,216,0.1)",
    speckleA: "#252940",
    speckleB: "#73eff7",
    speckleC: "#ff4fd8",
    ambientParticle: "#73eff7",
  },
  paris: {
    id: "paris",
    category: "city",
    name: "Lumière / Paris",
    subtitle: "Expedition 33 · Seine",
    desc: "Seine bridges, Notre-Dame shrine, Louvre & Eiffel Tower",
    accent: "#ffcd75",
    bg: "#262336",
    fogColor: "#2d283d",
    fogNear: 38,
    fogFar: 80,
    hemiSky: "#ffe6c7",
    hemiGround: "#4f3a47",
    hemiIntensity: 1.65,
    sunColor: "#ffdca8",
    sunIntensity: 2.35,
    heroLight: "#ffcd75",
    groundBase: "#3b3a44",
    groundTile: "rgba(148,140,132,0.22)",
    groundPatchA: "rgba(255,205,117,0.14)",
    groundPatchB: "rgba(158,59,82,0.14)",
    speckleA: "#6e6873",
    speckleB: "#d6c5a8",
    speckleC: "#ffcd75",
    ambientParticle: "#ffcd75",
  },
  gotham: {
    id: "gotham",
    category: "city",
    name: "New York / Gotham",
    subtitle: "Arkham Noir City",
    desc: "Rain-soaked gothic avenues, steam & searchlights",
    accent: "#ef9a49",
    bg: "#0e121c",
    fogColor: "#121724",
    fogNear: 30,
    fogFar: 66,
    hemiSky: "#b8cde8",
    hemiGround: "#1e2230",
    hemiIntensity: 1.35,
    sunColor: "#d6e5ff",
    sunIntensity: 1.75,
    heroLight: "#ef9a49",
    groundBase: "#181d26",
    groundTile: "rgba(38,45,58,0.4)",
    groundPatchA: "rgba(70,82,102,0.22)",
    groundPatchB: "rgba(16,20,28,0.45)",
    speckleA: "#2a3242",
    speckleB: "#566c86",
    speckleC: "#ef9a49",
    ambientParticle: "#94b0c2",
  },
};

export const BIOME_IDS = Object.keys(BIOMES) as BiomeId[];
export const CLASSIC_BIOME_IDS: BiomeId[] = ["glade", "ember", "crypt"];
export const CITY_IDS: CityId[] = ["tokyo", "paris", "gotham"];

export function isCityBiome(id: BiomeId): id is CityId {
  return id === "tokyo" || id === "paris" || id === "gotham";
}

export function biomeForSeed(seed: number): BiomeId {
  return BIOME_IDS[(seed >>> 0) % BIOME_IDS.length];
}
