// Stylized 3D voxel buildings, central landmarks, destructible street props, and street textures
// for Neo-Tokyo, Lumière / Paris, and New York / Gotham (strictly fixed 1.0x city scale).

import * as THREE from "three";
import type { CityBuilding, CityId } from "@/lib/city";
import type { Box } from "./voxels";

const TK = {
  dark: "#181a2a",
  slate: "#252942",
  steel: "#394163",
  cyan: "#73eff7",
  magenta: "#ff4fd8",
  acid: "#f4e842",
  orange: "#ef7d57",
  white: "#f4f4f4",
};

const PR = {
  ivory: "#dfd3c0",
  cream: "#ede3d2",
  stone: "#a89d91",
  slateRoof: "#3c4663",
  brass: "#d9a959",
  gold: "#ffcd75",
  burgundy: "#8f324a",
  iron: "#242636",
  lamp: "#ffe8a3",
};

const GT = {
  stone: "#2a3140",
  darkStone: "#1b202b",
  trim: "#444f66",
  iron: "#141821",
  amber: "#ef9a49",
  yellow: "#f0c84b",
  diner: "#ff5c77",
  wood: "#6b4732",
  white: "#dce6f2",
};

/** Builds a detailed, fixed-scale voxel building centered at local (0, 0, 0) with y=0 at street level. */
export function cityBuildingBoxes(city: CityId, b: CityBuilding): Box[] {
  const { w, d, h, style, landmark } = b;
  const boxes: Box[] = [];

  if (city === "tokyo") {
    if (landmark) {
      // Neo-Tokyo Central Holographic Shrine / Arcade Kiosk Plaza Landmark
      boxes.push(
        [0, 0, 0, w, 4, d, TK.slate],
        [0, 4, 0, w - 3, 14, d - 3, TK.dark],
        // Glowing magenta & cyan vertical kanji-style neon strips on all 4 sides
        [0, 6, (d - 3) * 0.5 + 0.4, 3.2, 10, 0.8, TK.magenta],
        [0, 6, -(d - 3) * 0.5 - 0.4, 3.2, 10, 0.8, TK.cyan],
        [(w - 3) * 0.5 + 0.4, 6, 0, 0.8, 10, 3.2, TK.acid],
        [-(w - 3) * 0.5 - 0.4, 6, 0, 0.8, 10, 3.2, TK.magenta],
        // Torii-inspired neon cyber roof + holographic crown ring
        [0, 18, 0, w + 4, 2.2, d + 4, TK.steel],
        [0, 20.2, 0, w + 4.4, 0.9, d + 4.4, TK.cyan],
        [0, 22, 0, 7, 10, 7, TK.dark],
        [0, 24, 0, 10, 1.4, 10, TK.magenta],
        [0, 28, 0, 8.5, 1.4, 8.5, TK.acid],
        [0, 32, 0, 1.8, 7, 1.8, TK.cyan],
      );
      return boxes;
    }

    // Neo-Tokyo Compact Skyscraper with glowing billboards, neon strips, and rooftop AC units
    const neonA = style === 1 ? TK.cyan : style === 2 ? TK.magenta : TK.acid;
    const neonB = style === 1 ? TK.magenta : style === 2 ? TK.acid : TK.cyan;
    boxes.push(
      [0, 0, 0, w, 6, d, TK.slate], // ground storefront base
      [0, 6, 0, w - 1.5, h - 6, d - 1.5, TK.dark], // main tower shaft
      [0, 5.2, 0, w + 0.6, 1.0, d + 0.6, neonA], // storefront neon fascia
    );
    // Horizontal glowing window bands
    for (let y = 10; y < h - 5; y += 7) {
      boxes.push([0, y, 0, w - 0.9, 1.6, d - 0.9, y % 14 === 10 ? neonA : TK.steel]);
    }
    // Protruding holographic billboard on front & side
    boxes.push(
      [w * 0.25, h * 0.45, d * 0.5 + 0.8, w * 0.36, Math.min(18, h * 0.38), 1.0, neonB],
      [-w * 0.5 - 0.8, h * 0.55, 0, 1.0, Math.min(16, h * 0.34), d * 0.34, neonA],
      // Rooftop AC units & glowing antenna spire
      [0, h, 0, w - 4, 2.5, d - 4, TK.slate],
      [-w * 0.22, h + 2.5, -d * 0.18, 6, 3.6, 5, TK.steel],
      [w * 0.2, h + 2.5, d * 0.16, 4.5, 3.0, 4.5, TK.steel],
      [0, h + 2.5, 0, 1.4, 9, 1.4, neonA],
      [0, h + 11.5, 0, 2.2, 2.2, 2.2, neonB],
    );
    return boxes;
  }

  if (city === "paris") {
    if (landmark) {
      // Lumière / Paris: Ornate broken, tilted Belle Époque clocktower / Eiffel-inspired spire
      boxes.push(
        [0, 0, 0, w, 4, d, PR.stone],
        // 4 corner wrought-iron / brass Eiffel-style legs
        [-5.2, 4, -5.2, 3.6, 12, 3.6, PR.brass],
        [5.2, 4, -5.2, 3.6, 12, 3.6, PR.brass],
        [-5.2, 4, 5.2, 3.6, 12, 3.6, PR.brass],
        [5.2, 4, 5.2, 3.6, 12, 3.6, PR.brass],
        // First gallery deck + ivory clock chamber
        [0, 16, 0, 14, 2.4, 14, PR.ivory],
        [0, 18.4, 0, 10, 11, 10, PR.cream],
        // Glowing golden clockfaces on all 4 sides
        [0, 21, 5.2, 6, 6, 0.5, PR.gold],
        [0, 21, -5.2, 6, 6, 0.5, PR.gold],
        [5.2, 21, 0, 0.5, 6, 6, PR.gold],
        [-5.2, 21, 0, 0.5, 6, 6, PR.gold],
        // Fractured, subtly offset/tilted upper spire (Clair Obscur Expedition 33 surreal vibe)
        [1.2, 31.5, 0.6, 7.2, 9, 7.2, PR.brass],
        [2.6, 42.5, 1.3, 4.4, 11, 4.4, PR.gold],
        [4.0, 55.5, 2.0, 2.0, 9, 2.0, PR.ivory],
      );
      return boxes;
    }

    // Belle Époque Haussmann Building with wrought-iron balconies, mansard roof & gilded café awning
    boxes.push(
      [0, 0, 0, w, 7, d, PR.stone], // ground limestone arcade
      [0, 7, 0, w - 0.8, h - 13, d - 0.8, PR.ivory], // cream Haussmann facade
      [0, 7, 0, w + 0.6, 1.2, d + 0.6, PR.brass], // gilded cornice
      // Burgundy & gold café awnings along street edges
      [0, 5.2, d * 0.5 + 1.4, w * 0.72, 1.4, 2.8, PR.burgundy],
      [0, 5.2, -d * 0.5 - 1.4, w * 0.72, 1.4, 2.8, PR.burgundy],
      [0, 6.4, d * 0.5 + 1.4, w * 0.72, 0.4, 2.9, PR.gold],
    );
    // Warm tall Belle Époque windows + dark wrought-iron balconies
    for (let y = 10; y < h - 8; y += 8) {
      boxes.push(
        [0, y, 0, w - 0.2, 3.2, d - 0.2, PR.lamp],
        [0, y - 0.6, d * 0.5 + 0.6, w * 0.78, 1.2, 1.2, PR.iron],
        [0, y - 0.6, -d * 0.5 - 0.6, w * 0.78, 1.2, 1.2, PR.iron],
      );
    }
    // Mansard slate-blue roof with brass trim & chimneys
    boxes.push(
      [0, h - 6, 0, w - 2.2, 5.5, d - 2.2, PR.slateRoof],
      [0, h - 0.6, 0, w - 4.2, 1.2, d - 4.2, PR.brass],
      [-w * 0.24, h, 0, 3.2, 4.5, 3.2, PR.stone],
      [w * 0.24, h, 0, 3.2, 4.5, 3.2, PR.stone],
    );
    return boxes;
  }

  // New York / Gotham (Arkham Noir)
  if (landmark) {
    // Gothic Art-Deco Plaza Monument with corner stone gargoyles & amber lancet windows
    boxes.push(
      [0, 0, 0, w, 5, d, GT.darkStone],
      [0, 5, 0, w - 3, 24, d - 3, GT.stone],
      [0, 10, (d - 3) * 0.5 + 0.3, 3.2, 14, 0.6, GT.amber],
      [0, 10, -(d - 3) * 0.5 - 0.3, 3.2, 14, 0.6, GT.amber],
      [(w - 3) * 0.5 + 0.3, 10, 0, 0.6, 14, 3.2, GT.amber],
      [-(w - 3) * 0.5 - 0.3, 10, 0, 0.6, 14, 3.2, GT.amber],
      // 4 perched stone gargoyles at the ledges
      [-6.8, 28, -6.8, 2.8, 3.6, 2.8, GT.trim],
      [6.8, 28, -6.8, 2.8, 3.6, 2.8, GT.trim],
      [-6.8, 28, 6.8, 2.8, 3.6, 2.8, GT.trim],
      [6.8, 28, 6.8, 2.8, 3.6, 2.8, GT.trim],
      // Stepped gothic pinnacle & spire
      [0, 29, 0, 9, 10, 9, GT.darkStone],
      [0, 39, 0, 4.8, 8, 4.8, GT.trim],
      [0, 47, 0, 1.6, 8, 1.6, GT.iron],
    );
    return boxes;
  }

  // Gotham Art-Deco Skyscraper with rooftop water tower, fire escapes, diner sign & gargoyles
  boxes.push(
    [0, 0, 0, w, 7, d, GT.darkStone],
    [0, 7, 0, w - 1.2, h - 14, d - 1.2, GT.stone],
    [0, h - 7, 0, w - 5, 7, d - 5, GT.darkStone], // Art-Deco setback crown
  );
  // Muted amber lit windows
  for (let y = 10; y < h - 10; y += 8) {
    boxes.push([0, y, 0, w - 0.6, 2.0, d - 0.6, y % 16 === 10 ? GT.amber : GT.trim]);
  }
  // Black iron fire escape landings on one side
  for (let y = 10; y < h - 12; y += 9) {
    boxes.push([w * 0.5 + 0.6, y, 0, 1.6, 0.8, d * 0.45, GT.iron]);
  }
  // Flickering neon diner sign near street level on style 1/2
  if (style === 1 || style === 2) {
    boxes.push([0, 6.5, d * 0.5 + 1.0, w * 0.42, 3.2, 0.9, style === 1 ? GT.diner : GT.amber]);
  }
  // Rooftop wooden water tower on stilts (classic NY / Gotham silhouette)
  boxes.push(
    [-w * 0.18, h, -d * 0.15, 1.2, 4, 1.2, GT.iron],
    [-w * 0.18 + 4, h, -d * 0.15, 1.2, 4, 1.2, GT.iron],
    [-w * 0.18 + 2, h + 4, -d * 0.15, 6.2, 6.2, 6.2, GT.wood],
    [-w * 0.18 + 2, h + 10.2, -d * 0.15, 4.4, 2.4, 4.4, GT.darkStone],
    // Rooftop corner gargoyles
    [w * 0.34, h, d * 0.34, 2.6, 3.2, 2.6, GT.trim],
    [-w * 0.34, h, d * 0.34, 2.6, 3.2, 2.6, GT.trim],
  );
  return boxes;
}

