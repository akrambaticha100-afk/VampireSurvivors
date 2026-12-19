// Real-scale Cyberpunk Mini City voxel models (strictly fixed 1.0x world scale):
// - Multi-story mid-rises (78..130 px) and towering skyscrapers (150..245 px)
// - Stationary parked cyberpunk cars (sedan, van, sleek sports car)
// - Realistic street props (streetlights, neon vending machines, bus shelters, traffic bollards)
// - 1:1 chunk-aligned wet-asphalt street, crosswalk, lane-divider & sidewalk texture

import * as THREE from "three";
import type { CyberBuilding } from "@/lib/cyberChunks";
import type { Box } from "./voxels";

const CP = {
  asphalt: "#131622",
  concrete: "#202436",
  darkMetal: "#171a29",
  steel: "#323a56",
  trim: "#4a567a",
  cyan: "#73eff7",
  magenta: "#ff4fd8",
  acid: "#f4e842",
  amber: "#ffb85c",
  red: "#ff3b5c",
  white: "#e8f2ff",
};

const NEON_PALETTE = [CP.cyan, CP.magenta, CP.acid] as const;

/** Real-scale Cyberpunk mid-rise or skyscraper (local center 0,0, y=0 at sidewalk). */
export function cyberBuildingBoxes(b: CyberBuilding): Box[] {
  const { w, d, h, style, neon } = b;
  const nA = NEON_PALETTE[neon % 3];
  const nB = NEON_PALETTE[(neon + 1) % 3];
  const boxes: Box[] = [];

  // Ground-floor commercial storefront + glowing neon awning strip
  boxes.push(
    [0, 0, 0, w, 12, d, CP.concrete],
    [0, 10.6, 0, w + 1.0, 1.3, d + 1.0, nA],
    // Recessed ground-floor storefront glass
    [0, 2.2, d * 0.5 + 0.2, w * 0.72, 6.2, 0.5, CP.amber],
    [0, 2.2, -d * 0.5 - 0.2, w * 0.72, 6.2, 0.5, nA],
  );

  // Main tower shaft (stepped upper setback for style 2 megatowers)
  const mainH = style === 2 ? Math.round(h * 0.68) : h;
  boxes.push([0, 12, 0, w - 1.6, mainH - 12, d - 1.6, CP.darkMetal]);

  // Recessed glowing window grids (mix of warm lit interior clusters, cool cyan accents, and dark uninhabited bays)
  for (let y = 18; y < mainH - 8; y += 11) {
    const story = Math.floor(y / 11);
    const isLit = ((story * 7 + b.neon * 3 + Math.round(b.x)) & 3) !== 0;
    const winCol = !isLit ? CP.darkMetal : story % 3 === 0 ? CP.amber : story % 2 === 0 ? nA : CP.steel;
    boxes.push(
      [0, y, 0, w - 0.8, 3.0, d - 0.8, winCol],
      // Vertical structural mullions breaking up the glass into realistic inhabited window bays
      [-w * 0.26, y - 0.2, d * 0.5 - 0.4, 2.2, 3.6, 1.1, CP.concrete],
      [0, y - 0.2, d * 0.5 - 0.4, 1.8, 3.6, 1.1, CP.concrete],
      [w * 0.26, y - 0.2, d * 0.5 - 0.4, 2.2, 3.6, 1.1, CP.concrete],
      [-w * 0.26, y - 0.2, -d * 0.5 + 0.4, 2.2, 3.6, 1.1, CP.concrete],
      [0, y - 0.2, -d * 0.5 + 0.4, 1.8, 3.6, 1.1, CP.concrete],
      [w * 0.26, y - 0.2, -d * 0.5 + 0.4, 2.2, 3.6, 1.1, CP.concrete],
    );
  }

  // Layered vertical holographic cyberpunk billboards (dark frame + glowing neon panel + accent trim + horizontal holo bars)
  const signH = Math.min(48, Math.max(20, Math.round(mainH * 0.36)));
  const signY = Math.round(mainH * 0.34);
  boxes.push(
    // Front billboard assembly
    [w * 0.28, signY - 1.5, d * 0.5 + 1.1, 8.2, signH + 3, 1.0, CP.darkMetal],
    [w * 0.28, signY, d * 0.5 + 1.8, 6.4, signH, 0.9, nB],
    [w * 0.28, signY + 3, d * 0.5 + 2.35, 3.8, signH - 6, 0.35, CP.white],
    [w * 0.28, signY - 2.0, d * 0.5 + 1.8, 8.4, 1.1, 1.2, nA],
    [w * 0.28, signY + signH + 0.8, d * 0.5 + 1.8, 8.4, 1.1, 1.2, nA],
    // Side vertical holo strip
    [-w * 0.5 - 1.2, signY + 6, -d * 0.15, 1.1, signH * 0.88, 6.8, CP.darkMetal],
    [-w * 0.5 - 1.8, signY + 8, -d * 0.15, 0.8, signH * 0.82, 5.2, nA],
    [-w * 0.5 - 2.25, signY + 11, -d * 0.15, 0.35, signH * 0.68, 2.6, CP.white],
  );

  // Upper stepped megatower crown (style 2)
  let roofY = mainH;
  if (style === 2 && h > mainH + 18) {
    const topH = h - mainH;
    const tw = Math.max(18, w - 12);
    const td = Math.max(18, d - 12);
    boxes.push(
      [0, mainH, 0, tw, topH, td, CP.concrete],
      [0, mainH + 2, 0, tw + 1.2, 1.4, td + 1.2, nB],
      [0, h - 3.5, 0, tw + 1.0, 1.6, td + 1.0, nA],
    );
    for (let y = mainH + 10; y < h - 8; y += 11) {
      boxes.push([0, y, 0, tw + 0.4, 2.8, td + 0.4, y % 22 === 10 ? nA : CP.amber]);
    }
    roofY = h;
  }

  // Rooftop parapet, AC units, vents, and glowing communication antennas
  const rw = style === 2 ? Math.max(14, w - 16) : w - 4;
  const rd = style === 2 ? Math.max(14, d - 16) : d - 4;
  boxes.push(
    [0, roofY, 0, rw, 2.4, rd, CP.steel],
    [-rw * 0.24, roofY + 2.4, -rd * 0.2, 6.5, 4.2, 5.5, CP.concrete], // AC unit
    [rw * 0.22, roofY + 2.4, rd * 0.2, 5.0, 3.2, 5.0, CP.trim], // exhaust vent
    [0, roofY + 2.4, 0, 1.6, 16, 1.6, CP.trim], // antenna mast
    [0, roofY + 18.4, 0, 2.6, 2.6, 2.6, CP.red], // aviation warning beacon
  );

  return boxes;
}

