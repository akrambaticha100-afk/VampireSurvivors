// Seed-deterministic World-Building Registry for all 6 maps:
// - 36 named districts (6 per map) with palette, lighting, music layer, enemy flavor & district mini-bosses
// - 132 Points of Interest (22 per map, incl. 4 secret POIs & Eiffel Tower elevator surge)
// - 96 Lore Tablets / Terminals (16 per map)
// - Destructible / Interactive world objects (explosive barrels/cars, lootable crates, switches & vault doors)
// - Walkable verticality (hills, ramps, bridges, rooftops, cliffs) & diegetic physical map boundaries
// - Per-map entity & draw-call budgets for the F3 debug overlay
// Kept import-free so `node --test` can verify district placement, determinism, and POIs directly.

export type WorldBiomeId = "glade" | "ember" | "crypt" | "tokyo" | "paris" | "gotham";

export type MapBudget = {
  maxDrawCalls: number;
  maxTriangles: number;
  maxAmbientEntities: number;
  targetFps: number;
};

export const MAP_BUDGETS: Record<WorldBiomeId, MapBudget> = {
  tokyo: { maxDrawCalls: 220, maxTriangles: 180_000, maxAmbientEntities: 56, targetFps: 60 },
  paris: { maxDrawCalls: 220, maxTriangles: 190_000, maxAmbientEntities: 56, targetFps: 60 },
  gotham: { maxDrawCalls: 210, maxTriangles: 175_000, maxAmbientEntities: 52, targetFps: 60 },
  glade: { maxDrawCalls: 190, maxTriangles: 150_000, maxAmbientEntities: 56, targetFps: 60 },
  ember: { maxDrawCalls: 190, maxTriangles: 155_000, maxAmbientEntities: 48, targetFps: 60 },
  crypt: { maxDrawCalls: 190, maxTriangles: 155_000, maxAmbientEntities: 48, targetFps: 60 },
};

export type DistrictDef = {
  id: string;
  biome: WorldBiomeId;
  name: string;
  subtitle: string;
  accent: string;
  fogTint: string;
  musicLayer: number; // 0..5 harmonic variation
  enemyFlavor: string;
  centerX: number;
  centerY: number;
  radius: number;
  elevation: number; // base verticality height in sim px (0 = ground, >0 = hill/rooftop/cliff)
  miniBossName: string;
};

export type PoiKind = "gold" | "heal" | "buff" | "weapon" | "secret" | "elevator";

export type PoiDef = {
  id: string;
  biome: WorldBiomeId;
  districtId: string;
  name: string;
  kind: PoiKind;
  x: number;
  y: number;
  radius: number;
  secret: boolean;
};

export type LoreDef = {
  id: string;
  biome: WorldBiomeId;
  districtId: string;
  title: string;
  text: string;
  x: number;
  y: number;
};

export type InteractableKind = "barrel" | "crate" | "switch" | "vending" | "gargoyle";

export type WorldInteractable = {
  id: string;
  kind: InteractableKind;
  x: number;
  y: number;
  hp: number;
  triggered: boolean;
  flash: number;
};

