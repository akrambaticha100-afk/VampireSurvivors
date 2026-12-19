// Massive real-scale 3D voxel landmarks & instanced Belle Époque architecture for Paris (Expedition 33).
// Starting hero ~13 sim px (~1.8m). All architecture stays strictly at fixed 1.0x real-world scale.

import type { Box } from "./voxels";

const P = {
  ivory: "#e4d7c3",
  cream: "#f0e6d6",
  stone: "#a89d91",
  darkStone: "#6f6966",
  slateRoof: "#3c4663",
  iron: "#262836",
  brass: "#d9a959",
  gold: "#ffcd75",
  amber: "#ffe49e",
  burgundy: "#8f324a",
  glass: "#9adcf0",
  glassCore: "#ffe6b3",
  foliageA: "#586d42",
  foliageB: "#b88a4a",
  water: "#4c7ba3",
};

/** Grand Notre-Dame Twin-Tower Cathedral on Notre-Dame Island (54 x 84 footprint, 165 px tall). */
export const NOTRE_DAME_CATHEDRAL: Box[] = [
  // Main Gothic stone nave & stepped arched portals facing +X toward the Holy Armory Shrine
  [0, 0, 0, 50, 62, 78, P.ivory],
  [25.5, 0, 0, 3.2, 24, 24, P.darkStone],
  [25.5, 0, -24, 3.2, 18, 14, P.darkStone],
  [25.5, 0, 24, 3.2, 18, 14, P.darkStone],
  // Glowing stained-glass Rose Window facing the courtyard
  [26.2, 34, 0, 1.6, 20, 20, P.gold],
  [27.0, 37.5, 0, 1.0, 13, 13, P.burgundy],
  [27.6, 41, 0, 0.8, 6.5, 6.5, P.amber],
  // Twin Gothic Bell Towers (north & south)
  [4, 62, -24, 28, 78, 26, P.cream],
  [4, 62, 24, 28, 78, 26, P.cream],
  [18.5, 76, -24, 1.8, 38, 10, P.iron],
  [18.5, 76, 24, 1.8, 38, 10, P.iron],
  [4, 140, -24, 30, 5, 28, P.brass],
  [4, 140, 24, 30, 5, 28, P.brass],
  // Slate pitched nave roof + soaring gilded central spire
  [-6, 62, 0, 30, 24, 64, P.slateRoof],
  [-10, 86, 0, 9, 48, 9, P.brass],
  [-10, 134, 0, 4.5, 32, 4.5, P.gold],
];

/** Giant Glowing Louvre Glass Pyramid (~25m wide, 148 x 148 base, 102 px tall). */
export const LOUVRE_PYRAMID: Box[] = [
  // Reflecting pool marble curb
  [0, 0, 0, 152, 3.0, 152, P.stone],
  // 10 crisp stepped glowing glass tiers framed in weathered brass ribs
  [0, 3, 0, 140, 10, 140, P.glass],
  [0, 13, 0, 124, 10, 124, P.glassCore],
  [0, 23, 0, 108, 10, 108, P.glass],
  [0, 33, 0, 92, 10, 92, P.glassCore],
  [0, 43, 0, 76, 10, 76, P.glass],
  [0, 53, 0, 60, 10, 60, P.glassCore],
  [0, 63, 0, 44, 10, 44, P.glass],
  [0, 73, 0, 28, 10, 28, P.glassCore],
  [0, 83, 0, 15, 10, 15, P.glass],
  [0, 93, 0, 6, 9, 6, P.gold],
  // Brass lattice horizontal collars
  [0, 12.2, 0, 141.5, 1.6, 141.5, P.brass],
  [0, 32.2, 0, 109.5, 1.6, 109.5, P.brass],
  [0, 52.2, 0, 77.5, 1.6, 77.5, P.brass],
  [0, 72.2, 0, 45.5, 1.6, 45.5, P.brass],
  [0, 92.2, 0, 16.5, 1.6, 16.5, P.gold],
];

/**
 * COLOSSAL EIFFEL TOWER (~108m tall = 780 sim px, ~36m wide base = 256 sim px).
 * Four wide angled wrought-iron/brass lattice legs stand at (±108, ±108) with a HUGE
 * 160 px wide x 125 px tall open walkable archway underneath!
 */
