// Deterministic Mini City Map layouts, AABB building collisions, valid street spawn zones,
// and interactive city prop / central plaza shrine coordinates.
// Kept import-free so `node --test` can load and verify city collision & spawning directly.

export type CityId = "tokyo" | "paris" | "gotham";

export type CityBuilding = {
  id: string;
  /** Center X in sim pixels (1 px = 1/8 Three.js unit). */
  x: number;
  /** Center Y in sim pixels (maps to Three.js Z). */
  y: number;
  /** Width along X in sim pixels. */
  w: number;
  /** Depth along Y in sim pixels. */
  d: number;
  /** Height in sim pixels (strictly fixed 1.0x city scale). */
  h: number;
  style: number;
  landmark?: boolean;
};

export type CityPropSpawn = {
  id: number;
  x: number;
  y: number;
  variant: number;
};

export type CityLayout = {
  city: CityId;
  halfSize: number;
  shrine: { x: number; y: number; r: number };
  buildings: CityBuilding[];
  props: CityPropSpawn[];
  steamVents: { x: number; y: number }[];
};

function makeQuadrantBuildings(city: CityId): CityBuilding[] {
  const out: CityBuilding[] = [];
  // Central landmark plinth (small solid center inside the open central plaza)
  out.push({
    id: `${city}-center`,
    x: 0,
    y: 0,
    w: 16,
    d: 16,
    h: city === "paris" ? 66 : city === "tokyo" ? 38 : 54,
    style: 0,
    landmark: true,
  });

  // 4 symmetrical city blocks separated by wide N/S and E/W avenues (width 72px)
  // and surrounded by a wide outer ring road (|x|,|y| from 158..220).
  const quadrants: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  let idx = 0;
  for (const [qx, qy] of quadrants) {
    // Inner-corner landmark tower (taller, near plaza edge)
    const innerH = city === "tokyo" ? 48 + (idx % 2) * 14 : city === "paris" ? 34 + (idx % 2) * 6 : 54 + (idx % 2) * 12;
    out.push({
      id: `${city}-q${idx}-a`,
      x: qx * 78,
      y: qy * 78,
      w: 36,
      d: 36,
      h: innerH,
      style: 1 + (idx % 2),
    });

    // Outer-horizontal mid-rise block (wide side-alley between inner & outer)
    const sideH = city === "tokyo" ? 38 + ((idx + 1) % 3) * 8 : city === "paris" ? 30 : 42 + (idx % 2) * 10;
    out.push({
      id: `${city}-q${idx}-b`,
      x: qx * 134,
      y: qy * 78,
      w: 36,
      d: 34,
      h: sideH,
      style: 2 + (idx % 2),
    });

    // Outer-vertical mid-rise block
    const vertH = city === "tokyo" ? 44 : city === "paris" ? 32 : 48;
    out.push({
      id: `${city}-q${idx}-c`,
      x: qx * 78,
      y: qy * 134,
      w: 34,
      d: 36,
      h: vertH,
      style: 3,
    });

    // Far corner tower inside ring road
    const cornerH = city === "tokyo" ? 56 : city === "paris" ? 36 : 60;
    out.push({
      id: `${city}-q${idx}-d`,
      x: qx * 134,
      y: qy * 134,
      w: 34,
      d: 34,
      h: cornerH,
      style: 1,
    });

    idx++;
  }

  // Expanded Gotham / City outer districts (>3x larger playable area: Chinatown, Harbor, Subway, Central Park, Midtown)
  if (city === "gotham") {
    const outerDistricts: [string, number, number, number, number, number, number][] = [
      // Chinatown-Noir Alleys (NW)
      ["gotham-china-1", -360, -280, 64, 52, 68, 2],
      ["gotham-china-2", -480, -280, 56, 62, 74, 3],
      ["gotham-china-3", -360, -410, 62, 54, 80, 1],
      ["gotham-china-4", -510, -420, 66, 60, 72, 2],
      // Gotham Harbor & Pier Cargo Containers (SE)
      ["gotham-harbor-1", 380, 310, 84, 34, 28, 3],
      ["gotham-harbor-2", 520, 310, 84, 34, 32, 2],
      ["gotham-harbor-3", 410, 440, 90, 42, 46, 1],
      ["gotham-harbor-4", 560, 450, 72, 54, 62, 3],
      // Subway & Elevated Rail Depot (SW)
      ["gotham-sub-1", -360, 320, 68, 48, 54, 1],
      ["gotham-sub-2", -490, 340, 74, 56, 66, 2],
      ["gotham-sub-3", -380, 460, 62, 52, 78, 3],
      // Gothic Central Park Stone Bridges & Pavilions (NE)
      ["gotham-park-1", 390, -320, 48, 48, 34, 2],
      ["gotham-park-2", 530, -410, 60, 54, 48, 1],
      // Midtown Rooftop Run Art-Deco Megatowers (N)
      ["gotham-mid-1", -96, -460, 62, 62, 118, 1],
      ["gotham-mid-2", 96, -460, 62, 62, 126, 2],
      ["gotham-mid-3", 0, -590, 82, 58, 138, 1],
    ];
    for (const [id, x, y, w, d, h, style] of outerDistricts) {
      out.push({ id, x, y, w, d, h, style });
    }
  }

  return out;
}

