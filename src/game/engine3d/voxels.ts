// Voxel model library for the 3D renderer: a tiny box-merging geometry builder + every model in the Sweetie 16 palette.
// Models are authored in "pixel" units (1 px == 1 sim world unit) with y = 0 at the feet and +Z facing forward,
// then scaled by `PX` (1/8) into Three.js units when built.

import * as THREE from "three";
import type { BiomeId } from "@/lib/biomes";
import type { SkinId, StartWeaponId } from "@/lib/loadout";

export const PX = 1 / 8;

export const C = {
  black: "#1a1c2c",
  forest: "#1e3a34",
  teal: "#257179",
  green: "#38b764",
  lime: "#a7f070",
  yellow: "#ffcd75",
  orange: "#ef7d57",
  red: "#b13e53",
  purple: "#5d275d",
  blue: "#3b5dc9",
  sky: "#41a6f6",
  cyan: "#73eff7",
  white: "#f4f4f4",
  silver: "#94b0c2",
  slate: "#566c86",
  navy: "#333c57",
} as const;

/** [centerX, bottomY, centerZ, width, height, depth, color] in px. */
export type Box = [number, number, number, number, number, number, string];

const colorCache = new Map<string, THREE.Color>();
function col(hex: string) {
  let c = colorCache.get(hex);
  if (!c) { c = new THREE.Color(hex); colorCache.set(hex, c); }
  return c;
}

// Face definitions: normal + 4 corners (unit cube from -0.5..0.5), wound CCW from outside.
const FACES: { n: [number, number, number]; v: [number, number, number][] }[] = [
  { n: [1, 0, 0], v: [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]] },
  { n: [-1, 0, 0], v: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]] },
  { n: [0, 1, 0], v: [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]] },
  { n: [0, -1, 0], v: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] },
  { n: [0, 0, 1], v: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
  { n: [0, 0, -1], v: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] },
];

