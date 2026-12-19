"use client";

import { useState } from "react";
import type { BiomeId } from "@/lib/biomes";
import type { Keybinds } from "@/lib/loadout";
import { getLeaderboardProvider } from "@/lib/leaderboardProvider";
import { computeScore } from "@/lib/run";
import type { GameSettings } from "@/lib/settings";
import type { Card, GraphicsQuality, RenderMode, RunResult } from "@/game/contract";
import { ControlsPanel } from "./ControlsPanel";
import { fmt } from "./format";
import { Leaderboard } from "./Leaderboard";
import { SettingsPanel } from "./SettingsPanel";
import s from "@/app/page.module.css";

export function PauseModal({
  renderMode,
  graphicsQuality,
  onGraphicsQuality,
  keybinds,
  onKeybinds,
  settings,
  onSettings,
  onResume,
  onSwitchRenderMode,
  onQuit,
}: {
  renderMode: RenderMode;
  graphicsQuality: GraphicsQuality;
  onGraphicsQuality: (q: GraphicsQuality) => void;
  keybinds: Keybinds;
  onKeybinds: (kb: Keybinds) => void;
  settings: GameSettings;
  onSettings: (st: GameSettings) => void;
  onResume: () => void;
  onSwitchRenderMode: (next: RenderMode) => void;
  onQuit: () => void;
}) {
  const [subView, setSubView] = useState<"main" | "controls" | "settings">("main");
  const nextMode: RenderMode = renderMode === "3d" ? "2d" : "3d";
  const nextQuality: GraphicsQuality =
    graphicsQuality === "auto"
      ? "low"
      : graphicsQuality === "low"
        ? "high"
        : graphicsQuality === "high"
          ? "overdrive"
          : "auto";
  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <div className={`${s.modalPanel} ${subView !== "main" ? s.modalWide : ""}`}>
        <h2 id="pause-title">
          {subView === "controls" ? "Controls" : subView === "settings" ? "Settings" : "Paused"}
        </h2>
        {subView === "controls" ? (
          <>
            <ControlsPanel keybinds={keybinds} onChange={onKeybinds} compact />
            <div className={s.modes}>
              <button type="button" className={s.btn} onClick={() => setSubView("main")}>
                Back to Pause Menu
              </button>
            </div>
          </>
        ) : subView === "settings" ? (
          <>
            <SettingsPanel settings={settings} onChange={onSettings} />
            <div className={s.modes}>
              <button type="button" className={s.btn} onClick={() => setSubView("main")}>
                Back to Pause Menu
              </button>
            </div>
          </>
        ) : (
          <>
            <div className={s.pauseMeta}>
              <span className={s.renderIndicator}>
                Renderer: <strong>{renderMode === "3d" ? "3D Voxel" : "2D Pixel"}</strong>
                {renderMode === "3d" && (
                  <>
                    {" · "}FX: <strong>{graphicsQuality.toUpperCase()}</strong>
                  </>
                )}
              </span>
            </div>
            <div className={s.modes}>
              <button type="button" className={s.btn} onClick={onResume} autoFocus>
                Resume
              </button>
              {renderMode === "3d" && (
                <button type="button" className={s.btn} onClick={() => onGraphicsQuality(nextQuality)}>
                  Graphics: {graphicsQuality.toUpperCase()}
                  <small>Click to cycle Auto / Low / High / Overdrive (FPS-adaptive)</small>
                </button>
              )}
              <button type="button" className={s.btn} onClick={() => setSubView("settings")}>
                Settings
                <small>Audio volumes, FOV, sensitivity &amp; accessibility</small>
              </button>
              <button type="button" className={s.btn} onClick={() => setSubView("controls")}>
                Controls
                <small>Keyboard, mouse &amp; gamepad bindings</small>
              </button>
              <button type="button" className={s.btn} onClick={() => onSwitchRenderMode(nextMode)}>
                Switch to {nextMode === "3d" ? "3D Voxel" : "2D Pixel"}
                <small>Restarts current run</small>
              </button>
              <button type="button" className={s.btn} onClick={onQuit}>
                Quit to Title
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function MilestoneModal({
  onEnterOverdrive,
  onFinishVictory,
}: {
  onEnterOverdrive: () => void;
  onFinishVictory: () => void;
}) {
  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="milestone-title">
      <div className={s.modalPanel}>
        <h2 id="milestone-title">10:00 Survived!</h2>
        <p className={s.help}>
          You held the line! Claim your 10:00 Standard Victory now, or push this build into Endless Overdrive with
          escalating boss waves.
        </p>
        <div className={s.modes}>
          <button type="button" className={s.btn} autoFocus onClick={onEnterOverdrive}>
            Enter Endless Overdrive
            <small>+35 Gold now · Submits to Endless leaderboard</small>
          </button>
          <button type="button" className={s.btn} onClick={onFinishVictory}>
            Claim 10:00 Victory
            <small>Finish run · Submits to Standard leaderboard</small>
          </button>
        </div>
      </div>
    </div>
  );
}

export function LevelUpModal({
  cards,
  rerolls,
  onPick,
  onReroll,
}: {
  cards: Card[];
  rerolls: number;
  onPick: (card: Card) => void;
  onReroll: () => void;
}) {
  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="levelup-title">
      <div className={`${s.modalPanel} ${s.modalWide}`}>
        <h2 id="levelup-title">Level Up!</h2>
        <div className={s.cards}>
          {cards.map((c, i) => (
            <button
              key={c.kind + c.id}
              type="button"
              className={`${s.card} ${c.kind === "evo" ? s.evo : ""}`}
              onClick={() => onPick(c)}
              autoFocus={i === 0}
            >
              <span className={s.cardKey}>{i + 1}</span>
              <strong>{c.title}</strong>
              <span className={s.cardTag}>
                {c.kind === "evo" ? "Evolution" : c.kind === "heal" ? "Heal" : `${c.kind} Lv${c.level}`}
              </span>
              {c.synergy && <span className={s.synergyBadge}>✦ {c.synergy}</span>}
              <span>{c.desc}</span>
            </button>
          ))}
        </div>
        {rerolls > 0 && (
          <button type="button" className={`${s.btn} ${s.small}`} onClick={onReroll}>
            Reroll Cards ({rerolls}) [R]
          </button>
        )}
      </div>
    </div>
  );
}

export function GameOverModal({
  result,
  totalGold,
  date,
  seed,
  biome,
  onRetry,
  onArmory,
  onTitle,
}: {
  result: RunResult;
  totalGold: number;
  date: string;
  seed: number;
  biome: BiomeId;
  onRetry: () => void;
  onArmory: () => void;
  onTitle: () => void;
}) {
  const [name, setName] = useState(
    () => (typeof localStorage !== "undefined" && localStorage.getItem("ps-name")) || "",
  );
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [copied, setCopied] = useState(false);

  const copyShareLink = async () => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${window.location.pathname}?seed=${seed}&mode=${result.mode}&biome=${biome}&diff=${result.difficulty}`
        : `seed=${seed}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError("");
    try {
      localStorage.setItem("ps-name", name);
    } catch {}
    const res = await getLeaderboardProvider().submit({
      name,
      mode: result.mode,
      difficulty: result.difficulty,
      date,
      time: result.time,
      kills: result.kills,
      level: result.level,
    });
    if (res.error) {
      setError(res.error);
      setStatus("idle");
      return;
    }
    setStatus("sent");
    setRefresh((n) => n + 1);
  };

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="gameover-title">
      <div className={`${s.modalPanel} ${s.modalWide}`}>
        <h2 id="gameover-title">
          {result.missionId
            ? result.won
              ? `Mission Complete: ${result.missionTitle ?? "Contract"}`
              : `Mission Failed: ${result.missionTitle ?? "Contract"}`
            : result.won
              ? "Victory!"
              : "Run Summary"}
        </h2>
        {result.missionId && !result.won && result.failReason && (
          <p role="alert" className={s.error}>
            Cause: {result.failReason}
          </p>
        )}
        <div className={s.summaryGrid}>
          <div><span>Time</span><strong>{fmt(result.time)}</strong></div>
          <div><span>Kills</span><strong>{result.kills}</strong></div>
          <div><span>Level</span><strong>LV{result.level}</strong></div>
          <div><span>Damage</span><strong>{(result.damageDealt ?? 0).toLocaleString()}</strong></div>
          <div><span>Bosses</span><strong>{result.bossesKilled ?? 0}</strong></div>
          <div><span>Gold</span><strong className={s.goldStat}>+◈{result.gold}</strong></div>
        </div>
        {result.weaponsSummary && result.weaponsSummary.length > 0 && (
          <div className={s.weaponSummaryRow}>
            {result.weaponsSummary.map((w) => (
              <span key={w.name} className={`${s.weaponSummaryChip} ${w.evo ? s.weaponSummaryEvo : ""}`}>
                {w.evo ? "★ " : ""}{w.name} Lv{w.level}
              </span>
            ))}
          </div>
        )}
        <div className={s.scoreShareRow}>
          <p className={s.score}>Score {computeScore(result)}</p>
          <button type="button" className={`${s.btn} ${s.small}`} onClick={copyShareLink}>
            {copied ? "✓ Link Copied!" : `Copy Seed Link (#${seed})`}
          </button>
        </div>
        {status !== "sent" ? (
          <form onSubmit={submit} className={s.form}>
            <label htmlFor="name">Name</label>
            <input
              id="name"
              value={name}
              maxLength={12}
              pattern="[A-Za-z0-9 _\-]{1,12}"
              required
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className={s.btn} disabled={status === "sending"}>
              Save Score
            </button>
          </form>
        ) : (
          <p className={s.savedNote}>Saved to the {result.mode} leaderboard!</p>
        )}
        {error && (
          <p role="alert" className={s.error}>
            {error}
          </p>
        )}
        <Leaderboard mode={result.mode} date={date} refresh={refresh} />
        <div className={s.modes}>
          <button type="button" className={s.btn} onClick={onRetry} autoFocus>
            Play Again
          </button>
          <button type="button" className={s.btn} onClick={onArmory}>
            Armory (◈{totalGold})
          </button>
          <button type="button" className={s.btn} onClick={onTitle}>
            Title
          </button>
        </div>
      </div>
    </div>
  );
}