/** Stationary parked cyberpunk sedan (facing +Z, real-world relative to ~13px hero). */
export const CYBER_CAR_SEDAN: Box[] = [
  [0, 0.9, 0, 7.0, 2.4, 12.8, CP.concrete], // lower chassis
  [0, 0.35, 0, 6.4, 0.45, 11.4, CP.cyan], // subtle cyan underglow strip
  [0, 3.3, -0.6, 6.0, 2.2, 6.2, CP.darkMetal], // cabin
  [0, 3.4, 2.55, 5.4, 1.8, 0.5, CP.cyan], // glowing front windshield
  [0, 3.4, -3.75, 5.2, 1.6, 0.5, CP.steel], // rear glass
  [0, 1.6, 6.5, 5.8, 0.85, 0.4, CP.cyan], // headlights
  [0, 1.6, -6.5, 6.2, 0.85, 0.4, CP.red], // glowing red taillight bar
  [-3.4, 0, 3.6, 1.0, 2.0, 2.4, CP.darkMetal],
  [3.4, 0, 3.6, 1.0, 2.0, 2.4, CP.darkMetal],
  [-3.4, 0, -3.6, 1.0, 2.0, 2.4, CP.darkMetal],
  [3.4, 0, -3.6, 1.0, 2.0, 2.4, CP.darkMetal],
];

/** Stationary parked cyberpunk utility van (slightly taller than starting hero). */
export const CYBER_CAR_VAN: Box[] = [
  [0, 1.1, 0, 7.8, 3.2, 15.2, CP.steel], // heavy chassis
  [0, 4.3, -0.8, 7.4, 4.2, 12.4, CP.concrete], // tall cargo cabin
  [0, 8.5, -1.0, 6.2, 1.0, 8.0, CP.darkMetal], // roof rack
  [0, 4.8, 5.5, 6.4, 2.4, 0.5, CP.cyan], // broad cyber windshield
  [0, 2.0, 7.7, 6.4, 1.0, 0.4, CP.white], // headlights
  [0, 2.2, -7.7, 6.8, 1.1, 0.4, CP.red], // red taillight bar
  [-4.0, 4.8, 0, 0.4, 0.8, 10.0, CP.amber], // amber side stripe
  [4.0, 4.8, 0, 0.4, 0.8, 10.0, CP.amber],
  [-3.8, 0, 4.6, 1.2, 2.4, 2.8, CP.darkMetal],
  [3.8, 0, 4.6, 1.2, 2.4, 2.8, CP.darkMetal],
  [-3.8, 0, -4.6, 1.2, 2.4, 2.8, CP.darkMetal],
  [3.8, 0, -4.6, 1.2, 2.4, 2.8, CP.darkMetal],
];