/** Merge boxes into one flat-shaded, vertex-coloured BufferGeometry. `oy` shifts every box vertically (px). */
export function buildGeo(boxes: Box[], opts: { scale?: number; oy?: number; shade?: boolean } = {}): THREE.BufferGeometry {
  const s = opts.scale ?? PX, oy = opts.oy ?? 0, shade = opts.shade ?? true;
  const n = boxes.length * 36;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), clr = new Float32Array(n * 3);
  let i = 0;
  for (const [cx, by, cz, w, h, d, hex] of boxes) {
    const c = col(hex);
    const cy = by + h / 2 + oy;
    for (const f of FACES) {
      // subtle baked AO-ish shading so voxels read crisply even in flat light
      const k = !shade ? 1 : f.n[1] > 0 ? 1.0 : f.n[1] < 0 ? 0.55 : f.n[0] !== 0 ? 0.82 : 0.9;
      const idx = [0, 1, 2, 0, 2, 3];
      for (const j of idx) {
        const v = f.v[j];
        pos[i * 3] = (cx + v[0] * w) * s;
        pos[i * 3 + 1] = (cy + v[1] * h) * s;
        pos[i * 3 + 2] = (cz + v[2] * d) * s;
        nor[i * 3] = f.n[0]; nor[i * 3 + 1] = f.n[1]; nor[i * 3 + 2] = f.n[2];
        clr[i * 3] = c.r * k; clr[i * 3 + 1] = c.g * k; clr[i * 3 + 2] = c.b * k;
        i++;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(clr, 3));
  g.computeBoundingSphere();
  return g;
}

/** Mirror helper: returns the box plus its X-mirrored twin. */
function mx(b: Box): Box[] {
  return [b, [-b[0], b[1], b[2], b[3], b[4], b[5], b[6]]];
}

const recolor = (boxes: Box[], map: Record<string, string>): Box[] =>
  boxes.map((b) => [b[0], b[1], b[2], b[3], b[4], b[5], map[b[6]] ?? b[6]] as Box);

// ======================================================================
// HEROES — built from separate parts so the renderer can animate limbs.
// ======================================================================

export type HeroParts = {
  body: Box[];
  head: Box[];
  legL: Box[];
  legR: Box[];
  armL: Box[];
  armR: Box[];
  cape?: Box[];
  floater?: Box[];
};

type HeroScheme = { main: string; accent: string; trim: string; skin: string; extra: string };

const HERO_SCHEMES: Record<string, HeroScheme> = {
  vanguard: { main: C.blue, accent: C.sky, trim: C.silver, skin: C.yellow, extra: C.cyan },
  bladedancer: { main: C.green, accent: C.lime, trim: C.yellow, skin: C.yellow, extra: C.red },
  arcanist: { main: C.purple, accent: C.cyan, trim: C.slate, skin: C.yellow, extra: C.cyan },
  pyromancer: { main: C.red, accent: C.orange, trim: C.navy, skin: C.yellow, extra: C.yellow },
};

const SKIN_SCHEMES: Record<SkinId, HeroScheme & { style: "cyber" | "crimson" | "emerald" | "golden" | "shadow" | "frost" }> = {
  cyber: { main: C.blue, accent: C.sky, trim: C.silver, skin: C.yellow, extra: C.cyan, style: "cyber" },
  crimson: { main: C.red, accent: C.orange, trim: C.navy, skin: C.yellow, extra: C.yellow, style: "crimson" },
  emerald: { main: C.green, accent: C.lime, trim: C.yellow, skin: C.yellow, extra: C.red, style: "emerald" },
  golden: { main: C.yellow, accent: C.orange, trim: C.white, skin: C.yellow, extra: C.sky, style: "golden" },
  shadow: { main: C.black, accent: C.purple, trim: C.slate, skin: C.silver, extra: C.red, style: "shadow" },
  frost: { main: C.navy, accent: C.cyan, trim: C.white, skin: C.white, extra: C.sky, style: "frost" },
};

/** Limb geometry is built with the joint at the origin (legs hang from hip y=0, arms from shoulder y=0). */
export function heroParts(heroId: string, skinId?: SkinId): HeroParts {
  const chosenSkin: SkinId = skinId ?? (
    heroId === "bladedancer" ? "emerald" :
    heroId === "arcanist" ? "frost" :
    heroId === "pyromancer" ? "crimson" : "cyber"
  );
  const s = SKIN_SCHEMES[chosenSkin] ?? SKIN_SCHEMES.cyber;
  const bootCol = s.style === "golden" ? C.orange : s.style === "crimson" ? C.black : C.navy;
  const legL: Box[] = [[0, -4, 0, 2, 4, 2.4, bootCol], [0, -4, 0.4, 2.2, 1.1, 3.1, C.black]];
  const legR: Box[] = legL.map((b) => [...b] as Box);
  let body: Box[] = [
    [0, 4, 0, 6, 4.6, 4, s.main],
    [0, 4, 0, 6.4, 1.0, 4.4, s.trim],
    [0, 6.5, 2.05, 2.2, 1.6, 0.35, s.accent],
  ];
  let head: Box[] = [
    [0, 0, 0, 5, 4.5, 5, s.skin],
    [-1.2, 1.8, 2.55, 1, 1.2, 0.2, C.black],
    [1.2, 1.8, 2.55, 1, 1.2, 0.2, C.black],
  ];
  const armL: Box[] = [[0, -4, 0, 1.7, 4, 2.1, s.main], [0, -4.6, 0, 1.7, 1.1, 2.1, s.skin]];
  const armR: Box[] = [[0, -4, 0, 1.7, 4, 2.1, s.main], [0, -4.6, 0, 1.7, 1.1, 2.1, s.skin]];
  let cape: Box[] | undefined;
  let floater: Box[] | undefined;

  if (s.style === "emerald") {
    // Emerald Ranger: woodland hood + quiver of arrows on back + forest cloak tail
    head = head.concat([
      [0, 3.6, -0.3, 5.8, 1.6, 5.6, C.green],
      [-2.7, 0.2, -0.3, 0.7, 3.8, 5.2, C.forest],
      [2.7, 0.2, -0.3, 0.7, 3.8, 5.2, C.forest],
      [0, 0.2, -2.7, 5.8, 4.2, 0.8, C.forest],
      [0, 4.8, -1.2, 3.2, 1.2, 2.8, C.green], // pointed hood peak
    ]);
    body = body.concat([
      [0, 7.1, 0.2, 6.6, 1.3, 4.5, C.forest], // hood collar
      // Quiver strapped across back with arrow fletchings
      [1.4, 4.6, -2.5, 1.8, 4.6, 1.4, C.orange],
      [1.4, 5.6, -2.5, 2.0, 0.7, 1.6, C.yellow],
      [0.9, 9.2, -2.5, 0.5, 1.6, 0.5, C.white],
      [1.7, 9.4, -2.3, 0.5, 1.8, 0.5, C.lime],
      [2.1, 9.0, -2.7, 0.5, 1.4, 0.5, C.white],
    ]);
    cape = [
      [0, -4.6, -0.3, 4.6, 4.8, 0.55, C.forest],
      [0, -5.4, -0.35, 3.4, 1.2, 0.5, C.green],
    ];
  } else if (s.style === "frost") {
    // Frost Mage: pointed arcane hat + mage robes + floating ice crystal beside shoulder
    head = head.concat([
      [0, 4.2, 0, 7.4, 0.8, 7.4, s.main],
      [0, 5.0, 0, 4.4, 2.6, 4.4, s.main],
      [0.4, 7.6, -0.4, 2.6, 2.2, 2.6, s.main],
      [0.9, 9.8, -0.8, 1.3, 1.8, 1.3, s.accent],
      [0, 4.7, 0, 4.6, 0.8, 4.6, s.accent], // glowing arcane band
    ]);
    body = body.concat([
      [0, 1.0, 0, 6.6, 3.2, 4.6, s.main],
      [0, 1.0, 0, 6.8, 0.6, 4.8, s.accent],
    ]);
    cape = [[0, -5.2, -0.3, 4.8, 5.2, 0.5, C.blue], [0, -5.8, -0.35, 4.8, 0.8, 0.55, C.cyan]];
    floater = [
      [0, -1.6, 0, 1.4, 3.2, 1.4, C.cyan],
      [0, -0.8, 0, 2.0, 1.6, 2.0, C.white],
      [0, -2.2, 0, 0.9, 4.4, 0.9, C.sky],
    ];
  } else if (s.style === "crimson") {
    // Crimson Hunter: wide-brimmed hunter hat + flowing red scarf + dark coat
    head = head.concat([
      [0, 3.9, 0, 8.8, 0.7, 8.8, C.black], // wide brim
      [0, 4.6, 0, 5.0, 2.4, 5.0, C.navy], // tall crown
      [0, 4.6, 0, 5.2, 0.7, 5.2, C.red], // crimson hatband
      [0, 4.8, 2.65, 1.2, 0.9, 0.3, C.yellow], // brass buckle
    ]);
    body = body.concat([
      [0, 1.2, 0, 6.5, 3.0, 4.5, C.navy],
      [0, 7.2, 0.2, 6.6, 1.4, 4.8, C.red], // scarf neck wrap
      [0, 4.6, 2.15, 1.1, 3.2, 0.3, C.yellow],
    ]);
    cape = [
      [0, -5.2, -0.4, 2.6, 5.4, 0.65, C.red], // flowing red scarf tail
      [0.6, -6.4, -0.45, 2.0, 1.6, 0.55, C.orange],
    ];
  } else if (s.style === "golden") {
    // Golden Knight: plumed helmet + armored pauldrons + royal red cape
    head = [
      [0, 0, 0, 5.4, 4.8, 5.4, s.main],
      [0, 1.6, 2.75, 4.2, 1.1, 0.3, C.black],
      [0, 1.8, 2.85, 3.4, 0.55, 0.2, s.extra],
      [0, 4.8, -0.2, 1.5, 2.8, 4.6, C.red], // tall scarlet plume
      [0, 6.2, -1.6, 1.3, 1.6, 2.4, C.orange], // plume tail
      ...mx([2.2, 4.6, 0.4, 0.8, 1.4, 1.2, s.trim]),
    ];
    body = body.concat([
      ...mx([3.4, 6.8, 0, 2.5, 2.1, 4.2, s.trim]), // armored pauldrons
      ...mx([3.5, 7.8, 0, 2.2, 0.7, 3.8, s.main]),
    ]);
    cape = [
      [0, -5.6, -0.3, 5.4, 5.8, 0.6, C.red],
      [0, -6.1, -0.35, 5.4, 0.8, 0.65, C.yellow],
    ];
  } else if (s.style === "shadow") {
    // Shadow Ninja: dark face mask + glowing red eyes + flowing headband tails
    head = [
      [0, 0, 0, 5.2, 4.6, 5.2, s.main],
      [0, 1.7, 2.65, 4.2, 1.15, 0.25, s.skin], // eye slit
      [-1.1, 2.0, 2.8, 0.9, 0.65, 0.2, s.extra],
      [1.1, 2.0, 2.8, 0.9, 0.65, 0.2, s.extra],
      [0, 3.0, 0, 5.4, 0.9, 5.4, s.extra], // crimson headband
      [0, 0.1, 2.6, 4.6, 1.6, 0.35, C.navy], // dark face mask
    ];
    body = body.concat([
      [0, 7.1, 0.3, 6.4, 1.1, 4.4, C.purple],
      [0.8, 5.0, -2.5, 1.0, 7.2, 0.6, C.silver], // diagonal ninja sword sheath
    ]);
    cape = [
      [-0.9, -4.4, -0.3, 1.0, 4.6, 0.45, s.extra], // twin headband tails
      [0.9, -3.8, -0.3, 1.0, 4.0, 0.45, s.extra],
    ];
  } else {
    // Cyber Blue (default): glowing visor + shoulder pads + armored tech pack
    head = [
      [0, 0, 0, 5.2, 4.6, 5.2, s.trim],
      [0, 1.5, 2.65, 4.4, 1.35, 0.35, s.extra], // glowing cyan visor
      [0, 4.6, -0.5, 1.2, 1.5, 4.2, s.accent],
    ];
    body = body.concat([
      ...mx([3.2, 6.9, 0, 2.3, 1.9, 3.9, s.trim]), // shoulder pads
      ...mx([3.2, 7.6, 0, 2.1, 0.6, 3.5, s.accent]),
      [0, 4.4, -2.6, 4.2, 3.8, 1.4, C.navy], // cyber backpack
      ...mx([1.2, 4.8, -3.35, 0.9, 2.4, 0.3, C.cyan]), // glowing thruster strips
    ]);
  }
  return { body, head, legL, legR, armL, armR, cape, floater };
}

/** Joint offsets (px) for the hero rig. */
export const HERO_RIG = {
  hipY: 4, hipX: 1.5,
  shoulderY: 8.3, shoulderX: 3.9,
  headY: 8.6,
  capeY: 8.1, capeZ: -2.2,
  floaterX: 5.4, floaterY: 11.4, floaterZ: -0.8,
};

/** Flattened static-pose hero geometry (used for dash afterimages & title statue). */
export function heroStaticBoxes(parts: HeroParts): Box[] {
  const r = HERO_RIG;
  const off = (bs: Box[], dx: number, dy: number, dz = 0): Box[] =>
    bs.map((b) => [b[0] + dx, b[1] + dy, b[2] + dz, b[3], b[4], b[5], b[6]] as Box);
  return [
    ...parts.body,
    ...off(parts.head, 0, r.headY),
    ...off(parts.legL, -r.hipX, r.hipY),
    ...off(parts.legR, r.hipX, r.hipY),
    ...off(parts.armL, -r.shoulderX, r.shoulderY),
    ...off(parts.armR, r.shoulderX, r.shoulderY),
    ...(parts.cape ? off(parts.cape, 0, r.capeY, r.capeZ) : []),
    ...(parts.floater ? off(parts.floater, r.floaterX, r.floaterY, r.floaterZ) : []),
  ];
}

// ======================================================================
// HELD 3D WEAPON MODELS — local hand origin (0,0,0), pointing along +Z.
// ======================================================================

export function heldWeaponBoxes(id: StartWeaponId): Box[] {
  switch (id) {
    case "axe":
      return [
        [0, -2.0, 2.2, 1.1, 1.1, 9.2, C.orange], // thick wooden handle
        [0, -2.0, -2.4, 1.5, 1.5, 1.0, C.yellow], // pommel
        [0, -2.0, 5.8, 1.6, 1.6, 2.0, C.red], // collar
        [0, -3.6, 6.0, 0.85, 5.2, 3.6, C.silver], // gleaming curved steel blade
        [0, -4.1, 6.2, 0.6, 6.0, 1.2, C.white], // bright sharp cutting edge
      ];
    case "bow":
      return [
        // Curved dark-wood bow frame
        [0, -2.2, 3.2, 1.1, 4.4, 1.1, C.orange],
        [0, 1.8, 2.2, 1.0, 2.8, 1.0, C.red],
        [0, -4.6, 2.2, 1.0, 2.8, 1.0, C.red],
        [0, 4.1, 1.0, 0.9, 1.4, 0.9, C.yellow],
        [0, -5.6, 1.0, 0.9, 1.4, 0.9, C.yellow],
        // Taut glowing energy string
        [0, -4.8, 0.9, 0.35, 9.8, 0.35, C.cyan],
        // Nocked glowing energy arrow
        [0, -0.3, 3.2, 0.55, 0.55, 6.6, C.lime],
        [0, -0.5, 6.6, 1.2, 1.0, 1.4, C.white],
      ];
    case "shotgun":
      return [
        [0, -1.6, -0.8, 1.5, 1.8, 3.8, C.orange], // wooden stock
        [0, -1.3, 2.2, 1.8, 1.9, 3.2, C.slate], // chunky receiver
        [-0.48, -0.8, 5.6, 0.85, 0.9, 5.2, C.navy], // left barrel
        [0.48, -0.8, 5.6, 0.85, 0.9, 5.2, C.navy], // right barrel
        [0, -1.8, 4.8, 1.5, 1.1, 2.6, C.orange], // pump forend
        [0, -0.6, 8.2, 1.6, 0.7, 0.5, C.silver], // muzzle tip
      ];
    case "ak47":
      return [
        [0, -1.7, -1.4, 1.2, 1.9, 3.6, C.orange], // wooden stock
        [0, -1.2, 1.8, 1.4, 1.6, 3.8, C.navy], // receiver
        [0, -2.9, 0.8, 1.0, 1.8, 1.0, C.orange], // pistol grip
        // Iconic angled curved magazine
        [0, -3.2, 3.0, 0.95, 2.2, 1.2, C.red],
        [0, -4.8, 3.7, 0.9, 1.8, 1.2, C.red],
        [0, -1.1, 4.8, 1.3, 1.4, 2.8, C.orange], // wooden handguard
        [0, -0.8, 7.6, 0.7, 0.7, 4.4, C.slate], // long barrel
        [0, -0.1, 9.2, 0.5, 0.9, 0.5, C.silver], // front sight
      ];
    case "laser":
      return [
        [0, -1.5, 0.6, 1.8, 2.0, 4.4, C.silver], // sci-fi chassis
        [0, -1.2, 4.0, 1.6, 1.6, 3.6, C.navy], // emitter shroud
        [0, -0.9, 3.2, 2.0, 0.9, 0.9, C.cyan], // glowing coil 1
        [0, -0.9, 4.8, 2.0, 0.9, 0.9, C.cyan], // glowing coil 2
        [0, -0.9, 6.4, 1.3, 1.3, 1.4, C.white], // focusing core tip
      ];
    case "orbit":
    default:
      return [
        // Arcane blade-controller gauntlet + crystalline prism
        [0, -1.4, 1.4, 2.2, 2.2, 2.6, C.blue],
        [0, -1.0, 3.0, 1.4, 1.4, 2.0, C.cyan],
        [0, -0.6, 4.2, 0.8, 0.8, 1.2, C.white],
      ];
  }
}

// ======================================================================
// ENEMIES — each returns 1 or 2 animation frames.
// ======================================================================

// Layered translucent-looking voxel slime with inner nucleus, glossy highlights & tiny dark eyes
const slimeBoxes = (c1: string, c2: string): Box[] => [
  [0, 0, 0, 10.2, 2.4, 9.4, c2], // squishy puddle base
  [0, 2.2, 0, 8.8, 3.0, 8.0, c1], // mid dome
  [0, 1.6, 0.2, 4.6, 3.2, 4.2, C.teal], // darker inner nucleus
  [0, 5.1, -0.2, 6.0, 1.8, 5.4, c1], // upper dome
  [-2.0, 5.8, 1.3, 1.8, 1.0, 1.6, C.white], // glossy highlight
  [2.2, 4.5, 2.2, 1.0, 0.8, 0.9, C.white], // secondary glint
  [-2.1, 3.0, 4.15, 1.3, 1.8, 0.4, C.black], // left eye
  [2.1, 3.0, 4.15, 1.3, 1.8, 0.4, C.black], // right eye
  [-2.4, 3.9, 4.35, 0.45, 0.45, 0.2, C.white], // eye sparkle
  [1.8, 3.9, 4.35, 0.45, 0.45, 0.2, C.white],
  [0, 1.6, 4.5, 2.4, 0.7, 0.3, C.black], // grin
];

const batFrame = (up: boolean): Box[] => [
  [0, 0, 0, 4, 4, 4, C.purple],
  ...mx([1.2, 4, 0, 1, 1.5, 1, C.purple]),
  ...mx([0.9, 2, 2.05, 0.9, 0.9, 0.2, C.red]),
  [0, 0.6, 2.1, 1.6, 0.5, 0.2, C.white],
  ...mx(up ? [3.8, 2.6, -0.3, 4, 0.8, 3.5, C.purple] : [3.8, 0.6, -0.3, 4, 0.8, 3.5, C.purple]),
  ...mx(up ? [6.6, 3.8, -0.6, 2.6, 0.8, 2.6, C.red] : [6.6, -0.6, -0.6, 2.6, 0.8, 2.6, C.red]),
];

const beetleBoxes: Box[] = [
  [0, 1, 0, 8, 3.5, 9, C.red],
  [0, 4.5, -0.5, 6.5, 1.5, 7.5, C.orange],
  [0, 4.5, -0.5, 0.6, 1.7, 7.7, C.black],
  ...mx([-1.8, 5.5, 1, 1.2, 0.5, 1.2, C.yellow]),
  [0, 1.2, 5.2, 4.5, 3, 2.5, C.black],
  [0, 3.2, 6.8, 1, 1, 2.6, C.yellow],
  ...mx([1.2, 2.6, 6.5, 0.8, 0.8, 0.2, C.white]),
  ...mx([4.4, 0, 2.5, 1.5, 1.2, 1, C.black]),
  ...mx([4.4, 0, -0.5, 1.5, 1.2, 1, C.black]),
  ...mx([4.4, 0, -3.2, 1.5, 1.2, 1, C.black]),
];

// Ranged Spitter: Floating arcane skull/orb that glows brightly before firing
const eyeBoxes: Box[] = [
  [0, 1.6, 0, 6.4, 6.2, 6.2, C.white], // arcane skull cranium
  [0, 0.2, 1.0, 4.4, 1.8, 4.2, C.silver], // jawbone
  ...mx([1.6, 4.0, 3.15, 1.6, 1.7, 0.3, C.black]), // sockets
  ...mx([1.6, 4.3, 3.3, 0.9, 0.9, 0.3, C.cyan]), // glowing arcane eyes
  [0, 2.4, 3.2, 0.9, 1.1, 0.3, C.black], // nasal cavity
  [0, 0.5, 3.15, 3.4, 0.65, 0.25, C.black], // teeth line
  // Floating arcane rune halo around skull
  [0, 4.4, 0, 9.2, 0.7, 1.0, C.cyan],
  [0, 4.4, 0, 1.0, 0.7, 9.2, C.sky],
  [0, 8.2, 0, 2.0, 2.0, 2.0, C.cyan], // hovering arcane crown orb
  ...mx([2.2, -2.0, -0.4, 0.9, 2.2, 0.9, C.purple]),
  [0, -2.8, 0.4, 1.1, 2.8, 1.1, C.cyan],
];

const wraithBoxes: Box[] = [
  [0, 0, 0, 4, 2, 4, C.teal],
  [0, 2, 0, 6.5, 5, 6, C.cyan],
  [0, 7, 0, 6.5, 4.5, 6.5, C.teal],
  [0, 7.6, 3, 4.5, 3.2, 0.8, C.black],
  ...mx([1.1, 8.8, 3.45, 1, 1, 0.3, C.white]),
  ...mx([4, 4, 1.5, 1.6, 4, 1.6, C.cyan]),
  ...mx([4, 3.4, 2.4, 1.2, 1, 1.2, C.white]),
  [0, 11.5, -0.6, 3.5, 1.2, 4, C.teal],
];

const bomberBoxes: Box[] = [
  [0, 1.2, 0, 7.5, 7, 7.5, C.navy],
  [0, 2, 0, 8.5, 5.4, 6.5, C.navy],
  [0, 4, 0, 8.7, 1.2, 8.7, C.orange],
  [-1.8, 6.5, 2, 1.8, 1.4, 1, C.slate],
  [0, 8.2, 0, 1.6, 1.4, 1.6, C.slate],
  [0, 9.6, 0, 0.6, 1.6, 0.6, C.yellow],
  [0, 11, 0, 1.4, 1.4, 1.4, C.orange],
  ...mx([1.3, 4.8, 3.8, 1, 1.2, 0.3, C.yellow]),
  ...mx([2, 0, 1, 2, 1.2, 3, C.orange]),
];

const shamanBoxes: Box[] = [
  [0, 0, 0, 6, 5.5, 5, C.purple],
  [0, 0, 0, 6.6, 1.2, 5.6, C.navy],
  [0, 5.5, 0, 5, 4.5, 5, C.green],
  [0, 6.2, 2.6, 4.4, 3.4, 0.6, C.yellow], // mask
  ...mx([1.1, 7.6, 2.95, 0.9, 0.9, 0.2, C.red]),
  ...mx([3, 8.5, 0, 1.5, 3.5, 1, C.yellow]), // feathers
  [0, 10, 0, 1.5, 3, 1, C.red],
  [4.2, 0, 2, 0.9, 12, 0.9, C.orange], // staff
  [4.2, 12, 2, 2.4, 2.4, 2.4, C.yellow],
  [4.2, 12.6, 2, 1.2, 1.2, 2.6, C.white],
  ...mx([3.4, 3, 1.2, 1.4, 1.4, 1.4, C.green]),
];

const knightBoxes: Box[] = [
  ...mx([1.4, 0, 0, 2, 3.5, 2.4, C.navy]),
  [0, 3.5, 0, 6.5, 5, 4.5, C.silver],
  [0, 3.5, 0, 6.9, 1, 4.9, C.navy],
  [0, 8.5, 0, 5.4, 5, 5.4, C.silver],
  [0, 10.2, 2.75, 4.2, 0.8, 0.3, C.black], // visor slit
  [0, 13.5, -0.6, 1, 2.2, 4, C.red], // plume
  ...mx([3.6, 7, 0, 2, 1.8, 4, C.slate]),
  [-4.3, 3, 1.4, 1, 6, 5, C.blue], // shield
  [-4.9, 5, 1.4, 0.3, 2, 2, C.yellow],
  [4.2, 4, 1.2, 1.6, 1.6, 1.6, C.slate],
  [4.2, 4.6, 5.6, 0.7, 0.9, 8, C.white], // sword
  [4.2, 4.2, 2.6, 2.6, 1.6, 0.8, C.yellow],
];

const bossSlimeBoxes: Box[] = [
  ...slimeBoxes(C.lime, C.green),
  [0, 2.2, 0, 3.6, 3.4, 3.6, C.yellow], // glowing inner weak-spot core
  ...mx([2.1, 3.0, 4.25, 1.1, 1.1, 0.35, C.red]), // fierce pulsing boss eyes
  [0, 6.9, 0, 6.2, 1.4, 5.6, C.yellow], // tall royal crown base
  ...mx([2.5, 8.3, 0, 1.2, 2.4, 1.2, C.yellow]),
  [0, 8.3, 2.2, 1.3, 3.0, 1.3, C.yellow],
  [0, 8.3, -2.2, 1.2, 2.2, 1.2, C.yellow],
  [0, 7.5, 2.85, 1.2, 1.2, 0.4, C.red], // ruby jewel
  ...mx([2.6, 7.5, 2.85, 0.9, 0.9, 0.35, C.cyan]), // sapphire jewels
];

const bossLichBoxes: Box[] = [
  // tattered robe hovering
  [0, -3, 0, 6, 4, 5.5, C.navy],
  ...mx([2.2, -4.5, 0.8, 1.5, 2, 1.5, C.navy]),
  [0, -4.5, -1, 1.6, 2, 1.6, C.navy],
  [0, 1, 0, 7.5, 3.5, 6, C.purple],
  [0, 1.8, 3.05, 2.4, 2.4, 0.4, C.cyan], // glowing phylactery weak-spot core
  [0, 2.3, 3.25, 1.2, 1.2, 0.3, C.white],
  // Floating armored lich shoulder pauldrons
  ...mx([5.8, 4.4, 0, 2.6, 2.6, 3.4, C.purple]),
  ...mx([6.2, 6.8, 0, 1.2, 2.2, 1.2, C.cyan]),
  ...mx([4.8, 1.5, 1, 1.4, 3.5, 1.4, C.purple]),
  ...mx([4.8, 0.4, 2, 1.2, 1.2, 1.2, C.white]), // bony hands
  // skull
  [0, 4.5, 0, 6.5, 5.5, 6, C.white],
  [0, 4, 0.8, 4.4, 1.5, 5.4, C.white], // jaw
  ...mx([1.4, 6.2, 3.05, 1.6, 1.6, 0.2, C.black]),
  ...mx([1.4, 6.6, 3.2, 0.9, 0.9, 0.25, C.cyan]), // pulsing eyes
  [0, 5.3, 3.05, 0.8, 0.9, 0.2, C.black],
  [0, 4.2, 3.5, 3.6, 0.6, 0.2, C.black],
  // crown of horns
  [0, 10, 0, 6.8, 1.1, 6.2, C.purple],
  ...mx([2.8, 11.1, 0, 1.1, 3.2, 1.1, C.purple]),
  [0, 11.1, 2.2, 1.2, 2.8, 1.2, C.cyan],
];

const bossGolemBoxes: Box[] = [
  ...mx([2.4, 0, 0, 3, 4, 3.4, C.slate]),
  [0, 4, 0, 9, 6, 6, C.silver],
  [0, 5.6, 3.05, 3.6, 3.6, 0.45, C.orange], // glowing molten weak-spot core
  [0, 6.5, 3.35, 1.8, 1.8, 0.35, C.yellow],
  [0, 6.9, 3.55, 0.9, 0.9, 0.25, C.white],
  [0, 10, 0, 7, 1, 5, C.slate],
  [0, 10.5, 0.4, 4.4, 3.4, 4.4, C.silver], // head
  [0, 11.5, 2.65, 3.4, 1.0, 0.35, C.yellow], // pulsing optic visor
  ...mx([2.0, 13.8, 0.4, 1.0, 1.8, 1.0, C.orange]), // iron crown horns
  ...mx([6.2, 6.6, 0, 3.4, 4.4, 4.0, C.slate]), // floating heavy shoulder armor
  ...mx([6.4, 10.6, 0, 1.8, 1.4, 2.4, C.orange]), // glowing shoulder vents
  ...mx([6.2, 1, 0.8, 3.6, 5, 3.6, C.silver]), // arms
  ...mx([6.2, -0.4, 1.2, 4.2, 2.6, 4.2, C.navy]), // fists
  ...mx([3.5, 4.5, 3.05, 1.2, 1.2, 0.2, C.navy]), // rivets
];

const bossDragonFrame = (up: boolean): Box[] => [
  [0, 1, -1, 6, 5, 9, C.red],
  [0, 1, 0.5, 4.5, 3, 7, C.orange], // belly
  [0, 1.6, 3.4, 3.2, 2.6, 1.2, C.yellow], // glowing magma chest core
  [0, 4, 4.5, 4.5, 4, 4.5, C.red], // neck/head
  [0, 4.2, 7.5, 3.6, 2.4, 3, C.red], // snout
  [0, 4.2, 8.6, 3.2, 0.8, 1.2, C.orange],
  ...mx([1.4, 6.6, 6.6, 1.0, 1.0, 0.3, C.yellow]), // glowing eyes
  ...mx([1.6, 8.0, 3.5, 1.0, 3.0, 1.0, C.yellow]), // crown horns
  [0, 8.2, 4.5, 1.0, 2.2, 1.0, C.orange], // center horn crest
  [0, 6, -1, 0.9, 1.8, 7.4, C.yellow], // fiery dorsal spines
  [0, 1.8, -6.5, 2.6, 2, 4, C.red], // tail
  [0, 2, -9.5, 1.6, 1.4, 3, C.red],
  [0, 2, -11.4, 2.6, 0.6, 1.6, C.orange],
  ...mx([2.4, -1.4, 1.8, 1.6, 2.6, 1.8, C.red]),
  ...mx([2.4, -1.4, -3, 1.6, 2.6, 1.8, C.red]),
  ...mx(up ? [5.6, 5.5, -0.5, 5, 0.8, 6, C.purple] : [5.6, 2.8, -0.5, 5, 0.8, 6, C.purple]),
  ...mx(up ? [9.8, 8, -1.5, 4, 0.8, 5, C.red] : [9.8, 0.6, -1.5, 4, 0.8, 5, C.red]),
];

// Fast Flanker (Imp / Bat): smaller crimson/purple winged body with flapping voxel wings & glowing eyes
const flankerFrame = (up: boolean): Box[] => [
  [0, 1.2, 0, 4.4, 4.4, 4.4, C.purple],
  [0, 1.8, 0.4, 3.6, 2.6, 4.0, C.red],
  ...mx([1.3, 5.6, 0.2, 0.9, 1.8, 0.9, C.orange]), // imp horns
  ...mx([1.1, 3.6, 2.25, 1.0, 1.0, 0.3, C.yellow]), // glowing eyes
  [0, 2.0, 2.3, 1.8, 0.6, 0.2, C.white], // fangs
  [0, 1.4, -2.8, 1.0, 1.0, 2.6, C.red], // imp tail
  ...mx(up ? [3.6, 4.2, -0.2, 3.6, 0.75, 3.2, C.red] : [3.6, 1.8, -0.2, 3.6, 0.75, 3.2, C.red]),
  ...mx(up ? [6.4, 5.6, -0.6, 2.6, 0.7, 2.4, C.orange] : [6.4, 0.5, -0.6, 2.6, 0.7, 2.4, C.orange]),
];

// Vampire Bruiser (tank): tall dark-cloaked vampire figure with pale face, red eyes, and raised collar
const vampireBruiserBoxes: Box[] = [
  ...mx([1.6, 0, 0, 2.2, 3.6, 2.6, C.black]), // boots
  [0, 1.2, -0.6, 7.2, 7.6, 5.2, C.black], // tall dark cloak
  [0, 2.0, 2.1, 4.2, 6.2, 0.6, C.red], // crimson vest
  [0, 7.4, -1.6, 8.0, 4.4, 1.4, C.black], // high raised vampire collar
  [0, 7.6, -0.8, 7.2, 3.8, 0.5, C.red], // crimson inner collar lining
  [0, 8.6, 0.4, 4.8, 4.4, 4.6, C.white], // pale vampire face
  [0, 12.6, 0.2, 5.2, 1.2, 5.0, C.black], // slicked dark hair
  [0, 11.8, 2.75, 1.4, 1.0, 0.3, C.black], // widow's peak
  ...mx([1.2, 10.6, 2.75, 1.0, 0.9, 0.25, C.red]), // glowing red eyes
  ...mx([0.7, 9.2, 2.75, 0.45, 0.8, 0.25, C.white]), // fangs
  ...mx([4.2, 4.4, 1.4, 1.8, 4.4, 2.0, C.black]), // cloaked arms
  ...mx([4.2, 3.4, 2.2, 1.6, 1.4, 1.8, C.white]), // pale clawed hands
];

// Neo-Tokyo Boss: CHROME SHOGUN (cyberpunk armored oni-samurai with glowing magenta/cyan plasma blades & visor)
const bossCyberBoxes: Box[] = [
  ...mx([2.4, 0, 0, 3.0, 4.5, 3.4, C.navy]),
  [0, 4.5, 0, 9.2, 6.4, 5.8, C.black],
  [0, 6.2, 3.0, 4.2, 3.2, 0.5, "#ff4fd8"], // glowing neon core
  [0, 7.0, 3.3, 2.0, 1.4, 0.3, C.cyan],
  ...mx([6.2, 7.6, 0, 3.6, 3.4, 4.6, C.navy]), // layered samurai pauldrons
  ...mx([6.6, 10.6, 0, 3.2, 1.0, 4.2, "#ff4fd8"]),
  [0, 10.9, 0.2, 5.2, 4.4, 5.0, C.black], // kabuto helm
  [0, 12.2, 2.75, 4.4, 1.1, 0.4, C.cyan], // glowing cyber visor
  ...mx([2.8, 15.2, 1.2, 1.0, 3.6, 1.0, C.yellow]), // crescent kabuto horns
  [0, 15.2, 2.2, 1.4, 2.4, 0.8, "#ff4fd8"],
  [6.4, 4.0, 4.5, 1.0, 1.4, 11.0, C.cyan], // glowing plasma katana
  [-6.4, 4.0, 4.5, 1.0, 1.4, 11.0, "#ff4fd8"],
];

// Lumière / Paris Boss: LE PHANTOME D'OR (floating Belle Époque gilded mask monarch with fractured halo)
const bossPhantomBoxes: Box[] = [
  [0, -2.5, 0, 6.2, 4.8, 5.6, C.purple], // flowing burgundy/violet cloak
  [0, 2.2, 0, 8.2, 5.2, 6.0, C.red],
  [0, 3.2, 3.1, 3.4, 3.4, 0.5, C.yellow], // gilded heart core
  [0, 4.0, 3.35, 1.6, 1.6, 0.3, C.white],
  ...mx([5.8, 5.6, 0, 2.8, 2.8, 3.6, C.yellow]), // floating brass shoulder ornaments
  [0, 7.4, 0, 5.6, 5.2, 5.4, C.white], // gilded porcelain mask head
  ...mx([1.3, 9.4, 2.8, 1.2, 0.9, 0.3, C.black]),
  ...mx([1.3, 9.5, 2.95, 0.6, 0.6, 0.2, C.yellow]), // glowing gold eyes
  // Fractured Expedition 33 gilded halo behind head
  [0, 13.8, -1.2, 9.4, 1.2, 1.0, C.yellow],
  ...mx([4.8, 10.6, -1.2, 1.2, 6.2, 1.0, C.orange]),
];

export type EnemyModelKey =
  | "slime" | "flanker" | "bat" | "beetle" | "eye" | "tank" | "wraith" | "bomber" | "shaman" | "knight"
  | "bossSlime" | "bossLich" | "bossGolem" | "bossDragon" | "bossCyber" | "bossPhantom";

/** Enemy model frames (px units). Instance scale (KINDS[k].scale) is applied by the renderer. */
export function enemyFrames(kind: EnemyModelKey): Box[][] {
  switch (kind) {
    case "slime": return [slimeBoxes(C.lime, C.green)];
    case "flanker": return [flankerFrame(true), flankerFrame(false)];
    case "tank": return [vampireBruiserBoxes];
    case "bat": return [batFrame(true), batFrame(false)];
    case "beetle": return [beetleBoxes];
    case "eye": return [eyeBoxes];
    case "wraith": return [wraithBoxes];
    case "bomber": return [bomberBoxes];
    case "shaman": return [shamanBoxes];
    case "knight": return [knightBoxes];
    case "bossSlime": return [bossSlimeBoxes];
    case "bossLich": return [bossLichBoxes];
    case "bossGolem": return [bossGolemBoxes];
    case "bossDragon": return [bossDragonFrame(true), bossDragonFrame(false)];
    case "bossCyber": return [bossCyberBoxes];
    case "bossPhantom": return [bossPhantomBoxes];
  }
}

// ======================================================================
// WORLD PROPS
// ======================================================================

export const PROP_TALL: Box[][] = [
  // 0: ruin pillar
  [
    [0, 0, 0, 7, 2, 7, C.slate],
    [0, 2, 0, 5, 11, 5, C.silver],
    [0.6, 13, 0.3, 4, 2, 4.4, C.silver],
    [-1.4, 15, -0.5, 2, 1, 2.4, C.silver],
    [0, 2, 0, 5.3, 0.8, 5.3, C.slate],
    [-1, 7, 2.55, 2, 3.5, 0.3, C.green],
    [1.6, 5, 2.55, 0.5, 4, 0.2, C.navy],
    [2.4, 0, 3.2, 2.4, 1.4, 2, C.slate],
  ],
  // 1: rock cluster
  [
    [0, 0, 0, 8, 4, 6.5, C.slate],
    [-0.8, 4, 0, 5.5, 2.2, 4.5, C.silver],
    [3.8, 0, 2.6, 3.4, 2.2, 3, C.navy],
    [-3.6, 0, -2.4, 2.6, 1.6, 2.6, C.slate],
    [-1, 6.2, 0.6, 2, 0.6, 2, C.green],
  ],
  // 2: bush
  [
    [0, 0, 0, 9, 4.5, 8, C.teal],
    [0.4, 3, 0.2, 7, 3.4, 6.5, C.green],
    [-0.6, 6, -0.3, 4, 1.6, 4, C.green],
    [-2.6, 4, 3.3, 1.2, 1.2, 1.2, C.red],
    [2.2, 5.2, 2.8, 1.2, 1.2, 1.2, C.red],
    [3.4, 2.6, -2.6, 1.2, 1.2, 1.2, C.red],
  ],
  // 3: pine tree
  [
    [0, 0, 0, 3, 5, 3, C.purple],
    [0, 4, 0, 13, 5, 13, C.forest],
    [0, 9, 0, 10, 5, 10, C.teal],
    [0, 14, 0, 7, 4, 7, C.green],
    [0, 18, 0, 3.5, 3, 3.5, C.green],
    [0, 21, 0, 1.5, 1.5, 1.5, C.lime],
    [-3.5, 13, 3.6, 2, 1, 1, C.lime],
    [3, 8.5, -3.6, 2, 1, 2, C.green],
  ],
];

export const PROP_FLAT: Box[][] = [
  // flowers A
  [
    [0, 0, 0, 0.5, 2, 0.5, C.green], [0, 2, 0, 1.6, 0.8, 1.6, C.yellow], [0, 2.1, 0, 0.7, 0.8, 0.7, C.orange],
    [2.5, 0, 1.5, 0.5, 1.5, 0.5, C.green], [2.5, 1.5, 1.5, 1.4, 0.8, 1.4, C.white],
    [-2, 0, -1.5, 0.5, 1.8, 0.5, C.green], [-2, 1.8, -1.5, 1.4, 0.8, 1.4, C.cyan],
  ],
  // flowers B
  [
    [0, 0, 0, 0.5, 2.2, 0.5, C.green], [0, 2.2, 0, 1.6, 0.8, 1.6, C.red],
    [-2.4, 0, 1, 0.5, 1.6, 0.5, C.green], [-2.4, 1.6, 1, 1.4, 0.8, 1.4, C.yellow],
    [1.8, 0, -1.8, 0.5, 1.2, 0.5, C.green], [1.8, 1.2, -1.8, 1.2, 0.8, 1.2, C.white],
  ],
  // mushrooms
  [
    [0, 0, 0, 1.6, 2.6, 1.6, C.white], [0, 2.6, 0, 4.4, 1.6, 4.4, C.red], [0, 4.2, 0, 2.6, 0.8, 2.6, C.red],
    [-1, 3.8, 2.25, 0.8, 0.8, 0.2, C.white], [1.2, 4.6, 0.6, 0.8, 0.4, 0.8, C.white],
    [2.8, 0, 2, 1, 1.6, 1, C.white], [2.8, 1.6, 2, 2.4, 1, 2.4, C.orange],
  ],
  // grass tufts
  [
    [0, 0, 0, 0.6, 2.4, 0.6, C.green], [0.8, 0, 0.4, 0.6, 1.8, 0.6, C.lime], [-0.8, 0, -0.2, 0.6, 2, 0.6, C.green],
    [3, 0, -2, 0.6, 1.6, 0.6, C.green], [3.6, 0, -1.6, 0.6, 2.2, 0.6, C.lime],
    [-3, 0, 2.4, 0.6, 1.8, 0.6, C.lime], [-2.4, 0, 2.8, 0.6, 1.2, 0.6, C.green],
  ],
  // pebbles
  [
    [0, 0, 0, 2, 0.9, 1.6, C.slate], [2.2, 0, 1.4, 1.4, 0.7, 1.2, C.silver], [-1.8, 0, -1.6, 1.2, 0.6, 1.2, C.navy],
  ],
];

export const BRAZIER_BASE: Box[] = [
  [0, 0, 0, 6.5, 1.6, 6.5, C.slate],
  [0, 1.6, 0, 3, 3.6, 3, C.navy],
  [0, 5.2, 0, 7.5, 1, 7.5, C.slate],
  [0, 6.2, 0, 7.5, 1.4, 7.5, C.silver],
  [0, 6.6, 0, 6, 1.2, 6, C.red],
  ...mx([3.9, 6.2, 0, 0.6, 1.8, 2, C.yellow]),
];

export const BRAZIER_FLAME: Box[] = [
  [0, 0, 0, 5, 3, 5, C.orange],
  [0.3, 2.5, -0.2, 3.4, 3, 3.4, C.orange],
  [0, 1, 0, 3.4, 4, 3.4, C.yellow],
  [-0.4, 4.6, 0.3, 1.8, 2.4, 1.8, C.yellow],
  [0.2, 6.6, 0, 0.9, 1.6, 0.9, C.white],
];

export const CHEST: Box[] = [
  [0, 0, 0, 10, 5, 7, C.red],
  [0, 5, 0, 10.4, 3, 7.4, C.orange],
  [0, 4.6, 0, 10.6, 0.8, 7.6, C.yellow],
  ...mx([4.4, 0, 0, 1, 8, 7.6, C.yellow]),
  [0, 3.8, 3.75, 2, 2.4, 0.5, C.white],
  [0, 4.2, 4.05, 0.8, 1, 0.2, C.black],
];

// ======================================================================
// DROPS / PICKUPS / WEAPON FX
// ======================================================================

export const DROP_MODELS: Record<"coin" | "pouch" | "meat" | "vacuum" | "bomb", Box[]> = {
  coin: [
    [0, 0, 0, 4, 4, 1, C.yellow], [0, 0.6, 0, 3, 5.2, 1, C.yellow], [0, 1, 0, 1, 2, 1.3, C.orange],
  ],
  pouch: [
    [0, 0, 0, 5.5, 4, 5, C.orange], [0, 4, 0, 3, 1.2, 3, C.red], [0, 5.2, 0, 4, 1, 3.5, C.orange],
    [0, 1.4, 2.55, 2, 2, 0.3, C.yellow],
  ],
  meat: [
    [0, 0, 0, 5, 4, 4, C.red], [0, 0.6, 0, 4, 3, 4.6, C.orange], [3.6, 1.4, 0, 3, 1.2, 1.2, C.white],
    [5, 0.8, 0, 1.2, 2.4, 1.8, C.white],
  ],
  vacuum: [
    [-2.2, 0, 0, 2, 4, 2, C.red], [2.2, 0, 0, 2, 4, 2, C.sky], [0, 4, 0, 6.4, 2, 2, C.red],
    [-2.2, -1.4, 0, 2, 1.4, 2, C.white], [2.2, -1.4, 0, 2, 1.4, 2, C.white],
  ],
  bomb: [
    [0, 0, 0, 5, 5, 5, C.yellow], [0, -0.6, 0, 3.6, 6.2, 3.6, C.yellow], [0, 0.8, 0, 6.4, 3.4, 3.4, C.orange],
    [0, 0.8, 0, 3.4, 3.4, 6.4, C.orange], [0, 1.4, 0, 2.2, 2.2, 6.8, C.white],
  ],
};

// Crystalline/metallic voxel sword for Orbit Blades
export const ORBIT_BLADE: Box[] = [
  [0, 0, 3.0, 1.7, 0.65, 6.6, C.white], // metallic blade
  [0, 0.1, 3.0, 0.7, 0.85, 5.4, C.cyan], // glowing crystalline core
  [0, 0, 6.8, 0.9, 0.6, 2.0, C.cyan], // crystal tip
  [0, -0.1, -0.5, 4.4, 0.9, 1.2, C.sky], // crossguard
  [0, -0.1, -1.8, 1.0, 0.85, 2.0, C.navy], // grip
  [0, -0.1, -3.0, 1.4, 1.0, 1.0, C.yellow], // pommel
];

export const CROSS_BLADE: Box[] = [
  [0, 0, 0, 10, 0.9, 2, C.yellow],
  [0, 0, 0, 2, 0.9, 10, C.yellow],
  [0, -0.2, 0, 3.4, 1.3, 3.4, C.orange],
  [4.6, 0, 0, 1, 1, 1, C.white],
  [-4.6, 0, 0, 1, 1, 1, C.white],
  [0, 0, 4.6, 1, 1, 1, C.white],
  [0, 0, -4.6, 1, 1, 1, C.white],
];

export const VOXEL_AXE: Box[] = [
  [0, -0.5, 0, 1.2, 1.0, 9.5, C.orange], // wooden haft
  [0, -0.5, -4.2, 1.8, 1.2, 1.2, C.yellow], // pommel
  [2.4, -0.5, 2.2, 3.6, 0.9, 4.2, C.silver], // right blade
  [-2.4, -0.5, 2.2, 3.6, 0.9, 4.2, C.silver], // left blade
  [4.1, -0.5, 2.2, 0.8, 0.8, 4.6, C.white], // sharp edge R
  [-4.1, -0.5, 2.2, 0.8, 0.8, 4.6, C.white], // sharp edge L
  [0, -0.5, 2.2, 2.0, 1.4, 2.2, C.red], // collar
];

export const VOXEL_ARROW: Box[] = [
  [0, -0.4, 0, 0.8, 0.8, 8.5, C.yellow], // shaft
  [0, -0.5, 4.6, 1.8, 1.0, 2.2, C.lime], // glowing arrowhead
  [0, -0.4, -3.8, 2.4, 0.5, 2.0, C.white], // fletching
];

export const MISSILE: Box[] = [
  [0, -0.9, 0, 1.8, 1.8, 4.5, C.orange],
  [0, -0.6, 2.6, 1.2, 1.2, 1, C.white],
  [0, -0.4, -2.6, 3.6, 0.5, 1, C.red],
  [0, -1.6, -2.6, 0.5, 3, 1, C.red],
];

export const METEOR_ROCK: Box[] = [
  [0, -3, 0, 6, 6, 6, C.orange],
  [0.6, -2.2, 0.4, 5, 4.4, 6.6, C.red],
  [-0.4, -2.4, -0.4, 6.6, 4.8, 4.6, C.orange],
  [0, -1.6, 0, 3.6, 3.6, 3.6, C.yellow],
];

export const SHIELD_CRYSTAL: Box[] = [
  [0, -4, 0, 3.6, 8, 3.6, C.cyan],
  [0, -5.5, 0, 2.2, 11, 2.2, C.white],
  [0, -2, 0, 4.8, 4, 4.8, C.sky],
  [0, -0.5, 0, 5.4, 1.2, 5.4, C.yellow],
];

const OBSIDIAN_SPIRE: Box[] = [
  [0, 0, 0, 7, 5, 7, C.black],
  [0, 5, 0, 5.2, 6, 5.2, C.navy],
  [0, 11, 0, 3.6, 5.5, 3.6, C.purple],
  [0, 16.5, 0, 2, 4, 2, C.orange],
  [0, 20.5, 0, 1.2, 2, 1.2, C.yellow],
  [-3.2, 0, 2.5, 2.6, 6, 2.6, C.black],
  [3.0, 0, -2.2, 2.4, 4.5, 2.4, C.navy],
];

const LAVA_VENT: Box[] = [
  [0, 0, 0, 9.5, 3, 9.5, C.black],
  [0, 3, 0, 7.2, 2.5, 7.2, C.navy],
  [0, 5.5, 0, 5.2, 1.4, 5.2, C.red],
  [0, 6.2, 0, 3.6, 1.2, 3.6, C.orange],
  [0, 7.0, 0, 2.0, 1.0, 2.0, C.yellow],
];

const ICE_OBELISK: Box[] = [
  [0, 0, 0, 6.5, 4, 6.5, C.navy],
  [0, 4, 0, 5, 7, 5, C.sky],
  [0, 11, 0, 3.6, 6, 3.6, C.cyan],
  [0, 17, 0, 2, 4, 2, C.white],
  [-3.2, 0, 2.2, 2.4, 5.5, 2.4, C.sky],
  [3.0, 0, -2.0, 2.2, 4.2, 2.2, C.cyan],
];

export function biomeProps(biome: BiomeId): { tall: Box[][]; flat: Box[][] } {
  if (biome === "ember") {
    return {
      tall: [
        recolor(PROP_TALL[0], { [C.green]: C.orange, [C.silver]: C.slate, [C.slate]: C.navy }),
        recolor(PROP_TALL[1], { [C.green]: C.red, [C.silver]: C.slate, [C.slate]: C.black }),
        LAVA_VENT,
        OBSIDIAN_SPIRE,
      ],
      flat: [
        recolor(PROP_FLAT[0], { [C.green]: C.navy, [C.yellow]: C.orange, [C.cyan]: C.red, [C.white]: C.yellow }),
        recolor(PROP_FLAT[2], { [C.white]: C.slate, [C.red]: C.orange }),
        recolor(PROP_FLAT[3], { [C.green]: C.red, [C.lime]: C.orange }),
        recolor(PROP_FLAT[4], { [C.silver]: C.orange, [C.slate]: C.black }),
      ],
    };
  }
  if (biome === "crypt") {
    return {
      tall: [
        recolor(PROP_TALL[0], { [C.green]: C.cyan, [C.slate]: C.blue }),
        recolor(PROP_TALL[1], { [C.green]: C.white, [C.slate]: C.blue, [C.silver]: C.white }),
        recolor(PROP_TALL[3], { [C.forest]: C.navy, [C.teal]: C.blue, [C.green]: C.silver, [C.lime]: C.white }),
        ICE_OBELISK,
      ],
      flat: [
        recolor(PROP_FLAT[0], { [C.green]: C.blue, [C.yellow]: C.cyan, [C.orange]: C.white }),
        recolor(PROP_FLAT[2], { [C.red]: C.sky, [C.orange]: C.cyan }),
        recolor(PROP_FLAT[3], { [C.green]: C.sky, [C.lime]: C.white }),
        recolor(PROP_FLAT[4], { [C.navy]: C.blue, [C.slate]: C.silver, [C.silver]: C.white }),
      ],
    };
  }
  return { tall: PROP_TALL, flat: PROP_FLAT };
}

export const GEM_COLORS = [C.sky, C.lime, C.red] as const;

export function disposeTree(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else if (mat) mat.dispose();
  });
}

export { recolor };
