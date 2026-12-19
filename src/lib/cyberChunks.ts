// Deterministic infinite streaming Cyberpunk Mini City chunk generator & AABB collision.
// Kept import-free so `node --test` can verify infinite chunk generation, collision, and spawning directly.
// Scale reference: starting player is ~13 sim px (~1.8m). 1 chunk = 192 x 192 sim px (~27m x 27m block + wide avenues).

export const CYBER_CHUNK_SIZE = 192;

export type CyberBuilding = {
  id: string;
  x: number;
  y: number;
  w: number;
  d: number;
  /** Height in sim px (mid-rise 76..124 px, skyscrapers 150..240 px — strictly fixed 1.0x scale). */
  h: number;
  style: number; // 0 = mid-rise, 1 = neon tower, 2 = stepped megatower
  neon: number; // 0 = cyan, 1 = magenta, 2 = acid-yellow
};

export type ParkedCar = {
  id: string;
  x: number;
  y: number;
  /** Footprint along X and Y in sim px (accounts for orientation). */
  w: number;
  d: number;
  /** Yaw in radians (0 = facing +Z/south, PI/2 = facing +X/east, etc.). */
  yaw: number;
  kind: "sedan" | "van" | "sports";
};

export type StreetProp = {
  x: number;
  y: number;
  yaw: number;
  kind: "lamp" | "vending" | "shelter" | "bollard";
};

export type CyberChunk = {
  cx: number;
  cy: number;
  key: string;
  buildings: CyberBuilding[];
  cars: ParkedCar[];
  props: StreetProp[];
};

export function cyberChunkKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