export const EIFFEL_TOWER_MONUMENT: Box[] = [
  // 4 massive stone masonry footings at (±108, ±108)
  [-108, 0, -108, 44, 18, 44, P.stone],
  [108, 0, -108, 44, 18, 44, P.stone],
  [-108, 0, 108, 44, 18, 44, P.stone],
  [108, 0, 108, 44, 18, 44, P.stone],

  // Tier 1 angled lattice legs rising from (±108) -> (±88) -> (±68) (open walkable arch y = 0..124!)
  [-100, 18, -100, 34, 46, 34, P.iron],
  [100, 18, -100, 34, 46, 34, P.iron],
  [-100, 18, 100, 34, 46, 34, P.iron],
  [100, 18, 100, 34, 46, 34, P.iron],

  [-84, 64, -84, 30, 52, 30, P.brass],
  [84, 64, -84, 30, 52, 30, P.brass],
  [-84, 64, 84, 30, 52, 30, P.brass],
  [84, 64, 84, 30, 52, 30, P.brass],

  [-68, 116, -68, 28, 48, 28, P.iron],
  [68, 116, -68, 28, 48, 28, P.iron],
  [-68, 116, 68, 28, 48, 28, P.iron],
  [68, 116, 68, 28, 48, 28, P.iron],

  // Sweeping decorative Belle Époque golden arches high overhead (y = 122..142)
  [0, 126, -86, 136, 12, 10, P.brass],
  [0, 126, 86, 136, 12, 10, P.brass],
  [-86, 126, 0, 10, 12, 136, P.brass],
  [86, 126, 0, 10, 12, 136, P.brass],

  // 1st Lit Observation Deck (y = 164..190)
  [0, 164, 0, 166, 20, 166, P.iron],
  [0, 172, 0, 170, 5, 170, P.amber], // warm deck illumination strip
  [0, 184, 0, 172, 6, 172, P.gold],

  // Tier 2 tapering iron legs (y = 190..350)
  [-48, 190, -48, 24, 80, 24, P.iron],
  [48, 190, -48, 24, 80, 24, P.iron],
  [-48, 190, 48, 24, 80, 24, P.iron],
  [48, 190, 48, 24, 80, 24, P.iron],

  [-36, 270, -36, 20, 80, 20, P.brass],
  [36, 270, -36, 20, 80, 20, P.brass],
  [-36, 270, 36, 20, 80, 20, P.brass],
  [36, 270, 36, 20, 80, 20, P.brass],

  // 2nd Lit Observation Deck (y = 350..374)
  [0, 350, 0, 102, 18, 102, P.iron],
  [0, 356, 0, 106, 4.5, 106, P.amber],
  [0, 368, 0, 108, 6, 108, P.gold],

  // Soaring upper tapering lattice spire (y = 374..710)
  [0, 374, 0, 54, 110, 54, P.iron],
  [0, 420, 0, 58, 5, 58, P.brass],
  [0, 484, 0, 38, 115, 38, P.brass],
  [0, 599, 0, 24, 110, 24, P.iron],
  // Top summit lantern gallery + blazing golden beacon spire (y = 709..780)
  [0, 709, 0, 34, 14, 34, P.gold],
  [0, 723, 0, 16, 16, 16, P.amber],
  [0, 739, 0, 7, 42, 7, P.gold],
];

/** Ornate arched stone bridge deck with limestone balustrades & gilded posts. */
export function parisBridgeBoxes(w: number, d: number): Box[] {
  const boxes: Box[] = [
    [0, -1.6, 0, w, 2.2, d, P.ivory],
    [-w * 0.5 + 1.8, 0.6, 0, 3.2, 4.6, d, P.cream],
    [w * 0.5 - 1.8, 0.6, 0, 3.2, 4.6, d, P.cream],
    [-w * 0.5 + 1.8, 5.2, 0, 3.6, 1.0, d, P.brass],
    [w * 0.5 - 1.8, 5.2, 0, 3.6, 1.0, d, P.brass],
  ];
  const steps = d > 120 ? [-0.45, -0.15, 0.15, 0.45] : [-0.4, 0, 0.4];
  for (const frac of steps) {
    const sy = d * frac;
    boxes.push(
      [-w * 0.5 + 1.8, 0.6, sy, 4.6, 7.2, 4.6, P.stone],
      [w * 0.5 - 1.8, 0.6, sy, 4.6, 7.2, 4.6, P.stone],
      [-w * 0.5 + 1.8, 7.8, sy, 2.6, 2.2, 2.6, P.gold],
      [w * 0.5 - 1.8, 7.8, sy, 2.6, 2.2, 2.6, P.gold],
    );
  }
  return boxes;
}

/** Wrought-iron Parisian streetlamp with warm amber glowing lantern globe. */
export const PARIS_LAMP: Box[] = [
  [0, 0, 0, 2.8, 3.2, 2.8, P.iron],
  [0, 3.2, 0, 1.2, 23.0, 1.2, P.iron],
  [0, 26.2, 0, 3.2, 1.4, 3.2, P.brass],
  [0, 27.6, 0, 3.0, 4.0, 3.0, P.amber],
  [0, 31.6, 0, 3.8, 1.2, 3.8, P.iron],
  [0, 32.8, 0, 1.4, 1.6, 1.4, P.brass],
];