/** Interactive destructible street props matching each city theme (1.0x fixed scale). */
export function cityDestructiblePropBoxes(city: CityId, variant: number): Box[] {
  if (city === "tokyo") {
    if (variant === 0) {
      // Glowing Neon Vending Machine
      return [
        [0, 0, 0, 5.5, 9.5, 4.2, TK.slate],
        [0, 3.6, 2.2, 4.2, 4.8, 0.4, TK.cyan],
        [0, 1.2, 2.2, 3.8, 1.6, 0.4, TK.magenta],
        [0, 8.6, 0, 5.8, 0.8, 4.5, TK.acid],
      ];
    }
    // Sleek Cyber-Car
    return [
      [0, 0.9, 0, 7.6, 2.6, 13.5, TK.dark],
      [0, 3.5, -0.5, 6.2, 2.2, 6.5, TK.slate],
      [0, 3.7, 2.9, 5.6, 1.8, 0.6, TK.cyan], // glowing windshield
      [0, 1.6, 6.9, 6.4, 0.8, 0.4, TK.cyan], // headlights
      [0, 1.6, -6.9, 6.8, 0.8, 0.4, TK.magenta], // neon taillight bar
      [-3.7, 0, 3.8, 1.1, 2.0, 2.6, TK.steel],
      [3.7, 0, 3.8, 1.1, 2.0, 2.6, TK.steel],
      [-3.7, 0, -3.8, 1.1, 2.0, 2.6, TK.steel],
      [3.7, 0, -3.8, 1.1, 2.0, 2.6, TK.steel],
    ];
  }

  if (city === "paris") {
    if (variant === 0) {
      // Gilded Belle Époque Supply Crate
      return [
        [0, 0, 0, 7.2, 6.6, 7.2, PR.burgundy],
        [0, 0, 0, 7.6, 1.0, 7.6, PR.brass],
        [0, 5.6, 0, 7.6, 1.0, 7.6, PR.gold],
        [0, 2.8, 3.7, 2.2, 2.2, 0.4, PR.gold],
      ];
    }
    // Ornate Stone Planter & Gilded Street Lantern
    return [
      [0, 0, 0, 6.4, 3.6, 6.4, PR.ivory],
      [0, 3.6, 0, 7.2, 1.0, 7.2, PR.brass],
      [0, 4.6, 0, 5.4, 2.6, 5.4, PR.burgundy],
      [0, 7.2, 0, 1.2, 5.5, 1.2, PR.iron],
      [0, 12.7, 0, 2.6, 2.8, 2.6, PR.lamp],
    ];
  }

  // Gotham
  if (variant === 0) {
    // Classic Yellow Voxel Taxi Cab
    return [
      [0, 0.9, 0, 7.4, 2.8, 13.2, GT.yellow],
      [0, 3.7, -0.4, 6.2, 2.4, 6.2, GT.yellow],
      [0, 6.1, -0.4, 2.4, 1.0, 1.4, GT.white], // glowing TAXI roof sign
      [0, 3.9, 2.8, 5.6, 1.8, 0.4, GT.darkStone],
      [0, 2.0, 0, 7.7, 0.8, 13.4, GT.iron], // checkered belt line
      [0, 1.8, 6.7, 5.8, 0.9, 0.4, GT.white],
      [-3.6, 0, 3.8, 1.1, 2.0, 2.6, GT.iron],
      [3.6, 0, 3.8, 1.1, 2.0, 2.6, GT.iron],
      [-3.6, 0, -3.8, 1.1, 2.0, 2.6, GT.iron],
      [3.6, 0, -3.8, 1.1, 2.0, 2.6, GT.iron],
    ];
  }
  // Noir Wooden/Armored Crate with amber hazard stripe
  return [
    [0, 0, 0, 7.4, 6.8, 7.4, GT.wood],
    [0, 0, 0, 7.8, 1.1, 7.8, GT.iron],
    [0, 5.8, 0, 7.8, 1.1, 7.8, GT.iron],
    [0, 2.9, 3.8, 4.4, 1.2, 0.4, GT.amber],
  ];
}