function hash2(seed: number, a: number, b: number): number {
  let h = (seed ^ Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Deterministically generates a single 192x192 Cyberpunk city chunk at integer grid (cx, cy).
 * Layout per chunk:
 * - Wide 68px multi-lane avenues run along chunk borders (local 0..34 and 158..192), so every
 *   intersection at (cx*192, cy*192) is a broad open 68x68 cyberpunk intersection!
 * - Inside the block (local 44..148), 2 to 4 real-scale mid-rise & skyscraper buildings stand
 *   with a walkable 22px cross-alley.
 * - Stationary parked cyberpunk cars (sedan, van, sports) line the curbs cleanly without moving.
 */
export function generateCyberChunk(seed: number, cx: number, cy: number): CyberChunk {
  const key = cyberChunkKey(cx, cy);
  const ox = cx * CYBER_CHUNK_SIZE;
  const oy = cy * CYBER_CHUNK_SIZE;
  const h = hash2(seed, cx, cy);

  const buildings: CyberBuilding[] = [];
  const cars: ParkedCar[] = [];
  const props: StreetProp[] = [];

  // Block center is at local (96, 96). Subdivide into 2 or 3 real-scale buildings with a walkable alley.
  const layoutRoll = h & 3;
  const isOriginBlock = cx === 0 && cy === 0;

  if (isOriginBlock) {
    // Keep the (0,0) intersection super open for player spawn at (0,0), with iconic towers framing the block
    buildings.push(
      { id: `${key}-b0`, x: ox + 72, y: oy + 72, w: 42, d: 42, h: 168, style: 2, neon: 0 },
      { id: `${key}-b1`, x: ox + 124, y: oy + 72, w: 40, d: 40, h: 112, style: 0, neon: 1 },
      { id: `${key}-b2`, x: ox + 72, y: oy + 124, w: 40, d: 40, h: 98, style: 0, neon: 2 },
      { id: `${key}-b3`, x: ox + 124, y: oy + 124, w: 42, d: 42, h: 210, style: 1, neon: 1 },
    );
  } else if (layoutRoll === 0) {
    // 4-tower quadrant block with central pedestrian cross-alley
    const slots: [number, number][] = [
      [70, 70],
      [122, 70],
      [70, 122],
      [122, 122],
    ];
    slots.forEach(([lx, ly], idx) => {
      const bh = hash2(seed, cx * 7 + idx, cy * 13 - idx);
      const isSkyscraper = (bh & 3) === 0;
      const height = isSkyscraper ? 165 + ((bh >>> 4) % 85) : 78 + ((bh >>> 4) % 52);
      buildings.push({
        id: `${key}-b${idx}`,
        x: ox + lx,
        y: oy + ly,
        w: 40,
        d: 40,
        h: height,
        style: isSkyscraper ? 1 + ((bh >>> 8) & 1) : 0,
        neon: (bh >>> 12) % 3,
      });
    });
  } else if (layoutRoll === 1) {
    // Twin massive megatowers + wide central neon plaza alley
    const h1 = 185 + ((h >>> 4) % 70);
    const h2 = 135 + ((h >>> 10) % 65);
    buildings.push(
      { id: `${key}-b0`, x: ox + 70, y: oy + 96, w: 42, d: 92, h: h1, style: 2, neon: (h >>> 16) % 3 },
      { id: `${key}-b1`, x: ox + 124, y: oy + 96, w: 42, d: 92, h: h2, style: 1, neon: ((h >>> 16) + 1) % 3 },
    );
  } else if (layoutRoll === 2) {
    // Horizontal commercial mid-rise + towering corner skyscraper
    buildings.push(
      { id: `${key}-b0`, x: ox + 96, y: oy + 70, w: 92, d: 42, h: 92 + ((h >>> 4) % 38), style: 0, neon: (h >>> 12) % 3 },
      { id: `${key}-b1`, x: ox + 70, y: oy + 124, w: 42, d: 42, h: 200 + ((h >>> 8) % 55), style: 2, neon: ((h >>> 12) + 1) % 3 },
      { id: `${key}-b2`, x: ox + 124, y: oy + 124, w: 40, d: 40, h: 108 + ((h >>> 14) % 32), style: 1, neon: ((h >>> 12) + 2) % 3 },
    );
  } else {
    // Open mini-plaza corner + 3 surrounding blocks
    buildings.push(
      { id: `${key}-b0`, x: ox + 70, y: oy + 70, w: 42, d: 42, h: 175 + ((h >>> 4) % 65), style: 1, neon: 0 },
      { id: `${key}-b1`, x: ox + 124, y: oy + 70, w: 40, d: 40, h: 86 + ((h >>> 8) % 44), style: 0, neon: 1 },
      { id: `${key}-b2`, x: ox + 124, y: oy + 124, w: 42, d: 42, h: 148 + ((h >>> 12) % 62), style: 2, neon: 2 },
    );
  }

  // Stationary parked cyberpunk cars neatly along the 4 curbs of the block (never moving)
  const carKinds: ParkedCar["kind"][] = ["sedan", "van", "sports"];
  const curbSlots: { lx: number; ly: number; yaw: number; horiz: boolean }[] = [
    // North curb (facing east/west)
    { lx: 74, ly: 35, yaw: Math.PI * 0.5, horiz: true },
    { lx: 118, ly: 35, yaw: -Math.PI * 0.5, horiz: true },
    // South curb
    { lx: 78, ly: 157, yaw: Math.PI * 0.5, horiz: true },
    { lx: 122, ly: 157, yaw: Math.PI * 0.5, horiz: true },
    // West curb (facing north/south)
    { lx: 35, ly: 76, yaw: 0, horiz: false },
    { lx: 35, ly: 120, yaw: Math.PI, horiz: false },
    // East curb
    { lx: 157, ly: 78, yaw: 0, horiz: false },
    { lx: 157, ly: 122, yaw: 0, horiz: false },
  ];
  curbSlots.forEach((slot, idx) => {
    const ch = hash2(seed ^ 0x9e3779b9, cx * 19 + idx, cy * 23 + idx);
    // ~55% occupancy so curbs look lively and realistic without cluttering streets
    if ((ch & 7) > 3) return;
    const kind = carKinds[(ch >>> 3) % carKinds.length];
    const len = kind === "van" ? 15.5 : kind === "sports" ? 13.5 : 13.0;
    const wid = kind === "van" ? 8.0 : 7.2;
    cars.push({
      id: `${key}-c${idx}`,
      x: ox + slot.lx,
      y: oy + slot.ly,
      w: slot.horiz ? len : wid,
      d: slot.horiz ? wid : len,
      yaw: slot.yaw,
      kind,
    });
  });

  // Streetlights at the 4 sidewalk corners + bus shelters, neon vending machines, and traffic bollards
  props.push(
    { x: ox + 42, y: oy + 42, yaw: Math.PI * 0.25, kind: "lamp" },
    { x: ox + 150, y: oy + 42, yaw: -Math.PI * 0.25, kind: "lamp" },
    { x: ox + 42, y: oy + 150, yaw: Math.PI * 0.75, kind: "lamp" },
    { x: ox + 150, y: oy + 150, yaw: -Math.PI * 0.75, kind: "lamp" },
    // Sidewalk neon vending machines & bus shelter
    { x: ox + 96, y: oy + 43, yaw: Math.PI, kind: "vending" },
    { x: ox + 43, y: oy + 96, yaw: -Math.PI * 0.5, kind: "shelter" },
    { x: ox + 149, y: oy + 96, yaw: Math.PI * 0.5, kind: "vending" },
    // Traffic bollards at crosswalk corners
    { x: ox + 36, y: oy + 44, yaw: 0, kind: "bollard" },
    { x: ox + 156, y: oy + 44, yaw: 0, kind: "bollard" },
    { x: ox + 36, y: oy + 148, yaw: 0, kind: "bollard" },
    { x: ox + 156, y: oy + 148, yaw: 0, kind: "bollard" },
  );

  return { cx, cy, key, buildings, cars, props };
}

/** Resolves a circle against all buildings and stationary parked cars across active chunks. */
export function resolveCyberChunkCollision(
  x: number,
  y: number,
  r: number,
  chunks: Iterable<CyberChunk>,
): { x: number; y: number; hit: boolean } {
  let rx = x;
  let ry = y;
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

  for (const ch of chunks) {
    // Quick chunk reject
    const cxMin = ch.cx * CYBER_CHUNK_SIZE - r - 20;
    const cxMax = (ch.cx + 1) * CYBER_CHUNK_SIZE + r + 20;
    const cyMin = ch.cy * CYBER_CHUNK_SIZE - r - 20;
    const cyMax = (ch.cy + 1) * CYBER_CHUNK_SIZE + r + 20;
    if (rx < cxMin || rx > cxMax || ry < cyMin || ry > cyMax) continue;

    for (const b of ch.buildings) pushBox(b.x, b.y, b.w, b.d);
    for (const c of ch.cars) pushBox(c.x, c.y, c.w, c.d);
  }
  return { x: rx, y: ry, hit };
}

/** True if point (x, y) with radius `pad` overlaps any building or parked car in active chunks. */
export function isPointBlockedInCyberChunks(
  x: number,
  y: number,
  pad: number,
  chunks: Iterable<CyberChunk>,
): boolean {
  for (const ch of chunks) {
    for (const b of ch.buildings) {
      if (Math.abs(x - b.x) < b.w * 0.5 + pad && Math.abs(y - b.y) < b.d * 0.5 + pad) return true;
    }
    for (const c of ch.cars) {
      if (Math.abs(x - c.x) < c.w * 0.5 + pad && Math.abs(y - c.y) < c.d * 0.5 + pad) return true;
    }
  }
  return false;
}

/** Guarantees a valid open street/intersection spawn point outside all buildings and parked cars. */
export function findOpenCyberSpot(
  x: number,
  y: number,
  pad: number,
  chunks: Iterable<CyberChunk>,
): { x: number; y: number } {
  if (!isPointBlockedInCyberChunks(x, y, pad, chunks)) return { x, y };
  const offsets: [number, number][] = [
    [0, 34], [0, -34], [34, 0], [-34, 0],
    [34, 34], [-34, 34], [34, -34], [-34, -34],
    [0, 64], [0, -64], [64, 0], [-64, 0],
  ];
  for (const [ox, oy] of offsets) {
    if (!isPointBlockedInCyberChunks(x + ox, y + oy, pad, chunks)) {
      return { x: x + ox, y: y + oy };
    }
  }
  // Nearest chunk intersection (always a wide 68x68 open cyberpunk intersection)
  const ix = Math.round(x / CYBER_CHUNK_SIZE) * CYBER_CHUNK_SIZE;
  const iy = Math.round(y / CYBER_CHUNK_SIZE) * CYBER_CHUNK_SIZE;
  return { x: ix, y: iy };
}