/** Trimmed Belle Époque autumn/gold boulevard tree. */
export const PARIS_BOULEVARD_TREE: Box[] = [
  [0, 0, 0, 6.2, 1.6, 6.2, P.iron],
  [0, 1.6, 0, 2.6, 14.0, 2.6, P.darkStone],
  [0, 15.0, 0, 13.0, 12.0, 13.0, P.foliageA],
  [0, 25.5, 0, 10.0, 7.0, 10.0, P.foliageB],
  [3.0, 18.0, 3.0, 4.8, 4.8, 4.8, P.gold],
];

/** Sculpted Belle Époque garden hedge parterre for Champ de Mars & Louvre. */
export const PARIS_HEDGE: Box[] = [
  [0, 0, 0, 12, 2.4, 48, P.stone],
  [0, 2.4, 0, 9.6, 6.2, 44, P.foliageA],
  [0, 8.6, 0, 8.4, 1.4, 42, P.foliageB],
];

/** Ornate gilded Parisian boulevard fountain (28 x 28 footprint). */
export const PARIS_FOUNTAIN: Box[] = [
  [0, 0, 0, 26, 4.5, 26, P.ivory],
  [0, 4.5, 0, 22, 1.2, 22, P.water],
  [0, 4.5, 0, 8, 8.5, 8, P.stone],
  [0, 13, 0, 12, 2.2, 12, P.brass],
  [0, 15.2, 0, 4.5, 5.5, 4.5, P.gold],
];

/** Instanced 6-8 story Haussmann outer city block (for dense 360° Paris skyline). */
export const PARIS_SKYLINE_HAUSSMANN: Box[] = [
  [0, 0, 0, 86, 16, 86, P.stone],
  [0, 16, 0, 84, 88, 84, P.ivory],
  [0, 16, 0, 88, 2.5, 88, P.brass],
  [0, 32, 0, 85.5, 6, 85.5, P.amber],
  [0, 56, 0, 85.5, 6, 85.5, P.amber],
  [0, 80, 0, 85.5, 6, 85.5, P.amber],
  [0, 104, 0, 78, 20, 78, P.slateRoof],
  [0, 124, 0, 72, 3, 72, P.brass],
  [-22, 124, 0, 7, 12, 7, P.stone],
  [22, 124, 0, 7, 12, 7, P.stone],
];

/** Instanced Parisian gilded church dome (Invalides / Panthéon silhouette in outer skyline). */
export const PARIS_SKYLINE_DOME: Box[] = [
  [0, 0, 0, 92, 68, 92, P.ivory],
  [0, 68, 0, 68, 36, 68, P.cream],
  [0, 104, 0, 56, 26, 56, P.slateRoof],
  [0, 130, 0, 42, 18, 42, P.brass],
  [0, 148, 0, 24, 14, 24, P.gold],
  [0, 162, 0, 8, 28, 8, P.gold],
];

/** 6-8 story Belle Époque Haussmann Palace / Avenue building (warm ivory, mansard slate roof, burgundy awnings). */
export function parisHaussmannBoxes(w: number, d: number, h: number): Box[] {
  const boxes: Box[] = [
    [0, 0, 0, w, 14, d, P.stone],
    [0, 14, 0, w - 1.2, h - 30, d - 1.2, P.ivory],
    [0, 14, 0, w + 1.4, 2.2, d + 1.4, P.brass],
    // Faded burgundy & gold café awnings along street fronts
    [0, 10.5, d * 0.5 + 2.4, w * 0.76, 2.4, 4.8, P.burgundy],
    [0, 10.5, -d * 0.5 - 2.4, w * 0.76, 2.4, 4.8, P.burgundy],
    [0, 12.6, d * 0.5 + 2.4, w * 0.76, 0.7, 5.0, P.gold],
  ];
  for (let y = 22; y < h - 18; y += 16) {
    boxes.push(
      [0, y, 0, w - 0.3, 5.5, d - 0.3, P.amber],
      [0, y - 1.0, d * 0.5 + 1.0, w * 0.82, 2.0, 2.0, P.iron],
      [0, y - 1.0, -d * 0.5 - 1.0, w * 0.82, 2.0, 2.0, P.iron],
    );
  }
  boxes.push(
    [0, h - 16, 0, w - 4.5, 14, d - 4.5, P.slateRoof],
    [0, h - 2, 0, w - 8.5, 2.5, d - 8.5, P.brass],
  );
  return boxes;
}
