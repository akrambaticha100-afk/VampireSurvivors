// Massive 600m x 600m+ Paris (Expedition 33 / Clair Obscur) Seine Riverfront Arena:
// - Playable bounds: 3600 x 3600 sim px (~500m-600m open city, zero cramped walls)
// - Wide Seine River (270 px / ~37m wide) spanned by 5 wide arched stone bridges
// - Broad Notre-Dame Island (central hub) with Holy Armory / Healing & Fire-Rate Shrine
// - North Bank: Huge colonnaded Louvre Courtyard + Giant ~25m glowing Glass Pyramid
// - South Bank: ~180m sweeping Champ de Mars Grand Boulevard -> Colossal ~110m walkable Eiffel Tower
// Kept import-free so `node --test` can verify river barriers, 5 bridges, Eiffel arches & spawns directly.

export type ParisRect = {
  id: string;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  kind: "haussmann" | "notredame" | "louvre" | "eiffelLeg" | "fountain";
};

export type ParisBridge = {
  id: string;
  x: number;
  y: number;
  w: number;
  d: number;
};

export type ParisMapDef = {
  halfX: number;
  halfY: number;
  riverHalfY: number;
  island: { x: number; y: number; w: number; d: number };
  shrine: { x: number; y: number; r: number };
  louvrePyramid: { x: number; y: number; size: number };
  eiffelCenter: { x: number; y: number; span: number };
  bridges: ParisBridge[];
  buildings: ParisRect[];
  lamps: { x: number; y: number }[];
  trees: { x: number; y: number }[];
  hedges: { x: number; y: number; rotY: number }[];
  props: { id: number; x: number; y: number; variant: number }[];
};

function buildParisLamps(): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  // Embankment lamps flanking all 5 bridge approaches (north & south)
  for (const bx of [-1050, -480, 0, 480, 1050]) {
    out.push({ x: bx - 34, y: -146 }, { x: bx + 34, y: -146 }, { x: bx - 34, y: 146 }, { x: bx + 34, y: 146 });
  }
  // Double rows of wrought-iron lamps lining the sweeping Champ de Mars Grand Boulevard (y = 200..820)
  for (let y = 210; y <= 790; y += 96) {
    out.push({ x: -76, y }, { x: 76, y }, { x: -162, y }, { x: 162, y });
  }
  // Louvre Courtyard perimeter lamps
  for (const lx of [-210, -110, 110, 210]) {
    out.push({ x: lx, y: -320 }, { x: lx, y: -640 });
  }
  return out;
}

function buildParisTrees(): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  // Double rows of boulevard trees along Champ de Mars promenade
  for (let y = 200; y <= 760; y += 80) {
    out.push({ x: -118, y }, { x: 118, y });
    if (y % 160 === 40) out.push({ x: -200, y }, { x: 200, y });
  }
  // Seine riverside avenue trees on both banks
  for (let x = -1350; x <= 1350; x += 150) {
    if (Math.abs(x) < 90 || Math.abs(Math.abs(x) - 480) < 75 || Math.abs(Math.abs(x) - 1050) < 75) continue;
    out.push({ x, y: -168 }, { x, y: 168 });
  }
  return out;
}

function buildParisHedges(): { x: number; y: number; rotY: number }[] {
  const out: { x: number; y: number; rotY: number }[] = [];
  // Sculpted Belle Époque garden hedges framing Champ de Mars
  for (let y = 240; y <= 720; y += 120) {
    out.push({ x: -96, y, rotY: 0 }, { x: 96, y, rotY: 0 });
  }
  // Louvre garden parterres
  for (const hx of [-150, 150]) {
    out.push({ x: hx, y: -420, rotY: 0 }, { x: hx, y: -540, rotY: 0 });
  }
  return out;
}

function buildParisProps(): { id: number; x: number; y: number; variant: number }[] {
  const pts: [number, number, number][] = [
    // Notre-Dame Island
    [76, 0, 1], [48, -42, 0], [48, 42, 0],
    // North Bank — Louvre Courtyard & riverfront
    [-110, -240, 0], [110, -240, 1], [-180, -480, 1], [180, -480, 0],
    [-110, -650, 0], [110, -650, 1], [-480, -220, 0], [480, -220, 1],
    [-1050, -220, 1], [1050, -220, 0],
    // South Bank — Champ de Mars Boulevard & Eiffel Plaza
    [-64, 260, 0], [64, 260, 1], [-64, 480, 1], [64, 480, 0],
    [-64, 700, 0], [64, 700, 1], [-160, 920, 1], [160, 920, 0],
    [0, 1100, 1], [-480, 240, 1], [480, 240, 0], [-1050, 240, 0], [1050, 240, 1],
  ];
  return pts.map(([x, y, variant], i) => ({ id: i + 1, x, y, variant }));
}

