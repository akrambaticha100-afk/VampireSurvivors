import { mulberry32, type Modifier } from "@/lib/daily";
import { computeBonuses, defaultMeta, type RunBonuses } from "@/lib/meta";
import { DIFFICULTIES, RUN_LENGTH, type DifficultyId, type RunMode } from "@/lib/run";
import { loadSprites, drawNumber, grassTiles, type Sprite, type Sprites } from "./sprites";
import { setMusicState, sfx, startMusic, stopMusic } from "./audio";

export const VIEW_W = 384;
export const VIEW_H = 216;
const STEP = 1 / 60;
const MAX_ENEMIES = 350;
const CELL = 24;

export type WeaponId =
  | "pulse" | "orbit" | "arc" | "nova" | "homing" | "rail"
  | "boomerang" | "flask" | "frost" | "meteor"
  | "axe" | "bow" | "shotgun" | "ak47" | "laser";

export type PassiveId =
  | "overclock" | "thrusters" | "crit" | "armor" | "magnet" | "amp"
  | "reach" | "duration" | "thorns" | "might";

export const WEAPONS: Record<WeaponId, { name: string; desc: string; passive: PassiveId; evo: string; evoDesc: string }> = {
  pulse: { name: "Pulse Rifle", desc: "Shoots the nearest enemy", passive: "overclock", evo: "Hyper Gatling", evoDesc: "Piercing rapid bullet stream" },
  orbit: { name: "Orbit Blades", desc: "Blades circle around you", passive: "thrusters", evo: "Sawstorm", evoDesc: "6 fast, heavy vortex blades" },
  arc: { name: "Chain Arc", desc: "Lightning that bounces", passive: "crit", evo: "Tempest", evoDesc: "Rapid 10-bounce lightning storms" },
  nova: { name: "Nova Ring", desc: "Expanding shockwave", passive: "armor", evo: "Supernova", evoDesc: "Massive frequent shockwaves" },
  homing: { name: "Homing Swarm", desc: "Seeking explosive missiles", passive: "magnet", evo: "Hellfire", evoDesc: "Cluster-blast missile volleys" },
  rail: { name: "Rail Lance", desc: "Piercing beam where you move", passive: "amp", evo: "Ion Cannon", evoDesc: "Wide devastating plasma beam" },
  boomerang: { name: "Cross Blade", desc: "Spinning blade curves back", passive: "reach", evo: "Starlight Chakram", evoDesc: "4 giant returning chakrams" },
  flask: { name: "Alchemist Flask", desc: "Leaves damaging acid pools", passive: "duration", evo: "Plague Miasma", evoDesc: "Spreading volatile acid zones" },
  frost: { name: "Frost Aura", desc: "Chills and damages nearby foes", passive: "thorns", evo: "Absolute Zero", evoDesc: "Deep-freeze blizzard field" },
  meteor: { name: "Skyfire Tome", desc: "Calls meteors onto foes", passive: "might", evo: "Cataclysm", evoDesc: "Relentless burning meteor rain" },
  axe: { name: "Battle Axe", desc: "Heavy spinning thrown axe", passive: "might", evo: "Executioner", evoDesc: "Giant twin cleaving axes" },
  bow: { name: "Hunter Bow", desc: "Fast piercing energy arrows", passive: "crit", evo: "Starfall Bow", evoDesc: "Multi-shot piercing arrow volley" },
  shotgun: { name: "Shotgun", desc: "Wide pellet blast with knockback", passive: "reach", evo: "Hellstorm Flak", evoDesc: "10-pellet devastating flak burst" },
  ak47: { name: "AK-47", desc: "Rapid automatic ballistic fire", passive: "overclock", evo: "Overdrive Rifle", evoDesc: "Hyper-velocity piercing stream" },
  laser: { name: "Ion Laser", desc: "Instant piercing energy beam", passive: "amp", evo: "Solar Beam", evoDesc: "Massive screen-wide disintegrator" },
};

export const PASSIVES: Record<PassiveId, { name: string; desc: string }> = {
  overclock: { name: "Overclock", desc: "-8% weapon cooldown" },
  thrusters: { name: "Thrusters", desc: "+10% move speed" },
  crit: { name: "Crit Lens", desc: "+8% crit chance" },
  armor: { name: "Armor Core", desc: "+20% max HP & regen" },
  magnet: { name: "Magnet", desc: "+30% pickup range" },
  amp: { name: "XP Amp", desc: "+12% XP gain" },
  reach: { name: "Astral Reach", desc: "+14% weapon area & size" },
  duration: { name: "Chrono Vial", desc: "+18% effect duration" },
  thorns: { name: "Ward Sigil", desc: "-8% dmg taken, chills foes" },
  might: { name: "Power Gauntlet", desc: "+12% weapon damage" },
};

export type Card = {
  kind: "weapon" | "passive" | "evo" | "heal";
  id: string;
  title: string;
  desc: string;
  level: number;
  synergy?: string;
};
export type Hud = {
  hp: number; maxHp: number; xp: number; xpNext: number; level: number; time: number; kills: number; gold: number;
  dash: number; paused: boolean; rerolls: number; revives: number; overdrive: boolean;
  healFlash?: boolean; growthScale?: number; shrineActive?: boolean;
  minimap?: {
    player: [number, number];
    bosses: [number, number][];
    props: [number, number][];
    shrine?: [number, number];
    city?: "tokyo" | "paris" | "gotham";
    cyberBlocks?: [number, number, number, number][];
    halfSize: number;
    pois?: [number, number, boolean][];
    lore?: [number, number, boolean][];
    missionGoal?: [number, number];
  };
  mission?: {
    id: string;
    title: string;
    variant: string;
    distance: number;
    bearingDeg: number;
    goalX: number;
    goalY: number;
    timeLeft?: number;
    escortHp?: number;
    escortMaxHp?: number;
    gateBossActive?: boolean;
    checkpointName?: string;
    flawless: boolean;
  };
  district?: { id: string; name: string; subtitle: string; accent: string; bannerT: number };
  weather?: { kind: string; label: string; phase: string };
  worldMap?: {
    biome: string;
    player: [number, number];
    halfSize: number;
    districts: { id: string; name: string; subtitle: string; accent: string; x: number; y: number; r: number; discovered: boolean }[];
    pois: { id: string; name: string; kind: string; x: number; y: number; secret: boolean; discovered: boolean }[];
    lore: { id: string; title: string; x: number; y: number; collected: boolean }[];
    fogCells: string[];
    discoveredPois: number;
    totalPois: number;
    collectedLore: number;
    totalLore: number;
  };
  boss: { ratio: number; name: string; crystals?: number } | null;
  banner: { text: string; color: string } | null;
  weapons: { id: WeaponId; level: number; evo: boolean; cdRatio?: number }[];
  passives: { id: PassiveId; level: number }[];
};
export type RunResult = {
  time: number;
  kills: number;
  level: number;
  gold: number;
  won: boolean;
  mode: RunMode;
  difficulty: DifficultyId;
  damageDealt?: number;
  bossesKilled?: number;
  evolutions?: number;
  synergies?: number;
  weaponsSummary?: { name: string; level: number; evo: boolean }[];
  discoveredDistricts?: string[];
  discoveredPois?: string[];
  collectedLore?: string[];
  missionId?: string;
  missionTitle?: string;
  missionVariant?: string;
  missionFlawless?: boolean;
  failReason?: string;
};
export type Callbacks = {
  onHud(h: Hud): void;
  onDraft(cards: Card[]): void;
  onEnd(r: RunResult): void;
  onMilestone?(): void;
};

