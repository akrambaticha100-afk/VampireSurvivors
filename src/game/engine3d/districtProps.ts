// Bespoke instanced 3D voxel prop & landmark models for all 36 districts across all 6 maps.
// All models are strictly fixed 1.0x real-world scale (1 sim px = 1/8 Three.js unit).

import type { Box } from "./voxels";

const C = {
  wood: "#6b4732",
  darkWood: "#422b1e",
  iron: "#262a38",
  steel: "#4c5875",
  rust: "#a84b34",
  cyan: "#73eff7",
  magenta: "#ff4fd8",
  yellow: "#ffcd75",
  amber: "#ef9a49",
  red: "#d93b52",
  ivory: "#e4d7c3",
  stone: "#8a8580",
  darkStone: "#3a3d4c",
  moss: "#38b764",
  lime: "#a7f070",
  bone: "#e8dcc8",
  ice: "#9adcf0",
  deepIce: "#3b5dc9",
  white: "#f4f4f4",
  lava: "#ff5a2e",
};

/** Belle Époque outdoor café table + umbrella + 2 chairs (Paris Opera / Latin Quarter). */
export const CAFE_TABLE: Box[] = [
  [0, 0, 0, 1.4, 4.2, 1.4, C.iron],
  [0, 4.2, 0, 6.2, 0.8, 6.2, C.ivory],
  [0, 5.0, 0, 0.7, 9.5, 0.7, C.wood],
  [0, 13.5, 0, 11.5, 1.8, 11.5, C.red],
  [0, 15.2, 0, 6.5, 1.1, 6.5, C.yellow],
  [-4.4, 0, 0, 2.2, 2.8, 2.2, C.darkWood],
  [4.4, 0, 0, 2.2, 2.8, 2.2, C.darkWood],
];

/** Industrial port cargo crane (Neo-Tokyo Industrial Docks & Gotham Harbor). */
export const CARGO_CRANE: Box[] = [
  [-6, 0, -4, 3.2, 34, 3.2, C.rust],
  [6, 0, -4, 3.2, 34, 3.2, C.rust],
  [-6, 0, 4, 3.2, 34, 3.2, C.rust],
  [6, 0, 4, 3.2, 34, 3.2, C.rust],
  [0, 18, 0, 15, 2.4, 11, C.iron],
  [0, 34, 0, 16, 4.2, 12, C.amber],
  [12, 36, 0, 38, 3.4, 5.2, C.yellow],
  [26, 20, 0, 1.1, 16, 1.1, C.steel],
  [26, 17, 0, 5.2, 2.6, 4.2, C.iron],
];

/** Corrugated steel shipping container (Docks / Harbor). */
export const SHIPPING_CONTAINER: Box[] = [
  [0, 0, 0, 22, 10, 10, C.steel],
  [0, 9.6, 0, 22.4, 0.9, 10.4, C.iron],
  [-6, 1, 5.1, 1.4, 8, 0.5, C.amber],
  [0, 1, 5.1, 1.4, 8, 0.5, C.amber],
  [6, 1, 5.1, 1.4, 8, 0.5, C.amber],
  [0, 1, -5.1, 14, 7, 0.4, C.rust],
];

/** Neon / Market street stall with awning and glowing counter (Neo-Tokyo Market, Paris Market, Gotham Chinatown). */
export const MARKET_STALL: Box[] = [
  [0, 0, 0, 14, 4.4, 7.5, C.darkWood],
  [0, 4.4, 0, 14.6, 0.8, 8.0, C.ivory],
  [-6.2, 4.4, -3.2, 1.0, 9.0, 1.0, C.iron],
  [6.2, 4.4, -3.2, 1.0, 9.0, 1.0, C.iron],
  [-6.2, 4.4, 3.2, 1.0, 7.8, 1.0, C.iron],
  [6.2, 4.4, 3.2, 1.0, 7.8, 1.0, C.iron],
  [0, 12.6, 0, 15.6, 1.8, 9.4, C.magenta],
  [0, 11.4, 4.3, 12.2, 1.4, 0.8, C.cyan],
];

/** Colossal Skeleton-Dragon Ribcage arch (Ember Wastes Wyrmbone Graveyard). */
export const DRAGON_RIBCAGE: Box[] = [
  [0, 0, 0, 6, 4, 24, C.bone],
  [-9, 2, -8, 3.2, 14, 3.2, C.bone],
  [9, 2, -8, 3.2, 14, 3.2, C.bone],
  [-6, 15, -8, 5.5, 4.2, 3.2, C.bone],
  [6, 15, -8, 5.5, 4.2, 3.2, C.bone],
  [-10, 2, 0, 3.4, 16, 3.4, C.bone],
  [10, 2, 0, 3.4, 16, 3.4, C.bone],
  [-6.5, 17, 0, 6.0, 4.2, 3.4, C.bone],
  [6.5, 17, 0, 6.0, 4.2, 3.4, C.bone],
  [-9, 2, 8, 3.2, 14, 3.2, C.bone],
  [9, 2, 8, 3.2, 14, 3.2, C.bone],
  [0, 18, 0, 5.2, 3.2, 22, C.ivory],
];