const PARIS_MAP: ParisMapDef = {
  halfX: 2500,
  halfY: 2500,
  riverHalfY: 135,
  island: { x: 0, y: 0, w: 240, d: 156 },
  shrine: { x: 24, y: 0, r: 44 },
  louvrePyramid: { x: 0, y: -480, size: 148 },
  eiffelCenter: { x: 0, y: 920, span: 256 },
  bridges: [
    // Central bridges linking Notre-Dame Island to North & South banks
    { id: "bridge-center-n", x: 0, y: -106, w: 68, d: 68 },
    { id: "bridge-center-s", x: 0, y: 106, w: 68, d: 68 },
    // 4 flanking wide arched stone bridges (5 total Seine crossings!)
    { id: "bridge-west-mid", x: -480, y: 0, w: 64, d: 280 },
    { id: "bridge-east-mid", x: 480, y: 0, w: 64, d: 280 },
    { id: "bridge-west-far", x: -1050, y: 0, w: 64, d: 280 },
    { id: "bridge-east-far", x: 1050, y: 0, w: 64, d: 280 },
  ],
  buildings: [
    // Notre-Dame Gothic Twin-Tower Cathedral on the western end of Notre-Dame Island
    { id: "notre-dame", x: -64, y: 0, w: 54, d: 84, h: 165, kind: "notredame" },

    // Giant Louvre Glass Pyramid solid center (~25m wide in North Bank Courtyard)
    { id: "louvre-pyramid", x: 0, y: -480, w: 138, d: 138, h: 98, kind: "louvre" },

    // Colossal Eiffel Tower: 4 wide corner leg piers at (±108, 920 ± 108) -> huge walkable archway underneath!
    { id: "eiffel-nw", x: -108, y: 812, w: 46, d: 46, h: 64, kind: "eiffelLeg" },
    { id: "eiffel-ne", x: 108, y: 812, w: 46, d: 46, h: 64, kind: "eiffelLeg" },
    { id: "eiffel-sw", x: -108, y: 1028, w: 46, d: 46, h: 64, kind: "eiffelLeg" },
    { id: "eiffel-se", x: 108, y: 1028, w: 46, d: 46, h: 64, kind: "eiffelLeg" },

    // Ornate Champ de Mars boulevard fountains
    { id: "fountain-1", x: 0, y: 380, w: 28, d: 28, h: 14, kind: "fountain" },
    { id: "fountain-2", x: 0, y: 640, w: 28, d: 28, h: 14, kind: "fountain" },

    // North Bank — Massive 6-8 story Louvre Colonnade Palace Wings
    { id: "louvre-wing-w", x: -340, y: -490, w: 96, d: 440, h: 118, kind: "haussmann" },
    { id: "louvre-wing-e", x: 340, y: -490, w: 96, d: 440, h: 118, kind: "haussmann" },
    { id: "louvre-wing-n", x: 0, y: -760, w: 580, d: 96, h: 126, kind: "haussmann" },

    // South Bank — Towering 6-8 story Haussmann Apartment Blocks flanking Champ de Mars Boulevard
    { id: "cdm-w1", x: -290, y: 320, w: 104, d: 180, h: 128, kind: "haussmann" },
    { id: "cdm-e1", x: 290, y: 320, w: 104, d: 180, h: 128, kind: "haussmann" },
    { id: "cdm-w2", x: -290, y: 580, w: 104, d: 180, h: 136, kind: "haussmann" },
    { id: "cdm-e2", x: 290, y: 580, w: 104, d: 180, h: 136, kind: "haussmann" },
    { id: "cdm-w3", x: -290, y: 840, w: 104, d: 180, h: 124, kind: "haussmann" },
    { id: "cdm-e3", x: 290, y: 840, w: 104, d: 180, h: 124, kind: "haussmann" },

    // Mid-district Haussmann avenue blocks across the vast 600m city (wide boulevards between every block)
    { id: "dist-nw1", x: -760, y: -380, w: 140, d: 160, h: 132, kind: "haussmann" },
    { id: "dist-ne1", x: 760, y: -380, w: 140, d: 160, h: 132, kind: "haussmann" },
    { id: "dist-sw1", x: -760, y: 380, w: 140, d: 160, h: 138, kind: "haussmann" },
    { id: "dist-se1", x: 760, y: 380, w: 140, d: 160, h: 138, kind: "haussmann" },
    { id: "dist-nw2", x: -760, y: -740, w: 140, d: 160, h: 144, kind: "haussmann" },
    { id: "dist-ne2", x: 760, y: -740, w: 140, d: 160, h: 144, kind: "haussmann" },
    { id: "dist-sw2", x: -760, y: 740, w: 140, d: 160, h: 140, kind: "haussmann" },
    { id: "dist-se2", x: 760, y: 740, w: 140, d: 160, h: 140, kind: "haussmann" },

    // Expanded Districts (>700m x 700m): Montmartre Basilica, Opera Quarter, Catacombs Crypt & Glass Arcades
    { id: "montmartre-basilica", x: -1180, y: -1140, w: 150, d: 120, h: 195, kind: "notredame" },
    { id: "montmartre-terrace-w", x: -1460, y: -960, w: 130, d: 160, h: 130, kind: "haussmann" },
    { id: "montmartre-terrace-e", x: -940, y: -1120, w: 120, d: 140, h: 126, kind: "haussmann" },
    { id: "opera-pavilion", x: 1180, y: -1020, w: 165, d: 135, h: 158, kind: "haussmann" },
    { id: "latin-cafe-1", x: 1440, y: -720, w: 130, d: 150, h: 122, kind: "haussmann" },
    { id: "latin-cafe-2", x: 1440, y: -420, w: 130, d: 150, h: 122, kind: "haussmann" },
    { id: "catacombs-gate", x: -1120, y: 1080, w: 110, d: 88, h: 72, kind: "notredame" },
    { id: "market-arcade-w", x: -540, y: -520, w: 88, d: 140, h: 86, kind: "louvre" },
    { id: "market-arcade-e", x: 540, y: -520, w: 88, d: 140, h: 86, kind: "louvre" },
    { id: "seine-barge-dock-w", x: -760, y: 205, w: 120, d: 44, h: 24, kind: "fountain" },
    { id: "seine-barge-dock-e", x: 760, y: -205, w: 120, d: 44, h: 24, kind: "fountain" },
    { id: "outer-se-1", x: 1240, y: 520, w: 150, d: 170, h: 144, kind: "haussmann" },
    { id: "outer-se-2", x: 1240, y: 920, w: 150, d: 170, h: 144, kind: "haussmann" },
    { id: "outer-sw-1", x: -1480, y: 540, w: 150, d: 170, h: 140, kind: "haussmann" },
  ],
  lamps: buildParisLamps(),
  trees: buildParisTrees(),
  hedges: buildParisHedges(),
  props: buildParisProps(),
};

