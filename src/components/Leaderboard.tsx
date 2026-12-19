"use client";

import { useEffect, useState } from "react";
import { getLeaderboardProvider } from "@/lib/leaderboardProvider";
import type { RunEntry, RunMode } from "@/lib/run";
import { fmt } from "./format";
import s from "@/app/page.module.css";

export function Leaderboard({
  mode,
  date,
  refresh = 0,
}: {
  mode: RunMode;
  date: string;
  refresh?: number;
}) {
  const [entries, setEntries] = useState<RunEntry[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const ctrl = new AbortController();
    setEntries(null);
    setError("");
    getLeaderboardProvider()
      .getTop(mode, date, ctrl.signal)
      .then((list) => setEntries(list))
      .catch((err) => {
        if ((err as { name?: string })?.name !== "AbortError") setError("leaderboard unavailable");
      });
    return () => ctrl.abort();
  }, [mode, date, refresh]);

  if (error) return <p className={s.help}>{error}</p>;
  if (!entries) return <p className={s.help}>Loading…</p>;
  if (!entries.length) return <p className={s.help}>No runs yet. Claim the top spot!</p>;

  return (
    <ol className={s.board} role="list">
      {entries.map((e, i) => (
        <li key={e.at + e.name}>
          <span>
            {i + 1}. {e.name}
            {e.difficulty && e.difficulty !== "normal" ? ` [${e.difficulty.toUpperCase()}]` : ""}
          </span>
          <span>
            {e.score} · {fmt(e.time)} · LV{e.level}
          </span>
        </li>
      ))}
    </ol>
  );
}
