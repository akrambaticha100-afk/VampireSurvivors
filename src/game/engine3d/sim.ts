// Headless Pixel Swarm simulation for the 3D renderer.
// Full gameplay parity with the 2D `Game` class in `src/game/engine.ts` (same numbers, same RNG usage),
// minus Canvas2D rendering and DOM listeners. World units are the 2D "pixels"; the renderer maps (x, y) -> (X, Z).

import { isCityBiome, type BiomeId } from "@/lib/biomes";
import { findOpenStreetSpot, getCityLayout, resolveCircleAABB, type CityLayout } from "@/lib/city";
import {
  CYBER_CHUNK_SIZE,
  cyberChunkKey,
  findOpenCyberSpot,
  generateCyberChunk,
  isPointBlockedInCyberChunks,
  resolveCyberChunkCollision,
  type CyberChunk,
} from "@/lib/cyberChunks";
import {
  findValidParisSpawn,
  getParisMap,
  resolveParisCollision,
  type ParisMapDef,
} from "@/lib/parisMap";
import { mulberry32, type Modifier } from "@/lib/daily";
import { activeSynergies, synergyHintForWeapon } from "@/lib/synergies";
import { defaultKeybinds, type Keybinds, type SkinId, type StartWeaponId } from "@/lib/loadout";
import { computeBonuses, defaultMeta, type HeroId, type RunBonuses } from "@/lib/meta";
import { DIFFICULTIES, RUN_LENGTH, type DifficultyId, type RunMode } from "@/lib/run";
import { playFootstep, playThunder, setDistrictMusicLayer, setMusicState, sfx, sfxAt, startMusic, stopMusic } from "@/game/audio";
import {
  createMissionRuntime,
  getMissionById,
  stepMissionRuntime,
  type MissionRuntime,
} from "@/lib/missions";
import { getDayNightState, getWeatherState, type DayNightState, type WeatherState } from "@/lib/worldClimate";
import {
  DISTRICTS,
  generateDistrictProps,
  generateMapLore,
  generateMapPois,
  generateSpeedPads,
  generateWorldInteractables,
  getDistrictAt,
  getTerrainHeight,
  MAP_BUDGETS,
  resolveWorldBoundary,
  type DistrictDef,
  type DistrictPropPlacement,
  type LoreDef,
  type PoiDef,
  type SpeedPadDef,
  type WorldInteractable,
} from "@/lib/worldData";
import type { CameraMode } from "@/game/contract";
import { PASSIVES, WEAPONS, type Callbacks, type Card, type PassiveId, type WeaponId } from "@/game/engine";

export const STEP = 1 / 60;
export const MAX_ENEMIES = 350;
const CELL = 24;

export type Kind =
  | "slime" | "flanker" | "bat" | "beetle" | "eye" | "tank" | "wraith" | "bomber" | "shaman" | "knight"
  | "bossSlime" | "bossLich" | "bossGolem" | "bossDragon" | "bossCyber" | "bossPhantom";

export const KIND_LIST: Kind[] = [
  "slime", "flanker", "bat", "beetle", "eye", "tank", "wraith", "bomber", "shaman", "knight",
  "bossSlime", "bossLich", "bossGolem", "bossDragon", "bossCyber", "bossPhantom",
];

const BOSS_ORDER: Kind[] = ["bossSlime", "bossLich", "bossGolem", "bossDragon", "bossCyber", "bossPhantom"];
const MAP_SIGNATURE_BOSS: Record<BiomeId, Kind> = {
  glade: "bossSlime",
  ember: "bossDragon",
  crypt: "bossLich",
  tokyo: "bossCyber",
  paris: "bossPhantom",
  gotham: "bossGolem",
};

export type KindDef = {
  hp: number; speed: number; dmg: number; xp: number; r: number; scale: number;
  flying?: boolean; isBoss?: boolean; bossName?: string;
  kbResist?: number; colors: [string, string]; animHz: number;
};

export const KINDS: Record<Kind, KindDef> = {
  slime: { hp: 12, speed: 24, dmg: 8, xp: 1, r: 4, scale: 1, colors: ["#a7f070", "#38b764"], animHz: 4.5 },
  flanker: { hp: 9, speed: 39, dmg: 6, xp: 2, r: 3.5, scale: 0.92, flying: true, colors: ["#ef7d57", "#5d275d"], animHz: 8.5 },
  bat: { hp: 7, speed: 46, dmg: 5, xp: 1, r: 4, scale: 1, flying: true, colors: ["#5d275d", "#b13e53"], animHz: 9 },
  beetle: { hp: 30, speed: 21, dmg: 12, xp: 3, r: 4, scale: 1, colors: ["#ef7d57", "#b13e53"], animHz: 7 },
  wraith: { hp: 24, speed: 30, dmg: 9, xp: 3, r: 4, scale: 1, flying: true, colors: ["#73eff7", "#257179"], animHz: 4 },
  bomber: { hp: 18, speed: 42, dmg: 8, xp: 3, r: 4, scale: 1, colors: ["#ef7d57", "#ffcd75"], animHz: 8 },
  eye: { hp: 24, speed: 26, dmg: 8, xp: 3, r: 4, scale: 1, flying: true, colors: ["#94b0c2", "#73eff7"], animHz: 3.5 },
  shaman: { hp: 38, speed: 20, dmg: 10, xp: 5, r: 5, scale: 1, colors: ["#5d275d", "#ffcd75"], animHz: 3.5 },
  tank: { hp: 120, speed: 14, dmg: 20, xp: 8, r: 8, scale: 2, kbResist: 0.5, colors: ["#ef7d57", "#ffcd75"], animHz: 3 },
  knight: { hp: 75, speed: 23, dmg: 16, xp: 6, r: 5, scale: 1, kbResist: 0.65, colors: ["#94b0c2", "#333c57"], animHz: 5 },
  bossSlime: { hp: 750, speed: 21, dmg: 24, xp: 50, r: 14, scale: 3, isBoss: true, bossName: "SLIME SOVEREIGN", kbResist: 1, colors: ["#a7f070", "#ffcd75"], animHz: 3.5 },
  bossLich: { hp: 1050, speed: 23, dmg: 28, xp: 65, r: 14, scale: 3, flying: true, isBoss: true, bossName: "ARCH-LICH MORVEX", kbResist: 1, colors: ["#f4f4f4", "#73eff7"], animHz: 4 },
  bossGolem: { hp: 1450, speed: 19, dmg: 34, xp: 80, r: 15, scale: 3, isBoss: true, bossName: "IRON COLOSSUS", kbResist: 1, colors: ["#94b0c2", "#ef7d57"], animHz: 3 },
  bossDragon: { hp: 1850, speed: 28, dmg: 36, xp: 100, r: 15, scale: 3, flying: true, isBoss: true, bossName: "CRIMSON WYRM", kbResist: 1, colors: ["#b13e53", "#ef7d57"], animHz: 5 },
  bossCyber: { hp: 1250, speed: 25, dmg: 30, xp: 75, r: 14, scale: 3, isBoss: true, bossName: "CHROME SHOGUN", kbResist: 1, colors: ["#ff4fd8", "#73eff7"], animHz: 4.5 },
  bossPhantom: { hp: 1350, speed: 24, dmg: 30, xp: 80, r: 14, scale: 3, flying: true, isBoss: true, bossName: "LE PHANTOME D'OR", kbResist: 1, colors: ["#ffcd75", "#b13e53"], animHz: 4 },
};

export type Enemy = {
  id: number; kind: Kind; x: number; y: number; hp: number; maxHp: number; r: number;
  flash: number; stagger: number; t: number; state: number; dx: number; dy: number; kx: number; ky: number; orbitCd: number;
  chill: number; phase: number; age: number; dead: boolean;
};
export type Shot = {
  x: number; y: number; vx: number; vy: number; dmg: number; pierce: number; life: number; maxLife: number;
  r: number; color: string; homing: boolean; boomerang?: boolean; axe?: boolean; arrow?: boolean; kb?: number;
  weapon?: WeaponId; aoe: number; hit: Set<Enemy>; rail?: boolean;
};
export type Bullet = { x: number; y: number; vx: number; vy: number; life: number; color: string; dmg: number };
export type Zone = { x: number; y: number; r: number; dmg: number; life: number; maxLife: number; tickCd: number; color: string };
export type Meteor = { tx: number; ty: number; delay: number; maxDelay: number; r: number; dmg: number; burn: boolean };
export type Gem = { x: number; y: number; v: number; vacuum?: boolean; pullSpeed?: number };
export type DropKind = "coin" | "pouch" | "meat" | "vacuum" | "bomb";
export type Drop = { kind: DropKind; x: number; y: number; v: number; vacuum?: boolean; done?: boolean };
export type Brazier = { key: number; x: number; y: number; hp: number; flash: number };
export type CityProp = { id: number; x: number; y: number; variant: number; hp: number; flash: number; dead: boolean };
export type Particle = { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; h: number; vh: number };
export type Poof = { x: number; y: number; t: number; dur: number; scale: number };
export type Ghost = { x: number; y: number; face: number; dirX: number; dirY: number; life: number };
export type FloatText = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  n: number;
  life: number;
  maxLife: number;
  color: string;
  crit?: boolean;
  shielded?: boolean;
  heal?: boolean;
};
export type DyingEnemy = {
  kind: Kind;
  x: number;
  y: number;
  yaw: number;
  scale: number;
  t: number;
  dur: number;
};
export type Ring = { x: number; y: number; r: number; max: number; dmg: number; color: string; hit: Set<Enemy> };
export type Bolt = { pts: number[]; life: number };
export type Telegraph = {
  kind: "ring" | "lane" | "summon";
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  r: number;
  delay: number;
  maxDelay: number;
  color: string;
  dmg: number;
  burstBeam?: boolean;
  summonKind?: Kind;
};
export type ShieldCrystal = {
  id: number;
  bossId: number;
  angle: number;
  dist: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  flash: number;
  orbitCd: number;
  dead: boolean;
};
export type BossBeam = {
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  color: string;
  life: number;
  maxLife: number;
};
export type SlashArc = {
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
};
export type BrassCasing = {
  x: number;
  y: number;
  h: number;
  vx: number;
  vy: number;
  vh: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
};

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const PASSIVE_IDS = Object.keys(PASSIVES) as PassiveId[];