/** Surreal floating fractured stone monoliths for Lumière / Paris outer skyline. */
export const PARIS_FLOATER_STONE: Box[] = [
  [0, 0, 0, 8, 12, 7, PR.ivory],
  [2.5, -4, 1.5, 4.5, 6, 4.5, PR.stone],
  [-2.2, 10, -1.0, 5.2, 5, 5.2, PR.cream],
  [0, 5, 3.7, 3.6, 1.4, 0.5, PR.gold],
];

/** Procedural stylized city street texture (wet asphalt / Belle Époque cobbles / rain-soaked noir). */
export function makeCityGroundTexture(city: CityId): THREE.CanvasTexture {
  const N = 128;
  const cv = document.createElement("canvas");
  cv.width = N;
  cv.height = N;
  const ctx = cv.getContext("2d")!;

  if (city === "tokyo") {
    ctx.fillStyle = "#141724";
    ctx.fillRect(0, 0, N, N);
    // Wet asphalt subtle tiles + neon street reflection streaks
    ctx.fillStyle = "rgba(28, 33, 56, 0.45)";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillRect(64, 64, 64, 64);
    // Crosswalk white bars
    ctx.fillStyle = "rgba(220, 232, 255, 0.16)";
    for (let i = 8; i < 120; i += 16) {
      ctx.fillRect(i, 4, 8, 14);
      ctx.fillRect(4, i, 14, 8);
    }
    // Wet neon cyan & magenta reflections
    ctx.fillStyle = "rgba(115, 239, 247, 0.14)";
    ctx.fillRect(22, 42, 34, 4);
    ctx.fillRect(76, 94, 38, 3);
    ctx.fillStyle = "rgba(255, 79, 216, 0.13)";
    ctx.fillRect(68, 26, 30, 4);
    ctx.fillRect(18, 86, 26, 3);
  } else if (city === "paris") {
    ctx.fillStyle = "#3c3b46";
    ctx.fillRect(0, 0, N, N);
    // Cobblestone grid
    for (let y = 0; y < N; y += 16) {
      for (let x = 0; x < N; x += 16) {
        const off = (y / 16) % 2 === 0 ? 0 : 8;
        ctx.fillStyle = (x + y) % 32 === 0 ? "rgba(223, 211, 192, 0.12)" : "rgba(148, 138, 130, 0.1)";
        ctx.fillRect((x + off) % N + 1, y + 1, 14, 14);
      }
    }
    // Subtle gilded boulevard inlay border
    ctx.strokeStyle = "rgba(255, 205, 117, 0.18)";
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, N - 4, N - 4);
  } else {
    // Gotham: dark rain-soaked slate asphalt + muted yellow lane dashes + storm grates
    ctx.fillStyle = "#171c26";
    ctx.fillRect(0, 0, N, N);
    ctx.fillStyle = "rgba(38, 46, 62, 0.35)";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillRect(64, 64, 64, 64);
    // Road lane dashes
    ctx.fillStyle = "rgba(239, 154, 73, 0.22)";
    ctx.fillRect(62, 10, 4, 24);
    ctx.fillRect(62, 74, 4, 24);
    ctx.fillRect(10, 62, 24, 4);
    ctx.fillRect(74, 62, 24, 4);
    // Dark puddle sheen
    ctx.fillStyle = "rgba(160, 190, 225, 0.08)";
    ctx.fillRect(18, 22, 28, 12);
    ctx.fillRect(82, 84, 30, 14);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  tex.anisotropy = 4;
  return tex;
}
