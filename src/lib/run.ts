// Run submission, difficulty tiers, and scoring rules. Import-free so `node --test` can load it.

export const RUN_LENGTH = 600; // 10:00 standard victory threshold
export const MAX_ENDLESS_TIME = 7200; // 2h plausibility ceiling for endless submissions

export type RunMode = "daily" | "standard" | "endless";
export type DifficultyId = "easy" | "normal" | "hard";

export type DifficultyDef = {
  id: DifficultyId;
  name: string;
  desc: string;
  enemyHp: number;
  enemySpeed: number;
  spawn: number;
  hpOnKill: number;
  goldMul: number;
  scoreMul: number;
};

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  easy: {
    id: "easy",
    name: "Easy",
    desc: "Relaxed swarm, +2 HP/kill",
    enemyHp: 0.72,
    enemySpeed: 0.85,
    spawn: 0.8,
    hpOnKill: 2,
    goldMul: 0.85,
    scoreMul: 0.85,
  },
  normal: {
    id: "normal",
    name: "Normal",
    desc: "Balanced swarm, +1 HP/kill",
    enemyHp: 1,
    enemySpeed: 1,
    spawn: 1,
    hpOnKill: 1,
    goldMul: 1,
    scoreMul: 1,
  },
  hard: {
    id: "hard",
    name: "Hard",
    desc: "Intense swarm, +0.5 HP/kill, 1.5x Gold",
    enemyHp: 1.45,
    enemySpeed: 1.25,
    spawn: 1.35,
    hpOnKill: 0.5,
    goldMul: 1.5,
    scoreMul: 1.35,
  },
};

export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as DifficultyId[];

export type RunInput = {
  name: string;
  mode: RunMode;
  difficulty?: DifficultyId;
  date: string;
  time: number;
  kills: number;
  level: number;
};

export type RunEntry = RunInput & { score: number; at: number };

// Score is always derived server-side from the run stats, never trusted from the client.
export function computeScore(r: { time: number; kills: number; level: number; mode?: RunMode; difficulty?: DifficultyId }) {
  const base = Math.floor(r.time) * 10 + r.kills + r.level * 50;
  const diff: DifficultyId = r.mode === "daily" ? "normal" : (r.difficulty ?? "normal");
  return Math.round(base * DIFFICULTIES[diff].scoreMul);
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

// shortcut: plausibility bounds only, a tampered client can still submit a fake-but-plausible run; upgrade to server-side replay verification if cheating matters.
export function validateRun(body: unknown, allowedDates: string[]): RunInput | string {
  if (!body || typeof body !== "object") return "invalid body";
  const b = body as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) return "name must be 1-12 letters, digits, space, _ or -";
  if (b.mode !== "daily" && b.mode !== "standard" && b.mode !== "endless") return "invalid mode";
  if (typeof b.date !== "string" || !allowedDates.includes(b.date)) return "invalid date";

  const maxTime = b.mode === "endless" ? MAX_ENDLESS_TIME : RUN_LENGTH;
  const maxLevel = b.mode === "endless" ? 500 : 200;
  if (!isInt(b.time, 0, maxTime)) return "invalid time";
  if (!isInt(b.level, 1, maxLevel)) return "invalid level";
  if (!isInt(b.kills, 0, b.time * 30 + 60)) return "invalid kills";

  let difficulty: DifficultyId = "normal";
  if (b.difficulty !== undefined) {
    if (b.difficulty !== "easy" && b.difficulty !== "normal" && b.difficulty !== "hard") {
      return "invalid difficulty";
    }
    difficulty = b.mode === "daily" ? "normal" : b.difficulty;
  }

  const out: RunInput = { name, mode: b.mode, date: b.date, time: b.time, kills: b.kills, level: b.level };
  if (b.difficulty !== undefined) out.difficulty = difficulty;
  return out;
}