type AnimKey =
  | "slime" | "bat" | "beetle" | "eye" | "tank" | "wraith" | "bomber" | "shaman" | "knight"
  | "bossSlime" | "skull" | "bossGolem" | "bossDragon";

type Kind =
  | "slime" | "bat" | "beetle" | "eye" | "tank" | "wraith" | "bomber" | "shaman" | "knight"
  | "bossSlime" | "bossLich" | "bossGolem" | "bossDragon";

const BOSS_ORDER: Kind[] = ["bossSlime", "bossLich", "bossGolem", "bossDragon"];

const KINDS: Record<Kind, {
  hp: number; speed: number; dmg: number; xp: number; r: number; scale: number;
  sprite: AnimKey; flying?: boolean; isBoss?: boolean; bossName?: string;
  kbResist?: number; colors: [string, string]; animHz: number;
}> = {
  slime: { hp: 12, speed: 24, dmg: 8, xp: 1, r: 4, scale: 1, sprite: "slime", colors: ["#a7f070", "#38b764"], animHz: 4.5 },
  bat: { hp: 7, speed: 46, dmg: 5, xp: 1, r: 4, scale: 1, sprite: "bat", flying: true, colors: ["#5d275d", "#b13e53"], animHz: 9 },
  beetle: { hp: 30, speed: 21, dmg: 12, xp: 3, r: 4, scale: 1, sprite: "beetle", colors: ["#ef7d57", "#b13e53"], animHz: 7 },
  wraith: { hp: 24, speed: 30, dmg: 9, xp: 3, r: 4, scale: 1, sprite: "wraith", flying: true, colors: ["#73eff7", "#257179"], animHz: 4 },
  bomber: { hp: 18, speed: 42, dmg: 8, xp: 3, r: 4, scale: 1, sprite: "bomber", colors: ["#ef7d57", "#ffcd75"], animHz: 8 },
  eye: { hp: 24, speed: 26, dmg: 8, xp: 3, r: 4, scale: 1, sprite: "eye", flying: true, colors: ["#94b0c2", "#73eff7"], animHz: 3.5 },
  shaman: { hp: 38, speed: 20, dmg: 10, xp: 5, r: 5, scale: 1, sprite: "shaman", colors: ["#5d275d", "#ffcd75"], animHz: 3.5 },
  tank: { hp: 120, speed: 14, dmg: 20, xp: 8, r: 8, scale: 2, sprite: "tank", kbResist: 0.5, colors: ["#ef7d57", "#ffcd75"], animHz: 3 },
  knight: { hp: 75, speed: 23, dmg: 16, xp: 6, r: 5, scale: 1, sprite: "knight", kbResist: 0.65, colors: ["#94b0c2", "#333c57"], animHz: 5 },
  bossSlime: {
    hp: 750, speed: 21, dmg: 24, xp: 50, r: 14, scale: 3, sprite: "bossSlime",
    isBoss: true, bossName: "SLIME SOVEREIGN", kbResist: 1, colors: ["#a7f070", "#ffcd75"], animHz: 3.5,
  },
  bossLich: {
    hp: 1050, speed: 23, dmg: 28, xp: 65, r: 14, scale: 3, sprite: "skull", flying: true,
    isBoss: true, bossName: "ARCH-LICH MORVEX", kbResist: 1, colors: ["#f4f4f4", "#73eff7"], animHz: 4,
  },
  bossGolem: {
    hp: 1450, speed: 19, dmg: 34, xp: 80, r: 15, scale: 3, sprite: "bossGolem",
    isBoss: true, bossName: "IRON COLOSSUS", kbResist: 1, colors: ["#94b0c2", "#ef7d57"], animHz: 3,
  },
  bossDragon: {
    hp: 1850, speed: 28, dmg: 36, xp: 100, r: 15, scale: 3, sprite: "bossDragon", flying: true,
    isBoss: true, bossName: "CRIMSON WYRM", kbResist: 1, colors: ["#b13e53", "#ef7d57"], animHz: 5,
  },
};

type Enemy = {
  kind: Kind; x: number; y: number; hp: number; maxHp: number; r: number;
  flash: number; t: number; state: number; dx: number; dy: number; orbitCd: number;
  chill: number; phase: number; dead: boolean;
};
type Shot = {
  x: number; y: number; vx: number; vy: number; dmg: number; pierce: number; life: number; maxLife: number;
  r: number; color: string; homing: boolean; boomerang?: boolean; aoe: number; hit: Set<Enemy>;
};
type Bullet = { x: number; y: number; vx: number; vy: number; life: number; color: string; dmg: number };
type Zone = { x: number; y: number; r: number; dmg: number; life: number; maxLife: number; tickCd: number; color: string };
type Meteor = { tx: number; ty: number; delay: number; maxDelay: number; r: number; dmg: number; burn: boolean };
type Gem = { x: number; y: number; v: number; vacuum?: boolean };
type DropKind = "coin" | "pouch" | "meat" | "vacuum" | "bomb";
type Drop = { kind: DropKind; x: number; y: number; v: number; vacuum?: boolean; done?: boolean };
type Brazier = { key: number; x: number; y: number; hp: number; flash: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string };
type Poof = { x: number; y: number; t: number; dur: number; scale: number };
type Ghost = { x: number; y: number; face: number; frame: number; life: number };
type Text = { x: number; y: number; n: number; life: number; color: string };
type Ring = { x: number; y: number; r: number; max: number; dmg: number; color: string; hit: Set<Enemy> };
type Bolt = { pts: number[]; life: number };
type RenderItem = { sortY: number; draw: () => void };

const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
const PASSIVE_IDS = Object.keys(PASSIVES) as PassiveId[];

