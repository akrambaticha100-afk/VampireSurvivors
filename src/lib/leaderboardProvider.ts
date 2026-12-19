// LeaderboardProvider abstraction: supports Local (localStorage) and Online (/api/leaderboard)
// behind NEXT_PUBLIC_LEADERBOARD_MODE ("online" | "local", default "online" with local fallback).

import { computeScore, type DifficultyId, type RunEntry, type RunMode } from "./run";

export type LeaderboardSubmission = {
  name: string;
  mode: RunMode;
  difficulty: DifficultyId;
  date: string;
  time: number;
  kills: number;
  level: number;
};

export interface LeaderboardProvider {
  readonly kind: "local" | "online";
  getTop(mode: RunMode, date: string, signal?: AbortSignal): Promise<RunEntry[]>;
  submit(payload: LeaderboardSubmission): Promise<{ entry?: RunEntry; error?: string }>;
}

const LOCAL_KEY = "ps-local-lb-v1";

function boardKey(mode: RunMode, date: string): string {
  return mode === "daily" ? `daily:${date}` : mode;
}

function readLocalStore(): Record<string, RunEntry[]> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, RunEntry[]>) : {};
  } catch {
    return {};
  }
}

function writeLocalStore(store: Record<string, RunEntry[]>) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(store));
  } catch {}
}

export class LocalLeaderboardProvider implements LeaderboardProvider {
  readonly kind = "local" as const;

  async getTop(mode: RunMode, date: string): Promise<RunEntry[]> {
    const store = readLocalStore();
    return (store[boardKey(mode, date)] ?? []).slice(0, 20);
  }

  async submit(payload: LeaderboardSubmission): Promise<{ entry?: RunEntry; error?: string }> {
    const name = payload.name.trim().slice(0, 12);
    if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) return { error: "invalid name" };
    const entry: RunEntry = {
      ...payload,
      name,
      score: computeScore(payload),
      at: Date.now(),
    };
    const store = readLocalStore();
    const key = boardKey(payload.mode, payload.date);
    store[key] = [...(store[key] ?? []), entry].sort((a, b) => b.score - a.score).slice(0, 50);
    writeLocalStore(store);
    return { entry };
  }
}

export class OnlineLeaderboardProvider implements LeaderboardProvider {
  readonly kind = "online" as const;
  private local = new LocalLeaderboardProvider();

  async getTop(mode: RunMode, date: string, signal?: AbortSignal): Promise<RunEntry[]> {
    try {
      const res = await fetch(`/api/leaderboard?mode=${mode}&date=${date}`, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data.entries)) return data.entries;
      throw new Error(data.error ?? "invalid response");
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") throw err;
      return this.local.getTop(mode, date);
    }
  }

  async submit(payload: LeaderboardSubmission): Promise<{ entry?: RunEntry; error?: string }> {
    // Always save locally too so offline/local history is preserved
    await this.local.submit(payload);
    try {
      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) return { error: data?.error ?? "submit failed" };
      return { entry: data.entry };
    } catch {
      return { entry: { ...payload, score: computeScore(payload), at: Date.now() } };
    }
  }
}

let cachedProvider: LeaderboardProvider | null = null;

export function getLeaderboardProvider(): LeaderboardProvider {
  if (cachedProvider) return cachedProvider;
  const mode = typeof process !== "undefined" ? process.env.NEXT_PUBLIC_LEADERBOARD_MODE : undefined;
  cachedProvider = mode === "local" ? new LocalLeaderboardProvider() : new OnlineLeaderboardProvider();
  return cachedProvider;
}