function hash2(seed: number, a: number, b: number): number {
  let h = (seed ^ Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export const DISTRICTS: Record<WorldBiomeId, DistrictDef[]> = {
  tokyo: [
    {
      id: "tokyo_market",
      biome: "tokyo",
      name: "Neon Market",
      subtitle: "Hologram Stalls & Crowds",
      accent: "#ff4fd8",
      fogTint: "#201336",
      musicLayer: 0,
      enemyFlavor: "flanker",
      centerX: 0,
      centerY: 0,
      radius: 360,
      elevation: 0,
      miniBossName: "SYNDICATE BROKER",
    },
    {
      id: "tokyo_docks",
      biome: "tokyo",
      name: "Industrial Docks",
      subtitle: "Cranes & Cargo Containers",
      accent: "#ef7d57",
      fogTint: "#1c1828",
      musicLayer: 1,
      enemyFlavor: "tank",
      centerX: 576,
      centerY: 0,
      radius: 360,
      elevation: 0,
      miniBossName: "YAKUZA MECH-RONIN",
    },
    {
      id: "tokyo_spire",
      biome: "tokyo",
      name: "Corporate Spire Plaza",
      subtitle: "Megatowers & Holo-Mascots",
      accent: "#73eff7",
      fogTint: "#131c38",
      musicLayer: 2,
      enemyFlavor: "shooter",
      centerX: 0,
      centerY: -576,
      radius: 360,
      elevation: 0,
      miniBossName: "AETHER CEO DRONE",
    },
    {
      id: "tokyo_shrine",
      biome: "tokyo",
      name: "Old Town Shrine Alleys",
      subtitle: "Rain-Slicked Torii Shortcuts",
      accent: "#ffcd75",
      fogTint: "#26162a",
      musicLayer: 3,
      enemyFlavor: "wraith",
      centerX: -576,
      centerY: 0,
      radius: 360,
      elevation: 0,
      miniBossName: "ONRYO CIRCUIT",
    },
    {
      id: "tokyo_metro",
      biome: "tokyo",
      name: "Underground Metro Hub",
      subtitle: "Steam Vents & Rail Entrances",
      accent: "#41a6f6",
      fogTint: "#111b30",
      musicLayer: 4,
      enemyFlavor: "charger",
      centerX: 0,
      centerY: 576,
      radius: 360,
      elevation: 0,
      miniBossName: "SUBWAY SHREDDER",
    },
    {
      id: "tokyo_rooftops",
      biome: "tokyo",
      name: "Rooftop Gardens",
      subtitle: "Elevated Neon Bonsai Terraces",
      accent: "#a7f070",
      fogTint: "#13292d",
      musicLayer: 5,
      enemyFlavor: "bat",
      centerX: 576,
      centerY: -576,
      radius: 360,
      elevation: 18,
      miniBossName: "SKY-GARDEN MANTIS",
    },
  ],
  paris: [
    {
      id: "paris_seine",
      biome: "paris",
      name: "Notre-Dame & Seine Quays",
      subtitle: "Barge Docks & Five Stone Bridges",
      accent: "#ffcd75",
      fogTint: "#2d283d",
      musicLayer: 0,
      enemyFlavor: "slime",
      centerX: 0,
      centerY: 0,
      radius: 420,
      elevation: 0,
      miniBossName: "SEINE FERRYMAN",
    },
    {
      id: "paris_louvre",
      biome: "paris",
      name: "Louvre & Glass Arcades",
      subtitle: "Belle Époque Colonnades",
      accent: "#73eff7",
      fogTint: "#292d44",
      musicLayer: 1,
      enemyFlavor: "shooter",
      centerX: 0,
      centerY: -540,
      radius: 480,
      elevation: 0,
      miniBossName: "CURATOR AUTOMATON",
    },
    {
      id: "paris_eiffel",
      biome: "paris",
      name: "Champ de Mars & Eiffel",
      subtitle: "Grand Boulevard & Tower Elevator",
      accent: "#ef9a49",
      fogTint: "#352635",
      musicLayer: 2,
      enemyFlavor: "charger",
      centerX: 0,
      centerY: 920,
      radius: 560,
      elevation: 0,
      miniBossName: "IRON LATTICE WARDEN",
    },
    {
      id: "paris_montmartre",
      biome: "paris",
      name: "Montmartre Hill",
      subtitle: "White Basilica & Grand Stairs",
      accent: "#f4f4f4",
      fogTint: "#363048",
      musicLayer: 3,
      enemyFlavor: "bat",
      centerX: -1180,
      centerY: -980,
      radius: 620,
      elevation: 28,
      miniBossName: "SACRÉ BELL-RINGER",
    },
    {
      id: "paris_opera",
      biome: "paris",
      name: "Opera & Latin Quarter",
      subtitle: "Outdoor Cafés & Street Musicians",
      accent: "#ff4fd8",
      fogTint: "#33223a",
      musicLayer: 4,
      enemyFlavor: "flanker",
      centerX: 1180,
      centerY: -860,
      radius: 620,
      elevation: 0,
      miniBossName: "MAESTRO PHANTOM",
    },
    {
      id: "paris_catacombs",
      biome: "paris",
      name: "Catacombs & Market Street",
      subtitle: "Bone Crypt Entrance & Stalls",
      accent: "#b13e53",
      fogTint: "#1c1420",
      musicLayer: 5,
      enemyFlavor: "wraith",
      centerX: -1120,
      centerY: 920,
      radius: 620,
      elevation: -6,
      miniBossName: "OSSUARY KNIGHT",
    },
  ],
  gotham: [
    {
      id: "gotham_cathedral",
      biome: "gotham",
      name: "Cathedral Square",
      subtitle: "Living Gargoyles & Noir Plaza",
      accent: "#ef9a49",
      fogTint: "#1a2030",
      musicLayer: 0,
      enemyFlavor: "flanker",
      centerX: 0,
      centerY: 0,
      radius: 260,
      elevation: 0,
      miniBossName: "AWAKENED GARGOYLE",
    },
    {
      id: "gotham_chinatown",
      biome: "gotham",
      name: "Chinatown-Noir Alleys",
      subtitle: "Neon Bar Signs & Steam Dumpsters",
      accent: "#ff5c77",
      fogTint: "#241624",
      musicLayer: 1,
      enemyFlavor: "wraith",
      centerX: -420,
      centerY: -320,
      radius: 300,
      elevation: 0,
      miniBossName: "TRIAD ENFORCER",
    },
    {
      id: "gotham_harbor",
      biome: "gotham",
      name: "Gotham Harbor & Pier",
      subtitle: "Cargo Cranes & Fog Seawall",
      accent: "#41a6f6",
      fogTint: "#132033",
      musicLayer: 2,
      enemyFlavor: "tank",
      centerX: 460,
      centerY: 360,
      radius: 320,
      elevation: 0,
      miniBossName: "DOCKYARD BRUISER",
    },
    {
      id: "gotham_subway",
      biome: "gotham",
      name: "Subway & Elevated Rail",
      subtitle: "Steaming Grates & Viaduct Trains",
      accent: "#f0c84b",
      fogTint: "#1c1f2c",
      musicLayer: 3,
      enemyFlavor: "charger",
      centerX: -420,
      centerY: 360,
      radius: 300,
      elevation: 0,
      miniBossName: "RAILWAY REAPER",
    },
    {
      id: "gotham_park",
      biome: "gotham",
      name: "Gothic Central Park",
      subtitle: "Moonlit Lake & Iron Bridges",
      accent: "#a7f070",
      fogTint: "#152424",
      musicLayer: 4,
      enemyFlavor: "bat",
      centerX: 420,
      centerY: -360,
      radius: 320,
      elevation: 0,
      miniBossName: "PARK SHADOW STALKER",
    },
    {
      id: "gotham_rooftops",
      biome: "gotham",
      name: "Midtown Rooftop Run",
      subtitle: "Skybridges & Police Flicker",
      accent: "#73eff7",
      fogTint: "#182238",
      musicLayer: 5,
      enemyFlavor: "shooter",
      centerX: 0,
      centerY: -500,
      radius: 260,
      elevation: 22,
      miniBossName: "ROOFTOP VIGILANTE",
    },
  ],
  glade: [
    {
      id: "glade_heartwood",
      biome: "glade",
      name: "Ancient Heartwood",
      subtitle: "Giant Trees & Canopy Shafts",
      accent: "#a7f070",
      fogTint: "#1a2c26",
      musicLayer: 0,
      enemyFlavor: "slime",
      centerX: 0,
      centerY: 0,
      radius: 560,
      elevation: 0,
      miniBossName: "ELDER TREANT",
    },
    {
      id: "glade_waterfall",
      biome: "glade",
      name: "Waterfall River Crossing",
      subtitle: "Stepping Stones & Cascades",
      accent: "#73eff7",
      fogTint: "#162d36",
      musicLayer: 1,
      enemyFlavor: "flanker",
      centerX: 980,
      centerY: 0,
      radius: 600,
      elevation: 0,
      miniBossName: "RIVER KELPIE",
    },
    {
      id: "glade_temple",
      biome: "glade",
      name: "Sunken Ruined Temple",
      subtitle: "Overgrown Moss Pillars",
      accent: "#ffcd75",
      fogTint: "#232a24",
      musicLayer: 2,
      enemyFlavor: "shooter",
      centerX: 0,
      centerY: -1020,
      radius: 600,
      elevation: 10,
      miniBossName: "TEMPLE SENTINEL",
    },
    {
      id: "glade_druid",
      biome: "glade",
      name: "Druid Mushroom Grove",
      subtitle: "Bioluminescent Spores & Fireflies",
      accent: "#ff4fd8",
      fogTint: "#1f1d36",
      musicLayer: 3,
      enemyFlavor: "wraith",
      centerX: -980,
      centerY: -360,
      radius: 600,
      elevation: 0,
      miniBossName: "SPORE ARCHDRUID",
    },
    {
      id: "glade_cliffs",
      biome: "glade",
      name: "Highland Cliff Paths",
      subtitle: "Elevated Ridge & Dash Gaps",
      accent: "#94b0c2",
      fogTint: "#1c2832",
      musicLayer: 4,
      enemyFlavor: "charger",
      centerX: 880,
      centerY: 960,
      radius: 600,
      elevation: 26,
      miniBossName: "CRAG STALKER",
    },
    {
      id: "glade_cave",
      biome: "glade",
      name: "Hidden Moss Cavern",
      subtitle: "Secret Glowing Crystal Hollow",
      accent: "#38b764",
      fogTint: "#10201c",
      musicLayer: 5,
      enemyFlavor: "tank",
      centerX: -920,
      centerY: 960,
      radius: 580,
      elevation: -6,
      miniBossName: "CAVERN BROODMOTHER",
    },
  ],
  ember: [
    {
      id: "ember_bridges",
      biome: "ember",
      name: "Magma Bridges",
      subtitle: "Lava Rivers & Stone Crossings",
      accent: "#ef7d57",
      fogTint: "#26141a",
      musicLayer: 0,
      enemyFlavor: "slime",
      centerX: 0,
      centerY: 0,
      radius: 560,
      elevation: 0,
      miniBossName: "MAGMA BRIDGEKEEPER",
    },
    {
      id: "ember_fortress",
      biome: "ember",
      name: "Obsidian Fortress Ruin",
      subtitle: "Basalt Battlements & Ramparts",
      accent: "#b13e53",
      fogTint: "#24101c",
      musicLayer: 1,
      enemyFlavor: "tank",
      centerX: 0,
      centerY: -1020,
      radius: 620,
      elevation: 22,
      miniBossName: "OBSIDIAN WARLORD",
    },
    {
      id: "ember_geysers",
      biome: "ember",
      name: "Scalding Geyser Fields",
      subtitle: "Erupting Magma Vents",
      accent: "#ffcd75",
      fogTint: "#2d1a16",
      musicLayer: 2,
      enemyFlavor: "charger",
      centerX: 980,
      centerY: -200,
      radius: 600,
      elevation: 0,
      miniBossName: "PYROCLAST TITAN",
    },
    {
      id: "ember_graveyard",
      biome: "ember",
      name: "Wyrmbone Graveyard",
      subtitle: "Colossal Skeleton-Dragon Ruins",
      accent: "#e8d8c0",
      fogTint: "#22161c",
      musicLayer: 3,
      enemyFlavor: "wraith",
      centerX: -980,
      centerY: -260,
      radius: 620,
      elevation: 8,
      miniBossName: "BONEWYRM REVENANT",
    },
    {
      id: "ember_village",
      biome: "ember",
      name: "Charred Ash Village",
      subtitle: "Smoldering Timber Ruins",
      accent: "#94b0c2",
      fogTint: "#1e181c",
      musicLayer: 4,
      enemyFlavor: "flanker",
      centerX: -880,
      centerY: 940,
      radius: 600,
      elevation: 0,
      miniBossName: "ASHEN EXECUTIONER",
    },
    {
      id: "ember_vents",
      biome: "ember",
      name: "Ember Vent Caldera",
      subtitle: "Volcanic Spires & Cinder Storms",
      accent: "#ff4f2e",
      fogTint: "#2e1214",
      musicLayer: 5,
      enemyFlavor: "shooter",
      centerX: 900,
      centerY: 940,
      radius: 600,
      elevation: 16,
      miniBossName: "CALDERA INFERNAL",
    },
  ],
  crypt: [
    {
      id: "crypt_caverns",
      biome: "crypt",
      name: "Glacier Caverns",
      subtitle: "Crystalline Ice Arches",
      accent: "#73eff7",
      fogTint: "#13223a",
      musicLayer: 0,
      enemyFlavor: "slime",
      centerX: 0,
      centerY: 0,
      radius: 560,
      elevation: 0,
      miniBossName: "GLACIER SENTINEL",
    },
    {
      id: "crypt_lake",
      biome: "crypt",
      name: "Thin-Ice Frozen Lake",
      subtitle: "Cracking Ice & Safe Islets",
      accent: "#41a6f6",
      fogTint: "#112442",
      musicLayer: 1,
      enemyFlavor: "flanker",
      centerX: 980,
      centerY: 0,
      radius: 600,
      elevation: -2,
      miniBossName: "FROSTLAKE LEVIATHAN",
    },
    {
      id: "crypt_cathedral",
      biome: "crypt",
      name: "Buried Cathedral Crypt",
      subtitle: "Sunken Spires & Aurora Sky",
      accent: "#c8b8ff",
      fogTint: "#1b1d3b",
      musicLayer: 2,
      enemyFlavor: "wraith",
      centerX: 0,
      centerY: -1020,
      radius: 620,
      elevation: 16,
      miniBossName: "CRYPT ARCHBISHOP",
    },
    {
      id: "crypt_garden",
      biome: "crypt",
      name: "Ice-Sculpture Gardens",
      subtitle: "Frozen Warriors & Prisms",
      accent: "#a7f070",
      fogTint: "#122938",
      musicLayer: 3,
      enemyFlavor: "shooter",
      centerX: -980,
      centerY: -300,
      radius: 600,
      elevation: 0,
      miniBossName: "SCULPTOR WRAITH",
    },
    {
      id: "crypt_sarcophagus",
      biome: "crypt",
      name: "Sarcophagus Halls",
      subtitle: "Ancient Tombs & Blue Braziers",
      accent: "#94b0c2",
      fogTint: "#161d30",
      musicLayer: 4,
      enemyFlavor: "tank",
      centerX: -880,
      centerY: 940,
      radius: 600,
      elevation: 0,
      miniBossName: "TOMB DREADNOUGHT",
    },
    {
      id: "crypt_treasury",
      biome: "crypt",
      name: "Hidden Frost Treasury",
      subtitle: "Secret Gilded Ice Vault",
      accent: "#ffcd75",
      fogTint: "#1b2436",
      musicLayer: 5,
      enemyFlavor: "charger",
      centerX: 900,
      centerY: 940,
      radius: 600,
      elevation: 12,
      miniBossName: "VAULT FROST-WARDEN",
    },
  ],
};

/** Returns the active district for any world coordinate (x, y). Endless Neo-Tokyo tiles districts via deterministic macro-grid! */
export function getDistrictAt(biome: WorldBiomeId, seed: number, x: number, y: number): DistrictDef {
  const list = DISTRICTS[biome];
  if (biome === "tokyo") {
    // 3x3 chunk macro-cells (576 x 576 sim px) assign each region a deterministic district.
    // The 6 canonical inner macro-cells around spawn map 1-to-1 so all 6 districts are guaranteed!
    const mx = Math.floor((x + 288) / 576);
    const my = Math.floor((y + 288) / 576);
    if (mx === 0 && my === 0) return list[0]; // Neon Market
    if (mx === 1 && my === 0) return list[1]; // Industrial Docks
    if (mx === 0 && my === -1) return list[2]; // Corporate Spire Plaza
    if (mx === -1 && my === 0) return list[3]; // Old Town Shrine Alleys
    if (mx === 0 && my === 1) return list[4]; // Underground Metro Hub
    if (mx === 1 && my === -1) return list[5]; // Rooftop Gardens
    const idx = hash2(seed ^ 0x4a1f2c, mx, my) % list.length;
    return list[idx];
  }
  let best = list[0];
  let bestDist = Infinity;
  for (const d of list) {
    const dist = Math.hypot(x - d.centerX, y - d.centerY) / Math.max(1, d.radius);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

const POI_TEMPLATES: { suffix: string; kind: PoiKind; secret?: boolean }[] = [
  { suffix: "Gold Cache", kind: "gold" },
  { suffix: "Sanctuary Fountain", kind: "heal" },
  { suffix: "Overcharge Beacon", kind: "buff" },
  { suffix: "Armory Relic", kind: "weapon" },
  { suffix: "Hidden Vault", kind: "secret", secret: true },
];

/** Generates 22 deterministic Points of Interest per map (including 4 hidden/secret POIs + Eiffel Elevator in Paris). */
export function generateMapPois(biome: WorldBiomeId, seed: number): PoiDef[] {
  const districts = DISTRICTS[biome];
  const out: PoiDef[] = [];
  let idx = 0;

  // Paris special Eiffel Tower Elevator Surge interactable POI right under the central arch!
  if (biome === "paris") {
    out.push({
      id: "paris_poi_eiffel_elevator",
      biome: "paris",
      districtId: "paris_eiffel",
      name: "Eiffel Elevator Surge",
      kind: "elevator",
      x: 0,
      y: 920,
      radius: 38,
      secret: false,
    });
    idx++;
  }

  for (let di = 0; di < districts.length; di++) {
    const d = districts[di];
    const perDistrict = di < 4 ? 4 : 3; // 4*4 + 2*3 = 22 (or 23 with Eiffel, slice to 22)
    for (let k = 0; k < perDistrict && out.length < 22; k++) {
      const h = hash2(seed ^ 0x7b21c5, di * 31 + k, biome.charCodeAt(0));
      const ang = ((h % 360) * Math.PI) / 180;
      const dist = 55 + ((h >>> 9) % Math.max(80, Math.floor(d.radius * 0.65)));
      const px = Math.round(d.centerX + Math.cos(ang) * dist);
      const py = Math.round(d.centerY + Math.sin(ang) * dist);
      const isSecret = k === 3 && di < 4;
      const tmpl = isSecret ? POI_TEMPLATES[4] : POI_TEMPLATES[(di + k) % 4];
      out.push({
        id: `${biome}_poi_${idx++}`,
        biome,
        districtId: d.id,
        name: `${d.name} ${tmpl.suffix}`,
        kind: tmpl.kind,
        x: px,
        y: py,
        radius: isSecret ? 22 : 28,
        secret: isSecret,
      });
    }
  }
  return out;
}

const LORE_SNIPPETS: Record<WorldBiomeId, [string, string][]> = {
  tokyo: [
    ["Neon Market Ledger", "Merchants trade battery cells for garlic salt; the night shift never ends."],
    ["Dockyard Manifest 09", "Container #404 arrived sealed from the old sea wall—something scratched from inside."],
    ["Corporate Spire Memo", "Aether Corp's rooftop relays keep the sky purple so citizens forget the moon."],
    ["Torii Alley Talisman", "Paper charms still hum near the old shrine; vampires avoid the red lanterns."],
    ["Metro Line 7 Log", "Last train departed 02:14. Third rail still crackles with rogue plasma."],
    ["Sky-Garden Botanist", "Bonsai roots drink neon rainwater; up here, even the wind smells electric."],
    ["Hologram Mascot Core", "The smiling cyber-cat billboard broadcasts a frequency that disorients bats."],
    ["Vending Machine Sticker", "Insert 5 credits for warm ramen or emergency nanite bandages."],
    ["Monorail Conductor Note", "Automated trains loop forever above the avenues—watch the power surges."],
    ["Street Racer Graffiti", "Parked cars stay locked down when the swarm sirens wail."],
    ["Drone Repair Receipt", "Three courier drones lost over the docks; flock protocol set to flee."],
    ["Arcade High Score", "Someone beat 999,999 before the blackout. Their initials glow in cyan."],
    ["Subway Steam Valve", "Pressure vents keep the tunnels dry and blind pursuing flankers."],
    ["Penthouse Access Card", "Chrome Shogun claimed the upper spire after the first eclipse."],
    ["Rain-Slicked Diary", "Every minute the swarm grows taller; the skyscrapers stay stubbornly still."],
    ["Old Shrine Bell", "Ring it once for luck, twice if the Crimson Wyrm crosses the skyline."],
  ],
  paris: [
    ["Notre-Dame Bell Log", "The island sanctuary rings whenever the Seine rises against the night."],
    ["Seine Bargeman's Chart", "Running water holds them back—only the five stone bridges let them cross."],
    ["Louvre Curator's Note", "The glass pyramid refracts twilight into a ward that weakens ancient blood."],
    ["Eiffel Engineer's Sketch", "The hydraulic elevator surges to the first deck—built for a final stand."],
    ["Montmartre Painter's Canvas", "Even fractured stones float gently above the basilica at dusk."],
    ["Catacomb Guide's Lantern", "Six million bones sleep below; do not wake the Ossuary Knight."],
    ["Opera Box Ticket", "Le Fantôme d'Or still conducts an invisible orchestra in the stalls."],
    ["Latin Quarter Menu", "Espresso, warm brioche, and silver-tipped arrows—served until midnight."],
    ["Market Street Ledger", "Brass lanterns hang from iron cables, keeping the cobblestone alleys lit."],
    ["Balloonist's Compass", "Hot-air balloons drift above the mist to spot incoming hordes."],
    ["Pigeon Keeper's Whistle", "The courtyard flocks scatter first whenever a boss approaches."],
    ["Arcade Glassmaker", "Belle Époque domes trap golden dust motes like captured starlight."],
    ["Bridge Mason's Mark", "Carved into Pont Neuf: 'Hold the span, hold the city.'"],
    ["Street Musician's Score", "An accordion melody slows the chill creeping off the riverbanks."],
    ["Champ de Mars Plaque", "Tree-lined avenues lead straight to the iron giant."],
    ["Expedition 33 Dispatch", "Hold the line until dawn; the paintings remember every survivor."],
  ],
  gotham: [
    ["Cathedral Belfry Log", "Stone gargoyles perched high—some swear their eyes glow amber before a storm."],
    ["Chinatown Noodle Sign", "Neon flickers red through the rain; alleyways twist tighter than traps."],
    ["Harbor Master's Ledger", "Cargo cranes froze mid-lift when the fog rolled off the bay."],
    ["Subway Token Booth", "Steam hisses from the grates; the elevated train runs on ghost power."],
    ["Central Park Plaque", "Iron footbridges arch over the black lake where bats roost."],
    ["Police Cruiser Dispatch", "Red-and-blue strobes still flash along Midtown—no units responding."],
    ["Rooftop Gargoyle Sketch", "Watch the shadows above the parapets; they leap without warning."],
    ["Yellow Cab Meter", "Left idling near Cathedral Square—fuel tank volatile if struck."],
    ["Noir Detective's File", "Case #47: Vampires scale taller every minute; city blocks stay fixed."],
    ["Alley Dumpster Stash", "Someone hid ammo crates behind the neon bar sign."],
    ["Skyline Spotlight Manual", "Sweeps the clouds every 12 seconds, briefly stunning foes in its beam."],
    ["Pier 14 Shipping Note", "Armored crates from overseas—sealed with silver clasps."],
    ["Elevated Viaduct Blueprint", "Built to connect Midtown to the Harbor above the flood line."],
    ["Clocktower Gear Oil", "The chime still tolls the hour through the thunder."],
    ["Diner Counter Napkin", "Best coffee in the rain; watch out for the Dockyard Bruiser."],
    ["Arkham Bridge Tolls", "Gates locked; the seawall and cliffs hold the perimeter."],
  ],
  glade: [
    ["Heartwood Carving", "The oldest oak remembers when the forest was twice as tall as any giant."],
    ["Waterfall Cairn", "Stepping stones cross the cascade; mist hides the flankers' tracks."],
    ["Ruined Temple Tablet", "Moss claims the pillars, yet the altar still blesses weary travelers."],
    ["Druid Spore Journal", "Glowing mushrooms pulse in rhythm with the fireflies at dusk."],
    ["Highland Ridge Marker", "Dash across the narrow cliff gap to outrun the charging horde."],
    ["Moss Cavern Crystal", "A hidden hollow beneath the roots—rich with ancient gold."],
    ["Stag Trail Note", "Forest deer bolt seconds before a boss steps into the clearing."],
    ["Canopy Sunbeam Poem", "Shafts of pale gold pierce the leaves even during light rain."],
    ["Brazier Keeper's Oath", "Smash the iron braziers when wounded—warmth and meat lie inside."],
    ["Woodcutter's Axe Mark", "Left embedded in a stump near the Druid Grove."],
    ["Herbalist's Satchel", "Silverleaf petals restore vigor when crushed in combat."],
    ["Sunken Archway Rune", "Carved before the Slime Sovereign ever oozed from the mire."],
    ["Firefly Jar Label", "Follow the emerald sparks to find hidden shrines."],
    ["Cliffside Lookout", "From the highland ridge you can see all six clearings."],
    ["Hollow Log Cache", "Emergency coins tucked away by a former ranger."],
    ["Rootbound Prophecy", "Stand firm for ten minutes and the glade yields its crown."],
  ],
  ember: [
    ["Magma Bridge Inscription", "Basalt arches span the lava rivers—step carefully near the rim."],
    ["Obsidian Fortress Banner", "Scorched black steel; its ramparts grant high ground over the swarm."],
    ["Geyser Survey Note", "Vents erupt on a rhythmic pulse—lure enemies into the steam."],
    ["Wyrmbone Ribcage", "The skeleton dragon fell centuries ago; its bones still radiate heat."],
    ["Charred Village Bell", "Half-melted bronze lying in the ash drifts."],
    ["Caldera Rim Warning", "Beyond the lava cliffs lies only bottomless fire."],
    ["Blacksmith's Tongs", "Forged in volcanic glass to temper Level 8 evolutions."],
    ["Ash Storm Compass", "Visibility drops fast when the wind shifts east."],
    ["Cinder Wisp Observation", "Tiny glowing embers dart away from loud explosions."],
    ["Fortress Gate Switch", "Old iron lever—still opens the hidden treasury alcove."],
    ["Dragon Scale Shard", "Warm to the touch; proof of the Crimson Wyrm's passage."],
    ["Sulfur Spring Log", "The air stings, yet the vents power the ancient shrines."],
    ["Smoldering Wagon", "Abandoning the village left supply crates scattered along the road."],
    ["Basalt Obelisk", "Marks the safe crossing between the Geyser Fields and Fortress."],
    ["Scorched Tome", "Pages brittle with soot—details the Pyroclasm synergy."],
    ["Pyromancer's Signet", "Burn brighter than the caldera and you will survive."],
  ],
  crypt: [
    ["Glacier Cavern Etching", "Blue ice refracts the aurora into shimmering corridors."],
    ["Thin-Ice Warning Post", "Cross via the stone islets—the frozen lake groans underfoot."],
    ["Buried Cathedral Hymn", "Half-swallowed by snowdrifts, its spire still pierces the sky."],
    ["Ice-Sculpture Plaque", "Frozen knights stand guard—some aren't statues."],
    ["Sarcophagus Seal", "Ancient runes keep the Tomb Dreadnought slumbering—until disturbed."],
    ["Frost Treasury Ledger", "Gilded chests locked behind an ice switch in the far hall."],
    ["Aurora Watcher's Log", "Green and violet curtains ripple brightest at midnight."],
    ["Blizzard Survival Guide", "Stay near blue braziers when whiteout winds howl."],
    ["Snow Owl Feather", "Silent wings glide overhead, scattering when blades clash."],
    ["Frozen Brazier Ash", "Even in sub-zero air, the arcane flames refuse to die."],
    ["Arch-Lich Decree", "Morvex claimed the buried nave as his winter throne."],
    ["Glacial Ridge Cairn", "Elevated ice shelves overlook the entire frozen basin."],
    ["Crystal Prism Shard", "Amplifies Frostbite Volley arrows with bitter chill."],
    ["Buried Crypt Key", "A rusted iron ring dropped near the sarcophagus steps."],
    ["Explorer's Frostbitten Note", "Every minute the monsters tower higher against the glacier walls."],
    ["Winter Solstice Rune", "Endure the long night and the aurora will guide you home."],
  ],
};

/** Generates 16 deterministic Lore Tablets / Terminals per map (96 total across all 6 maps). */
export function generateMapLore(biome: WorldBiomeId, seed: number): LoreDef[] {
  const districts = DISTRICTS[biome];
  const snippets = LORE_SNIPPETS[biome];
  return snippets.map(([title, text], i) => {
    const d = districts[i % districts.length];
    const h = hash2(seed ^ 0x31f8a9, i * 17 + 3, biome.charCodeAt(1));
    const ang = ((h % 360) * Math.PI) / 180;
    const dist = 65 + ((h >>> 8) % Math.max(70, Math.floor(d.radius * 0.6)));
    return {
      id: `${biome}_lore_${i}`,
      biome,
      districtId: d.id,
      title,
      text,
      x: Math.round(d.centerX + Math.cos(ang) * dist),
      y: Math.round(d.centerY + Math.sin(ang) * dist),
    };
  });
}

/** Generates deterministic destructibles & interactables (explosive barrels, loot crates, switches, vending, gargoyles). */
export function generateWorldInteractables(biome: WorldBiomeId, seed: number): WorldInteractable[] {
  const districts = DISTRICTS[biome];
  const out: WorldInteractable[] = [];
  for (let di = 0; di < districts.length; di++) {
    const d = districts[di];
    for (let k = 0; k < 5; k++) {
      const h = hash2(seed ^ 0x99d13e, di * 29 + k, biome.charCodeAt(0));
      const ang = ((h % 360) * Math.PI) / 180;
      const dist = 48 + ((h >>> 7) % Math.max(75, Math.floor(d.radius * 0.58)));
      let kind: InteractableKind = k === 0 ? "barrel" : k === 1 ? "crate" : k === 2 ? "switch" : "barrel";
      if (biome === "tokyo" && k === 3) kind = "vending";
      if (biome === "gotham" && d.id === "gotham_cathedral" && k >= 3) kind = "gargoyle";
      out.push({
        id: `${biome}_int_${di}_${k}`,
        kind,
        x: Math.round(d.centerX + Math.cos(ang) * dist),
        y: Math.round(d.centerY + Math.sin(ang) * dist),
        hp: kind === "switch" ? 1 : kind === "gargoyle" ? 30 : 16,
        triggered: false,
        flash: 0,
      });
    }
  }
  return out;
}

/**
 * Smooth walkable terrain elevation in sim px (1 px = 1/8 Three.js unit).
 * Supports verticality: Montmartre Hill & stairs, Eiffel Tower elevator deck, Rooftop Gardens,
 * Gotham Midtown rooftops, Glade cliffs & temple steps, Ember obsidian ramparts, Crypt glacier ridges.
 */
export function getTerrainHeight(biome: WorldBiomeId, x: number, y: number): number {
  const districts = DISTRICTS[biome];
  let maxH = 0;
  for (const d of districts) {
    if (d.elevation <= 0) continue;
    const dist = Math.hypot(x - d.centerX, y - d.centerY);
    if (dist < d.radius) {
      const t = 1 - dist / d.radius;
      // Smooth ramp plateau in the center 55% of the district
      const smooth = t >= 0.45 ? 1 : t / 0.45;
      const h = d.elevation * smooth * smooth * (3 - 2 * smooth);
      if (h > maxH) maxH = h;
    }
  }
  return maxH;
}

/**
 * Physical / diegetic map boundary resolver (NO invisible walls):
 * - Neo-Tokyo: endless chunk streaming (unbounded).
 * - Paris: physical outer Haussmann stone quay perimeter at ±2450.
 * - Gotham: physical harbor seawall & cliff perimeter at ±700.
 * - Wilderness (Glade/Ember/Crypt): physical circular canyon cliff / lava caldera / glacier wall at R = 1080.
 */
export function resolveWorldBoundary(biome: WorldBiomeId, x: number, y: number): { x: number; y: number; clamped: boolean } {
  if (biome === "tokyo") return { x, y, clamped: false };
  if (biome === "paris") {
    const lim = 2450;
    const nx = Math.max(-lim, Math.min(lim, x));
    const ny = Math.max(-lim, Math.min(lim, y));
    return { x: nx, y: ny, clamped: nx !== x || ny !== y };
  }
  if (biome === "gotham") {
    const lim = 700;
    const nx = Math.max(-lim, Math.min(lim, x));
    const ny = Math.max(-lim, Math.min(lim, y));
    return { x: nx, y: ny, clamped: nx !== x || ny !== y };
  }
  // Wilderness physical canyon/caldera/glacier circular wall (expanded 3x area: R = 1920)
  const maxR = 1920;
  const r = Math.hypot(x, y);
  if (r > maxR) {
    const s = maxR / r;
    return { x: x * s, y: y * s, clamped: true };
  }
  return { x, y, clamped: false };
}

export type SpeedPadDef = { id: string; x: number; y: number; yaw: number };

/** Deterministic speed pads placed along avenues & inter-district trails for brisk traversal. */
export function generateSpeedPads(biome: WorldBiomeId, seed: number): SpeedPadDef[] {
  const ds = DISTRICTS[biome];
  const out: SpeedPadDef[] = [];
  for (let i = 1; i < ds.length; i++) {
    const d = ds[i];
    const yaw = Math.atan2(d.centerX, d.centerY);
    // Two speed pads along each district artery (at 35% and 70% distance from center)
    out.push(
      { id: `${biome}_sp_${i}_a`, x: Math.round(d.centerX * 0.35), y: Math.round(d.centerY * 0.35), yaw },
      { id: `${biome}_sp_${i}_b`, x: Math.round(d.centerX * 0.7), y: Math.round(d.centerY * 0.7), yaw },
    );
  }
  // Extra central cross-pads
  const h = hash2(seed, biome.charCodeAt(0), 99);
  out.push({ id: `${biome}_sp_c0`, x: 42 + (h % 14), y: 0, yaw: Math.PI * 0.5 });
  out.push({ id: `${biome}_sp_c1`, x: -42 - (h % 14), y: 0, yaw: -Math.PI * 0.5 });
  return out;
}

export type DistrictPropPlacement = {
  kind:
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
    | "sculpture";
  x: number;
  y: number;
  yaw: number;
  scale: number;
};

/** Generates dense bespoke instanced props (8+ prop types per district, zero barren stretches). */
export function generateDistrictProps(biome: WorldBiomeId, seed: number): DistrictPropPlacement[] {
  const ds = DISTRICTS[biome];
  const out: DistrictPropPlacement[] = [];
  const paletteByBiome: Record<WorldBiomeId, DistrictPropPlacement["kind"][]> = {
    tokyo: ["stall", "crane", "container", "scaffold", "bench", "cafe", "gargoyle", "pillar"],
    paris: ["cafe", "bench", "stall", "gargoyle", "pillar", "scaffold", "sculpture", "container"],
    gotham: ["gargoyle", "crane", "container", "scaffold", "stall", "bench", "cafe", "pillar"],
    glade: ["mushroom", "pillar", "bench", "sculpture", "gargoyle", "stall", "ribcage", "cafe"],
    ember: ["ribcage", "pillar", "crane", "scaffold", "gargoyle", "container", "sculpture", "bench"],
    crypt: ["sculpture", "pillar", "gargoyle", "ribcage", "bench", "scaffold", "mushroom", "cafe"],
  };
  const kinds = paletteByBiome[biome];
  for (let di = 0; di < ds.length; di++) {
    const d = ds[di];
    // 22 bespoke props per district (132 total per map) covering all 8 district prop types
    for (let k = 0; k < 22; k++) {
      const h = hash2(seed ^ 0x62a91f, di * 41 + k, biome.charCodeAt(0));
      const ang = ((h % 360) * Math.PI) / 180;
      const dist = 34 + ((h >>> 8) % Math.max(95, Math.floor(d.radius * 0.72)));
      const x = Math.round(d.centerX + Math.cos(ang) * dist);
      const y = Math.round(d.centerY + Math.sin(ang) * dist);
      // Keep origin spawn (0, 0..30) clear
      if (Math.hypot(x, y) < 36) continue;
      const kind = kinds[(di + k) % kinds.length];
      out.push({
        kind,
        x,
        y,
        yaw: ((h >>> 14) % 8) * (Math.PI / 4),
        scale: kind === "crane" || kind === "ribcage" ? 1.1 : 0.95 + ((h >>> 18) % 20) / 100,
      });
    }
  }
  return out;
}