export function getParisMap(): ParisMapDef {
  return PARIS_MAP;
}

/** True if point (x, y) is on dry walkable ground (banks, Notre-Dame Island, or any of the 5 bridge crossings). */
export function isOnParisDryGround(x: number, y: number, pad = 0): boolean {
  const m = PARIS_MAP;
  if (Math.abs(y) >= m.riverHalfY + pad) return true;
  if (Math.abs(x - m.island.x) <= m.island.w * 0.5 - pad && Math.abs(y - m.island.y) <= m.island.d * 0.5 - pad) {
    return true;
  }
  for (const br of m.bridges) {
    if (Math.abs(x - br.x) <= br.w * 0.5 - pad && Math.abs(y - br.y) <= br.d * 0.5 - pad) {
      return true;
    }
  }
  return false;
}

/**
 * Water barrier AABBs covering the open-water Seine channels between all 5 bridges and Notre-Dame Island.
 * Bridges at x = -1050 (halfW 32), -480 (halfW 32), Island [-120, +120], +480 (halfW 32), +1050 (halfW 32).
 */
const SEINE_WATER_BARRIERS: { x: number; y: number; w: number; d: number }[] = [
  // Far West channel: x in [-1750, -1082]
  { x: -1416, y: 0, w: 668, d: 270 },
  // West-Mid channel: x in [-1018, -512]
  { x: -765, y: 0, w: 506, d: 270 },
  // Inner-West channel: x in [-448, -120]
  { x: -284, y: 0, w: 328, d: 270 },
  // Inner-East channel: x in [+120, +448]
  { x: 284, y: 0, w: 328, d: 270 },
  // East-Mid channel: x in [+512, +1018]
  { x: 765, y: 0, w: 506, d: 270 },
  // Far East channel: x in [+1082, +1750]
  { x: 1416, y: 0, w: 668, d: 270 },
  // Narrow North/South water strips flanking the central Notre-Dame bridges (|x| in [34, 120], |y| in [78, 135])
  { x: -77, y: -106.5, w: 86, d: 57 },
  { x: 77, y: -106.5, w: 86, d: 57 },
  { x: -77, y: 106.5, w: 86, d: 57 },
  { x: 77, y: 106.5, w: 86, d: 57 },
];