export function cellHash(seed: number, gx: number, gy: number): number {
  let h = (seed ^ Math.imul(gx, 0x27d4eb2d) ^ Math.imul(gy, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** True when grid cell (gx, gy) is reserved for a destructible brazier (shared with the prop scatter). */
export function isBrazierCell(h: number, gx: number, gy: number) {
  return ((h >>> 24) & 31) === 31 && (Math.abs(gx) > 1 || Math.abs(gy) > 1);
}


export class Sim {
  readonly worldSeed: number;
  readonly biome: BiomeId;
  readonly endlessCyber: boolean;
  readonly parisMap: ParisMapDef | null;
  readonly cityLayout: CityLayout | null;
  cyberChunks = new Map<string, CyberChunk>();
  private cyberCenterX = Number.NaN;
  private cyberCenterY = Number.NaN;
  cyberChunkVersion = 0;
  readonly skin: SkinId;
  readonly heldWeapon: StartWeaponId;
  readonly coop: boolean;
  keybinds: Keybinds;
  cameraMode: CameraMode = "topdown";
  /** Horizontal yaw (radians) for 3rd-person camera: Math.PI faces -Z (north). */
  cameraYaw = Math.PI;
  aimDir: { x: number; y: number } | null = null;
  manualFiring = false;
  lastAimAngle = 0;
  weaponRecoil = 0;
  recoilKick = 0;
  muzzleFlash = 0;
  axeSwingT = 0;
  bowCharge = 0;
  laserCharge = 0;
  orbitHitFlash = 0;
  akOsc = 1;
  private rng: () => number;
  private m: Required<Omit<Modifier, "name" | "desc">>;
  readonly bonuses: RunBonuses;
  runMode: RunMode = "standard";
  difficulty: DifficultyId = "normal";
  rerollsLeft = 0;
  revivesLeft = 0;
  overdrive = false;
  awaitingOverdrive = false;
  private nextOverdriveBoss = RUN_LENGTH + 90;

  p = {
    x: 0, y: 0, hp: 100, maxHp: 100, speed: 60, might: 1, cd: 1, area: 1, dur: 1, dmgTaken: 1,
    magnet: 24, xpMul: 1, goldMul: 1, crit: 0.05, regen: 0, iframe: 0, dashCd: 0, dashT: 0,
    face: 1, dirX: 1, dirY: 0, moving: false, walkT: 0, ghostCd: 0,
  };
  p1Downed = false;
  p1ReviveProgress = 0;
  p2: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    dirX: number;
    dirY: number;
    moving: boolean;
    walkT: number;
    iframe: number;
    downed: boolean;
    reviveProgress: number;
    fireCd: number;
  } | null = null;
  p2Stick: { x: number; y: number } | null = null;
  wl = Object.fromEntries(WEAPON_IDS.map((id) => [id, 0])) as Record<WeaponId, number>;
  private wt = Object.fromEntries(WEAPON_IDS.map((id) => [id, 0])) as Record<WeaponId, number>;
  private wtMax = Object.fromEntries(WEAPON_IDS.map((id) => [id, 0])) as Record<WeaponId, number>;
  pl = Object.fromEntries(PASSIVE_IDS.map((id) => [id, 0])) as Record<PassiveId, number>;
  evo = new Set<WeaponId>();
  orbitAngle = 0;
  private frostTick = 0;
  frostPulse = 0; // 0..1 visual pulse after each frost tick

  enemies: Enemy[] = [];
  shots: Shot[] = [];
  bullets: Bullet[] = [];
  zones: Zone[] = [];
  meteors: Meteor[] = [];
  gems: Gem[] = [];
  drops: Drop[] = [];
  braziers = new Map<number, Brazier>();
  private brokenBraziers = new Set<number>();
  cityProps: CityProp[] = [];
  shrineActive = false;
  private shrineHealAcc = 0;
  // World-building systems (Day/Night, Weather, Districts, POIs, Lore, Interactables, Ambient Life, Verticality)
  dayNight: DayNightState;
  weather: WeatherState;
  private lastThunderStrike = 0;
  activeDistrict: DistrictDef;
  districtBannerT = 0;
  discoveredDistricts = new Set<string>();
  private districtMiniBossSpawned = false;
  pois: PoiDef[] = [];
  discoveredPois = new Set<string>();
  loreTablets: LoreDef[] = [];
  collectedLore = new Set<string>();
  interactables: WorldInteractable[] = [];
  speedPads: SpeedPadDef[] = [];
  districtProps: DistrictPropPlacement[] = [];
  fogCells = new Set<string>();
  worldBuffT = 0;
  speedPadT = 0;
  elevatorBoostT = 0;
  playerElevation = 0;
  mission: MissionRuntime | null = null;
  private missionGateBossId: number | null = null;
  ambientLife: { x: number; y: number; vx: number; vy: number; kind: number; phase: number; fleeT: number }[] = [];
  chests: { x: number; y: number }[] = [];
  particles: Particle[] = [];
  poofs: Poof[] = [];
  dyingEnemies: DyingEnemy[] = [];
  ghosts: Ghost[] = [];
  texts: FloatText[] = [];
  rings: Ring[] = [];
  bolts: Bolt[] = [];
  telegraphs: Telegraph[] = [];
  crystals: ShieldCrystal[] = [];
  bossBeams: BossBeam[] = [];
  playerBeams: BossBeam[] = [];
  slashArcs: SlashArc[] = [];
  brassCasings: BrassCasing[] = [];
  bossIntro: { x: number; y: number; t: number; dur: number } | null = null;
  private shotPool: Shot[] = [];
  private particlePool: Particle[] = [];
  private casingPool: BrassCasing[] = [];
  private textPool: FloatText[] = [];
  private slashPool: SlashArc[] = [];
  private grid = new Map<number, Enemy[]>();
  private nextEnemyId = 1;
  private nextCrystalId = 1;

  time = 0;
  kills = 0;
  gold = 0;
  totalDamage = 0;
  bossesKilled = 0;
  private hazardTimer = 42;
  level = 1;
  xp = 0;
  xpNext = 6;
  private pendingLevels = 0;
  private spawnAcc = 0;
  private bossesSpawned = 0;
  private gemCombo = 0;
  shake = 0;
  hitStop = 0;
  private hitStopCd = 0;
  screenFlash: { color: string; alpha: number } | null = null;
  banner: { text: string; color: string; life: number } | null = null;
  growthMinute = 0;
  entityScale = 1;
  growthPulse = 0;
  healFlash = 0;
  private healDisplayAcc = 0;

  /** Lower-cased KeyboardEvent.key values currently held. */
  keys = new Set<string>();
  /** Normalised analog stick vector from the touch joystick (length <= 1), or null. */
  stick: { x: number; y: number } | null = null;
  paused = false;
  drafting = false;
  over = false;
  destroyed = false;
  private acc = 0;
  private hudAcc = 0;
  /** Real seconds elapsed (keeps ticking during pause) for renderer animation. */
  clock = 0;

  constructor(
    seed: number,
    modifier: Modifier | null,
    private cb: Callbacks,
    bonuses?: RunBonuses,
    mode: RunMode = "standard",
    difficulty: DifficultyId = "normal",
    biome: BiomeId = "glade",
    startWeapon?: StartWeaponId,
    skin: SkinId = "cyber",
    keybinds?: Keybinds,
    coop = false,
    missionConfig?: { id: string; flawless: boolean; showPath: boolean } | null,
  ) {
    this.coop = coop;
    this.worldSeed = seed >>> 0;
    this.biome = biome;
    this.endlessCyber = biome === "tokyo";
    this.parisMap = biome === "paris" ? getParisMap() : null;
    this.cityLayout = isCityBiome(biome) && !this.endlessCyber && !this.parisMap ? getCityLayout(biome) : null;
    if (this.endlessCyber) {
      this.p.x = 0;
      this.p.y = 0;
      this.syncCyberChunks();
    } else if (this.parisMap) {
      // Spawn cleanly on Notre-Dame Island right in the Holy Armory Shrine courtyard
      this.p.x = 24;
      this.p.y = 0;
      this.cityProps = this.parisMap.props.map((pr) => ({
        id: pr.id,
        x: pr.x,
        y: pr.y,
        variant: pr.variant,
        hp: 18,
        flash: 0,
        dead: false,
      }));
    } else if (this.cityLayout) {
      this.p.x = 0;
      this.p.y = 26;
      this.cityProps = this.cityLayout.props.map((pr) => ({
        id: pr.id,
        x: pr.x,
        y: pr.y,
        variant: pr.variant,
        hp: 18,
        flash: 0,
        dead: false,
      }));
    }
    this.skin = skin;
    this.heldWeapon = startWeapon ?? "orbit";
    this.keybinds = keybinds ?? defaultKeybinds();
    this.rng = mulberry32(seed);
    this.runMode = mode;
    this.difficulty = mode === "daily" ? "normal" : difficulty;
    const diff = DIFFICULTIES[this.difficulty];
    this.bonuses = bonuses ?? computeBonuses(defaultMeta(), mode === "daily");
    this.rerollsLeft = this.bonuses.rerolls;
    this.revivesLeft = this.bonuses.revives;
    this.m = {
      might: 1, maxHp: 1, cooldown: 1, magnet: 1, xp: 1, enemySpeed: 1, enemyHp: 1, spawn: 1,
      ...modifier,
    } as Required<Omit<Modifier, "name" | "desc">>;
    this.m.enemyHp *= diff.enemyHp;
    this.m.enemySpeed *= diff.enemySpeed;
    this.m.spawn *= diff.spawn;
    this.wl[startWeapon ?? this.bonuses.startWeapon] = 1;
    this.recalc();
    this.p.hp = this.p.maxHp;
    // Initialize seed-deterministic world systems (districts, POIs, lore, interactables, climate, ambient life)
    this.dayNight = getDayNightState(0, this.biome);
    this.weather = getWeatherState(this.biome, this.worldSeed, 0);
    this.activeDistrict = getDistrictAt(this.biome, this.worldSeed, this.p.x, this.p.y);
    this.discoveredDistricts.add(this.activeDistrict.id);
    this.districtBannerT = 3.2;
    setDistrictMusicLayer(this.activeDistrict.musicLayer);
    this.pois = generateMapPois(this.biome, this.worldSeed);
    this.loreTablets = generateMapLore(this.biome, this.worldSeed);
    this.interactables = generateWorldInteractables(this.biome, this.worldSeed);
    this.speedPads = generateSpeedPads(this.biome, this.worldSeed);
    this.districtProps = generateDistrictProps(this.biome, this.worldSeed);
    if (missionConfig) {
      const mDef = getMissionById(missionConfig.id);
      if (mDef) {
        this.mission = createMissionRuntime(mDef, missionConfig.flawless, missionConfig.showPath);
        this.p.x = mDef.startX;
        this.p.y = mDef.startY;
        // Flawless = single life (0 revives); Normal mission = 1 revive!
        this.revivesLeft = missionConfig.flawless ? 0 : Math.max(1, this.revivesLeft);
        if (mDef.variant === "gauntlet") this.hazardTimer = 14;
      }
    }
    const ambCount = Math.min(44, MAP_BUDGETS[this.biome].maxAmbientEntities);
    for (let i = 0; i < ambCount; i++) {
      const a = (i / ambCount) * Math.PI * 2 + this.rng() * 0.4;
      const dist = 45 + this.rng() * 210;
      this.ambientLife.push({
        x: this.p.x + Math.cos(a) * dist,
        y: this.p.y + Math.sin(a) * dist,
        vx: (this.rng() - 0.5) * 18,
        vy: (this.rng() - 0.5) * 18,
        kind: i % 3,
        phase: this.rng() * 6.28,
        fleeT: 0,
      });
    }
    if (this.coop) {
      this.p2 = {
        x: this.p.x + 14,
        y: this.p.y,
        hp: this.p.maxHp,
        maxHp: this.p.maxHp,
        dirX: 1,
        dirY: 0,
        moving: false,
        walkT: 0,
        iframe: 0,
        downed: false,
        reviveProgress: 0,
        fireCd: 0.25,
      };
    }
    startMusic(this.biome);
  }

  get heroId(): HeroId {
    return this.bonuses.heroId ?? "vanguard";
  }

  forceFailMission(reason = "Player defeated") {
    if (this.over) return;
    if (this.mission) {
      this.mission.status = "failed";
      this.mission.failReason = reason;
    }
    this.p.hp = 0;
    this.revivesLeft = 0;
    this.end(false);
  }

  fastTravelTo(x: number, y: number) {
    if (this.over) return;
    this.p.x = x;
    this.p.y = y;
    this.p.iframe = Math.max(this.p.iframe, 1.2);
    this.rings.push({ x, y, r: 4, max: 45, dmg: 0, color: "#73eff7", hit: new Set() });
    for (let i = 0; i < 12; i++) this.particle(x, y, "#73eff7", 75, 60);
    sfx("powerup", 1.2);
    this.emitHud();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    stopMusic();
  }

  // ---------- controller API ----------
  togglePause() {
    if (!this.drafting && !this.over && !this.awaitingOverdrive) this.paused = !this.paused;
    this.emitHud();
  }

  enterOverdrive() {
    this.awaitingOverdrive = false;
    this.overdrive = true;
    this.runMode = "endless";
    this.gold += Math.round(35 * this.p.goldMul);
    this.flashScreen("#ffcd75", 0.35);
    this.announce("⚡ ENDLESS OVERDRIVE ENGAGED!", "#ffcd75");
    sfx("powerup", 1.25);
    this.p.iframe = Math.max(this.p.iframe, 1.0);
    this.acc = 0;
    this.emitHud();
  }

  finishVictory() {
    this.awaitingOverdrive = false;
    this.end(true);
  }

  rerollDraft(): Card[] | null {
    if (!this.drafting || this.rerollsLeft <= 0) return null;
    this.rerollsLeft--;
    sfx("coin", 1.15);
    const cards = this.makeDraft();
    this.emitHud();
    return cards;
  }

  pick(card: Card) {
    if (!this.drafting) return;
    if (card.kind === "weapon") this.wl[card.id as WeaponId]++;
    else if (card.kind === "passive") this.pl[card.id as PassiveId]++;
    else if (card.kind === "evo") {
      this.evo.add(card.id as WeaponId);
      this.announce(`EVOLVED: ${card.title.toUpperCase()}!`, "#ffcd75");
      this.flashScreen("#ffcd75", 0.3);
    } else this.p.hp = Math.min(this.p.maxHp, this.p.hp + 40);
    this.recalc();
    this.pendingLevels--;
    this.drafting = false;
    this.p.iframe = Math.max(this.p.iframe, 0.5);
    this.acc = 0;
  }

  tryDash() {
    if (this.p.dashCd > 0 || this.paused || this.drafting || this.over) return;
    this.p.dashT = 0.18;
    this.p.dashCd = 1.4;
    this.p.iframe = Math.max(this.p.iframe, 0.3);
    sfx("dash");
  }

  private announce(text: string, color: string) {
    this.banner = { text, color, life: 2.4 };
    this.emitHud();
  }

  private flashScreen(color: string, alpha: number) {
    this.screenFlash = { color, alpha };
  }

  get running() {
    return !this.paused && !this.drafting && !this.over && !this.awaitingOverdrive && !this.destroyed;
  }

  // ---------- loop (called once per rendered frame) ----------
  frame(rawDt: number) {
    if (this.destroyed) return;
    const dt = Math.min(rawDt, 0.25);
    this.clock += dt;
    if (this.screenFlash) {
      this.screenFlash.alpha -= dt * 1.4;
      if (this.screenFlash.alpha <= 0) this.screenFlash = null;
    }
    this.frostPulse = Math.max(0, this.frostPulse - dt * 3);
    if (this.running) {
      if (this.hitStop > 0) {
        this.hitStop = Math.max(0, this.hitStop - dt);
      } else {
        this.acc += dt;
        while (this.acc >= STEP && !this.drafting && !this.over && !this.awaitingOverdrive && this.hitStop <= 0) {
          this.update(STEP);
          this.acc -= STEP;
        }
        if (this.pendingLevels > 0 && !this.drafting && !this.over && !this.awaitingOverdrive) {
          this.drafting = true;
          this.acc = 0;
          this.cb.onDraft(this.makeDraft());
          this.emitHud();
        }
      }
    }
    this.hudAcc += dt;
    if (this.hudAcc > 0.1) { this.hudAcc = 0; this.emitHud(); }
  }

  emitHud() {
    if (this.destroyed) return;
    const boss = this.boss();
    setMusicState(Boolean(boss) || this.overdrive, this.paused || this.drafting || this.awaitingOverdrive);
    this.cb.onHud({
      hp: Math.ceil(Math.max(0, this.p.hp)), maxHp: Math.round(this.p.maxHp), xp: this.xp, xpNext: this.xpNext,
      level: this.level, time: Math.floor(this.time), kills: this.kills, gold: this.gold,
      dash: 1 - Math.max(0, this.p.dashCd) / 1.4, paused: this.paused,
      rerolls: this.rerollsLeft, revives: this.revivesLeft, overdrive: this.overdrive,
      healFlash: this.healFlash > 0,
      growthScale: this.entityScale,
      shrineActive: this.shrineActive,
      minimap: {
        player: [this.p.x, this.p.y],
        bosses: this.enemies
          .filter((e) => !e.dead && KINDS[e.kind].isBoss)
          .map((e) => [e.x, e.y] as [number, number]),
        props: this.cityLayout || this.parisMap
          ? this.cityProps.filter((pr) => !pr.dead).map((pr) => [pr.x, pr.y] as [number, number])
          : Array.from(this.braziers.values()).map((br) => [br.x, br.y] as [number, number]),
        shrine: this.parisMap
          ? [this.parisMap.shrine.x, this.parisMap.shrine.y]
          : this.cityLayout
            ? [this.cityLayout.shrine.x, this.cityLayout.shrine.y]
            : this.endlessCyber
              ? [0, 0]
              : undefined,
        city: this.parisMap ? "paris" : this.cityLayout?.city ?? (this.endlessCyber ? "tokyo" : undefined),
        cyberBlocks: this.endlessCyber
          ? Array.from(this.cyberChunks.values()).flatMap((ch) =>
              ch.buildings.map((b) => [b.x, b.y, b.w, b.d] as [number, number, number, number]),
            )
          : undefined,
        halfSize: this.parisMap ? 520 : this.cityLayout?.halfSize ?? (this.endlessCyber ? 185 : 220),
        pois: this.pois.map((po) => [po.x, po.y, this.discoveredPois.has(po.id)] as [number, number, boolean]),
        lore: this.loreTablets.map((lr) => [lr.x, lr.y, this.collectedLore.has(lr.id)] as [number, number, boolean]),
        missionGoal: this.mission ? [this.mission.def.goalX, this.mission.def.goalY] : undefined,
      },
      mission: this.mission
        ? {
            id: this.mission.def.id,
            title: this.mission.def.title,
            variant: this.mission.def.variant,
            distance: Math.round(this.mission.distance / 8),
            bearingDeg: Math.round((Math.atan2(this.mission.def.goalX - this.p.x, -(this.mission.def.goalY - this.p.y)) * 180) / Math.PI),
            goalX: this.mission.def.goalX,
            goalY: this.mission.def.goalY,
            timeLeft: this.mission.def.variant === "timed" ? Math.ceil(this.mission.timeLeft) : undefined,
            escortHp: this.mission.def.variant === "escort" ? Math.ceil(Math.max(0, this.mission.escortHp)) : undefined,
            escortMaxHp: this.mission.def.variant === "escort" ? this.mission.escortMaxHp : undefined,
            gateBossActive: this.mission.gateBossSpawned && !this.mission.gateBossDefeated,
            checkpointName: this.mission.checkpointName,
            flawless: this.mission.flawless,
          }
        : undefined,
      district: {
        id: this.activeDistrict.id,
        name: this.activeDistrict.name,
        subtitle: this.activeDistrict.subtitle,
        accent: this.activeDistrict.accent,
        bannerT: this.districtBannerT,
      },
      weather: {
        kind: this.weather.kind,
        label: this.weather.label,
        phase: this.dayNight.phase,
      },
      worldMap: {
        biome: this.biome,
        player: [this.p.x, this.p.y],
        halfSize: this.biome === "paris" ? 2500 : this.biome === "gotham" ? 720 : this.biome === "tokyo" ? 950 : 1120,
        districts: DISTRICTS[this.biome].map((d) => ({
          id: d.id,
          name: d.name,
          subtitle: d.subtitle,
          accent: d.accent,
          x: d.centerX,
          y: d.centerY,
          r: d.radius,
          discovered: this.discoveredDistricts.has(d.id),
        })),
        pois: this.pois.map((po) => ({
          id: po.id,
          name: po.name,
          kind: po.kind,
          x: po.x,
          y: po.y,
          secret: po.secret,
          discovered: this.discoveredPois.has(po.id),
        })),
        lore: this.loreTablets.map((lr) => ({
          id: lr.id,
          title: lr.title,
          x: lr.x,
          y: lr.y,
          collected: this.collectedLore.has(lr.id),
        })),
        fogCells: Array.from(this.fogCells),
        discoveredPois: this.discoveredPois.size,
        totalPois: this.pois.length,
        collectedLore: this.collectedLore.size,
        totalLore: this.loreTablets.length,
      },
      boss: boss
        ? {
            ratio: Math.max(0, boss.hp / boss.maxHp),
            name: KINDS[boss.kind].bossName ?? "BOSS",
            crystals: this.bossCrystalCount(boss.id),
          }
        : null,
      banner: this.banner ? { text: this.banner.text, color: this.banner.color } : null,
      weapons: WEAPON_IDS.filter((id) => this.wl[id] > 0).map((id) => ({
        id,
        level: this.wl[id],
        evo: this.evo.has(id),
        cdRatio: this.wtMax[id] > 0 ? Math.max(0, Math.min(1, this.wt[id] / this.wtMax[id])) : 0,
      })),
      passives: PASSIVE_IDS.filter((id) => this.pl[id] > 0).map((id) => ({ id, level: this.pl[id] })),
    });
  }

  boss(): Enemy | undefined {
    return this.enemies.find((e) => KINDS[e.kind].isBoss && !e.dead);
  }

  bossCrystalCount(bossId: number): number {
    let n = 0;
    for (const c of this.crystals) if (!c.dead && c.bossId === bossId) n++;
    return n;
  }

  private recalc() {
    const { p, pl, m, bonuses: b } = this;
    const oldMax = p.maxHp;
    p.maxHp = 100 * (1 + 0.2 * pl.armor) * m.maxHp * b.maxHpMul;
    p.hp += Math.max(0, p.maxHp - oldMax);
    p.regen = 0.4 * pl.armor + b.regenAdd;
    p.speed = 60 * (1 + 0.1 * pl.thrusters) * b.speedMul;
    p.cd = Math.pow(0.92, pl.overclock) * m.cooldown * b.cdMul;
    p.crit = 0.05 + 0.08 * pl.crit;
    p.magnet = 24 * (1 + 0.3 * pl.magnet) * m.magnet * b.magnetMul;
    p.xpMul = (1 + 0.12 * pl.amp) * m.xp * b.xpMul;
    p.goldMul = b.goldMul * DIFFICULTIES[this.difficulty].goldMul;
    p.might = (1 + 0.12 * pl.might) * m.might * b.mightMul;
    p.area = (1 + 0.14 * pl.reach) * b.areaMul;
    p.dur = (1 + 0.18 * pl.duration) * b.durMul;
    p.dmgTaken = Math.pow(0.92, pl.thorns);
  }

  /** In-place swap-free compaction helper to avoid per-tick `.filter()` array allocations in hot loops. */
  private compact<T>(arr: T[], keep: (item: T) => boolean, pool?: T[], maxPool = 256) {
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const item = arr[i];
      if (keep(item)) {
        arr[w++] = item;
      } else if (pool && pool.length < maxPool) {
        pool.push(item);
      }
    }
    arr.length = w;
  }

  private pushText(
    x: number,
    y: number,
    vx: number,
    vy: number,
    n: number,
    life: number,
    color: string,
    crit = false,
    shielded = false,
    heal = false,
  ) {
    if (this.texts.length >= 80) return;
    const t = this.textPool.pop();
    if (t) {
      t.x = x; t.y = y; t.vx = vx; t.vy = vy; t.n = n;
      t.life = life; t.maxLife = life; t.color = color;
      t.crit = crit; t.shielded = shielded; t.heal = heal;
      this.texts.push(t);
    } else {
      this.texts.push({ x, y, vx, vy, n, life, maxLife: life, color, crit, shielded, heal });
    }
  }

  private pushSlashArc(x: number, y: number, angle: number, radius: number, color: string, life: number) {
    const sa = this.slashPool.pop();
    if (sa) {
      sa.x = x; sa.y = y; sa.angle = angle; sa.radius = radius; sa.color = color; sa.life = life; sa.maxLife = life;
      this.slashArcs.push(sa);
    } else {
      this.slashArcs.push({ x, y, angle, radius, color, life, maxLife: life });
    }
  }

  private pushBrassCasing(x: number, y: number, h: number, vx: number, vy: number, vh: number, rx: number, ry: number, life: number) {
    if (this.brassCasings.length >= 40) return;
    const bc = this.casingPool.pop();
    if (bc) {
      bc.x = x; bc.y = y; bc.h = h; bc.vx = vx; bc.vy = vy; bc.vh = vh;
      bc.rx = rx; bc.ry = ry; bc.life = life; bc.maxLife = life;
      this.brassCasings.push(bc);
    } else {
      this.brassCasings.push({ x, y, h, vx, vy, vh, rx, ry, life, maxLife: life });
    }
  }

  private update(dt: number) {
    const p = this.p;
    this.time += dt;
    this.hitStopCd = Math.max(0, this.hitStopCd - dt);
    this.healFlash = Math.max(0, this.healFlash - dt);
    this.growthPulse = Math.max(0, this.growthPulse - dt * 1.8);
    this.weaponRecoil = Math.max(0, this.weaponRecoil - dt * 6.5);
    this.recoilKick = Math.max(0, this.recoilKick - dt * 5.2);
    this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
    this.axeSwingT = Math.max(0, this.axeSwingT - dt * 3.1);
    this.orbitHitFlash = Math.max(0, this.orbitHitFlash - dt * 4.5);

    // Pre-fire charge indicators for Bow draw-back and Laser coil charge-up
    const canFire = this.keybinds.autoFire || this.manualFiring;
    if (this.heldWeapon === "bow" && this.wl.bow > 0 && canFire) {
      const rem = this.wt.bow;
      this.bowCharge = rem < 0.28 ? Math.max(0, Math.min(1, 1 - rem / 0.28)) : 0;
    } else {
      this.bowCharge = 0;
    }
    if (this.heldWeapon === "laser" && this.wl.laser > 0 && canFire) {
      const rem = this.wt.laser;
      this.laserCharge = rem < 0.24 ? Math.max(0, Math.min(1, 1 - rem / 0.24)) : 0;
    } else {
      this.laserCharge = 0;
    }

    // Per-minute growth scaling for player & enemies (environment stays fixed at 1.0)
    const min = Math.floor(this.time / 60);
    if (min > this.growthMinute) {
      this.growthMinute = min;
      this.growthPulse = 1.0;
      const pct = Math.round(Math.min(2.6, 1 + this.growthMinute * 0.2) * 100);
      this.announce(`⬆ MINUTE ${min} GROWTH! (${pct}% SCALE)`, "#a7f070");
      sfx("powerup", 1.05);
    }
    const targetScale = Math.min(2.6, 1 + this.growthMinute * 0.2);
    this.entityScale += (targetScale - this.entityScale) * (1 - Math.exp(-dt * 4));
    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = null;
    }
    if (this.bossIntro) {
      this.bossIntro.t -= dt;
      if (this.bossIntro.t <= 0) this.bossIntro = null;
    }
    if (!this.overdrive && this.time >= RUN_LENGTH) {
      if (this.runMode === "daily") return this.end(true);
      if (this.runMode === "endless") {
        this.enterOverdrive();
      } else if (this.cb.onMilestone) {
        this.awaitingOverdrive = true;
        this.acc = 0;
        this.emitHud();
        this.cb.onMilestone();
        return;
      } else {
        return this.end(true);
      }
    }

    let inX = 0, inY = 0;
    const k = this.keys;
    const kb = this.keybinds;
    if (!this.p1Downed) {
      if (k.has(kb.left) || (!this.coop && k.has("arrowleft"))) inX--;
      if (k.has(kb.right) || (!this.coop && k.has("arrowright"))) inX++;
      if (k.has(kb.up) || (!this.coop && k.has("arrowup"))) inY--;
      if (k.has(kb.down) || (!this.coop && k.has("arrowdown"))) inY++;
      if (this.stick) { inX = this.stick.x; inY = this.stick.y; }
    }

    let mx = inX, my = inY;
    if (this.cameraMode === "thirdperson") {
      // Camera-relative movement: W moves forward along cameraYaw, D strafes right
      const fx = Math.sin(this.cameraYaw);
      const fy = Math.cos(this.cameraYaw);
      const rx = -fy;
      const ry = fx;
      const fwd = -inY;
      const strafe = inX;
      mx = fx * fwd + rx * strafe;
      my = fy * fwd + ry * strafe;
    }
    const ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; }
    p.moving = ml > 0.05;
    if (p.moving) {
      const n = Math.hypot(mx, my);
      p.dirX = mx / n; p.dirY = my / n;
      p.walkT += dt * (p.dashT > 0 ? 18 : 9);
      if (p.dashT <= 0) playFootstep(this.biome);
    } else {
      p.walkT = 0;
    }
    if (mx) p.face = Math.sign(mx);
    const sp =
      p.speed *
      (p.dashT > 0 ? 3.5 : 1) *
      (this.shrineActive ? 1.12 : 1) *
      (this.worldBuffT > 0 ? 1.18 : 1) *
      (this.speedPadT > 0 ? 1.55 : 1);
    p.x += mx * sp * dt;
    p.y += my * sp * dt;
    const bound = resolveWorldBoundary(this.biome, p.x, p.y);
    p.x = bound.x;
    p.y = bound.y;
    const baseElev = getTerrainHeight(this.biome, p.x, p.y);
    const targetElev = baseElev + (this.elevatorBoostT > 0 ? 48 : 0);
    this.playerElevation += (targetElev - this.playerElevation) * Math.min(1, dt * 8);

    // Infinite streaming Cyberpunk chunks (no hard boundary or invisible walls!)
    if (this.endlessCyber) {
      this.syncCyberChunks();
      const res = resolveCyberChunkCollision(p.x, p.y, 4.5 * this.entityScale, this.cyberChunks.values());
      p.x = res.x;
      p.y = res.y;
      const inShrine = Math.hypot(p.x, p.y) <= 32;
      this.shrineActive = inShrine;
      if (inShrine) {
        this.shrineHealAcc += dt * 5.5;
        if (this.shrineHealAcc >= 1) {
          const healAmt = Math.floor(this.shrineHealAcc);
          this.shrineHealAcc -= healAmt;
          if (p.hp < p.maxHp) {
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            this.healFlash = 0.25;
          }
        }
        if (Math.random() < 0.2) this.particle(p.x + (Math.random() - 0.5) * 8, p.y + (Math.random() - 0.5) * 8, "#73eff7", 22, 48);
      }
    }

    // Paris (Expedition 33) Seine River water barrier + Notre-Dame Holy Armory Shrine (HP + Fire-Rate buff)
    if (this.parisMap) {
      const res = resolveParisCollision(p.x, p.y, 4.5 * this.entityScale, true);
      p.x = res.x;
      p.y = res.y;
      const sh = this.parisMap.shrine;
      const inShrine = Math.hypot(p.x - sh.x, p.y - sh.y) <= sh.r;
      this.shrineActive = inShrine;
      if (inShrine) {
        this.shrineHealAcc += dt * 6.0;
        if (this.shrineHealAcc >= 1) {
          const healAmt = Math.floor(this.shrineHealAcc);
          this.shrineHealAcc -= healAmt;
          if (p.hp < p.maxHp) {
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            this.healFlash = 0.25;
          }
        }
        if (Math.random() < 0.22) this.particle(p.x + (Math.random() - 0.5) * 8, p.y + (Math.random() - 0.5) * 8, "#ffcd75", 24, 52);
      }
      for (const pr of this.cityProps) {
        if (!pr.dead) pr.flash = Math.max(0, pr.flash - dt);
      }
    }

    // City AABB building collision + playable ring-road boundary + Central Plaza Healing/Buff Shrine
    if (this.cityLayout) {
      const lim = this.cityLayout.halfSize + 12;
      p.x = Math.max(-lim, Math.min(lim, p.x));
      p.y = Math.max(-lim, Math.min(lim, p.y));
      const res = resolveCircleAABB(p.x, p.y, 4.5 * this.entityScale, this.cityLayout.buildings);
      p.x = res.x;
      p.y = res.y;

      const sh = this.cityLayout.shrine;
      const inShrine = Math.hypot(p.x - sh.x, p.y - sh.y) <= sh.r;
      this.shrineActive = inShrine;
      if (inShrine) {
        this.shrineHealAcc += dt * 5.5;
        if (this.shrineHealAcc >= 1) {
          const healAmt = Math.floor(this.shrineHealAcc);
          this.shrineHealAcc -= healAmt;
          if (p.hp < p.maxHp) {
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            this.healFlash = 0.25;
          }
        }
        if (Math.random() < 0.2) this.particle(p.x + (Math.random() - 0.5) * 8, p.y + (Math.random() - 0.5) * 8, "#a7f070", 22, 48);
      }
      for (const pr of this.cityProps) {
        if (!pr.dead) pr.flash = Math.max(0, pr.flash - dt);
      }
    }

    if (p.dashT > 0) {
      p.ghostCd -= dt;
      if (p.ghostCd <= 0) {
        p.ghostCd = 0.035;
        this.ghosts.push({ x: p.x, y: p.y, face: p.face, dirX: p.dirX, dirY: p.dirY, life: 0.16 });
      }
    }
    p.dashT -= dt; p.dashCd -= dt; p.iframe -= dt;
    p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
    this.shake = Math.max(0, this.shake - dt * 22);

    this.syncBraziers(dt);
    this.updateWorldSystems(dt);
    this.updateCoopPlayer2(dt);
    this.updateMapHazards(dt);
    this.spawn(dt);
    this.rebuildGrid();
    this.updateEnemies(dt);
    this.updateCrystals(dt);
    this.updateTelegraphs(dt);
    this.updateWeapons(dt);
    this.updateShots(dt);
    this.updatePickups(dt);
    this.updateFx(dt);
    this.compact(this.enemies, (e) => !e.dead);
    this.compact(this.crystals, (c) => !c.dead);
  }

  // ---------- infinite 3x3 Cyberpunk chunk streaming ----------
  private syncCyberChunks() {
    const pcx = Math.floor(this.p.x / CYBER_CHUNK_SIZE);
    const pcy = Math.floor(this.p.y / CYBER_CHUNK_SIZE);
    if (pcx === this.cyberCenterX && pcy === this.cyberCenterY) return;
    this.cyberCenterX = pcx;
    this.cyberCenterY = pcy;

    const keep = new Set<string>();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const cx = pcx + dx;
        const cy = pcy + dy;
        const key = cyberChunkKey(cx, cy);
        keep.add(key);
        if (!this.cyberChunks.has(key)) {
          this.cyberChunks.set(key, generateCyberChunk(this.worldSeed, cx, cy));
        }
      }
    }
    for (const key of Array.from(this.cyberChunks.keys())) {
      if (!keep.has(key)) this.cyberChunks.delete(key);
    }
    this.cyberChunkVersion++;
  }

  // ---------- destructible world braziers ----------
  private syncBraziers(dt: number) {
    if (this.cityLayout || this.parisMap) return;
    const gx0 = Math.floor((this.p.x - 240) / 32), gx1 = Math.floor((this.p.x + 240) / 32);
    const gy0 = Math.floor((this.p.y - 160) / 32), gy1 = Math.floor((this.p.y + 160) / 32);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gy = gy0; gy <= gy1; gy++) {
        if (Math.abs(gx) <= 1 && Math.abs(gy) <= 1) continue;
        const h = cellHash(this.worldSeed, gx, gy);
        if (((h >>> 24) & 31) !== 31) continue;
        const bk = this.key(gx, gy);
        if (this.brokenBraziers.has(bk) || this.braziers.has(bk)) continue;
        const ox = 8 + ((h >>> 8) % 16), oy = 8 + ((h >>> 14) % 16);
        const bx = gx * 32 + ox, by = gy * 32 + oy;
        if (this.endlessCyber && isPointBlockedInCyberChunks(bx, by, 7, this.cyberChunks.values())) continue;
        this.braziers.set(bk, { key: bk, x: bx, y: by, hp: 10, flash: 0 });
      }
    }
    for (const [bk, br] of this.braziers) {
      br.flash = Math.max(0, br.flash - dt);
      if (Math.hypot(br.x - this.p.x, br.y - this.p.y) > 360) this.braziers.delete(bk);
    }
  }

  private hitBraziers(x: number, y: number, r: number, dmg: number): boolean {
    let hitAny = this.hitCrystals(x, y, r, dmg);
    if (this.cityLayout || this.parisMap) {
      for (const pr of this.cityProps) {
        if (pr.dead) continue;
        if ((pr.x - x) ** 2 + (pr.y - y) ** 2 <= (r + 7.5) ** 2) {
          hitAny = true;
          pr.hp -= dmg;
          pr.flash = 0.1;
          sfx("hit", 1.25);
          if (pr.hp <= 0) {
            pr.dead = true;
            this.poofs.push({ x: pr.x, y: pr.y, t: 0, dur: 0.26, scale: 1.35 });
            const debrisCol =
              this.parisMap
                ? "#ffcd75"
                : this.cityLayout?.city === "tokyo"
                  ? "#73eff7"
                  : "#ef9a49";
            for (let i = 0; i < 12; i++) this.particle(pr.x, pr.y, i % 2 ? debrisCol : "#f4f4f4", 75, 70);
            // Bonus XP gems + coins or magnet pull on breaking city props
            for (let g = 0; g < 3; g++) {
              this.gems.push({ x: pr.x + (Math.random() - 0.5) * 10, y: pr.y + (Math.random() - 0.5) * 10, v: 3 });
            }
            const roll = this.rng();
            if (roll < 0.35) this.drops.push({ kind: "coin", x: pr.x, y: pr.y, v: 5 });
            else if (roll < 0.55) this.drops.push({ kind: "pouch", x: pr.x, y: pr.y, v: 12 });
            else if (roll < 0.72) this.drops.push({ kind: "vacuum", x: pr.x, y: pr.y, v: 1 });
            else this.drops.push({ kind: "meat", x: pr.x, y: pr.y, v: 25 });
            sfx("boom", 1.1);
          }
        }
      }
    }
    for (const inter of this.interactables) {
      if (inter.triggered) continue;
      if ((inter.x - x) ** 2 + (inter.y - y) ** 2 <= (r + 9) ** 2) {
        hitAny = true;
        inter.hp -= dmg;
        inter.flash = 0.1;
        sfxAt("hit", inter.x - this.p.x, inter.y - this.p.y, 1.15);
        if (inter.hp <= 0) {
          inter.triggered = true;
          this.poofs.push({ x: inter.x, y: inter.y, t: 0, dur: 0.28, scale: 1.5 });
          if (inter.kind === "barrel") {
            // Explosive barrel / cyber-car: AoE blast + pooled fire shards!
            this.rings.push({ x: inter.x, y: inter.y, r: 4, max: 52, dmg: 45, color: "#ef7d57", hit: new Set() });
            for (let i = 0; i < 16; i++) this.particle(inter.x, inter.y, i % 2 ? "#ef7d57" : "#ffcd75", 95, 85);
            this.shake = Math.max(this.shake, 4.5);
            sfxAt("boom", inter.x - this.p.x, inter.y - this.p.y, 0.9);
          } else if (inter.kind === "vending") {
            // Neo-Tokyo health vending machine: drops healing meat + bonus coins
            this.drops.push({ kind: "meat", x: inter.x, y: inter.y, v: 30 });
            this.drops.push({ kind: "coin", x: inter.x + 6, y: inter.y, v: 6 });
            for (let i = 0; i < 10; i++) this.particle(inter.x, inter.y, "#73eff7", 70, 60);
            sfxAt("powerup", inter.x - this.p.x, inter.y - this.p.y, 1.15);
          } else if (inter.kind === "switch") {
            // Interactive switch: unlocks bonus gold burst & temporary haste buff
            this.gold += Math.round(15 * this.p.goldMul);
            this.worldBuffT = Math.max(this.worldBuffT, 8);
            this.announce("VAULT SWITCH ACTIVATED! +15G", "#73eff7");
            for (let i = 0; i < 12; i++) this.particle(inter.x, inter.y, "#73eff7", 80, 65);
            sfx("powerup", 1.25);
          } else if (inter.kind === "gargoyle") {
            // Gotham Cathedral awakening gargoyle event enemy!
            this.addEnemy("knight", inter.x, inter.y);
            this.announce("GARGOYLE STATUE AWAKENS!", "#ef9a49");
            for (let i = 0; i < 12; i++) this.particle(inter.x, inter.y, "#ef9a49", 80, 70);
            sfx("boom", 1.05);
          } else {
            // Lootable crate
            this.drops.push({ kind: "pouch", x: inter.x, y: inter.y, v: 10 });
            for (let g = 0; g < 3; g++) this.gems.push({ x: inter.x + (g - 1) * 6, y: inter.y, v: 4 });
            for (let i = 0; i < 10; i++) this.particle(inter.x, inter.y, "#ffcd75", 70, 60);
            sfxAt("coin", inter.x - this.p.x, inter.y - this.p.y, 1.05);
          }
        }
      }
    }
    for (const [bk, br] of this.braziers) {
      if ((br.x - x) ** 2 + (br.y - y) ** 2 <= (r + 5) ** 2) {
        hitAny = true;
        br.hp -= dmg;
        br.flash = 0.1;
        sfx("hit", 1.3);
        if (br.hp <= 0) {
          this.braziers.delete(bk);
          this.brokenBraziers.add(bk);
          this.poofs.push({ x: br.x, y: br.y, t: 0, dur: 0.24, scale: 1 });
          for (let i = 0; i < 10; i++) this.particle(br.x, br.y, i % 2 ? "#ef7d57" : "#ffcd75", 65);
          this.spawnBrazierDrop(br.x, br.y);
        }
      }
    }
    return hitAny;
  }

  private hitCrystals(x: number, y: number, r: number, dmg: number): boolean {
    let hitAny = false;
    for (const c of this.crystals) {
      if (c.dead) continue;
      if ((c.x - x) ** 2 + (c.y - y) ** 2 <= (r + 7) ** 2) {
        hitAny = true;
        c.hp -= Math.max(1, Math.round(dmg * this.p.might));
        c.flash = 0.1;
        sfx("hit", 1.6);
        if (c.hp <= 0) {
          c.dead = true;
          this.poofs.push({ x: c.x, y: c.y, t: 0, dur: 0.26, scale: 1.5 });
          for (let i = 0; i < 12; i++) this.particle(c.x, c.y, i % 2 ? "#73eff7" : "#f4f4f4", 85);
          if (this.bossCrystalCount(c.bossId) === 0) {
            this.hitStop = Math.max(this.hitStop, 0.06);
            this.shake = Math.max(this.shake, 6);
            this.flashScreen("#73eff7", 0.26);
            this.announce("SHIELD SHATTERED!", "#73eff7");
            sfx("powerup", 1.3);
          }
        }
      }
    }
    return hitAny;
  }

  private spawnShieldCrystals(boss: Enemy, count: number, hpBase: number) {
    const hp = Math.round(hpBase * (1 + this.time / 150) * this.m.enemyHp);
    const dist = boss.kind === "bossGolem" ? 34 : 30;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      this.crystals.push({
        id: this.nextCrystalId++,
        bossId: boss.id,
        angle,
        dist,
        x: boss.x + Math.cos(angle) * dist,
        y: boss.y + Math.sin(angle) * dist,
        hp,
        maxHp: hp,
        flash: 0,
        orbitCd: 0,
        dead: false,
      });
    }
  }

  private updateCrystals(dt: number) {
    for (const c of this.crystals) {
      if (c.dead) continue;
      const boss = this.enemies.find((e) => e.id === c.bossId && !e.dead);
      if (!boss) { c.dead = true; continue; }
      c.flash = Math.max(0, c.flash - dt);
      c.angle += dt * 1.9;
      c.x = boss.x + Math.cos(c.angle) * c.dist;
      c.y = boss.y + Math.sin(c.angle) * c.dist;
    }
  }

  private updateTelegraphs(dt: number) {
    const p = this.p;
    for (const tg of this.telegraphs) {
      tg.delay -= dt;
      if (tg.delay > 0) continue;
      if (tg.kind === "ring") {
        this.rings.push({ x: tg.x, y: tg.y, r: 4, max: tg.r, dmg: 0, color: tg.color, hit: new Set() });
        for (let i = 0; i < 14; i++) this.particle(tg.x, tg.y, tg.color, 90);
        this.shake = Math.max(this.shake, 4.5);
        sfx("boom", 0.9);
        if (Math.hypot(p.x - tg.x, p.y - tg.y) < tg.r + 3) this.hurt(tg.dmg);
      } else if (tg.kind === "summon") {
        this.poofs.push({ x: tg.x, y: tg.y, t: 0, dur: 0.25, scale: 1.5 });
        for (let i = 0; i < 10; i++) this.particle(tg.x, tg.y, tg.color, 65);
        if (this.enemies.length < MAX_ENEMIES) this.addEnemy(tg.summonKind ?? "wraith", tg.x, tg.y);
        sfx("powerup", 0.75);
      } else if (tg.kind === "lane" && tg.burstBeam) {
        this.bossBeams.push({
          x: tg.x, y: tg.y, angle: tg.angle, length: tg.length, width: tg.width,
          color: tg.color, life: 0.32, maxLife: 0.32,
        });
        this.shake = Math.max(this.shake, 5.5);
        sfx("boom", 0.8);
        // Point-to-segment distance check for player inside laser lane
        const dx = Math.cos(tg.angle), dy = Math.sin(tg.angle);
        const relX = p.x - tg.x, relY = p.y - tg.y;
        const proj = relX * dx + relY * dy;
        if (proj >= 0 && proj <= tg.length) {
          const perp = Math.abs(relX * -dy + relY * dx);
          if (perp <= tg.width * 0.5 + 3) this.hurt(tg.dmg);
        }
      }
    }
    this.telegraphs = this.telegraphs.filter((tg) => tg.delay > 0);
  }

  private spawnBrazierDrop(x: number, y: number) {
    const roll = this.rng();
    if (roll < 0.34) this.drops.push({ kind: "meat", x, y, v: 30 });
    else if (roll < 0.52) this.drops.push({ kind: "pouch", x, y, v: 10 });
    else if (roll < 0.78) this.drops.push({ kind: "coin", x, y, v: 3 });
    else if (roll < 0.91) this.drops.push({ kind: "vacuum", x, y, v: 1 });
    else this.drops.push({ kind: "bomb", x, y, v: 1 });
  }

  // ---------- global world systems (climate, districts, POIs, lore, ambient life, fog of war) ----------
  private updateWorldSystems(dt: number) {
    const p = this.p;
    this.districtBannerT = Math.max(0, this.districtBannerT - dt);
    this.worldBuffT = Math.max(0, this.worldBuffT - dt);
    this.speedPadT = Math.max(0, this.speedPadT - dt);
    this.elevatorBoostT = Math.max(0, this.elevatorBoostT - dt);

    // Speed pads: stepping onto a chevron boost pad grants 2.5s +55% speed boost
    for (const pad of this.speedPads) {
      if ((p.x - pad.x) ** 2 + (p.y - pad.y) ** 2 <= 18 * 18) {
        if (this.speedPadT < 1.8) {
          sfx("dash", 1.25);
          for (let i = 0; i < 6; i++) this.particle(pad.x, pad.y, "#73eff7", 60, 45);
        }
        this.speedPadT = 2.5;
      }
    }

    // 1. Day/Night cycle & Dynamic Weather + Storm Thunder
    this.dayNight = getDayNightState(this.time, this.biome);
    this.weather = getWeatherState(this.biome, this.worldSeed, this.time);
    if (this.weather.kind === "storm" && this.weather.lightningFlash > 0.7 && this.weather.strikeIndex !== this.lastThunderStrike) {
      this.lastThunderStrike = this.weather.strikeIndex;
      playThunder();
    }

    // 2. Fog of War cells around player (120px grid)
    const fx = Math.floor(p.x / 120);
    const fy = Math.floor(p.y / 120);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        this.fogCells.add(`${fx + dx},${fy + dy}`);
      }
    }

    // 3. Active District detection, music layer shift, discovery & district mini-boss event
    const dist = getDistrictAt(this.biome, this.worldSeed, p.x, p.y);
    if (dist.id !== this.activeDistrict.id) {
      this.activeDistrict = dist;
      this.districtBannerT = 3.4;
      setDistrictMusicLayer(dist.musicLayer);
      const isNew = !this.discoveredDistricts.has(dist.id);
      this.discoveredDistricts.add(dist.id);
      if (isNew) {
        this.gold += Math.round(10 * this.p.goldMul);
        sfx("powerup", 1.1);
      }
      // Mission checkpoint at district border (on Easy/Normal non-Flawless runs)
      if (this.mission && !this.mission.flawless && this.difficulty !== "hard") {
        this.mission.checkpointX = p.x;
        this.mission.checkpointY = p.y;
        this.mission.checkpointName = dist.name;
      }
      // 1 district-specific mini-boss / elite event per map when entering a non-starting district!
      if (!this.districtMiniBossSpawned && this.discoveredDistricts.size >= 2) {
        this.districtMiniBossSpawned = true;
        const a = this.rng() * Math.PI * 2;
        const ex = p.x + Math.cos(a) * 110;
        const ey = p.y + Math.sin(a) * 110;
        this.addEnemy("knight", ex, ey);
        const elite = this.enemies[this.enemies.length - 1];
        if (elite) {
          elite.hp *= 3.2;
          elite.maxHp = elite.hp;
          elite.r *= 1.45;
        }
        this.announce(`DISTRICT ELITE: ${dist.miniBossName}!`, dist.accent);
        this.telegraphs.push({
          kind: "ring", x: ex, y: ey, angle: 0, length: 0, width: 0, r: 34,
          delay: 0.7, maxDelay: 0.7, color: dist.accent, dmg: 14,
        });
        sfx("boom", 0.85);
      }
    }

    // 4. Points of Interest (22 per map: gold, heal, buff, weapon boost, secret vaults, Eiffel Elevator Surge)
    for (const po of this.pois) {
      if (this.discoveredPois.has(po.id)) continue;
      if ((p.x - po.x) ** 2 + (p.y - po.y) ** 2 <= (po.radius + 10) ** 2) {
        this.discoveredPois.add(po.id);
        sfx("powerup", 1.25);
        if (this.mission && this.mission.def.variant === "timed") {
          this.mission.timeLeft += 12;
          this.announce("+12s TIME BONUS!", "#73eff7");
        }
        for (let i = 0; i < 16; i++) this.particle(po.x, po.y, po.secret ? "#ff4fd8" : "#ffcd75", 85, 70);
        if (po.kind === "elevator") {
          // Paris Eiffel Tower Elevator Surge: elevate to observation deck + shockwave + buff!
          this.elevatorBoostT = 7.0;
          this.worldBuffT = Math.max(this.worldBuffT, 12.0);
          this.rings.push({ x: po.x, y: po.y, r: 6, max: 110, dmg: 55, color: "#ffcd75", hit: new Set() });
          this.announce("EIFFEL ELEVATOR SURGE! +HASTE & SHOCKWAVE!", "#ffcd75");
        } else if (po.kind === "gold" || po.kind === "secret") {
          const amt = Math.round((po.secret ? 35 : 18) * this.p.goldMul);
          this.gold += amt;
          this.announce(`${po.secret ? "SECRET FOUND: " : ""}${po.name} (+◈${amt})`, po.secret ? "#ff4fd8" : "#ffcd75");
        } else if (po.kind === "heal") {
          p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.4));
          this.healFlash = 0.45;
          this.announce(`${po.name}: +40% HP RESTORED!`, "#a7f070");
        } else if (po.kind === "weapon") {
          const owned = WEAPON_IDS.filter((id) => this.wl[id] > 0 && this.wl[id] < 8);
          if (owned.length > 0) {
            const pick = owned[Math.floor(this.rng() * owned.length)];
            this.wl[pick]++;
            this.announce(`${po.name}: ${WEAPONS[pick].name} LV${this.wl[pick]}!`, "#73eff7");
          } else {
            this.gold += 25;
            this.announce(`${po.name}: +◈25 GOLD!`, "#ffcd75");
          }
        } else {
          this.worldBuffT = Math.max(this.worldBuffT, 14.0);
          this.announce(`${po.name}: OVERCHARGE HASTE (+18% SPD)!`, "#73eff7");
        }
      }
    }

    // 5. Collectible Lore Tablets / Terminals (16 per map)
    for (const lr of this.loreTablets) {
      if (this.collectedLore.has(lr.id)) continue;
      if ((p.x - lr.x) ** 2 + (p.y - lr.y) ** 2 <= 22 * 22) {
        this.collectedLore.add(lr.id);
        this.gold += Math.round(8 * this.p.goldMul);
        this.announce(`LORE FOUND: ${lr.title} (${this.collectedLore.size}/${this.loreTablets.length})`, "#73eff7");
        for (let i = 0; i < 12; i++) this.particle(lr.x, lr.y, "#73eff7", 65, 55);
        sfx("coin", 1.35);
      }
    }

    // 6. Interactable flash decay
    for (const inter of this.interactables) {
      if (!inter.triggered && inter.flash > 0) inter.flash = Math.max(0, inter.flash - dt);
    }

    // 8. Active Mission state machine (Reach B, Timed Dash, Escort, Gauntlet, Boss Gate)
    if (this.mission && this.mission.status === "active") {
      const ms = this.mission;
      if (ms.def.variant === "gauntlet" && this.hazardTimer > 18) this.hazardTimer = 18;
      if (ms.def.variant === "escort") {
        // Enemies near escort courier deal chip damage
        this.near(ms.escortX, ms.escortY, 14, (e) => {
          if (!e.dead) ms.escortHp = Math.max(0, ms.escortHp - 14 * dt);
        });
      }
      if (ms.gateBossSpawned && this.missionGateBossId !== null) {
        const alive = this.enemies.some((e) => e.id === this.missionGateBossId && !e.dead);
        if (!alive) ms.gateBossDefeated = true;
      }
      const stepRes = stepMissionRuntime(ms, dt, p.x, p.y);
      if (stepRes.spawnGateBoss) {
        const bx = ms.def.goalX + 24;
        const by = ms.def.goalY;
        const bossKind = MAP_SIGNATURE_BOSS[this.biome];
        this.addEnemy(bossKind, bx, by);
        const gb = this.enemies[this.enemies.length - 1];
        if (gb) {
          gb.hp = Math.round(gb.hp * 0.65);
          gb.maxHp = gb.hp;
          this.missionGateBossId = gb.id;
        }
        this.announce(`GATEKEEPER: ${ms.def.gateBossName ?? "BOSS"}! DEFEAT TO EXTRACT!`, "#ef7d57");
        sfx("boom", 0.8);
      }
      if (stepRes.won) {
        const bonus = Math.round(ms.def.rewardGold * (ms.flawless ? 1.5 : 1));
        this.gold += bonus;
        this.announce(`MISSION COMPLETE! +◈${bonus}`, "#a7f070");
        sfx("powerup", 1.3);
        this.end(true);
        return;
      }
      if (stepRes.failed) {
        this.end(false);
        return;
      }
    }

    // 7. Ambient Life (instanced crowds, drones, birds/pigeons, boats, fireflies, wildlife) reacting to player & combat
    const combatLoud = this.muzzleFlash > 0 || this.shake > 1.2;
    for (const a of this.ambientLife) {
      a.phase += dt * 3.2;
      a.fleeT = Math.max(0, a.fleeT - dt);
      const dx = a.x - p.x;
      const dy = a.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const scareR = combatLoud ? 95 : 46;
      if (d < scareR) {
        a.fleeT = 1.4;
        const fleeSpd = 68;
        a.vx = (dx / d) * fleeSpd;
        a.vy = (dy / d) * fleeSpd;
      } else if (a.fleeT <= 0) {
        // Gentle wandering or Seine boat drift
        if (this.biome === "paris" && a.kind === 0) {
          a.vx = 24;
          a.vy = Math.sin(a.phase) * 3;
          a.y += (0 - a.y) * Math.min(1, dt * 0.5);
        } else {
          a.vx += Math.cos(a.phase) * 14 * dt;
          a.vy += Math.sin(a.phase * 0.8) * 14 * dt;
          const spd = Math.hypot(a.vx, a.vy);
          if (spd > 24) { a.vx = (a.vx / spd) * 24; a.vy = (a.vy / spd) * 24; }
        }
      }
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      // Wrap ambient entities around player so life is always dense near the camera at zero alloc cost
      if (d > 260) {
        const ang = Math.atan2(dy, dx) + Math.PI + (this.rng() - 0.5) * 0.8;
        a.x = p.x + Math.cos(ang) * 215;
        a.y = p.y + Math.sin(ang) * 215;
        a.fleeT = 0;
      }
    }
  }

  // ---------- local 2-player co-op (shared XP + revive circle) ----------
  private updateCoopPlayer2(dt: number) {
    const p2 = this.p2;
    if (!this.coop || !p2) return;
    p2.maxHp = this.p.maxHp;
    p2.iframe = Math.max(0, p2.iframe - dt);

    // Revive circle logic
    const reviveR = 24 * this.entityScale;
    const distP1P2 = Math.hypot(this.p.x - p2.x, this.p.y - p2.y);
    if (this.p1Downed && !p2.downed) {
      if (distP1P2 <= reviveR) {
        this.p1ReviveProgress += dt / 2.4;
        if (this.p1ReviveProgress >= 1) {
          this.p1Downed = false;
          this.p1ReviveProgress = 0;
          this.p.hp = Math.round(this.p.maxHp * 0.55);
          this.p.iframe = 2.0;
          this.rings.push({ x: this.p.x, y: this.p.y, r: 4, max: 60, dmg: 35, color: "#a7f070", hit: new Set() });
          this.announce("P1 REVIVED!", "#a7f070");
          sfx("powerup", 1.2);
        }
      } else {
        this.p1ReviveProgress = Math.max(0, this.p1ReviveProgress - dt * 0.25);
      }
    }
    if (p2.downed && !this.p1Downed) {
      if (distP1P2 <= reviveR) {
        p2.reviveProgress += dt / 2.4;
        if (p2.reviveProgress >= 1) {
          p2.downed = false;
          p2.reviveProgress = 0;
          p2.hp = Math.round(p2.maxHp * 0.55);
          p2.iframe = 2.0;
          this.rings.push({ x: p2.x, y: p2.y, r: 4, max: 60, dmg: 35, color: "#a7f070", hit: new Set() });
          this.announce("P2 REVIVED!", "#a7f070");
          sfx("powerup", 1.2);
        }
      } else {
        p2.reviveProgress = Math.max(0, p2.reviveProgress - dt * 0.25);
      }
    }
    if (p2.downed) {
      p2.moving = false;
      return;
    }

    let mx = 0, my = 0;
    if (this.keys.has("arrowleft")) mx--;
    if (this.keys.has("arrowright")) mx++;
    if (this.keys.has("arrowup")) my--;
    if (this.keys.has("arrowdown")) my++;
    if (this.p2Stick) { mx = this.p2Stick.x; my = this.p2Stick.y; }
    const ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; }
    p2.moving = ml > 0.05;
    if (p2.moving) {
      p2.dirX = mx / (ml || 1);
      p2.dirY = my / (ml || 1);
      p2.walkT += dt * 9;
    } else {
      p2.walkT = 0;
    }
    p2.x += mx * this.p.speed * dt;
    p2.y += my * this.p.speed * dt;

    // Keep P2 within tether distance of P1 so both stay on the shared screen
    const maxSep = 120;
    const sdx = p2.x - this.p.x, sdy = p2.y - this.p.y;
    const sep = Math.hypot(sdx, sdy);
    if (sep > maxSep) {
      p2.x = this.p.x + (sdx / sep) * maxSep;
      p2.y = this.p.y + (sdy / sep) * maxSep;
    }

    // World collision for P2
    if (this.endlessCyber) {
      const res = resolveCyberChunkCollision(p2.x, p2.y, 4.5 * this.entityScale, this.cyberChunks.values());
      p2.x = res.x; p2.y = res.y;
    } else if (this.parisMap) {
      const res = resolveParisCollision(p2.x, p2.y, 4.5 * this.entityScale, true);
      p2.x = res.x; p2.y = res.y;
    } else if (this.cityLayout) {
      const lim = this.cityLayout.halfSize + 12;
      p2.x = Math.max(-lim, Math.min(lim, p2.x));
      p2.y = Math.max(-lim, Math.min(lim, p2.y));
      const res = resolveCircleAABB(p2.x, p2.y, 4.5 * this.entityScale, this.cityLayout.buildings);
      p2.x = res.x; p2.y = res.y;
    }

    p2.hp = Math.min(p2.maxHp, p2.hp + this.p.regen * dt);

    // P2 shares XP gem collection with P1
    for (const g of this.gems) {
      if (Math.hypot(p2.x - g.x, p2.y - g.y) < this.p.magnet * 0.9) g.vacuum = true;
    }

    // P2 auto-fires Twin Plasma Bolts at nearest enemy
    p2.fireCd -= dt;
    if (p2.fireCd <= 0) {
      const t = this.nearest(p2.x, p2.y, 200);
      if (t) {
        const a = Math.atan2(t.y - p2.y, t.x - p2.x);
        const dmg = Math.round((12 + this.level * 1.8) * this.p.might);
        for (const off of [-0.08, 0.08]) {
          this.shots.push({
            x: p2.x, y: p2.y,
            vx: Math.cos(a + off) * 260, vy: Math.sin(a + off) * 260,
            dmg, pierce: 2, life: 0.9, maxLife: 0.9, r: 2.2 * this.p.area,
            color: "#ff4fd8", homing: false, aoe: 0, hit: new Set(),
          });
        }
        sfxAt("shoot", p2.x - this.p.x, p2.y - this.p.y, 1.18);
        p2.fireCd = 0.42 * this.p.cd;
      } else {
        p2.fireCd = 0.15;
      }
    }

    // P2 enemy contact damage
    if (p2.iframe <= 0) {
      this.near(p2.x, p2.y, 6 * this.entityScale, (e) => {
        if (p2.iframe > 0 || p2.downed) return;
        p2.hp -= Math.max(1, Math.round(KINDS[e.kind].dmg * this.p.dmgTaken));
        p2.iframe = 0.65;
        sfxAt("hurt", p2.x - this.p.x, p2.y - this.p.y, 1.15);
        if (p2.hp <= 0) {
          p2.hp = 0;
          p2.downed = true;
          p2.reviveProgress = 0;
          if (this.p1Downed) {
            this.end(false);
          } else {
            this.announce("P2 DOWN! P1 STAND NEAR TO REVIVE!", "#ff4fd8");
          }
        }
      });
    }
  }

  // ---------- telegraphed map hazards & timed events ----------
  private updateMapHazards(dt: number) {
    this.hazardTimer -= dt;
    if (this.hazardTimer > 0) return;
    this.hazardTimer = 44;
    const p = this.p;
    if (this.biome === "tokyo") {
      // Neo-Tokyo: Power Surge / Hover-Traffic sweep lane across the avenue
      const angle = this.rng() < 0.5 ? 0 : Math.PI * 0.5;
      this.telegraphs.push({
        kind: "lane",
        x: p.x - Math.cos(angle) * 110,
        y: p.y - Math.sin(angle) * 110,
        angle,
        length: 220,
        width: 22,
        r: 0,
        delay: 1.35,
        maxDelay: 1.35,
        color: "#ff4fd8",
        dmg: 18,
        burstBeam: true,
      });
      this.announce("⚡ NEO-TOKYO POWER SURGE!", "#ff4fd8");
    } else if (this.biome === "paris") {
      // Lumière / Paris: Seine Fog Wave + gilded drop reward
      this.telegraphs.push({
        kind: "ring",
        x: p.x + (this.rng() - 0.5) * 40,
        y: p.y + (this.rng() - 0.5) * 40,
        angle: 0,
        length: 0,
        width: 0,
        r: 42,
        delay: 1.4,
        maxDelay: 1.4,
        color: "#ffcd75",
        dmg: 16,
      });
      this.drops.push({ kind: "pouch", x: p.x + 28, y: p.y, v: 15 });
      this.announce("✦ SEINE GOLDEN FOG SURGE!", "#ffcd75");
    } else if (this.biome === "gotham") {
      // New York / Gotham: Searchlight stun ring / taxi blast
      this.telegraphs.push({
        kind: "ring",
        x: p.x,
        y: p.y,
        angle: 0,
        length: 0,
        width: 0,
        r: 36,
        delay: 1.3,
        maxDelay: 1.3,
        color: "#ef9a49",
        dmg: 18,
      });
      this.announce("⚠ GOTHAM SEARCHLIGHT LOCK!", "#ef9a49");
    } else if (this.biome === "ember") {
      this.telegraphs.push({
        kind: "ring", x: p.x, y: p.y, angle: 0, length: 0, width: 0, r: 38,
        delay: 1.3, maxDelay: 1.3, color: "#ef7d57", dmg: 20,
      });
      this.announce("🌋 MAGMA FISSURE ERUPTION!", "#ef7d57");
    } else if (this.biome === "crypt") {
      this.telegraphs.push({
        kind: "ring", x: p.x, y: p.y, angle: 0, length: 0, width: 0, r: 40,
        delay: 1.35, maxDelay: 1.35, color: "#73eff7", dmg: 16,
      });
      this.announce("❄ BLIZZARD SNAP!", "#73eff7");
    } else {
      this.telegraphs.push({
        kind: "ring", x: p.x + 18, y: p.y, angle: 0, length: 0, width: 0, r: 34,
        delay: 1.3, maxDelay: 1.3, color: "#a7f070", dmg: 14,
      });
      for (let i = 0; i < 4; i++) this.gems.push({ x: p.x + (i - 1.5) * 10, y: p.y + 18, v: 4 });
      this.announce("🌿 SPORE BLOOM!", "#a7f070");
    }
  }

  // ---------- spawning ----------
  private spawn(dt: number) {
    const t = this.time;
    const overMin = this.overdrive ? Math.max(0, (t - RUN_LENGTH) / 60) : 0;
    if (this.bossesSpawned < 4 && t >= (this.bossesSpawned + 1) * 120) {
      const bossKind =
        this.bossesSpawned === 0
          ? MAP_SIGNATURE_BOSS[this.biome]
          : BOSS_ORDER[this.bossesSpawned % BOSS_ORDER.length];
      this.bossesSpawned++;
      this.addEnemy(bossKind);
      this.announce(`⚠ ${KINDS[bossKind].bossName} APPROACHES!`, "#ef7d57");
      this.shake = Math.max(this.shake, 6);
      sfx("boss");
    } else if (this.overdrive && t >= this.nextOverdriveBoss) {
      this.nextOverdriveBoss += 90;
      const count = overMin >= 3 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        this.addEnemy(BOSS_ORDER[(this.bossesSpawned + i) % BOSS_ORDER.length]);
      }
      this.bossesSpawned += count;
      this.announce(count > 1 ? "⚠ TWIN OVERDRIVE BOSSES!" : "⚠ OVERDRIVE BOSS!", "#ef7d57");
      this.shake = Math.max(this.shake, 7);
      sfx("boss", 1.1);
    }
    const maxRate = this.overdrive ? Math.min(28, 15 + overMin * 2.4) : 15;
    this.spawnAcc += dt * Math.min(maxRate, 1.2 + t / 24) * this.m.spawn;
    // Map-flavored enemy rosters
    const pool: Kind[] =
      this.biome === "tokyo"
        ? ["flanker", "slime"]
        : this.biome === "paris"
          ? ["slime", "wraith"]
          : this.biome === "gotham"
            ? ["bat", "slime"]
            : ["slime", "slime"];
    if (t > 12) pool.push("flanker", "flanker");
    if (t > 32) pool.push("bat", "bat");
    if (t > 65) pool.push("wraith");
    if (t > 90) pool.push("beetle");
    if (t > 120) pool.push("bomber");
    if (t > 150) pool.push("eye");
    if (t > 180) pool.push("shaman");
    if (t > 210) pool.push("tank");
    if (t > 255) pool.push("knight", "knight");
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      if (this.enemies.length < MAX_ENEMIES) this.addEnemy(pool[Math.floor(this.rng() * pool.length)]);
    }
  }

  private addEnemy(kind: Kind, x?: number, y?: number): Enemy {
    const a = this.rng() * Math.PI * 2;
    const k = KINDS[kind];
    const overMin = this.overdrive ? Math.max(0, (this.time - RUN_LENGTH) / 60) : 0;
    const hp = k.hp * (1 + this.time / 90) * (1 + overMin * 0.55) * this.m.enemyHp;
    let ex = x ?? this.p.x + Math.cos(a) * 200;
    let ey = y ?? this.p.y + Math.sin(a) * 200;
    if (this.endlessCyber) {
      const open = findOpenCyberSpot(ex, ey, k.r + 5, this.cyberChunks.values());
      ex = open.x;
      ey = open.y;
    } else if (this.parisMap) {
      const open = findValidParisSpawn(ex, ey, k.r + 5);
      ex = open.x;
      ey = open.y;
    } else if (this.cityLayout) {
      const lim = this.cityLayout.halfSize - 8;
      ex = Math.max(-lim, Math.min(lim, ex));
      ey = Math.max(-lim, Math.min(lim, ey));
      const open = findOpenStreetSpot(ex, ey, k.r + 5, this.cityLayout.buildings);
      ex = open.x;
      ey = open.y;
    }
    const enemy: Enemy = {
      id: this.nextEnemyId++,
      kind, x: ex, y: ey,
      hp, maxHp: hp, r: k.r, flash: 0, stagger: 0, t: 1.2 + this.rng() * 1.4, state: 0, dx: 0, dy: 0, kx: 0, ky: 0,
      orbitCd: 0, chill: 0, phase: this.rng() * 10, age: 0, dead: false,
    };
    this.enemies.push(enemy);
    if (k.isBoss) {
      this.bossIntro = { x: enemy.x, y: enemy.y, t: 1.35, dur: 1.35 };
      if (kind === "bossLich") this.spawnShieldCrystals(enemy, 3, 65);
      else if (kind === "bossGolem" || kind === "bossCyber") this.spawnShieldCrystals(enemy, 2, 95);
      else if (kind === "bossPhantom") this.spawnShieldCrystals(enemy, 3, 80);
    }
    return enemy;
  }

  // ---------- spatial grid ----------
  private key = (cx: number, cy: number) => (cx + 32768) * 65536 + (cy + 32768);
  private rebuildGrid() {
    this.grid.clear();
    for (const e of this.enemies) {
      const k = this.key(Math.floor(e.x / CELL), Math.floor(e.y / CELL));
      const cell = this.grid.get(k);
      if (cell) cell.push(e); else this.grid.set(k, [e]);
    }
  }
  private near(x: number, y: number, r: number, fn: (e: Enemy) => void) {
    const es = this.entityScale;
    const reach = r + 16 * es;
    for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++)
      for (let cy = Math.floor((y - reach) / CELL); cy <= Math.floor((y + reach) / CELL); cy++) {
        const cell = this.grid.get(this.key(cx, cy));
        if (!cell) continue;
        for (const e of cell)
          if (!e.dead && (e.x - x) ** 2 + (e.y - y) ** 2 < (r + e.r * es) ** 2) fn(e);
      }
  }
  private nearest(x: number, y: number, max: number, skip?: Set<Enemy>) {
    let best: Enemy | null = null, bd = max * max;
    for (const e of this.enemies) {
      if (e.dead || skip?.has(e)) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  // ---------- enemies ----------
  private updateEnemies(dt: number) {
    const p = this.p;
    const overMin = this.overdrive ? Math.max(0, (this.time - RUN_LENGTH) / 60) : 0;
    const overSpeed = 1 + Math.min(0.75, overMin * 0.1);
    for (const e of this.enemies) {
      if (e.dead) continue;
      const k = KINDS[e.kind];
      e.age += dt; e.flash -= dt; e.stagger = Math.max(0, e.stagger - dt * 7.5); e.orbitCd -= dt; e.t -= dt; e.chill = Math.max(0, e.chill - dt);
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      const chillMul = e.chill > 0 ? (this.evo.has("frost") ? 0.45 : 0.6) : 1;
      const sp = k.speed * this.m.enemySpeed * chillMul * overSpeed;
      let vx = ux * sp, vy = uy * sp;

      if (d > 420 && !k.isBoss) {
        const a = this.rng() * Math.PI * 2;
        e.x = p.x + Math.cos(a) * 230; e.y = p.y + Math.sin(a) * 230;
        continue;
      }

      if (e.kind === "flanker") {
        // Agile flanker curves around at an angle before darting in
        const side = e.phase > 5 ? 1 : -1;
        const flank = d > 36 ? 0.65 * side : 0.15 * side;
        const fx = ux - uy * flank, fy = uy + ux * flank;
        const fl = Math.hypot(fx, fy) || 1;
        vx = (fx / fl) * sp;
        vy = (fy / fl) * sp;
      } else if (e.kind === "bat") {
        vx += -uy * Math.sin(this.time * 6 + e.phase) * 30;
        vy += ux * Math.sin(this.time * 6 + e.phase) * 30;
      } else if (e.kind === "wraith") {
        const phasing = Math.sin((this.time + e.phase) * 2) > 0.35;
        e.state = phasing ? 1 : 0;
        if (phasing) { vx *= 1.3; vy *= 1.3; }
      } else if (e.kind === "bomber") {
        if (e.state === 0 && d < 24) { e.state = 1; e.t = 0.55; }
        if (e.state === 1) {
          vx = vy = 0;
          if (e.t <= 0) {
            e.dead = true;
            this.poofs.push({ x: e.x, y: e.y, t: 0, dur: 0.28, scale: 2 });
            for (let i = 0; i < 14; i++) this.particle(e.x, e.y, i % 2 ? "#ef7d57" : "#ffcd75", 90);
            this.rings.push({ x: e.x, y: e.y, r: 4, max: 24, dmg: 0, color: "#ef7d57", hit: new Set() });
            sfx("boom");
            if (d < 26) this.hurt(18, e);
            this.near(e.x, e.y, 24, (o) => { if (o !== e && !KINDS[o.kind].isBoss) this.damage(o, 14); });
            continue;
          }
        }
      } else if (e.kind === "beetle") {
        if (e.state === 0 && d < 110 && e.t <= 0) { e.state = 1; e.t = 0.5; }
        if (e.state === 1) { vx = vy = 0; if (e.t <= 0) { e.state = 2; e.t = 0.4; e.dx = ux * 170; e.dy = uy * 170; } }
        else if (e.state === 2) { vx = e.dx * chillMul; vy = e.dy * chillMul; if (e.t <= 0) { e.state = 0; e.t = 2.5; } }
      } else if (e.kind === "eye") {
        if (d < 80) { vx = -vx; vy = -vy; } else if (d < 110) { vx = vy = 0; }
        if (e.t <= 0 && d < 200) { e.t = 2.5; this.bullets.push({ x: e.x, y: e.y, vx: ux * 70, vy: uy * 70, life: 4, color: "#b13e53", dmg: 10 }); }
      } else if (e.kind === "shaman") {
        if (d < 95) { vx = -vx * 0.8; vy = -vy * 0.8; } else if (d < 130) { vx = vy = 0; }
        if (e.t <= 0 && d < 210) {
          e.t = 3.8;
          this.bullets.push({ x: e.x, y: e.y, vx: ux * 62, vy: uy * 62, life: 4.5, color: "#5d275d", dmg: 12 });
          if (this.enemies.length < MAX_ENEMIES - 2) {
            this.addEnemy("bat", e.x + 8, e.y);
            this.addEnemy("bat", e.x - 8, e.y);
          }
        }
      } else if (e.kind === "knight") {
        if (e.state === 0 && d < 52 && e.t <= 0) { e.state = 1; e.t = 0.25; e.dx = ux * 115; e.dy = uy * 115; }
        if (e.state === 1) { vx = e.dx * chillMul; vy = e.dy * chillMul; if (e.t <= 0) { e.state = 0; e.t = 2.2; } }
      } else if (e.kind === "bossSlime") {
        // Telegraphed high-arc leap slam onto player's position
        if (e.state === 0 && e.t <= 0) {
          e.state = 1; e.t = 0.72;
          const dist = Math.min(100, d);
          const tx = e.x + ux * dist, ty = e.y + uy * dist;
          e.dx = (tx - e.x) / 0.72; e.dy = (ty - e.y) / 0.72;
          this.telegraphs.push({
            kind: "ring", x: tx, y: ty, angle: 0, length: 0, width: 0, r: 34,
            delay: 0.72, maxDelay: 0.72, color: "#a7f070", dmg: 22,
          });
        } else if (e.state === 1) {
          vx = e.dx; vy = e.dy;
          if (e.t <= 0) {
            e.state = 0; e.t = 2.9;
            this.shake = Math.max(this.shake, 4.5);
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * Math.PI * 2;
              this.bullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 52, vy: Math.sin(a) * 52, life: 4, color: "#38b764", dmg: 12 });
            }
            for (let i = 0; i < 3 && this.enemies.length < MAX_ENEMIES; i++) {
              const a = (i / 3) * Math.PI * 2;
              this.addEnemy("slime", e.x + Math.cos(a) * 16, e.y + Math.sin(a) * 16);
            }
          }
        }
      } else if (e.kind === "bossLich") {
        if (e.t <= 0) {
          e.t = 3.0;
          e.state = (e.state + 1) % 3;
          if (e.state === 0 && d > 60) {
            this.poofs.push({ x: e.x, y: e.y, t: 0, dur: 0.25, scale: 2 });
            const a = this.rng() * Math.PI * 2;
            e.x = p.x + Math.cos(a) * 125; e.y = p.y + Math.sin(a) * 125;
            this.poofs.push({ x: e.x, y: e.y, t: 0, dur: 0.25, scale: 2 });
          } else if (e.state === 1) {
            // Place 2 telegraphed arcane summon circles near the player
            for (let i = 0; i < 2; i++) {
              const sa = this.rng() * Math.PI * 2;
              this.telegraphs.push({
                kind: "summon", x: p.x + Math.cos(sa) * 55, y: p.y + Math.sin(sa) * 55,
                angle: 0, length: 0, width: 0, r: 16, delay: 0.95, maxDelay: 0.95,
                color: "#73eff7", dmg: 0, summonKind: "wraith",
              });
            }
          }
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2 + e.state * 0.25;
            this.bullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 58, vy: Math.sin(a) * 58, life: 4.5, color: "#73eff7", dmg: 13 });
          }
        }
      } else if (e.kind === "bossGolem") {
        // Telegraphed bull-rush lane corridor
        if (e.state === 0 && e.t <= 0) {
          e.state = 1; e.t = 0.78;
          const ang = Math.atan2(uy, ux);
          e.dx = Math.cos(ang) * 175; e.dy = Math.sin(ang) * 175;
          this.telegraphs.push({
            kind: "lane", x: e.x, y: e.y, angle: ang, length: 140, width: 24, r: 0,
            delay: 0.78, maxDelay: 0.78, color: "#ef7d57", dmg: 0,
          });
        } else if (e.state === 1) {
          vx = vy = 0;
          if (e.t <= 0) { e.state = 2; e.t = 0.65; }
        } else if (e.state === 2) {
          vx = e.dx; vy = e.dy;
          if (e.t <= 0) {
            e.state = 0; e.t = 2.6;
            this.shake = Math.max(this.shake, 5);
            this.rings.push({ x: e.x, y: e.y, r: 6, max: 42, dmg: 0, color: "#94b0c2", hit: new Set() });
            const base = Math.atan2(uy, ux);
            for (let i = -2; i <= 2; i++) {
              const a = base + i * 0.25;
              this.bullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 75, vy: Math.sin(a) * 75, life: 4, color: "#ef7d57", dmg: 15 });
            }
          }
        }
      } else if (e.kind === "bossCyber") {
        // CHROME SHOGUN: telegraphed neon plasma dash lane + flanker summons
        if (e.t <= 0) {
          e.t = 3.2;
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          this.telegraphs.push({
            kind: "lane", x: e.x, y: e.y, angle: a, length: 170, width: 22, r: 0,
            delay: 0.9, maxDelay: 0.9, color: "#ff4fd8", dmg: 24, burstBeam: true,
          });
          if (this.enemies.length < MAX_ENEMIES - 2) this.addEnemy("flanker", e.x + 16, e.y);
        }
      } else if (e.kind === "bossPhantom") {
        // LE PHANTOME D'OR: gilded ring slam + wraith summon circle
        if (e.t <= 0) {
          e.t = 3.0;
          this.telegraphs.push({
            kind: "ring", x: p.x, y: p.y, angle: 0, length: 0, width: 0, r: 38,
            delay: 0.95, maxDelay: 0.95, color: "#ffcd75", dmg: 22,
          });
          this.telegraphs.push({
            kind: "summon", x: e.x + (this.rng() - 0.5) * 40, y: e.y + (this.rng() - 0.5) * 40,
            angle: 0, length: 0, width: 0, r: 16, delay: 1.0, maxDelay: 1.0,
            color: "#ffcd75", dmg: 0, summonKind: "wraith",
          });
        }
      } else if (e.kind === "bossDragon") {
        vx += -uy * Math.sin(this.time * 3 + e.phase) * 26;
        vy += ux * Math.sin(this.time * 3 + e.phase) * 26;
        if (e.t <= 0) {
          e.state = (e.state + 1) % 2;
          if (e.state === 0) {
            // Telegraphed scorching dragon-breath laser lane
            e.t = 2.4;
            const ang = Math.atan2(uy, ux);
            this.telegraphs.push({
              kind: "lane", x: e.x, y: e.y, angle: ang, length: 175, width: 24, r: 0,
              delay: 0.85, maxDelay: 0.85, color: "#b13e53", dmg: 26, burstBeam: true,
            });
          } else {
            e.t = 2.0;
            const base = Math.atan2(uy, ux);
            for (let i = -2; i <= 2; i++) {
              const a = base + i * 0.14;
              this.bullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 88, vy: Math.sin(a) * 88, life: 3.8, color: "#ef7d57", dmg: 14 });
            }
          }
        }
      }

      // Apply smooth knockback impulse & exponential decay
      e.x += (vx + e.kx) * dt;
      e.y += (vy + e.ky) * dt;
      const kbDecay = Math.exp(-14 * dt);
      e.kx *= kbDecay;
      e.ky *= kbDecay;

      if (!(e.kind === "wraith" && e.state === 1)) {
        const es = this.entityScale;
        this.near(e.x, e.y, e.r * es, (o) => {
          if (o === e || (o.kind === "wraith" && o.state === 1)) return;
          const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy) || 0.1, push = ((e.r + o.r) * es - od) * 0.3;
          if (push > 0 && !k.isBoss) { e.x += (ox / od) * push; e.y += (oy / od) * push; }
        });
      }
      if (this.endlessCyber && !k.flying) {
        const res = resolveCyberChunkCollision(e.x, e.y, e.r * this.entityScale, this.cyberChunks.values());
        e.x = res.x;
        e.y = res.y;
      } else if (this.parisMap) {
        // Vampires cannot cross running Seine water — naturally funnels waves onto the 4 stone bridges!
        const res = resolveParisCollision(e.x, e.y, e.r * this.entityScale, true);
        e.x = res.x;
        e.y = res.y;
      } else if (this.cityLayout && !k.flying) {
        const res = resolveCircleAABB(e.x, e.y, e.r * this.entityScale, this.cityLayout.buildings);
        e.x = res.x;
        e.y = res.y;
      }
      if (d < (e.r + 4) * this.entityScale) this.hurt(k.dmg, e);
    }
  }

  private damage(e: Enemy, base: number, kx = 0, ky = 0, allowHitStop = true) {
    if (e.dead) return;
    const shielded = Boolean(KINDS[e.kind].isBoss && this.bossCrystalCount(e.id) > 0);
    const crit = !shielded && Math.random() < this.p.crit;
    const shieldMul = shielded ? 0.35 : 1;
    const dmg = Math.max(1, Math.round(base * this.p.might * (crit ? 2 : 1) * shieldMul));
    this.totalDamage += dmg;
    e.hp -= dmg;
    e.flash = 0.068; // crisp 68ms white emissive hit flash
    e.stagger = 1.0; // brief squash/tilt hit recoil
    const resist = KINDS[e.kind].kbResist ?? 0;
    if (resist < 1) {
      // Smooth knockback impulse (if weapon gave no vector, push away from player)
      let ikx = kx, iky = ky;
      if (ikx === 0 && iky === 0) {
        const dx = e.x - this.p.x, dy = e.y - this.p.y, d = Math.hypot(dx, dy) || 1;
        ikx = (dx / d) * 3.2;
        iky = (dy / d) * 3.2;
      }
      e.kx += ikx * 16 * (1 - resist);
      e.ky += iky * 16 * (1 - resist);
    }
    if (this.texts.length < 80) {
      const maxLife = crit ? 0.64 : shielded ? 0.48 : 0.52;
      this.pushText(
        e.x + (Math.random() - 0.5) * 14,
        e.y - 6 + (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 18,
        -22 - Math.random() * 12,
        dmg,
        maxLife,
        shielded ? "#94b0c2" : crit ? "#ffcd75" : "#f4f4f4",
        crit,
        shielded,
      );
    }
    if (shielded) {
      for (let i = 0; i < 4; i++) this.particle(e.x, e.y, i % 2 ? "#94b0c2" : "#566c86", 55, 45);
      sfxAt("clink", e.x - this.p.x, e.y - this.p.y, 0.92 + Math.random() * 0.16);
    } else if (crit && dmg >= 38 && allowHitStop && this.hitStopCd <= 0) {
      this.hitStop = Math.max(this.hitStop, 0.022);
      this.hitStopCd = 0.28;
      this.shake = Math.max(this.shake, 2.2);
      sfxAt("crit", e.x - this.p.x, e.y - this.p.y);
    } else {
      sfxAt("hit", e.x - this.p.x, e.y - this.p.y);
    }
    if (e.hp <= 0) this.kill(e);
  }

  private kill(e: Enemy) {
    e.dead = true;
    this.kills++;
    const k = KINDS[e.kind];

    // Voxel death scale-pop mesh + scattering colored voxel shards
    if (this.dyingEnemies.length < 48) {
      this.dyingEnemies.push({
        kind: e.kind,
        x: e.x,
        y: e.y,
        yaw: Math.atan2(this.p.x - e.x, this.p.y - e.y),
        scale: k.scale * this.entityScale,
        t: 0,
        dur: 0.15,
      });
    }
    if (this.poofs.length < 80) {
      this.poofs.push({ x: e.x, y: e.y, t: 0, dur: 0.24 + 0.05 * k.scale, scale: k.scale * this.entityScale });
    }
    const [c1, c2] = k.colors;
    const shardCount = Math.min(28, 10 * k.scale);
    for (let i = 0; i < shardCount; i++) {
      this.particle(e.x, e.y, i % 4 === 0 ? "#f4f4f4" : i % 2 ? c1 : c2, 65 + 18 * k.scale, 85 + 20 * k.scale);
    }
    if (!k.isBoss) sfxAt("death", e.x - this.p.x, e.y - this.p.y, 0.85 + Math.random() * 0.3);

    // Lifesteal: HP gained on kill (scales by difficulty)
    const hpGain = DIFFICULTIES[this.difficulty].hpOnKill;
    if (hpGain > 0 && this.p.hp < this.p.maxHp) {
      this.p.hp = Math.min(this.p.maxHp, this.p.hp + hpGain);
      this.healFlash = 0.32;
      this.healDisplayAcc += hpGain;
      if (this.healDisplayAcc >= 1) {
        const shown = Math.floor(this.healDisplayAcc);
        this.healDisplayAcc -= shown;
        if (this.texts.length < 80) {
          this.texts.push({
            x: this.p.x + (Math.random() - 0.5) * 10,
            y: this.p.y - 10,
            vx: (Math.random() - 0.5) * 8,
            vy: -24,
            n: shown,
            life: 0.58,
            maxLife: 0.58,
            color: "#a7f070",
            heal: true,
          });
        }
      }
    }
    if (this.gems.length < 400) this.gems.push({ x: e.x, y: e.y, v: k.xp });
    else this.gems[Math.floor(Math.random() * this.gems.length)].v += k.xp;

    if (e.kind === "tank") for (let i = 0; i < 3; i++) this.addEnemy("slime", e.x + (i - 1) * 6, e.y);

    if (k.isBoss) {
      this.bossesKilled++;
      this.chests.push({ x: e.x, y: e.y });
      this.drops.push({ kind: "pouch", x: e.x + 10, y: e.y + 4, v: 25 });
      this.drops.push({ kind: "meat", x: e.x - 10, y: e.y + 4, v: 35 });
      this.hitStop = 0.085;
      this.shake = 10;
      this.flashScreen("#ffcd75", 0.32);
      this.announce(`${k.bossName} VANQUISHED!`, "#a7f070");
      sfx("boom", 0.75);
    } else if (this.drops.length < 90) {
      const roll = this.rng();
      if (roll < 0.045) this.drops.push({ kind: "coin", x: e.x, y: e.y, v: k.xp >= 5 ? 3 : 1 });
      else if (roll < 0.052 && this.p.hp < this.p.maxHp * 0.88) this.drops.push({ kind: "meat", x: e.x, y: e.y, v: 25 });
      else if (roll < 0.0545) this.drops.push({ kind: "vacuum", x: e.x, y: e.y, v: 1 });
      else if (roll < 0.056) this.drops.push({ kind: "bomb", x: e.x, y: e.y, v: 1 });
    }
  }

  private hurt(dmg: number, attacker?: Enemy) {
    const p = this.p;
    if (p.iframe > 0 || this.over) return;
    p.hp -= Math.max(1, Math.round(dmg * p.dmgTaken));
    p.iframe = 0.65;
    this.hitStop = Math.max(this.hitStop, 0.05);
    this.shake = 7;
    this.flashScreen("#b13e53", 0.3);
    if (attacker && this.pl.thorns > 0) {
      attacker.chill = Math.max(attacker.chill, 2.2);
      this.damage(attacker, 8 * this.pl.thorns, 0, 0, false);
    }
    sfx("hurt");
      if (p.hp <= 0) {
      if (this.revivesLeft > 0) {
        this.revivesLeft--;
        p.hp = Math.round(p.maxHp * 0.5);
        if (this.mission && this.mission.checkpointName !== "Start") {
          p.x = this.mission.checkpointX;
          p.y = this.mission.checkpointY;
        }
        p.iframe = 2.0;
        this.hitStop = 0.09;
        this.shake = 10;
        this.bullets = [];
        this.rings.push({ x: p.x, y: p.y, r: 6, max: 140, dmg: 85, color: "#ffcd75", hit: new Set() });
        for (let i = 0; i < 24; i++) this.particle(p.x, p.y, i % 2 ? "#ffcd75" : "#ef7d57", 110);
        this.flashScreen("#ffcd75", 0.45);
        this.announce("PHOENIX SIGIL REVIVAL!", "#ffcd75");
        sfx("powerup", 1.15);
        return;
      }
      if (this.coop && this.p2 && !this.p2.downed) {
        p.hp = 0;
        this.p1Downed = true;
        this.p1ReviveProgress = 0;
        this.announce("P1 DOWN! P2 STAND NEAR TO REVIVE!", "#ffcd75");
        return;
      }
      this.end(false);
    }
  }

  private end(won: boolean) {
    if (this.over) return;
    this.over = true;
    stopMusic();
    if (won && !this.overdrive) this.gold += Math.round(35 * this.p.goldMul);
    this.emitHud();
    const finalTime = this.runMode === "endless" ? Math.floor(this.time) : Math.min(RUN_LENGTH, Math.floor(this.time));
    this.cb.onEnd({
      time: finalTime, kills: this.kills, level: this.level, gold: this.gold,
      won: won || this.overdrive, mode: this.runMode, difficulty: this.difficulty,
      damageDealt: this.totalDamage,
      bossesKilled: this.bossesKilled,
      evolutions: this.evo.size,
      synergies: activeSynergies(this.wl).length,
      weaponsSummary: WEAPON_IDS.filter((id) => this.wl[id] > 0).map((id) => ({
        name: this.evo.has(id) ? WEAPONS[id].evo : WEAPONS[id].name,
        level: this.wl[id],
        evo: this.evo.has(id),
      })),
      discoveredDistricts: Array.from(this.discoveredDistricts),
      discoveredPois: Array.from(this.discoveredPois),
      collectedLore: Array.from(this.collectedLore),
      missionId: this.mission?.def.id,
      missionTitle: this.mission?.def.title,
      missionVariant: this.mission?.def.variant,
      missionFlawless: this.mission?.flawless,
      failReason: this.mission && !won ? (this.mission.failReason || "Player defeated") : undefined,
    });
  }

  // ---------- weapons ----------
  orbitBlades(): { n: number; rad: number } {
    const L = this.wl.orbit;
    if (!L) return { n: 0, rad: 0 };
    return { n: this.evo.has("orbit") ? 6 : L + 1, rad: 26 * this.p.area };
  }

  frostRadius(): number {
    const L = this.wl.frost;
    if (!L) return 0;
    return (this.evo.has("frost") ? 64 : 34 + 5 * L) * this.p.area;
  }

  private aimAngle(maxRange = 220): number {
    const p = this.p;
    if (this.manualFiring && this.aimDir) {
      return Math.atan2(this.aimDir.y, this.aimDir.x);
    }
    const t = this.nearest(p.x, p.y, maxRange);
    if (t) return Math.atan2(t.y - p.y, t.x - p.x);
    if (this.aimDir) return Math.atan2(this.aimDir.y, this.aimDir.x);
    return Math.atan2(p.dirY, p.dirX);
  }

  private updateWeapons(dt: number) {
    const p = this.p;
    const canFireManual = this.keybinds.autoFire || this.manualFiring;
    const shrineCdMul = this.parisMap && this.shrineActive ? 0.78 : 1;
    for (const id of WEAPON_IDS) {
      if (!this.wl[id] || id === "orbit" || id === "frost") continue;
      this.wt[id] = Math.max(0, this.wt[id] - dt);
      const isAimed = id === "axe" || id === "bow" || id === "shotgun" || id === "ak47" || id === "laser" || id === "pulse" || id === "rail";
      if (this.wt[id] <= 0 && (!isAimed || canFireManual)) {
        const nextCd = this.fire(id, this.wl[id], this.evo.has(id)) * p.cd * shrineCdMul;
        this.wt[id] = nextCd;
        this.wtMax[id] = nextCd;
      }
    }

    const orbitL = this.wl.orbit;
    if (orbitL > 0) {
      const E = this.evo.has("orbit");
      const bulletHell = this.wl.ak47 > 0;
      this.orbitAngle += dt * (E ? 5.2 : 3.2) * (bulletHell ? 1.35 : 1);
      const { n, rad } = this.orbitBlades();
      for (let i = 0; i < n; i++) {
        const a = this.orbitAngle + (i / n) * Math.PI * 2, bx = p.x + Math.cos(a) * rad, by = p.y + Math.sin(a) * rad;
        this.hitBraziers(bx, by, 4.5 * p.area, 6);
        this.near(bx, by, 4.5 * p.area, (e) => {
          if (e.orbitCd > 0) return;
          e.orbitCd = 0.32;
          this.orbitHitFlash = 1.0;
          sfxAt("orbit_slice", e.x - p.x, e.y - p.y, 0.9 + Math.random() * 0.2);
          this.damage(e, (E ? 18 : 6 + 3 * orbitL) * (bulletHell ? 1.25 : 1), Math.cos(a) * 4, Math.sin(a) * 4);
        });
      }
    }

    const frostL = this.wl.frost;
    if (frostL > 0) {
      const E = this.evo.has("frost");
      this.frostTick -= dt;
      if (this.frostTick <= 0) {
        this.frostTick = (E ? 0.35 : 0.55) * p.cd;
        this.frostPulse = 1;
        const rad = this.frostRadius();
        this.hitBraziers(p.x, p.y, rad, 5);
        this.near(p.x, p.y, rad, (e) => {
          e.chill = Math.max(e.chill, 1.4 * p.dur);
          this.damage(e, E ? 14 : 4 + 2.5 * frostL, 0, 0, false);
        });
      }
    }
  }

  private fire(id: WeaponId, L: number, E: boolean): number {
    const p = this.p;
    const shot = (vx: number, vy: number, dmg: number, o: Partial<Shot> = {}) => {
      const life = (o.life ?? 1.2) * p.dur;
      const recycled = this.shotPool.pop();
      if (recycled) {
        recycled.x = o.x ?? p.x;
        recycled.y = o.y ?? p.y;
        recycled.vx = vx;
        recycled.vy = vy;
        recycled.dmg = dmg;
        recycled.pierce = o.pierce ?? 1;
        recycled.life = life;
        recycled.maxLife = life;
        recycled.r = o.r ?? 2 * p.area;
        recycled.color = o.color ?? "#73eff7";
        recycled.homing = o.homing ?? false;
        recycled.boomerang = o.boomerang;
        recycled.axe = o.axe;
        recycled.arrow = o.arrow;
        recycled.kb = o.kb;
        recycled.weapon = o.weapon;
        recycled.aoe = o.aoe ?? 0;
        recycled.rail = o.rail;
        recycled.hit.clear();
        this.shots.push(recycled);
      } else {
        this.shots.push({
          x: p.x, y: p.y, vx, vy, dmg, pierce: 1, life, maxLife: life,
          r: 2 * p.area, color: "#73eff7", homing: false, aoe: 0, hit: new Set(), ...o,
        });
      }
    };

    if (id === "axe") {
      const base = this.aimAngle(190);
      this.lastAimAngle = base;
      this.weaponRecoil = 1.0;
      this.recoilKick = 0.72;
      this.axeSwingT = 1.0;
      this.pushSlashArc(p.x, p.y, base, 18 * p.area * this.entityScale, E ? "#ffcd75" : "#ef7d57", 0.22);
      this.shake = Math.max(this.shake, 1.15);
      const count = E ? 3 : L >= 3 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const a = base + (i - (count - 1) / 2) * 0.28;
        shot(Math.cos(a) * 175, Math.sin(a) * 175, E ? 46 : 18 + 6 * L, {
          axe: true,
          weapon: "axe",
          pierce: E ? 99 : 2 + L,
          r: (E ? 7 : 5) * p.area,
          life: 1.05,
          color: "#ef7d57",
          kb: 2.6,
        });
      }
      sfx("axe", 0.92 + Math.random() * 0.16);
      return E ? 0.55 : 1.15 - 0.08 * L;
    }
    if (id === "bow") {
      const base = this.aimAngle(250);
      this.lastAimAngle = base;
      this.weaponRecoil = 0.85;
      this.recoilKick = 0.32;
      this.bowCharge = 0;
      const count = E ? 3 : L >= 4 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const a = base + (i - (count - 1) / 2) * 0.14;
        shot(Math.cos(a) * 320, Math.sin(a) * 320, E ? 34 : 13 + 5 * L, {
          arrow: true,
          weapon: "bow",
          pierce: E ? 8 : 2 + Math.floor(L / 2),
          r: 2.8 * p.area,
          life: 1.05,
          color: "#a7f070",
          kb: 1.15,
        });
      }
      sfx("bow", 0.95 + Math.random() * 0.12);
      return E ? 0.34 : 0.68 - 0.06 * L;
    }
    if (id === "shotgun") {
      const base = this.aimAngle(160);
      this.lastAimAngle = base;
      this.weaponRecoil = 1.0;
      this.recoilKick = 1.0;
      this.muzzleFlash = 0.085;
      const pellets = E ? 9 : 4 + L;
      const spread = 0.58;
      for (let i = 0; i < pellets; i++) {
        const frac = pellets > 1 ? i / (pellets - 1) - 0.5 : 0;
        const a = base + frac * spread + (Math.random() - 0.5) * 0.07;
        const spd = 235 + Math.random() * 45;
        shot(Math.cos(a) * spd, Math.sin(a) * spd, E ? 18 : 7 + 2.5 * L, {
          weapon: "shotgun",
          pierce: E ? 2 : 1,
          r: 2.1 * p.area,
          life: 0.36,
          color: "#ffcd75",
          kb: 2.4,
        });
      }
      if (this.wl.axe > 0) {
        // Synergy: Shrapnel Tempest (Shotgun + Axe) fires a bonus mini-axe
        shot(Math.cos(base) * 200, Math.sin(base) * 200, 14 + 4 * this.wl.axe, {
          axe: true, weapon: "axe", pierce: 3, r: 4 * p.area, life: 0.75, color: "#ffcd75", kb: 2.0,
        });
      }
      for (let i = 0; i < 4; i++) this.particle(p.x + Math.cos(base) * 8, p.y + Math.sin(base) * 8, i % 2 ? "#ffcd75" : "#ef7d57", 55, 45);
      this.shake = Math.max(this.shake, 1.55);
      sfx("shotgun", 0.94 + Math.random() * 0.12);
      return E ? 0.55 : 1.08 - 0.07 * L;
    }
    if (id === "ak47") {
      const base = this.aimAngle(230);
      this.lastAimAngle = base;
      this.weaponRecoil = 0.68;
      this.recoilKick = 0.28;
      this.akOsc = -this.akOsc;
      this.muzzleFlash = 0.06;
      const a = base + (Math.random() - 0.5) * 0.13;
      shot(Math.cos(a) * 310, Math.sin(a) * 310, E ? 16 : 6 + 2.5 * L, {
        weapon: "ak47",
        pierce: E ? 3 : 1,
        r: 1.85 * p.area,
        life: 0.85,
        color: "#ffcd75",
        kb: 0.85,
      });
      // Eject tiny spinning brass shell casing sideways from player (pooled)
      const side = base + Math.PI * 0.5 + (Math.random() - 0.5) * 0.35;
      this.pushBrassCasing(
        p.x + Math.cos(side) * 4 * this.entityScale,
        p.y + Math.sin(side) * 4 * this.entityScale,
        7 * this.entityScale,
        Math.cos(side) * (32 + Math.random() * 20),
        Math.sin(side) * (32 + Math.random() * 20),
        46 + Math.random() * 22,
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        0.45,
      );
      sfx("ak47", 0.94 + Math.random() * 0.14);
      return E ? 0.08 : 0.165 - 0.014 * L;
    }
    if (id === "laser") {
      const a = this.aimAngle(240);
      this.lastAimAngle = a;
      this.weaponRecoil = 0.78;
      this.recoilKick = 0.42;
      this.laserCharge = 0;
      this.muzzleFlash = 0.1;
      const len = (E ? 260 : 185 + 15 * L) * p.area;
      const width = (E ? 10 : 5 + L * 0.6) * p.area;
      const dmg = E ? 44 : 16 + 6 * L;
      const dx = Math.cos(a), dy = Math.sin(a);
      this.playerBeams.push({
        x: p.x,
        y: p.y,
        angle: a,
        length: len,
        width,
        color: E ? "#ffcd75" : "#73eff7",
        life: 0.18,
        maxLife: 0.18,
      });
      // Instant piercing line hit against enemies, crystals, and braziers + cyan impact rings
      const es = this.entityScale;
      let firstStruck: Enemy | null = null;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const rx = e.x - p.x, ry = e.y - p.y;
        const proj = rx * dx + ry * dy;
        if (proj >= -4 && proj <= len + e.r * es) {
          const perp = Math.abs(rx * -dy + ry * dx);
          if (perp <= width * 0.5 + e.r * es) {
            if (!firstStruck) firstStruck = e;
            this.damage(e, dmg, dx * 2.5, dy * 2.5);
            this.rings.push({ x: e.x, y: e.y, r: 2, max: 11, dmg: 0, color: "#73eff7", hit: new Set() });
            for (let k = 0; k < 3; k++) this.particle(e.x, e.y, k ? "#73eff7" : "#f4f4f4", 55, 50);
          }
        }
      }
      // Synergy: Plasma Storm (Laser + Arc) chains lightning from struck target
      if (this.wl.arc > 0 && firstStruck) {
        const hit = new Set<Enemy>([firstStruck]);
        const pts = [firstStruck.x, firstStruck.y];
        let cur: Enemy | null = this.nearest(firstStruck.x, firstStruck.y, 75 * p.area, hit);
        for (let i = 0; i < 3 && cur; i++) {
          hit.add(cur);
          pts.push(cur.x, cur.y);
          this.damage(cur, 10 + 3 * this.wl.arc, 0, 0, false);
          cur = this.nearest(cur.x, cur.y, 75 * p.area, hit);
        }
        if (pts.length >= 4) this.bolts.push({ pts, life: 0.14 });
      }
      for (let step = 16; step <= len; step += 18) {
        this.hitBraziers(p.x + dx * step, p.y + dy * step, width * 0.65, dmg * 0.6);
      }
      sfx("laser", 0.96 + Math.random() * 0.08);
      return E ? 0.42 : 0.88 - 0.07 * L;
    }
    if (id === "pulse") {
      const t = this.nearest(p.x, p.y, 200);
      if (!t && !this.manualFiring) return 0.2;
      const base = this.aimAngle(200), count = E ? 1 : 1 + Math.floor((L - 1) / 2);
      for (let i = 0; i < count; i++) {
        const a = base + (i - (count - 1) / 2) * 0.15;
        shot(Math.cos(a) * 220, Math.sin(a) * 220, E ? 11 : 8 + 3 * L, { pierce: E ? 3 : 1 });
      }
      sfx("shoot");
      return E ? 0.07 : 0.75 - 0.07 * L;
    }
    if (id === "arc") {
      let t = this.nearest(p.x, p.y, 150 * p.area);
      if (!t) return 0.3;
      const hit = new Set<Enemy>(), pts = [p.x, p.y];
      for (let i = 0; i < (E ? 10 : 2 + L) && t; i++) {
        hit.add(t);
        pts.push(t.x, t.y);
        this.damage(t, E ? 23 : 10 + 4 * L);
        t = this.nearest(t.x, t.y, 75 * p.area, hit);
      }
      this.bolts.push({ pts, life: 0.12 });
      sfx("shoot", 1.5);
      return E ? 0.6 : 1.6 - 0.1 * L;
    }
    if (id === "nova") {
      this.rings.push({
        x: p.x, y: p.y, r: 4, max: (E ? 145 : 50 + 10 * L) * p.area,
        dmg: E ? 42 : 12 + 5 * L, color: E ? "#ffcd75" : "#73eff7", hit: new Set(),
      });
      sfx("boom");
      return E ? 1.5 : 3.2 - 0.2 * L;
    }
    if (id === "homing") {
      const n = E ? 4 : L;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + this.time;
        shot(Math.cos(a) * 90, Math.sin(a) * 90, E ? 19 : 10 + 4 * L, {
          homing: true, aoe: (E ? 28 : 16) * p.area, life: 2.8, color: "#ef7d57",
        });
      }
      return E ? 0.6 : 1.4 - 0.08 * L;
    }
    if (id === "boomerang") {
      const t = this.nearest(p.x, p.y, 200);
      const base = t ? Math.atan2(t.y - p.y, t.x - p.x) : Math.atan2(p.dirY, p.dirX);
      const n = E ? 4 : 1 + Math.floor(L / 2);
      for (let i = 0; i < n; i++) {
        const a = base + (E ? (i / n) * Math.PI * 2 : (i - (n - 1) / 2) * 0.32);
        shot(Math.cos(a) * 165, Math.sin(a) * 165, E ? 26 : 11 + 4 * L, {
          boomerang: true, pierce: 999, r: (E ? 6 : 4) * p.area, life: 1.5, color: "#ffcd75",
        });
      }
      sfx("shoot", 0.85);
      return E ? 0.95 : 1.75 - 0.12 * L;
    }
    if (id === "flask") {
      const n = E ? 3 : 1 + Math.floor((L - 1) / 2);
      for (let i = 0; i < n; i++) {
        const t = i === 0 ? this.nearest(p.x, p.y, 140) : null;
        const a = t ? Math.atan2(t.y - p.y, t.x - p.x) : this.rng() * Math.PI * 2;
        const dist = t ? Math.min(110, Math.hypot(t.x - p.x, t.y - p.y)) : 35 + this.rng() * 55;
        const zx = p.x + Math.cos(a) * dist, zy = p.y + Math.sin(a) * dist;
        const life = (E ? 4.2 : 2.6 + 0.25 * L) * p.dur;
        this.zones.push({
          x: zx, y: zy, r: (E ? 30 : 18 + 2 * L) * p.area, dmg: E ? 15 : 6 + 2.5 * L,
          life, maxLife: life, tickCd: 0, color: E ? "#a7f070" : "#38b764",
        });
      }
      sfx("shoot", 0.7);
      return E ? 1.5 : 2.5 - 0.16 * L;
    }
    if (id === "meteor") {
      const count = E ? 4 : 1 + Math.floor(L / 2);
      for (let i = 0; i < count; i++) {
        const candidates = this.enemies.filter((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 190);
        const pick = candidates.length ? candidates[Math.floor(this.rng() * candidates.length)] : null;
        const a = this.rng() * Math.PI * 2;
        const tx = pick ? pick.x : p.x + Math.cos(a) * (35 + this.rng() * 95);
        const ty = pick ? pick.y : p.y + Math.sin(a) * (35 + this.rng() * 95);
        const delay = 0.45 + i * 0.12;
        this.meteors.push({ tx, ty, delay, maxDelay: delay, r: (E ? 32 : 20 + 2 * L) * p.area, dmg: E ? 52 : 22 + 8 * L, burn: E });
      }
      return E ? 1.35 : 2.7 - 0.18 * L;
    }
    // rail
    shot(p.dirX * 400, p.dirY * 400, E ? 72 : 25 + 12 * L, { pierce: 999, r: (E ? 8 : 3) * p.area, life: 0.6, color: "#a7f070", rail: true });
    sfx("shoot", 0.5);
    return E ? 1.0 : 2.6 - 0.2 * L;
  }

  private updateShots(dt: number) {
    const p = this.p;
    for (const s of this.shots) {
      s.life -= dt;
      if (s.homing) {
        const t = this.nearest(s.x, s.y, 220);
        if (t) {
          const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy) || 1, f = Math.min(1, dt * 5);
          s.vx += ((dx / d) * 150 - s.vx) * f;
          s.vy += ((dy / d) * 150 - s.vy) * f;
        }
      } else if (s.boomerang) {
        if (s.life < s.maxLife * 0.62) {
          if (s.hit.size > 0 && Math.abs(s.life - s.maxLife * 0.6) < dt * 1.2) s.hit.clear();
          const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1;
          s.vx += (dx / d) * 380 * dt;
          s.vy += (dy / d) * 380 * dt;
          if (d < 9 && s.life < s.maxLife * 0.45) s.life = 0;
        }
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (this.hitBraziers(s.x, s.y, s.r, s.dmg) && --s.pierce <= 0) {
        s.life = 0;
        continue;
      }
      this.near(s.x, s.y, s.r, (e) => {
        if (s.life <= 0 || s.hit.has(e)) return;
        s.hit.add(e);
        if (s.aoe) {
          this.near(s.x, s.y, s.aoe, (o) => this.damage(o, s.dmg));
          this.hitBraziers(s.x, s.y, s.aoe, s.dmg);
          for (let i = 0; i < 10; i++) this.particle(s.x, s.y, i % 2 ? "#ef7d57" : "#ffcd75", 80);
          this.poofs.push({ x: s.x, y: s.y, t: 0, dur: 0.2, scale: 1.2 });
          sfx("boom");
        } else {
          const kbMul = s.kb ?? 1;
          this.damage(e, s.dmg, s.vx * 0.01 * kbMul, s.vy * 0.01 * kbMul);
          // Distinct weapon impact particles
          if (s.weapon === "axe") {
            for (let i = 0; i < 4; i++) this.particle(e.x, e.y, i % 2 ? "#b13e53" : "#ef7d57", 70, 55);
          } else if (s.weapon === "bow") {
            if (this.wl.frost > 0) {
              // Synergy: Frostbite Volley (Bow + Frost) chills struck targets
              e.chill = Math.max(e.chill, 1.8 * p.dur);
              this.particle(e.x, e.y, "#73eff7", 55, 45);
            }
            for (let i = 0; i < 3; i++) this.particle(e.x, e.y, i % 2 ? "#a7f070" : "#ffcd75", 60, 50);
          } else if (s.weapon === "shotgun" || s.weapon === "ak47") {
            for (let i = 0; i < 3; i++) this.particle(e.x, e.y, i === 0 ? "#f4f4f4" : "#ffcd75", 65, 55);
          }
        }
        if (--s.pierce <= 0) s.life = 0;
      });
    }
    this.compact(this.shots, (s) => s.life > 0, this.shotPool, 200);

    for (const b of this.bullets) {
      b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
      const hr = 5 * this.entityScale;
      if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < hr * hr) { b.life = 0; this.hurt(b.dmg); }
    }
    this.compact(this.bullets, (b) => b.life > 0);

    for (const r of this.rings) {
      r.r += 250 * dt;
      if (r.dmg > 0) {
        this.hitBraziers(r.x, r.y, r.r, r.dmg);
        this.near(r.x, r.y, r.r, (e) => {
          if (r.hit.has(e)) return;
          r.hit.add(e);
          const d = Math.hypot(e.x - r.x, e.y - r.y) || 1;
          this.damage(e, r.dmg, ((e.x - r.x) / d) * 10, ((e.y - r.y) / d) * 10);
        });
      }
    }
    this.compact(this.rings, (r) => r.r < r.max);

    for (const z of this.zones) {
      z.life -= dt;
      z.tickCd -= dt;
      if (z.tickCd <= 0) {
        z.tickCd = 0.35;
        this.hitBraziers(z.x, z.y, z.r, z.dmg);
        this.near(z.x, z.y, z.r, (e) => this.damage(e, z.dmg, 0, 0, false));
      }
      if (Math.random() < 0.25) this.particle(z.x + (Math.random() - 0.5) * z.r * 1.4, z.y + (Math.random() - 0.5) * z.r * 1.4, z.color, 18, 40);
    }
    this.zones = this.zones.filter((z) => z.life > 0);

    for (const mt of this.meteors) {
      mt.delay -= dt;
      if (mt.delay <= 0) {
        this.hitBraziers(mt.tx, mt.ty, mt.r, mt.dmg);
        this.near(mt.tx, mt.ty, mt.r, (e) => {
          const d = Math.hypot(e.x - mt.tx, e.y - mt.ty) || 1;
          this.damage(e, mt.dmg, ((e.x - mt.tx) / d) * 8, ((e.y - mt.ty) / d) * 8);
        });
        this.poofs.push({ x: mt.tx, y: mt.ty, t: 0, dur: 0.26, scale: 2 });
        this.rings.push({ x: mt.tx, y: mt.ty, r: 4, max: mt.r, dmg: 0, color: "#ffcd75", hit: new Set() });
        for (let i = 0; i < 14; i++) this.particle(mt.tx, mt.ty, i % 2 ? "#ef7d57" : "#ffcd75", 95);
        this.shake = Math.max(this.shake, 3.5);
        sfx("boom");
        if (mt.burn || this.wl.flask > 0) {
          const life = 2.2 * p.dur;
          this.zones.push({ x: mt.tx, y: mt.ty, r: mt.r * 0.78, dmg: 12 + 2 * this.wl.flask, life, maxLife: life, tickCd: 0.2, color: this.wl.flask > 0 ? "#a7f070" : "#ef7d57" });
        }
      }
    }
    this.meteors = this.meteors.filter((mt) => mt.delay > 0);
  }

  // ---------- pickups / levels ----------
  private updatePickups(dt: number) {
    const p = this.p;
    for (const g of this.gems) {
      const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 0.1;
      if (d < p.magnet) g.vacuum = true;
      if (g.vacuum) {
        // Smooth accelerating magnet pull curve once inside pickup radius
        g.pullSpeed = Math.min(360, (g.pullSpeed ?? 75) + 520 * dt);
        g.x += (dx / d) * g.pullSpeed * dt;
        g.y += (dy / d) * g.pullSpeed * dt;
      }
      if (d < 6.5) {
        g.v = -g.v;
        this.xp += -g.v * p.xpMul;
        sfx("gem", [1, 1.125, 1.25, 1.5, 1.667][this.gemCombo++ % 5]);
      }
    }
    this.gems = this.gems.filter((g) => g.v > 0);

    for (const dr of this.drops) {
      const dx = p.x - dr.x, dy = p.y - dr.y, d = Math.hypot(dx, dy) || 0.1;
      if (d < p.magnet * (dr.kind === "coin" || dr.kind === "pouch" ? 1.15 : 0.75)) dr.vacuum = true;
      if (dr.vacuum) {
        dr.x += (dx / d) * 230 * dt;
        dr.y += (dy / d) * 230 * dt;
      }
      if (d < 8) {
        dr.done = true;
        if (dr.kind === "coin" || dr.kind === "pouch") {
          const gain = Math.max(1, Math.round(dr.v * p.goldMul));
          this.gold += gain;
          this.texts.push({ x: p.x, y: p.y - 10, vx: 0, vy: -24, n: gain, life: 0.65, maxLife: 0.65, color: "#ffcd75" });
          sfx("coin", dr.kind === "pouch" ? 1.2 : 1);
        } else if (dr.kind === "meat") {
          const heal = Math.round(dr.v);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.texts.push({ x: p.x, y: p.y - 10, vx: 0, vy: -24, n: heal, life: 0.7, maxLife: 0.7, color: "#a7f070" });
          for (let i = 0; i < 10; i++) this.particle(p.x, p.y, "#a7f070", 50);
          sfx("heal");
        } else if (dr.kind === "vacuum") {
          for (const g of this.gems) g.vacuum = true;
          for (const o of this.drops) if (o.kind === "coin" || o.kind === "pouch") o.vacuum = true;
          this.flashScreen("#73eff7", 0.22);
          this.announce("LODESTONE VACUUM!", "#73eff7");
          sfx("powerup");
        } else if (dr.kind === "bomb") {
          this.hitStop = 0.085;
          this.shake = 10;
          this.flashScreen("#ffcd75", 0.42);
          this.announce("SOLAR RELIC DETONATED!", "#ffcd75");
          this.bullets = [];
          this.rings.push({ x: p.x, y: p.y, r: 8, max: 250, dmg: 0, color: "#ffcd75", hit: new Set() });
          for (const e of this.enemies) {
            if (e.dead) continue;
            if (Math.hypot(e.x - p.x, e.y - p.y) < 250) {
              this.damage(e, KINDS[e.kind].isBoss ? 180 : 9999, 0, 0, false);
            }
          }
          sfx("nuke");
        }
      }
    }
    this.drops = this.drops.filter((dr) => !dr.done);

    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = Math.round(4 + this.level ** 1.4 * 2);
      this.pendingLevels++;
      sfx("level");
    }
    this.chests = this.chests.filter((c) => {
      if ((c.x - p.x) ** 2 + (c.y - p.y) ** 2 > 100) return true;
      this.pendingLevels++;
      this.gold += Math.round(15 * p.goldMul);
      this.flashScreen("#ffcd75", 0.2);
      for (let i = 0; i < 16; i++) this.particle(c.x, c.y, i % 2 ? "#ffcd75" : "#f4f4f4", 80);
      sfx("level", 1.5);
      return false;
    });
    this.xp = Math.floor(this.xp * 100) / 100;
  }

  private makeDraft(): Card[] {
    const evos: Card[] = [], rest: Card[] = [];
    const ownedW = WEAPON_IDS.filter((id) => this.wl[id] > 0).length, ownedP = PASSIVE_IDS.filter((id) => this.pl[id] > 0).length;
    for (const id of WEAPON_IDS) {
      const w = WEAPONS[id], L = this.wl[id];
      if (L === 8 && this.pl[w.passive] > 0 && !this.evo.has(id)) {
        evos.push({ kind: "evo", id, title: w.evo, desc: w.evoDesc, level: 9 });
      } else if (L < 8 && (L > 0 || ownedW < 4)) {
        rest.push({
          kind: "weapon",
          id,
          title: w.name,
          desc: L ? `Level ${L + 1} (${w.desc})` : w.desc,
          level: L + 1,
          synergy: L === 0 ? synergyHintForWeapon(id, this.wl) : undefined,
        });
      }
    }
    for (const id of PASSIVE_IDS) {
      const L = this.pl[id];
      if (L < 5 && (L > 0 || ownedP < 4)) rest.push({ kind: "passive", id, title: PASSIVES[id].name, desc: PASSIVES[id].desc, level: L + 1 });
    }
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const cards = [...evos, ...rest].slice(0, 3);
    return cards.length ? cards : [{ kind: "heal", id: "heal", title: "Field Rations", desc: "Restore 40 HP", level: 0 }];
  }

  // ---------- fx ----------
  private particle(x: number, y: number, color: string, speed: number, up = 70) {
    if (this.particles.length > 450) return;
    const a = Math.random() * Math.PI * 2, s = 15 + Math.random() * speed;
    const maxLife = 0.25 + Math.random() * 0.35;
    const recycled = this.particlePool.pop();
    if (recycled) {
      recycled.x = x; recycled.y = y;
      recycled.vx = Math.cos(a) * s; recycled.vy = Math.sin(a) * s;
      recycled.life = maxLife; recycled.maxLife = maxLife;
      recycled.color = color; recycled.h = 4; recycled.vh = up * (0.5 + Math.random());
      this.particles.push(recycled);
    } else {
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: maxLife, maxLife, color,
        h: 4, vh: up * (0.5 + Math.random()),
      });
    }
  }
  private updateFx(dt: number) {
    for (const q of this.particles) {
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.9; q.vy *= 0.9;
      q.vh -= 260 * dt; q.h += q.vh * dt;
      if (q.h < 0.5) { q.h = 0.5; q.vh = -q.vh * 0.35; }
    }
    this.compact(this.particles, (q) => q.life > 0, this.particlePool, 450);
    for (const pf of this.poofs) pf.t += dt;
    this.compact(this.poofs, (pf) => pf.t < pf.dur);
    for (const de of this.dyingEnemies) de.t += dt;
    this.compact(this.dyingEnemies, (de) => de.t < de.dur);
    for (const gh of this.ghosts) gh.life -= dt;
    this.compact(this.ghosts, (gh) => gh.life > 0);
    for (const t of this.texts) {
      t.life -= dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.vx *= Math.exp(-5 * dt);
      t.vy *= Math.exp(-2.2 * dt);
    }
    this.compact(this.texts, (t) => t.life > 0, this.textPool, 80);
    for (const b of this.bolts) b.life -= dt;
    this.compact(this.bolts, (b) => b.life > 0);
    for (const bm of this.bossBeams) bm.life -= dt;
    this.compact(this.bossBeams, (bm) => bm.life > 0);
    for (const bm of this.playerBeams) bm.life -= dt;
    this.compact(this.playerBeams, (bm) => bm.life > 0);
    for (const sa of this.slashArcs) sa.life -= dt;
    this.compact(this.slashArcs, (sa) => sa.life > 0, this.slashPool, 32);
    for (const bc of this.brassCasings) {
      bc.life -= dt;
      bc.x += bc.vx * dt;
      bc.y += bc.vy * dt;
      bc.vx *= 0.94;
      bc.vy *= 0.94;
      bc.vh -= 260 * dt;
      bc.h += bc.vh * dt;
      bc.rx += dt * 18;
      bc.ry += dt * 14;
      if (bc.h < 0.6) {
        bc.h = 0.6;
        bc.vh = -bc.vh * 0.42;
      }
    }
    this.compact(this.brassCasings, (bc) => bc.life > 0, this.casingPool, 40);
  }
}