function cellHash(seed: number, gx: number, gy: number): number {
  let h = (seed ^ Math.imul(gx, 0x27d4eb2d) ^ Math.imul(gy, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export class Game {
  private ctx: CanvasRenderingContext2D;
  private spr: Sprites;
  private tiles: HTMLCanvasElement[];
  private worldSeed: number;
  private rng: () => number;
  private m: Required<Omit<Modifier, "name" | "desc">>;
  private bonuses: RunBonuses;
  private runMode: RunMode = "standard";
  private difficulty: DifficultyId = "normal";
  private rerollsLeft = 0;
  private revivesLeft = 0;
  private overdrive = false;
  private awaitingOverdrive = false;
  private nextOverdriveBoss = RUN_LENGTH + 90;

  private p = {
    x: 0, y: 0, hp: 100, maxHp: 100, speed: 60, might: 1, cd: 1, area: 1, dur: 1, dmgTaken: 1,
    magnet: 24, xpMul: 1, goldMul: 1, crit: 0.05, regen: 0, iframe: 0, dashCd: 0, dashT: 0,
    face: 1, dirX: 1, dirY: 0, moving: false, walkT: 0, ghostCd: 0,
  };
  private wl = Object.fromEntries(WEAPON_IDS.map((id) => [id, 0])) as Record<WeaponId, number>;
  private wt = Object.fromEntries(WEAPON_IDS.map((id) => [id, 0])) as Record<WeaponId, number>;
  private pl = Object.fromEntries(PASSIVE_IDS.map((id) => [id, 0])) as Record<PassiveId, number>;
  private evo = new Set<WeaponId>();
  private orbitAngle = 0;
  private frostTick = 0;
  private manualFiring = false;
  private fireQueued = false;
  private aimDir: { x: number; y: number } | null = null;
  private aimTouchId: number | null = null;

  private enemies: Enemy[] = [];
  private shots: Shot[] = [];
  private bullets: Bullet[] = [];
  private zones: Zone[] = [];
  private meteors: Meteor[] = [];
  private gems: Gem[] = [];
  private drops: Drop[] = [];
  private braziers = new Map<number, Brazier>();
  private brokenBraziers = new Set<number>();
  private chests: { x: number; y: number }[] = [];
  private particles: Particle[] = [];
  private poofs: Poof[] = [];
  private ghosts: Ghost[] = [];
  private texts: Text[] = [];
  private rings: Ring[] = [];
  private bolts: Bolt[] = [];
  private grid = new Map<number, Enemy[]>();

  private time = 0;
  private kills = 0;
  private gold = 0;
  private level = 1;
  private xp = 0;
  private xpNext = 6;
  private pendingLevels = 0;
  private spawnAcc = 0;
  private bossesSpawned = 0;
  private gemCombo = 0;
  private shake = 0;
  private hitStop = 0;
  private hitStopCd = 0;
  private screenFlash: { color: string; alpha: number } | null = null;
  private banner: { text: string; color: string; life: number } | null = null;

  private keys = new Set<string>();
  private joy: { ox: number; oy: number; x: number; y: number; id: number } | null = null;
  private paused = false;
  private drafting = false;
  private over = false;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private hudAt = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    seed: number,
    modifier: Modifier | null,
    private cb: Callbacks,
    bonuses?: RunBonuses,
    mode: RunMode = "standard",
    difficulty: DifficultyId = "normal",
  ) {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    this.ctx = canvas.getContext("2d")!;
    this.worldSeed = seed >>> 0;
    this.rng = mulberry32(seed);
    this.runMode = mode;
    this.difficulty = mode === "daily" ? "normal" : difficulty;
    const diff = DIFFICULTIES[this.difficulty];
    this.bonuses = bonuses ?? computeBonuses(defaultMeta(), mode === "daily");
    this.rerollsLeft = this.bonuses.rerolls;
    this.revivesLeft = this.bonuses.revives;
    this.spr = loadSprites(this.bonuses.heroId);
    this.tiles = grassTiles(mulberry32(seed ^ 0x9e3779b9));
    this.m = {
      might: 1,
      maxHp: 1,
      cooldown: 1,
      magnet: 1,
      xp: 1,
      enemySpeed: 1,
      enemyHp: 1,
      spawn: 1,
      ...modifier,
    };
    this.m.enemyHp *= diff.enemyHp;
    this.m.enemySpeed *= diff.enemySpeed;
    this.m.spawn *= diff.spawn;
    this.wl[this.bonuses.startWeapon] = 1;
    this.recalc();
    this.p.hp = this.p.maxHp;

    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKey);
    window.addEventListener("blur", this.onBlur);
    canvas.addEventListener("pointerdown", this.onPointer);
    canvas.addEventListener("pointermove", this.onPointer);
    canvas.addEventListener("pointerup", this.onPointer);
    canvas.addEventListener("pointercancel", this.onPointer);
    this.last = performance.now();
    startMusic();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    stopMusic();
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKey);
    window.removeEventListener("blur", this.onBlur);
    this.canvas.removeEventListener("pointerdown", this.onPointer);
    this.canvas.removeEventListener("pointermove", this.onPointer);
    this.canvas.removeEventListener("pointerup", this.onPointer);
    this.canvas.removeEventListener("pointercancel", this.onPointer);
  }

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
    this.last = performance.now();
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
    this.last = performance.now();
  }

  private announce(text: string, color: string) {
    this.banner = { text, color, life: 2.4 };
    this.emitHud();
  }

  private flashScreen(color: string, alpha: number) {
    this.screenFlash = { color, alpha };
  }

  // ---------- input ----------
  private onBlur = () => {
    this.keys.clear();
    this.manualFiring = false;
    this.fireQueued = false;
    this.aimTouchId = null;
    this.joy = null;
  };

  private onKey = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
    if (e.type === "keydown") {
      if (k === "escape" || k === "p") { if (!e.repeat) this.togglePause(); return; }
      if (k === "shift" && !e.repeat) this.tryDash();
      if (k === " ") {
        this.manualFiring = true;
        if (!e.repeat) this.fireQueued = true;
      }
      this.keys.add(k);
    } else {
      if (k === " ") this.manualFiring = false;
      this.keys.delete(k);
    }
  };

  private onPointer = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * VIEW_W, y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    const dx = x - VIEW_W * 0.5;
    const dy = y - VIEW_H * 0.5;
    const dl = Math.hypot(dx, dy);

    if (e.pointerType === "mouse") {
      if (dl > 0.5) this.aimDir = { x: dx / dl, y: dy / dl };
      if (e.type === "pointerdown" && e.button === 0) {
        this.manualFiring = true;
        this.fireQueued = true;
      } else if (e.type === "pointerup" || e.type === "pointercancel") {
        this.manualFiring = false;
      }
      return;
    }

    if (e.type === "pointerdown") {
      if (x > VIEW_W * 0.5 && this.aimTouchId === null) {
        this.aimTouchId = e.pointerId;
        if (dl > 0.5) this.aimDir = { x: dx / dl, y: dy / dl };
        this.manualFiring = true;
        this.fireQueued = true;
        return;
      }
      if (this.joy) this.tryDash();
      else this.joy = { ox: x, oy: y, x, y, id: e.pointerId };
    } else if (this.aimTouchId === e.pointerId) {
      if (e.type === "pointermove") {
        if (dl > 0.5) this.aimDir = { x: dx / dl, y: dy / dl };
      } else {
        this.aimTouchId = null;
        this.manualFiring = false;
      }
    } else if (this.joy && e.pointerId === this.joy.id) {
      if (e.type === "pointermove") { this.joy.x = x; this.joy.y = y; } else this.joy = null;
    }
  };

  private tryDash() {
    if (this.p.dashCd > 0 || this.paused || this.drafting) return;
    this.p.dashT = 0.18;
    this.p.dashCd = 1.4;
    this.p.iframe = Math.max(this.p.iframe, 0.3);
    sfx("dash");
  }

  // ---------- loop ----------
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min((now - this.last) / 1000, 0.25);
    this.last = now;
    if (this.screenFlash) {
      this.screenFlash.alpha -= dt * 1.4;
      if (this.screenFlash.alpha <= 0) this.screenFlash = null;
    }
    if (!this.paused && !this.drafting && !this.over && !this.awaitingOverdrive) {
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
        }
      }
    }
    this.render();
    if (now - this.hudAt > 100) { this.hudAt = now; this.emitHud(); }
  };

  private emitHud() {
    const boss = this.enemies.find((e) => KINDS[e.kind].isBoss && !e.dead);
    setMusicState(Boolean(boss) || this.overdrive, this.paused || this.drafting || this.awaitingOverdrive);
    this.cb.onHud({
      hp: Math.ceil(this.p.hp), maxHp: Math.round(this.p.maxHp), xp: this.xp, xpNext: this.xpNext,
      level: this.level, time: Math.floor(this.time), kills: this.kills, gold: this.gold,
      dash: 1 - Math.max(0, this.p.dashCd) / 1.4, paused: this.paused,
      rerolls: this.rerollsLeft, revives: this.revivesLeft, overdrive: this.overdrive,
      boss: boss ? { ratio: Math.max(0, boss.hp / boss.maxHp), name: KINDS[boss.kind].bossName ?? "BOSS" } : null,
      banner: this.banner ? { text: this.banner.text, color: this.banner.color } : null,
      weapons: WEAPON_IDS.filter((id) => this.wl[id] > 0).map((id) => ({ id, level: this.wl[id], evo: this.evo.has(id) })),
      passives: PASSIVE_IDS.filter((id) => this.pl[id] > 0).map((id) => ({ id, level: this.pl[id] })),
    });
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

  private update(dt: number) {
    const p = this.p;
    this.time += dt;
    this.hitStopCd = Math.max(0, this.hitStopCd - dt);
    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = null;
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

    let mx = 0, my = 0;
    const k = this.keys;
    if (k.has("a") || k.has("arrowleft")) mx--;
    if (k.has("d") || k.has("arrowright")) mx++;
    if (k.has("w") || k.has("arrowup")) my--;
    if (k.has("s") || k.has("arrowdown")) my++;
    if (this.joy) {
      const jx = this.joy.x - this.joy.ox, jy = this.joy.y - this.joy.oy, jl = Math.hypot(jx, jy);
      if (jl > 3) { mx = jx / Math.max(jl, 16); my = jy / Math.max(jl, 16); }
    }
    const ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; }
    p.moving = ml > 0.05;
    if (p.moving) {
      const n = Math.hypot(mx, my);
      p.dirX = mx / n; p.dirY = my / n;
      p.walkT += dt * (p.dashT > 0 ? 18 : 9);
    } else {
      p.walkT = 0;
    }
    if (mx) p.face = Math.sign(mx);
    const sp = p.speed * (p.dashT > 0 ? 3.5 : 1);
    p.x += mx * sp * dt;
    p.y += my * sp * dt;

    if (p.dashT > 0) {
      p.ghostCd -= dt;
      if (p.ghostCd <= 0) {
        p.ghostCd = 0.035;
        const frame = p.moving ? 1 + (Math.floor(p.walkT) % 2) : 0;
        this.ghosts.push({ x: p.x, y: p.y, face: p.face, frame, life: 0.16 });
      }
    }
    p.dashT -= dt; p.dashCd -= dt; p.iframe -= dt;
    p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
    this.shake = Math.max(0, this.shake - dt * 22);

    this.syncBraziers(dt);
    this.spawn(dt);
    this.rebuildGrid();
    this.updateEnemies(dt);
    this.updateWeapons(dt);
    this.updateShots(dt);
    this.updatePickups(dt);
    this.updateFx(dt);
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  // ---------- destructible world braziers ----------
  private syncBraziers(dt: number) {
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
        this.braziers.set(bk, { key: bk, x: gx * 32 + ox, y: gy * 32 + oy, hp: 10, flash: 0 });
      }
    }
    for (const [bk, br] of this.braziers) {
      br.flash = Math.max(0, br.flash - dt);
      if (Math.hypot(br.x - this.p.x, br.y - this.p.y) > 360) this.braziers.delete(bk);
    }
  }

  private hitBraziers(x: number, y: number, r: number, dmg: number): boolean {
    let hitAny = false;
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

  private spawnBrazierDrop(x: number, y: number) {
    const roll = this.rng();
    if (roll < 0.34) this.drops.push({ kind: "meat", x, y, v: 30 });
    else if (roll < 0.52) this.drops.push({ kind: "pouch", x, y, v: 10 });
    else if (roll < 0.78) this.drops.push({ kind: "coin", x, y, v: 3 });
    else if (roll < 0.91) this.drops.push({ kind: "vacuum", x, y, v: 1 });
    else this.drops.push({ kind: "bomb", x, y, v: 1 });
  }

  // ---------- spawning ----------
  private spawn(dt: number) {
    const t = this.time;
    const overMin = this.overdrive ? Math.max(0, (t - RUN_LENGTH) / 60) : 0;
    if (this.bossesSpawned < 4 && t >= (this.bossesSpawned + 1) * 120) {
      const bossKind = BOSS_ORDER[this.bossesSpawned % BOSS_ORDER.length];
      this.bossesSpawned++;
      this.addEnemy(bossKind);
      this.announce(`⚠ ${KINDS[bossKind].bossName} APPROACHES!`, "#ef7d57");
      this.shake = Math.max(this.shake, 6);
      sfx("boss");
    } else if (this.overdrive && t >= this.nextOverdriveBoss) {
      this.nextOverdriveBoss += 90;
      const count = overMin >= 3 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const bossKind = BOSS_ORDER[(this.bossesSpawned + i) % BOSS_ORDER.length];
        this.addEnemy(bossKind);
      }
      this.bossesSpawned += count;
      this.announce(count > 1 ? "⚠ TWIN OVERDRIVE BOSSES!" : "⚠ OVERDRIVE BOSS!", "#ef7d57");
      this.shake = Math.max(this.shake, 7);
      sfx("boss", 1.1);
    }
    const maxRate = this.overdrive ? Math.min(28, 15 + overMin * 2.4) : 15;
    this.spawnAcc += dt * Math.min(maxRate, 1.2 + t / 24) * this.m.spawn;
    const pool: Kind[] = ["slime", "slime"];
    if (t > 25) pool.push("bat", "bat");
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

  private addEnemy(kind: Kind, x?: number, y?: number) {
    const a = this.rng() * Math.PI * 2;
    const k = KINDS[kind];
    const overMin = this.overdrive ? Math.max(0, (this.time - RUN_LENGTH) / 60) : 0;
    const hp = k.hp * (1 + this.time / 90) * (1 + overMin * 0.55) * this.m.enemyHp;
    this.enemies.push({
      kind, x: x ?? this.p.x + Math.cos(a) * 230, y: y ?? this.p.y + Math.sin(a) * 230,
      hp, maxHp: hp, r: k.r, flash: 0, t: 1 + this.rng() * 2, state: 0, dx: 0, dy: 0,
      orbitCd: 0, chill: 0, phase: this.rng() * 10, dead: false,
    });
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
    const reach = r + 15;
    for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++)
      for (let cy = Math.floor((y - reach) / CELL); cy <= Math.floor((y + reach) / CELL); cy++)
        for (const e of this.grid.get(this.key(cx, cy)) ?? [])
          if (!e.dead && (e.x - x) ** 2 + (e.y - y) ** 2 < (r + e.r) ** 2) fn(e);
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
    for (const e of this.enemies) {
      if (e.dead) continue;
      const k = KINDS[e.kind];
      e.flash -= dt; e.orbitCd -= dt; e.t -= dt; e.chill = Math.max(0, e.chill - dt);
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      const chillMul = e.chill > 0 ? (this.evo.has("frost") ? 0.45 : 0.6) : 1;
      const overMin = this.overdrive ? Math.max(0, (this.time - RUN_LENGTH) / 60) : 0;
      const overSpeed = 1 + Math.min(0.75, overMin * 0.1);
      const sp = k.speed * this.m.enemySpeed * chillMul * overSpeed;
      let vx = ux * sp, vy = uy * sp;

      if (d > 420 && !k.isBoss) {
        const a = this.rng() * Math.PI * 2;
        e.x = p.x + Math.cos(a) * 230; e.y = p.y + Math.sin(a) * 230;
        continue;
      }

      if (e.kind === "bat") {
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
        if (e.state === 0 && e.t <= 0) { e.state = 1; e.t = 0.45; e.dx = ux * 115; e.dy = uy * 115; }
        else if (e.state === 1) {
          vx = e.dx; vy = e.dy;
          if (e.t <= 0) {
            e.state = 0; e.t = 2.8;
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
          e.t = 2.9;
          e.state = (e.state + 1) % 3;
          if (e.state === 0 && d > 60) {
            this.poofs.push({ x: e.x, y: e.y, t: 0, dur: 0.25, scale: 2 });
            const a = this.rng() * Math.PI * 2;
            e.x = p.x + Math.cos(a) * 125; e.y = p.y + Math.sin(a) * 125;
            this.poofs.push({ x: e.x, y: e.y, t: 0, dur: 0.25, scale: 2 });
          }
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2 + e.state * 0.25;
            this.bullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 58, vy: Math.sin(a) * 58, life: 4.5, color: "#73eff7", dmg: 13 });
          }
        }
      } else if (e.kind === "bossGolem") {
        if (e.state === 0 && e.t <= 0) { e.state = 1; e.t = 0.6; }
        else if (e.state === 1) {
          vx = vy = 0;
          if (e.t <= 0) { e.state = 2; e.t = 0.5; e.dx = ux * 155; e.dy = uy * 155; }
        } else if (e.state === 2) {
          vx = e.dx; vy = e.dy;
          if (e.t <= 0) {
            e.state = 0; e.t = 2.6;
            this.shake = Math.max(this.shake, 4);
            const base = Math.atan2(uy, ux);
            for (let i = -2; i <= 2; i++) {
              const a = base + i * 0.25;
              this.bullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 75, vy: Math.sin(a) * 75, life: 4, color: "#ef7d57", dmg: 15 });
            }
          }
        }
      } else if (e.kind === "bossDragon") {
        vx += -uy * Math.sin(this.time * 3 + e.phase) * 26;
        vy += ux * Math.sin(this.time * 3 + e.phase) * 26;
        if (e.t <= 0) {
          e.t = 2.0;
          const base = Math.atan2(uy, ux);
          for (let i = -2; i <= 2; i++) {
            const a = base + i * 0.14;
            this.bullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 88, vy: Math.sin(a) * 88, life: 3.8, color: "#ef7d57", dmg: 14 });
          }
        }
      }

      e.x += vx * dt; e.y += vy * dt;

      if (!(e.kind === "wraith" && e.state === 1)) {
        this.near(e.x, e.y, e.r, (o) => {
          if (o === e || (o.kind === "wraith" && o.state === 1)) return;
          const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy) || 0.1, push = (e.r + o.r - od) * 0.3;
          if (push > 0 && !k.isBoss) { e.x += (ox / od) * push; e.y += (oy / od) * push; }
        });
      }
      if (d < e.r + 4) this.hurt(k.dmg, e);
    }
  }

  private damage(e: Enemy, base: number, kx = 0, ky = 0, allowHitStop = true) {
    if (e.dead) return;
    const crit = Math.random() < this.p.crit;
    const dmg = Math.max(1, Math.round(base * this.p.might * (crit ? 2 : 1)));
    e.hp -= dmg;
    e.flash = 0.1;
    const resist = KINDS[e.kind].kbResist ?? 0;
    if (resist < 1) {
      e.x += kx * (1 - resist);
      e.y += ky * (1 - resist);
    }
    if (this.texts.length < 75) {
      this.texts.push({ x: e.x, y: e.y - 8, n: dmg, life: crit ? 0.62 : 0.48, color: crit ? "#ffcd75" : "#f4f4f4" });
    }
    if (crit && dmg >= 38 && allowHitStop && this.hitStopCd <= 0) {
      this.hitStop = Math.max(this.hitStop, 0.022);
      this.hitStopCd = 0.28;
      this.shake = Math.max(this.shake, 2.2);
      sfx("crit");
    } else {
      sfx("hit");
    }
    if (e.hp <= 0) this.kill(e);
  }

  private kill(e: Enemy) {
    e.dead = true;
    this.kills++;
    const k = KINDS[e.kind];
    if (this.poofs.length < 80) {
      this.poofs.push({ x: e.x, y: e.y, t: 0, dur: 0.24 + 0.05 * k.scale, scale: k.scale });
    }
    const [c1, c2] = k.colors;
    for (let i = 0; i < 8 * k.scale; i++) {
      this.particle(e.x, e.y, i % 3 === 0 ? "#f4f4f4" : i % 2 ? c1 : c2, 55 + 15 * k.scale);
    }
    if (this.gems.length < 400) this.gems.push({ x: e.x, y: e.y, v: k.xp });
    else this.gems[Math.floor(Math.random() * this.gems.length)].v += k.xp;

    if (e.kind === "tank") for (let i = 0; i < 3; i++) this.addEnemy("slime", e.x + (i - 1) * 6, e.y);

    if (k.isBoss) {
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
        p.iframe = 2.0;
        this.hitStop = 0.09;
        this.shake = 10;
        this.bullets = [];
        this.rings.push({ x: p.x, y: p.y, r: 6, max: 140, dmg: 85, color: "#ffcd75", hit: new Set() });
        this.flashScreen("#ffcd75", 0.45);
        this.announce("PHOENIX SIGIL REVIVAL!", "#ffcd75");
        sfx("powerup", 1.15);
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
      time: finalTime,
      kills: this.kills,
      level: this.level,
      gold: this.gold,
      won: won || this.overdrive,
      mode: this.runMode,
      difficulty: this.difficulty,
    });
  }

  // ---------- weapons ----------
  private aimAngle2D(maxRange = 220): number {
    const p = this.p;
    if (this.aimDir) return Math.atan2(this.aimDir.y, this.aimDir.x);
    const t = this.nearest(p.x, p.y, maxRange);
    if (t) return Math.atan2(t.y - p.y, t.x - p.x);
    return Math.atan2(p.dirY, p.dirX);
  }

  private updateWeapons(dt: number) {
    const p = this.p;
    const wantsFire = this.manualFiring || this.fireQueued;
    for (const id of WEAPON_IDS) {
      if (!this.wl[id] || id === "orbit" || id === "frost") continue;
      this.wt[id] = Math.max(0, this.wt[id] - dt);
      if (this.wt[id] <= 0 && wantsFire) {
        this.wt[id] = this.fire(id, this.wl[id], this.evo.has(id)) * p.cd;
      }
    }
    this.fireQueued = false;

    const orbitL = this.wl.orbit;
    if (orbitL > 0) {
      const E = this.evo.has("orbit");
      this.orbitAngle += dt * (E ? 5.2 : 3.2);
      const n = E ? 6 : orbitL + 1;
      const rad = 26 * p.area;
      for (let i = 0; i < n; i++) {
        const a = this.orbitAngle + (i / n) * Math.PI * 2, bx = p.x + Math.cos(a) * rad, by = p.y + Math.sin(a) * rad;
        this.hitBraziers(bx, by, 4.5 * p.area, 6);
        this.near(bx, by, 4.5 * p.area, (e) => {
          if (e.orbitCd > 0) return;
          e.orbitCd = 0.32;
          this.damage(e, E ? 18 : 6 + 3 * orbitL, Math.cos(a) * 4, Math.sin(a) * 4);
        });
      }
    }

    const frostL = this.wl.frost;
    if (frostL > 0) {
      const E = this.evo.has("frost");
      this.frostTick -= dt;
      if (this.frostTick <= 0) {
        this.frostTick = (E ? 0.35 : 0.55) * p.cd;
        const rad = (E ? 64 : 34 + 5 * frostL) * p.area;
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
      this.shots.push({
        x: p.x, y: p.y, vx, vy, dmg, pierce: 1, life, maxLife: life,
        r: 2 * p.area, color: "#73eff7", homing: false, aoe: 0, hit: new Set(), ...o,
      });
    };

    if (id === "axe") {
      const base = this.aimAngle2D(190);
      const count = E ? 3 : L >= 3 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const a = base + (i - (count - 1) / 2) * 0.28;
        shot(Math.cos(a) * 175, Math.sin(a) * 175, E ? 46 : 18 + 6 * L, { pierce: E ? 99 : 2 + L, r: (E ? 7 : 5) * p.area, life: 1.05, color: "#ef7d57" });
      }
      sfx("shoot", 0.72);
      return E ? 0.55 : 1.15 - 0.08 * L;
    }
    if (id === "bow") {
      const base = this.aimAngle2D(240);
      const count = E ? 3 : L >= 4 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const a = base + (i - (count - 1) / 2) * 0.14;
        shot(Math.cos(a) * 320, Math.sin(a) * 320, E ? 34 : 13 + 5 * L, { pierce: E ? 8 : 2 + Math.floor(L / 2), r: 2.8 * p.area, life: 1.05, color: "#a7f070" });
      }
      sfx("shoot", 1.35);
      return E ? 0.34 : 0.68 - 0.06 * L;
    }
    if (id === "shotgun") {
      const base = this.aimAngle2D(160);
      const pellets = E ? 9 : 4 + L;
      for (let i = 0; i < pellets; i++) {
        const frac = pellets > 1 ? i / (pellets - 1) - 0.5 : 0;
        const a = base + frac * 0.58;
        shot(Math.cos(a) * 250, Math.sin(a) * 250, E ? 18 : 7 + 2.5 * L, { pierce: E ? 2 : 1, r: 2.1 * p.area, life: 0.36, color: "#ffcd75" });
      }
      sfx("boom", 1.35);
      return E ? 0.55 : 1.08 - 0.07 * L;
    }
    if (id === "ak47") {
      const base = this.aimAngle2D(230);
      const a = base + (Math.random() - 0.5) * 0.13;
      shot(Math.cos(a) * 310, Math.sin(a) * 310, E ? 16 : 6 + 2.5 * L, { pierce: E ? 3 : 1, r: 1.85 * p.area, life: 0.85, color: "#ffcd75" });
      sfx("shoot", 1.25);
      return E ? 0.08 : 0.165 - 0.014 * L;
    }
    if (id === "laser") {
      const a = this.aimAngle2D(240);
      shot(Math.cos(a) * 420, Math.sin(a) * 420, E ? 44 : 16 + 6 * L, { pierce: 999, r: (E ? 6 : 3.5) * p.area, life: 0.45, color: E ? "#ffcd75" : "#73eff7" });
      sfx("shoot", 0.65);
      return E ? 0.42 : 0.88 - 0.07 * L;
    }
    if (id === "pulse") {
      const base = this.aimAngle2D(200), count = E ? 1 : 1 + Math.floor((L - 1) / 2);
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
        this.meteors.push({
          tx, ty, delay, maxDelay: delay, r: (E ? 32 : 20 + 2 * L) * p.area,
          dmg: E ? 52 : 22 + 8 * L, burn: E,
        });
      }
      return E ? 1.35 : 2.7 - 0.18 * L;
    }
    shot(p.dirX * 400, p.dirY * 400, E ? 72 : 25 + 12 * L, { pierce: 999, r: (E ? 8 : 3) * p.area, life: 0.6, color: "#a7f070" });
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
          sfx("boom");
        } else this.damage(e, s.dmg, s.vx * 0.01, s.vy * 0.01);
        if (--s.pierce <= 0) s.life = 0;
      });
    }
    this.shots = this.shots.filter((s) => s.life > 0);

    for (const b of this.bullets) {
      b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 25) { b.life = 0; this.hurt(b.dmg); }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);

    for (const r of this.rings) {
      r.r += 250 * dt;
      this.hitBraziers(r.x, r.y, r.r, r.dmg);
      this.near(r.x, r.y, r.r, (e) => {
        if (r.hit.has(e)) return;
        r.hit.add(e);
        const d = Math.hypot(e.x - r.x, e.y - r.y) || 1;
        this.damage(e, r.dmg, ((e.x - r.x) / d) * 10, ((e.y - r.y) / d) * 10);
      });
    }
    this.rings = this.rings.filter((r) => r.r < r.max);

    for (const z of this.zones) {
      z.life -= dt;
      z.tickCd -= dt;
      if (z.tickCd <= 0) {
        z.tickCd = 0.35;
        this.hitBraziers(z.x, z.y, z.r, z.dmg);
        this.near(z.x, z.y, z.r, (e) => this.damage(e, z.dmg, 0, 0, false));
      }
      if (Math.random() < 0.25) this.particle(z.x + (Math.random() - 0.5) * z.r * 1.4, z.y + (Math.random() - 0.5) * z.r * 1.4, z.color, 18);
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
        for (let i = 0; i < 14; i++) this.particle(mt.tx, mt.ty, i % 2 ? "#ef7d57" : "#ffcd75", 95);
        this.shake = Math.max(this.shake, 3.5);
        sfx("boom");
        if (mt.burn) {
          const life = 2.0 * p.dur;
          this.zones.push({ x: mt.tx, y: mt.ty, r: mt.r * 0.75, dmg: 12, life, maxLife: life, tickCd: 0.2, color: "#ef7d57" });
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
        const pullSp = d > 60 ? 275 : 175;
        g.x += (dx / d) * pullSp * dt;
        g.y += (dy / d) * pullSp * dt;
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
          this.texts.push({ x: p.x, y: p.y - 12, n: gain, life: 0.65, color: "#ffcd75" });
          sfx("coin", dr.kind === "pouch" ? 1.2 : 1);
        } else if (dr.kind === "meat") {
          const heal = Math.round(dr.v);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.texts.push({ x: p.x, y: p.y - 12, n: heal, life: 0.7, color: "#a7f070" });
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
          this.bullets = []; // vaporize enemy projectiles too!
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
      if (L === 5 && this.pl[w.passive] > 0 && !this.evo.has(id)) evos.push({ kind: "evo", id, title: w.evo, desc: w.evoDesc, level: 6 });
      else if (L < 5 && (L > 0 || ownedW < 4)) rest.push({ kind: "weapon", id, title: w.name, desc: L ? `Level ${L + 1} (${w.desc})` : w.desc, level: L + 1 });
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
  private particle(x: number, y: number, color: string, speed: number) {
    if (this.particles.length > 450) return;
    const a = Math.random() * Math.PI * 2, s = 15 + Math.random() * speed;
    const maxLife = 0.25 + Math.random() * 0.35;
    this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: maxLife, maxLife, color });
  }
  private updateFx(dt: number) {
    for (const q of this.particles) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.9; q.vy *= 0.9; }
    this.particles = this.particles.filter((q) => q.life > 0);
    for (const pf of this.poofs) pf.t += dt;
    this.poofs = this.poofs.filter((pf) => pf.t < pf.dur);
    for (const gh of this.ghosts) gh.life -= dt;
    this.ghosts = this.ghosts.filter((gh) => gh.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 20 * dt; }
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const b of this.bolts) b.life -= dt;
    this.bolts = this.bolts.filter((b) => b.life > 0);
  }

  // ---------- render ----------
  private render() {
    const { ctx, p, spr } = this;
    ctx.imageSmoothingEnabled = false;
    const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0, sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const cx = Math.round(p.x - VIEW_W / 2 + sx), cy = Math.round(p.y - VIEW_H / 2 + sy);

    const draw = (s: Sprite, x: number, y: number, scale = 1, mode: "normal" | "white" | "hurt" = "normal", flip = false) => {
      const w = s.w * scale, h = s.h * scale, dx = Math.round(x - cx - w / 2), dy = Math.round(y - cy - h / 2);
      if (dx < -w || dy < -h || dx > VIEW_W || dy > VIEW_H) return;
      const src = mode === "white" ? s.white : mode === "hurt" ? s.hurt : s.img;
      if (flip) { ctx.save(); ctx.translate(dx + w, dy); ctx.scale(-1, 1); ctx.drawImage(src, 0, 0, w, h); ctx.restore(); }
      else ctx.drawImage(src, dx, dy, w, h);
    };

    const drawShadow = (wx: number, wy: number, rx: number, ry: number) => {
      const dx = Math.round(wx - cx), dy = Math.round(wy - cy);
      if (dx < -rx - 4 || dy < -ry - 4 || dx > VIEW_W + rx + 4 || dy > VIEW_H + ry + 4) return;
      ctx.fillStyle = "rgba(15, 18, 28, 0.5)";
      ctx.fillRect(dx - rx, dy - Math.max(1, ry - 1), rx * 2, Math.max(1, (ry - 1) * 2 || 1));
      if (rx > 2) ctx.fillRect(dx - rx + 1, dy - ry, (rx - 1) * 2, Math.max(2, ry * 2));
    };

    const px = (x: number, y: number, size: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x - cx - size / 2), Math.round(y - cy - size / 2), size, size);
    };

    // 1. Terrain tiles + flat props + collect y-sorted tall props
    const gx0 = Math.floor(cx / 32) - 1, gx1 = Math.floor((cx + VIEW_W) / 32) + 1;
    const gy0 = Math.floor(cy / 32) - 1, gy1 = Math.floor((cy + VIEW_H) / 32) + 1;
    const ySorted: RenderItem[] = [];

    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gy = gy0; gy <= gy1; gy++) {
        const h = cellHash(this.worldSeed, gx, gy);
        ctx.drawImage(this.tiles[h & 7], gx * 32 - cx, gy * 32 - cy);

        if (((h >>> 24) & 31) === 31 && (Math.abs(gx) > 1 || Math.abs(gy) > 1)) continue; // reserved for destructible brazier

        const propRoll = (h >>> 3) & 31;
        const ox = 5 + ((h >>> 8) % 22);
        const oy = 5 + ((h >>> 14) % 22);
        const wx = gx * 32 + ox, wy = gy * 32 + oy;
        if (propRoll < 12) {
          const flat = spr.flatProps[propRoll % spr.flatProps.length];
          draw(flat, wx, wy, 1, "normal", ((h >>> 20) & 1) === 1);
        } else if (propRoll >= 28 && (Math.abs(gx) > 1 || Math.abs(gy) > 1)) {
          const tallIdx = (h >>> 21) & 3;
          const tall = spr.tallProps[tallIdx];
          const scale = tallIdx === 3 ? 2 : 1;
          const baseY = wy + (tall.h * scale) / 2;
          const flip = ((h >>> 23) & 1) === 1;
          ySorted.push({
            sortY: baseY,
            draw: () => {
              drawShadow(wx, baseY - 1, tallIdx === 3 ? 8 : 5, tallIdx === 3 ? 2 : 1);
              draw(tall, wx, wy, scale, "normal", flip);
            },
          });
        }
      }
    }

    // 2. Ground effects
    if (this.wl.frost > 0) {
      const E = this.evo.has("frost");
      const rad = (E ? 64 : 34 + 5 * this.wl.frost) * p.area;
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = E ? "#73eff7" : "#41a6f6";
      ctx.beginPath();
      ctx.arc(Math.round(p.x - cx), Math.round(p.y - cy), rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const step = 3.5 / rad;
      for (let a = 0; a < Math.PI * 2; a += step) {
        px(p.x + Math.cos(a + this.time * 0.8) * rad, p.y + Math.sin(a + this.time * 0.8) * rad, 1, E ? "#f4f4f4" : "#73eff7");
      }
    }

    for (const z of this.zones) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.32, (z.life / z.maxLife) * 0.45);
      ctx.fillStyle = z.color;
      ctx.beginPath();
      ctx.arc(Math.round(z.x - cx), Math.round(z.y - cy), z.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const step = 4 / z.r;
      for (let a = 0; a < Math.PI * 2; a += step) px(z.x + Math.cos(a) * z.r, z.y + Math.sin(a) * z.r, 1, z.color);
    }

    for (const mt of this.meteors) {
      const prog = 1 - mt.delay / mt.maxDelay;
      const rr = Math.max(3, mt.r * prog);
      const step = 3 / mt.r;
      for (let a = 0; a < Math.PI * 2; a += step) px(mt.tx + Math.cos(a) * rr, mt.ty + Math.sin(a) * rr, 1, "#ef7d57");
    }

    // 3. Dash afterimages, XP Gems & World Drops
    for (const gh of this.ghosts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, (gh.life / 0.16) * 0.45);
      draw(spr.hero[gh.frame], gh.x, gh.y, 1, "white", gh.face < 0);
      ctx.restore();
    }

    for (const g of this.gems) {
      drawShadow(g.x, g.y + 2, 2, 1);
      const bob = Math.sin(this.time * 5 + g.x * 0.2) * 0.7;
      const gs = g.v >= 15 ? spr.epicGem : g.v >= 5 ? spr.bigGem : spr.gem;
      draw(gs, g.x, g.y + bob);
    }

    for (const dr of this.drops) {
      const bob = Math.sin(this.time * 5.5 + dr.x) * 1.1;
      const ds =
        dr.kind === "coin" ? spr.coin :
        dr.kind === "pouch" ? spr.pouch :
        dr.kind === "meat" ? spr.meat :
        dr.kind === "vacuum" ? spr.vacuum :
        spr.solarBomb;
      drawShadow(dr.x, dr.y + 3, 3, 1);
      draw(ds, dr.x, dr.y + bob);
    }

    // 4. Y-sorted entities: Destructible Braziers, Chests, Enemies, Hero
    for (const br of this.braziers.values()) {
      const bf = spr.brazier[Math.floor((this.time + Math.abs(br.x) * 0.05) * 7) & 1];
      ySorted.push({
        sortY: br.y + 3,
        draw: () => {
          drawShadow(br.x, br.y + 3, 4, 1);
          draw(bf, br.x, br.y, 1, br.flash > 0 ? "white" : "normal");
        },
      });
    }

    for (const c of this.chests) {
      ySorted.push({
        sortY: c.y + 3,
        draw: () => {
          drawShadow(c.x, c.y + 4, 5, 2);
          draw(spr.chest, c.x, c.y + Math.sin(this.time * 4) * 1.5);
        },
      });
    }

    for (const e of this.enemies) {
      const k = KINDS[e.kind];
      const frames = spr[k.sprite];
      const frameIdx = Math.floor((this.time + e.phase) * k.animHz) % frames.length;
      const sprite = frames[frameIdx];
      const hover = k.flying ? 3 + Math.sin((this.time + e.phase) * 6) * 1.5 : Math.abs(Math.sin((this.time + e.phase) * k.animHz * Math.PI)) * 1.2;
      const footY = e.y + (sprite.h * k.scale) / 2;
      const telegraph =
        ((e.kind === "beetle" || e.kind === "bossGolem" || e.kind === "bomber") && e.state === 1 && Math.floor(this.time * 22) % 2 === 0);
      const phasing = e.kind === "wraith" && e.state === 1;

      ySorted.push({
        sortY: footY,
        draw: () => {
          if (e.kind === "bomber" && e.state === 1) {
            for (let a = 0; a < Math.PI * 2; a += 0.3) px(e.x + Math.cos(a) * 24, e.y + Math.sin(a) * 24, 1, "#b13e53");
          }
          drawShadow(e.x, footY - 1, Math.round(3.5 * k.scale), Math.max(1, k.scale));
          if (phasing) {
            ctx.save();
            ctx.globalAlpha = 0.45;
            draw(sprite, e.x, e.y - hover, k.scale, e.flash > 0 ? "white" : "normal", e.x > p.x);
            ctx.restore();
          } else {
            draw(sprite, e.x, e.y - hover, k.scale, e.flash > 0 || telegraph ? "white" : "normal", e.x > p.x);
          }
          if (e.chill > 0) px(e.x, e.y - (sprite.h * k.scale) / 2 - 2, 2, "#73eff7");
        },
      });
    }

    const heroFrameIdx = p.moving ? 1 + (Math.floor(p.walkT) % 2) : 0;
    const heroBob = p.moving ? (Math.floor(p.walkT) % 2 === 1 ? -1 : 0) : 0;
    const heroSprite = spr.hero[heroFrameIdx];
    const heroFootY = p.y + heroSprite.h / 2;
    const heroHurtFlash = p.iframe > 0 && Math.floor(this.time * 16) % 2 === 0;
    ySorted.push({
      sortY: heroFootY,
      draw: () => {
        drawShadow(p.x, heroFootY - 1, 4, 1);
        draw(heroSprite, p.x, p.y + heroBob, 1, heroHurtFlash ? "hurt" : "normal", p.face < 0);
      },
    });

    ySorted.sort((a, b) => a.sortY - b.sortY);
    for (const item of ySorted) item.draw();

    // 5. Weapons, falling meteors, poofs, particles, damage numbers
    if (this.wl.orbit) {
      const n = this.evo.has("orbit") ? 6 : this.wl.orbit + 1;
      const rad = 26 * p.area;
      for (let i = 0; i < n; i++) {
        const a = this.orbitAngle + (i / n) * Math.PI * 2;
        draw(spr.blade, p.x + Math.cos(a) * rad, p.y + Math.sin(a) * rad);
      }
    }
    for (const s of this.shots) {
      if (s.boomerang) {
        const scale = s.r > 5 ? 2 : 1;
        draw(spr.crossBlade, s.x, s.y, scale, Math.floor(this.time * 24) % 2 === 0 ? "normal" : "white");
      } else {
        const sp = Math.hypot(s.vx, s.vy) || 1;
        const baseSize = Math.max(2, Math.round(s.r));
        for (let i = 2; i >= 0; i--) {
          px(s.x - (s.vx / sp) * i * s.r * 1.3, s.y - (s.vy / sp) * i * s.r * 1.3, Math.max(1, baseSize * 2 - i), i ? "#f4f4f4" : s.color);
        }
      }
    }
    for (const mt of this.meteors) {
      const dist = (mt.delay / mt.maxDelay) * 140;
      const mx = mt.tx + dist * 0.55, my = mt.ty - dist;
      px(mx + 4, my - 7, 3, "#ef7d57");
      px(mx + 2, my - 3, 4, "#ffcd75");
      px(mx, my, 5, "#f4f4f4");
    }
    for (const b of this.bullets) { px(b.x, b.y, 5, "#1a1c2c"); px(b.x, b.y, 3, b.color); }
    for (const r of this.rings) {
      const step = 1.5 / r.r;
      for (let a = 0; a < Math.PI * 2; a += step) px(r.x + Math.cos(a) * r.r, r.y + Math.sin(a) * r.r, 2, r.color);
    }
    for (const b of this.bolts) {
      for (let i = 0; i + 3 < b.pts.length; i += 2) {
        const [x0, y0, x1, y1] = b.pts.slice(i, i + 4), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2);
        for (let j = 0; j <= n; j++) px(x0 + ((x1 - x0) * j) / n + (Math.random() - 0.5) * 3, y0 + ((y1 - y0) * j) / n + (Math.random() - 0.5) * 3, 1, j % 3 ? "#f4f4f4" : "#41a6f6");
      }
    }

    for (const pf of this.poofs) {
      const idx = Math.min(3, Math.floor((pf.t / pf.dur) * 4));
      draw(spr.poof[idx], pf.x, pf.y, pf.scale);
    }
    for (const q of this.particles) px(q.x, q.y, q.life > q.maxLife * 0.55 ? 2 : 1, q.color);
    for (const t of this.texts) drawNumber(ctx, t.n, t.x - cx, t.y - cy, t.color);

    // 6. Screen flash overlay (hurt / nuke / evolution)
    if (this.screenFlash && this.screenFlash.alpha > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, this.screenFlash.alpha);
      ctx.fillStyle = this.screenFlash.color;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }

    if (this.joy) {
      ctx.fillStyle = "rgba(244,244,244,0.5)";
      for (let a = 0; a < Math.PI * 2; a += 0.2) ctx.fillRect(Math.round(this.joy.ox + Math.cos(a) * 16), Math.round(this.joy.oy + Math.sin(a) * 16), 1, 1);
      ctx.fillRect(Math.round(this.joy.x) - 2, Math.round(this.joy.y) - 2, 4, 4);
    }
  }
}