/** Resolves a circle against all Paris buildings AND Seine River water barriers (except on bridges/island). */
export function resolveParisCollision(
  x: number,
  y: number,
  r: number,
  blockWater = true,
): { x: number; y: number; hit: boolean } {
  const m = PARIS_MAP;
  let rx = Math.max(-m.halfX, Math.min(m.halfX, x));
  let ry = Math.max(-m.halfY, Math.min(m.halfY, y));
  let hit = false;

  const pushBox = (bx: number, by: number, bw: number, bd: number) => {
    const hx = bw * 0.5;
    const hy = bd * 0.5;
    const cx = Math.max(bx - hx, Math.min(rx, bx + hx));
    const cy = Math.max(by - hy, Math.min(ry, by + hy));
    const dx = rx - cx;
    const dy = ry - cy;
    const distSq = dx * dx + dy * dy;
    if (distSq < r * r) {
      hit = true;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = r - dist;
        rx += (dx / dist) * push;
        ry += (dy / dist) * push;
      } else {
        const penX = hx + r - Math.abs(rx - bx);
        const penY = hy + r - Math.abs(ry - by);
        if (penX < penY) rx += rx >= bx ? penX : -penX;
        else ry += ry >= by ? penY : -penY;
      }
    }
  };

  for (const b of m.buildings) pushBox(b.x, b.y, b.w, b.d);
  if (blockWater) {
    for (const w of SEINE_WATER_BARRIERS) pushBox(w.x, w.y, w.w, w.d);
  }
  return { x: rx, y: ry, hit };
}

/** True if point (x, y) with radius `pad` is on valid walkable dry stone outside all buildings and water. */
export function isValidParisSpawn(x: number, y: number, pad: number): boolean {
  const m = PARIS_MAP;
  if (Math.abs(x) > m.halfX - pad || Math.abs(y) > m.halfY - pad) return false;
  if (!isOnParisDryGround(x, y, pad)) return false;
  for (const b of m.buildings) {
    if (Math.abs(x - b.x) < b.w * 0.5 + pad && Math.abs(y - b.y) < b.d * 0.5 + pad) return false;
  }
  return true;
}

/** Finds a guaranteed valid dry-ground spawn point LOCAL to (x, y) so enemy rings stay intense everywhere. */
export function findValidParisSpawn(x: number, y: number, pad: number): { x: number; y: number } {
  const m = PARIS_MAP;
  const cx = Math.max(-m.halfX + pad + 6, Math.min(m.halfX - pad - 6, x));
  const cy = Math.max(-m.halfY + pad + 6, Math.min(m.halfY - pad - 6, y));
  if (isValidParisSpawn(cx, cy, pad)) return { x: cx, y: cy };

  // Local radial nudges first (keeps spawns in a dynamic ring around the player!)
  const candidates: [number, number][] = [
    [cx, cy >= 0 ? m.riverHalfY + pad + 14 : -(m.riverHalfY + pad + 14)],
    [cx + 60, cy], [cx - 60, cy], [cx, cy + 60], [cx, cy - 60],
    [cx + 110, cy + 60], [cx - 110, cy + 60], [cx + 110, cy - 60], [cx - 110, cy - 60],
    [cx, cy >= 0 ? 220 : -220],
  ];
  for (const [tx, ty] of candidates) {
    if (isValidParisSpawn(tx, ty, pad)) return { x: tx, y: ty };
  }
  return { x: 0, y: cy >= 0 ? 220 : -220 };
}