/** Stationary parked sleek cyberpunk sports car (low wedge with rear wing). */
export const CYBER_CAR_SPORTS: Box[] = [
  [0, 0.7, 0, 7.2, 1.9, 13.4, CP.darkMetal], // low wedge body
  [0, 0.25, 0, 6.8, 0.4, 12.0, CP.magenta], // magenta underglow
  [0, 2.6, -0.8, 5.6, 1.6, 5.6, CP.concrete], // low canopy
  [0, 2.7, 2.1, 5.0, 1.3, 0.5, CP.cyan], // sloped windshield
  [0, 3.0, -5.8, 7.0, 0.6, 1.6, CP.magenta], // rear spoiler wing
  [-2.6, 2.2, -5.8, 0.6, 1.0, 1.0, CP.steel],
  [2.6, 2.2, -5.8, 0.6, 1.0, 1.0, CP.steel],
  [0, 1.3, 6.8, 6.2, 0.7, 0.4, CP.cyan], // razor headlights
  [0, 1.4, -6.8, 6.6, 0.8, 0.4, CP.red], // wide red taillight bar
  [-3.5, 0, 3.8, 1.0, 1.8, 2.4, CP.steel],
  [3.5, 0, 3.8, 1.0, 1.8, 2.4, CP.steel],
  [-3.5, 0, -3.8, 1.0, 1.8, 2.4, CP.steel],
  [3.5, 0, -3.8, 1.0, 1.8, 2.4, CP.steel],
];

/** Realistic street-scale cyberpunk props (instanced across active chunks). */
export const CYBER_LAMP: Box[] = [
  [0, 0, 0, 2.0, 2.0, 2.0, CP.steel],
  [0, 2.0, 0, 1.1, 26.0, 1.1, CP.concrete], // tall 4.5m lamp post
  [0, 27.2, 2.6, 1.2, 1.0, 5.8, CP.steel], // overhang arm
  [0, 26.5, 5.0, 2.2, 0.8, 2.6, CP.cyan], // glowing LED lamp head
];

export const CYBER_VENDING: Box[] = [
  [0, 0, 0, 5.6, 10.5, 4.2, CP.concrete],
  [0, 4.2, 2.2, 4.4, 5.0, 0.4, CP.cyan],
  [0, 1.2, 2.2, 4.0, 1.8, 0.4, CP.magenta],
  [0, 9.6, 0, 5.9, 0.9, 4.5, CP.acid],
];

export const CYBER_SHELTER: Box[] = [
  [-5.8, 0, 0, 1.0, 12.0, 1.0, CP.steel],
  [5.8, 0, 0, 1.0, 12.0, 1.0, CP.steel],
  [0, 2.0, -2.0, 11.4, 8.6, 0.5, CP.concrete],
  [0, 3.2, -1.6, 8.8, 5.4, 0.4, CP.magenta], // glowing holo transit ad
  [0, 12.0, 0.4, 13.4, 1.2, 5.6, CP.darkMetal],
  [0, 12.8, 3.1, 13.4, 0.6, 0.4, CP.cyan],
];

export const CYBER_BOLLARD: Box[] = [
  [0, 0, 0, 1.8, 3.4, 1.8, CP.steel],
  [0, 3.4, 0, 1.8, 0.9, 1.8, CP.acid],
];

/**
 * 1:1 chunk-aligned 256x256 wet-asphalt street texture (maps exactly to 192x192 sim px = 24x24 Three units).
 * Borders (0..36 and 156..192 in sim px) are multi-lane wet asphalt with crosswalks & lane dividers;
 * Interior (36..156) is raised concrete sidewalk framing the city block!
 */