function makeCityProps(): CityPropSpawn[] {
  const pts: [number, number, number][] = [
    // Along N/S & E/W avenues and plaza edges (always on open streets)
    [-26, -54, 0], [26, -54, 1], [-26, 54, 1], [26, 54, 0],
    [-54, -26, 1], [54, -26, 0], [-54, 26, 0], [54, 26, 1],
    [-26, -112, 0], [26, -112, 1], [-26, 112, 1], [26, 112, 0],
    [-112, -26, 1], [112, -26, 0], [-112, 26, 0], [112, 26, 1],
    // Outer ring road cars / crates / kiosks
    [-172, -80, 0], [172, -80, 1], [-172, 80, 1], [172, 80, 0],
    [-80, -172, 1], [80, -172, 0], [-80, 172, 0], [80, 172, 1],
    [-106, -106, 0], [106, -106, 1], [-106, 106, 1], [106, 106, 0],
  ];
  return pts.map(([x, y, variant], i) => ({ id: i + 1, x, y, variant }));
}

const LAYOUT_CACHE = new Map<CityId, CityLayout>();

export function getCityLayout(city: CityId): CityLayout {
  const cached = LAYOUT_CACHE.get(city);
  if (cached) return cached;
  const layout: CityLayout = {
    city,
    halfSize: city === "gotham" ? 700 : 215,
    shrine: { x: 0, y: 0, r: 34 },
    buildings: makeQuadrantBuildings(city),
    props: makeCityProps(),
    steamVents: [
      { x: -24, y: -36 },
      { x: 24, y: 36 },
      { x: -106, y: 0 },
      { x: 106, y: 0 },
      { x: 0, y: -106 },
      { x: 0, y: 106 },
      { x: -170, y: -140 },
      { x: 170, y: 140 },
    ],
  };
  LAYOUT_CACHE.set(city, layout);
  return layout;
}

/** Returns true if point (x, y) with radius `pad` overlaps any solid city building AABB. */
export function isPointInBuilding(x: number, y: number, pad: number, buildings: CityBuilding[]): boolean {
  for (const b of buildings) {
    const hx = b.w * 0.5 + pad;
    const hy = b.d * 0.5 + pad;
    if (Math.abs(x - b.x) < hx && Math.abs(y - b.y) < hy) return true;
  }
  return false;
}

/** Resolves a circle (x, y, r) against all solid city building AABBs without snagging. */
export function resolveCircleAABB(
  x: number,
  y: number,
  r: number,
  buildings: CityBuilding[],
): { x: number; y: number; hit: boolean } {
  let rx = x;
  let ry = y;
  let hit = false;
  for (const b of buildings) {
    const hx = b.w * 0.5;
    const hy = b.d * 0.5;
    const cx = Math.max(b.x - hx, Math.min(rx, b.x + hx));
    const cy = Math.max(b.y - hy, Math.min(ry, b.y + hy));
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
        // Center is inside AABB: push out along nearest face
        const penX = hx + r - Math.abs(rx - b.x);
        const penY = hy + r - Math.abs(ry - b.y);
        if (penX < penY) rx += rx >= b.x ? penX : -penX;
        else ry += ry >= b.y ? penY : -penY;
      }
    }
  }
  return { x: rx, y: ry, hit };
}

/** Finds a guaranteed open street/plaza spawn point near (x, y) outside all buildings. */
export function findOpenStreetSpot(
  x: number,
  y: number,
  pad: number,
  buildings: CityBuilding[],
): { x: number; y: number } {
  if (!isPointInBuilding(x, y, pad, buildings)) return { x, y };
  // Try pushing radially or along cardinal avenues until clear
  const offsets: [number, number][] = [
    [0, 32], [0, -32], [32, 0], [-32, 0],
    [32, 32], [-32, 32], [32, -32], [-32, -32],
    [0, 56], [0, -56], [56, 0], [-56, 0],
  ];
  for (const [ox, oy] of offsets) {
    if (!isPointInBuilding(x + ox, y + oy, pad, buildings)) {
      return { x: x + ox, y: y + oy };
    }
  }
  // Fallback: main avenue near player
  return { x: 0, y: y >= 0 ? 48 : -48 };
}
