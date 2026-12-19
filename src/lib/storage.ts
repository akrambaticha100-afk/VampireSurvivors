import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { RunEntry, RunMode } from "./run";

// Upstash Redis over its REST API (no SDK needed). Vercel's Upstash integration may expose KV_* names instead.
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const FILE_STORE_PATH = path.join(process.cwd(), ".data", "leaderboard.json");

async function redis(...cmd: (string | number)[]) {
  const res = await fetch(REDIS_URL!, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`redis ${cmd[0]} failed: ${res.status}`);
  return (await res.json()).result;
}

const mem = ((globalThis as { __lb?: Map<string, RunEntry[]> }).__lb ??= new Map());
let diskLoaded = false;

async function ensureDiskLoaded() {
  if (diskLoaded) return;
  diskLoaded = true;
  try {
    const raw = await readFile(FILE_STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Record<string, RunEntry[]>;
    if (parsed && typeof parsed === "object") {
      for (const [k, v] of Object.entries(parsed)) {
        if (Array.isArray(v)) mem.set(k, v);
      }
    }
  } catch {
    // No existing file yet or read-only environment — stay in memory.
  }
}

async function flushDisk() {
  try {
    await mkdir(path.dirname(FILE_STORE_PATH), { recursive: true });
    const obj: Record<string, RunEntry[]> = {};
    for (const [k, v] of mem.entries()) obj[k] = v;
    await writeFile(FILE_STORE_PATH, JSON.stringify(obj), "utf8");
  } catch {
    // Read-only / serverless FS — silently keep in-memory store.
  }
}

export const boardKey = (mode: RunMode, date: string) =>
  mode === "daily" ? `lb:daily:${date}` : mode === "endless" ? "lb:endless" : "lb:standard";

export async function addEntry(key: string, entry: RunEntry) {
  if (!REDIS_URL || !TOKEN) {
    await ensureDiskLoaded();
    const list = [...(mem.get(key) ?? []), entry].sort((a, b) => b.score - a.score).slice(0, 100);
    mem.set(key, list);
    await flushDisk();
    return;
  }
  await redis("ZADD", key, entry.score, JSON.stringify(entry));
  await redis("ZREMRANGEBYRANK", key, 0, -101); // keep top 100
}

export async function topEntries(key: string, limit: number): Promise<RunEntry[]> {
  if (!REDIS_URL || !TOKEN) {
    await ensureDiskLoaded();
    return (mem.get(key) ?? []).slice(0, limit);
  }
  const members: string[] = await redis("ZRANGE", key, 0, limit - 1, "REV");
  return members.map((m) => JSON.parse(m));
}