export function makeCyberChunkRoadTexture(): THREE.CanvasTexture {
  const N = 256;
  const cv = document.createElement("canvas");
  cv.width = N;
  cv.height = N;
  const ctx = cv.getContext("2d")!;

  // 1. Deep wet asphalt base
  ctx.fillStyle = "#111420";
  ctx.fillRect(0, 0, N, N);

  // Subtle wet road sheen & neon reflection streaks on streets
  ctx.fillStyle = "rgba(115, 239, 247, 0.09)";
  ctx.fillRect(10, 86, 26, 54);
  ctx.fillRect(220, 112, 26, 54);
  ctx.fillStyle = "rgba(255, 79, 216, 0.08)";
  ctx.fillRect(92, 10, 56, 24);
  ctx.fillRect(112, 222, 56, 24);

  // 2. Painted acid-yellow center lane dividers + bright emissive lane reflectors
  ctx.fillStyle = "rgba(244, 232, 66, 0.38)";
  for (let i = 54; i < 204; i += 20) {
    ctx.fillRect(i, 0, 11, 3);
    ctx.fillRect(i, N - 3, 11, 3);
    ctx.fillRect(0, i, 3, 11);
    ctx.fillRect(N - 3, i, 3, 11);
    // Crisp cyan/amber cat's-eye lane reflectors
    ctx.fillStyle = i % 40 === 54 ? "rgba(115, 239, 247, 0.72)" : "rgba(255, 184, 92, 0.68)";
    ctx.fillRect(i + 4, 1, 3, 2);
    ctx.fillRect(i + 4, N - 3, 3, 2);
    ctx.fillRect(1, i + 4, 2, 3);
    ctx.fillRect(N - 3, i + 4, 2, 3);
    ctx.fillStyle = "rgba(244, 232, 66, 0.38)";
  }

  // 3. White crosswalk stripes at all 4 intersection approaches
  ctx.fillStyle = "rgba(232, 242, 255, 0.28)";
  for (let i = 4; i < 42; i += 8) {
    // Top & bottom crosswalks
    ctx.fillRect(i, 46, 4, 14);
    ctx.fillRect(N - 44 + i, 46, 4, 14);
    ctx.fillRect(i, N - 60, 4, 14);
    ctx.fillRect(N - 44 + i, N - 60, 4, 14);
    // Left & right crosswalks
    ctx.fillRect(46, i, 14, 4);
    ctx.fillRect(46, N - 44 + i, 14, 4);
    ctx.fillRect(N - 60, i, 14, 4);
    ctx.fillRect(N - 60, N - 44 + i, 14, 4);
  }

  // 4. Concrete sidewalk block pad (local 38..154 in 192px -> 51..205 in 256px)
  const pad = 50;
  const inner = N - pad * 2;
  ctx.fillStyle = "#1d2234";
  ctx.fillRect(pad, pad, inner, inner);
  ctx.strokeStyle = "#364160";
  ctx.lineWidth = 3;
  ctx.strokeRect(pad + 1.5, pad + 1.5, inner - 3, inner - 3);

  // Sidewalk tile seams + pedestrian alley paving
  ctx.strokeStyle = "rgba(115, 239, 247, 0.08)";
  ctx.lineWidth = 1;
  for (let p = pad + 16; p < N - pad; p += 16) {
    ctx.beginPath();
    ctx.moveTo(p, pad);
    ctx.lineTo(p, N - pad);
    ctx.moveTo(pad, p);
    ctx.lineTo(N - pad, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  // GROUND_SIZE = 192 Three units, 1 chunk = 192 * PX = 24 Three units -> 8 repeats across ground
  tex.repeat.set(8, 8);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Matching 256x256 roughnessMap for wet, rain-slicked Cyberpunk asphalt:
 * Dark pixels = low roughness (glossy puddles & wet asphalt catching neon/weapon speculars),
 * Bright pixels = rougher matte concrete sidewalks & weathered curbs.
 */
export function makeCyberRoughnessTexture(): THREE.CanvasTexture {
  const N = 256;
  const cv = document.createElement("canvas");
  cv.width = N;
  cv.height = N;
  const ctx = cv.getContext("2d")!;

  // Damp wet asphalt baseline (low-medium roughness ~0.34)
  ctx.fillStyle = "#585858";
  ctx.fillRect(0, 0, N, N);

  // Glossy mirror-like rain puddle patches on the asphalt avenues (very low roughness ~0.06)
  const puddles: [number, number, number, number][] = [
    [22, 92, 24, 38],
    [234, 152, 22, 42],
    [104, 22, 42, 20],
    [148, 234, 38, 20],
    [24, 24, 32, 30],
    [232, 232, 30, 28],
  ];
  for (const [x, y, rx, ry] of puddles) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, Math.max(rx, ry));
    g.addColorStop(0, "#0c0c0c");
    g.addColorStop(0.65, "#1d1d1d");
    g.addColorStop(1, "rgba(88,88,88,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rougher matte concrete sidewalks (roughness ~0.82)
  const pad = 50;
  ctx.fillStyle = "#d2d2d2";
  ctx.fillRect(pad, pad, N - pad * 2, N - pad * 2);
  // Slightly damp weathered curb rim
  ctx.strokeStyle = "#7a7a7a";
  ctx.lineWidth = 5;
  ctx.strokeRect(pad + 2, pad + 2, N - pad * 2 - 4, N - pad * 2 - 4);

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = 4;
  return tex;
}