/** Ornate wrought-iron park/avenue bench (Paris, Gotham Park, Glade). */
export const ORNATE_BENCH: Box[] = [
  [-4.2, 0, 0, 1.2, 3.0, 3.6, C.iron],
  [4.2, 0, 0, 1.2, 3.0, 3.6, C.iron],
  [0, 2.6, 0.4, 10.2, 0.9, 3.4, C.wood],
  [0, 3.5, -1.2, 10.2, 3.2, 0.9, C.wood],
];

/** Gothic / Noir stone gargoyle statue on pedestal (Gotham Cathedral Square, Paris Notre-Dame). */
export const GARGOYLE_STATUE: Box[] = [
  [0, 0, 0, 8.2, 9.0, 8.2, C.darkStone],
  [0, 9.0, 0, 9.2, 1.4, 9.2, C.stone],
  [0, 10.4, 0, 5.2, 6.8, 5.2, C.stone],
  [-4.4, 12.2, -1.6, 4.8, 6.4, 1.6, C.darkStone],
  [4.4, 12.2, -1.6, 4.8, 6.4, 1.6, C.darkStone],
  [0, 17.2, 0.8, 3.6, 3.2, 3.6, C.stone],
  [-0.9, 18.4, 2.7, 0.7, 0.7, 0.4, C.amber],
  [0.9, 18.4, 2.7, 0.7, 0.7, 0.4, C.amber],
];

/** Construction scaffolding frame with warning beacon (Neo-Tokyo, Gotham). */
export const SCAFFOLDING: Box[] = [
  [-7, 0, -3, 1.1, 22, 1.1, C.steel],
  [7, 0, -3, 1.1, 22, 1.1, C.steel],
  [-7, 0, 3, 1.1, 22, 1.1, C.steel],
  [7, 0, 3, 1.1, 22, 1.1, C.steel],
  [0, 9, 0, 15, 1.0, 6.6, C.wood],
  [0, 18, 0, 15, 1.0, 6.6, C.wood],
  [0, 22, 0, 15.5, 1.1, 1.1, C.yellow],
];

/** Giant bioluminescent druid mushroom (Emerald Glade Druid Grove). */
export const DRUID_MUSHROOM: Box[] = [
  [0, 0, 0, 4.8, 12, 4.8, C.ivory],
  [0, 12, 0, 14.5, 4.2, 14.5, C.magenta],
  [0, 16.2, 0, 9.5, 2.6, 9.5, C.cyan],
  [-4, 13.5, 4.5, 2.0, 1.6, 2.0, C.white],
  [4.2, 14.0, -3.5, 1.8, 1.5, 1.8, C.lime],
];

/** Ancient mossy ruined temple pillar / broken arch (Emerald Glade, Ember Fortress). */
export const RUINED_PILLAR: Box[] = [
  [0, 0, 0, 8.4, 3.0, 8.4, C.stone],
  [0, 3.0, 0, 6.0, 18.0, 6.0, C.ivory],
  [0, 19.5, 0, 7.6, 2.8, 7.6, C.stone],
  [2.0, 12.0, 2.8, 2.4, 5.0, 1.2, C.moss],
];

/** Frozen warrior ice sculpture on glacial plinth (Frozen Crypt Ice-Sculpture Gardens). */
export const ICE_SCULPTURE: Box[] = [
  [0, 0, 0, 8.4, 4.0, 8.4, C.deepIce],
  [0, 4.0, 0, 4.6, 10.5, 3.8, C.ice],
  [0, 14.5, 0, 3.4, 3.6, 3.4, C.white],
  [3.6, 8.0, 0, 1.4, 11.5, 1.4, C.cyan],
  [-3.2, 9.0, 1.2, 3.2, 5.2, 1.2, C.deepIce],
];

/** Speed Pad / Boost Strip chevron pad for fast map traversal. */
export const SPEED_PAD: Box[] = [
  [0, 0, 0, 12, 0.8, 16, C.iron],
  [0, 0.8, -3, 8.5, 0.5, 2.4, C.cyan],
  [0, 0.8, 2, 8.5, 0.5, 2.4, C.lime],
  [0, 0.8, 7, 8.5, 0.5, 2.4, C.cyan],
];

export type DistrictPropKind =
  | "cafe"
  | "crane"
  | "container"
  | "stall"
  | "ribcage"
  | "bench"
  | "gargoyle"
  | "scaffold"
  | "mushroom"
  | "pillar"
  | "sculpture"
  | "speedpad";

export const DISTRICT_PROP_MODELS: Record<DistrictPropKind, Box[]> = {
  cafe: CAFE_TABLE,
  crane: CARGO_CRANE,
  container: SHIPPING_CONTAINER,
  stall: MARKET_STALL,
  ribcage: DRAGON_RIBCAGE,
  bench: ORNATE_BENCH,
  gargoyle: GARGOYLE_STATUE,
  scaffold: SCAFFOLDING,
  mushroom: DRUID_MUSHROOM,
  pillar: RUINED_PILLAR,
  sculpture: ICE_SCULPTURE,
  speedpad: SPEED_PAD,
};

export const DISTRICT_PROP_KINDS = Object.keys(DISTRICT_PROP_MODELS) as DistrictPropKind[];
