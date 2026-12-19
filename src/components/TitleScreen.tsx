"use client";

import { useState } from "react";
import { ACHIEVEMENTS, type AchievementSave } from "@/lib/achievements";
import { BIOME_IDS, BIOMES, CITY_IDS, CLASSIC_BIOME_IDS, biomeForSeed, type BiomeId } from "@/lib/biomes";
import { getMissionsForBiome, MISSION_VARIANT_LABELS } from "@/lib/missions";
import { generateMapLore } from "@/lib/worldData";
import type { getDaily } from "@/lib/daily";
import {
  SKINS,
  SKIN_IDS,
  START_WEAPONS,
  START_WEAPON_IDS,
  type Keybinds,
  type SkinId,
  type StartWeaponId,
} from "@/lib/loadout";
import type { HeroId, MetaState } from "@/lib/meta";
import { DIFFICULTIES, DIFFICULTY_IDS, type DifficultyId, type RunMode } from "@/lib/run";
import type { GameSettings } from "@/lib/settings";
import type { RenderMode } from "@/game/contract";
import { ControlsPanel } from "./ControlsPanel";
import { fmt } from "./format";
import { Leaderboard } from "./Leaderboard";
import { SettingsPanel } from "./SettingsPanel";
import s from "@/app/page.module.css";

type Daily = ReturnType<typeof getDaily>;
type MenuTab = "play" | "missions" | "weapons" | "skins" | "achievements" | "lore" | "controls" | "settings" | "boards";

const START_WEAPON_SVG: Record<StartWeaponId, string> = {
  axe: "M9 2h4l1 3-3 3h-2v6H7V8H5L2 5l1-3h4v2h2V2z",
  bow: "M4 2c4 1 7 4 8 8l-2 2C9 8 6 5 2 4l2-2zm6 1l4 1-1 4-1.5-1.5-5 5L5 10l5-5L8.5 3.5z",
  shotgun: "M1 8h10v2H9v3H6v-3H4l-2 2H1V8zm11-2h3v1h-3V6zm0 2h3v1h-3V8zm0 2h3v1h-3v-1z",
  ak47: "M1 7h13v2h-3v4H9V9H6l-1 3H3l1-3H1V7zm4-2h4v2H5V5z",
  laser: "M1 7h14v2H1V7zm2-2h3v6H3V5zm8-1l4 4-4 4V4z",
  orbit: "M12 2l2 2-7 7-2-2 7-7zM4 10l2 2-2 2-2-2 2-2z",
};

const DIFF_BADGES: Record<DifficultyId, string[]> = {
  easy: ["0.75× Enemy HP", "0.88× Speed", "+2 HP / kill"],
  normal: ["1.0× Balanced", "Standard Waves", "+1 HP / kill"],
  hard: ["1.45× Enemy HP", "1.3× Spawns", "+0.5 HP / kill"],
};

export function TitleScreen({
  daily,
  meta,
  difficulty,
  biome,
  startWeapon,
  skin,
  keybinds,
  settings,
  achievements,
  coop,
  sharedSeed,
  renderMode,
  onDifficulty,
  onBiome,
  onStartWeapon,
  onSkin,
  onKeybinds,
  onSettings,
  onCoop,
  onClearSharedSeed,
  onRenderMode,
  onStart,
  onStartMission,
  onOpenArmory,
}: {
  daily: Daily | null;
  meta: MetaState;
  difficulty: DifficultyId;
  biome: BiomeId;
  startWeapon: StartWeaponId;
  skin: SkinId;
  keybinds: Keybinds;
  settings: GameSettings;
  achievements: AchievementSave;
  coop: boolean;
  sharedSeed: number | null;
  renderMode: RenderMode;
  onDifficulty: (d: DifficultyId) => void;
  onBiome: (b: BiomeId) => void;
  onStartWeapon: (w: StartWeaponId) => void;
  onSkin: (sk: SkinId) => void;
  onKeybinds: (kb: Keybinds) => void;
  onSettings: (st: GameSettings) => void;
  onCoop: (next: boolean) => void;
  onClearSharedSeed: () => void;
  onRenderMode: (r: RenderMode) => void;
  onStart: (m: RunMode) => void;
  onStartMission: (missionId: string, missionBiome: BiomeId, flawless: boolean, showPath: boolean) => void;
  onOpenArmory: () => void;
  onSelectHero?: (id: HeroId) => void;
}) {
  const [menuTab, setMenuTab] = useState<MenuTab>("play");
  const [loreBiome, setLoreBiome] = useState<BiomeId>("tokyo");
  const [missionBiome, setMissionBiome] = useState<BiomeId>(biome);
  const [missionFlawless, setMissionFlawless] = useState(false);
  const [missionShowPath, setMissionShowPath] = useState(true);
  const [runMode, setRunMode] = useState<RunMode>("standard");
  const [boardTab, setBoardTab] = useState<RunMode>("daily");

  const activeDiff = DIFFICULTIES[difficulty];
  const activeBiome = BIOMES[biome];
  const activeWeapon = START_WEAPONS[startWeapon];
  const activeSkin = SKINS[skin];
  const dailyBiome = daily ? BIOMES[biomeForSeed(daily.seed)] : null;

  const launchMode = runMode === "daily" && !daily ? "standard" : runMode;

  return (
    <div className={s.titleOverlay}>
      <div className={s.topBar}>
        <span className={s.goldBadge}>◈ {meta.gold} Gold</span>
        {meta.bestTime > 0 && (
          <span className={s.metaStat}>
            Best {fmt(meta.bestTime)} · ☠{meta.totalKills}
          </span>
        )}
        <div className={s.topBarRight}>
          <div className={s.renderToggle} role="group" aria-label="Render mode">
            <button
              type="button"
              className={`${s.renderChip} ${renderMode === "3d" ? s.renderChipOn : ""}`}
              aria-pressed={renderMode === "3d"}
              onClick={() => onRenderMode("3d")}
            >
              3D Voxel
            </button>
            <button
              type="button"
              className={`${s.renderChip} ${renderMode === "2d" ? s.renderChipOn : ""}`}
              aria-pressed={renderMode === "2d"}
              onClick={() => onRenderMode("2d")}
            >
              2D Pixel
            </button>
          </div>
          {renderMode === "3d" && (
            <div className={s.renderToggle} role="group" aria-label="3D render style">
              <button
                type="button"
                className={`${s.renderChip} ${settings.renderStyle === "voxel" ? s.renderChipOn : ""}`}
                aria-pressed={settings.renderStyle === "voxel"}
                onClick={() => onSettings({ ...settings, renderStyle: "voxel" })}
              >
                Voxel
              </button>
              <button
                type="button"
                className={`${s.renderChip} ${settings.renderStyle === "realistic" ? s.renderChipOn : ""}`}
                aria-pressed={settings.renderStyle === "realistic"}
                onClick={() => onSettings({ ...settings, renderStyle: "realistic" })}
              >
                Realistic PBR
              </button>
            </div>
          )}
          <button type="button" className={`${s.btn} ${s.small}`} onClick={onOpenArmory}>
            Armory
          </button>
        </div>
      </div>

      <div className={s.titleHeroRow}>
        <div className={s.titleHead}>
          <h1>PIXEL SWARM</h1>
          <span className={s.titleBadge}>{renderMode === "3d" ? "3D VOXEL EDITION" : "2D PIXEL CLASSIC"}</span>
        </div>

        <div className={s.loadoutSummary} aria-label="Selected loadout summary">
          <span style={{ borderColor: activeBiome.accent, color: activeBiome.accent }}>{activeBiome.name}</span>
          <span>{activeDiff.name}</span>
          <span style={{ color: activeWeapon.color }}>{activeWeapon.name}</span>
          <span style={{ color: activeSkin.swatches[1] }}>{activeSkin.name}</span>
        </div>
      </div>

      <div className={s.menuCard}>
        <div className={s.menuTabs} role="tablist" aria-label="Pre-game menu sections">
          {(
            [
              ["play", "Loadout"],
              ["missions", "Missions (30)"],
              ["weapons", "Weapons"],
              ["skins", "Skins"],
              ["achievements", `Achievements (${achievements.unlocked.length}/${ACHIEVEMENTS.length})`],
              ["lore", `Lore (${achievements.collectedLore.length}/96)`],
              ["controls", "Controls"],
              ["settings", "Settings"],
              ["boards", "Boards"],
            ] as [MenuTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={menuTab === id}
              className={`${s.menuTab} ${menuTab === id ? s.menuTabOn : ""}`}
              onClick={() => setMenuTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={s.menuBody}>
          {menuTab === "play" && (
            <div className={s.loadoutSections}>
              <section className={s.sectionBlock}>
                <div className={s.sectionLabel}>Mini City Maps (Fixed 1.0× Scale)</div>
                <div className={s.choiceGrid3} role="group" aria-label="Mini city maps">
                  {CITY_IDS.map((id) => {
                    const bm = BIOMES[id];
                    const active = biome === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`${s.choiceCard} ${s.cityCard} ${active ? s.choiceCardOn : ""}`}
                        style={{
                          borderColor: active ? bm.accent : undefined,
                          boxShadow: active ? `inset 0 0 0 1px ${bm.accent}` : undefined,
                        }}
                        aria-pressed={active}
                        onClick={() => onBiome(id)}
                      >
                        <span className={s.mapCardHead}>
                          <strong style={{ color: active ? bm.accent : "#f4f4f4" }}>{bm.name}</strong>
                          <i className={s.mapDot} style={{ backgroundColor: bm.accent }} />
                        </span>
                        <small>{bm.desc}</small>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className={s.sectionBlock}>
                <div className={s.sectionLabel}>Wilderness Biomes</div>
                <div className={s.choiceGrid3} role="group" aria-label="3D arena biome">
                  {CLASSIC_BIOME_IDS.map((id) => {
                    const bm = BIOMES[id];
                    const active = biome === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`${s.choiceCard} ${active ? s.choiceCardOn : ""}`}
                        style={active ? { borderColor: bm.accent } : undefined}
                        aria-pressed={active}
                        onClick={() => onBiome(id)}
                      >
                        <strong style={active ? { color: bm.accent } : undefined}>{bm.name}</strong>
                        <small>{bm.desc}</small>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className={s.sectionBlock}>
                <div className={s.sectionLabel}>Difficulty</div>
                <div className={s.choiceGrid3} role="group" aria-label="Difficulty tier">
                  {DIFFICULTY_IDS.map((id) => {
                    const df = DIFFICULTIES[id];
                    const active = difficulty === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`${s.choiceCard} ${active ? s.choiceCardOn : ""}`}
                        aria-pressed={active}
                        onClick={() => onDifficulty(id)}
                      >
                        <strong>{df.name}</strong>
                        <div className={s.statTags}>
                          {DIFF_BADGES[id].map((b) => (
                            <span key={b}>{b}</span>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className={s.sectionBlock}>
                <div className={s.sectionLabel}>Run Mode</div>
                <div className={s.choiceGrid3} role="group" aria-label="Run mode">
                  <button
                    type="button"
                    className={`${s.choiceCard} ${runMode === "standard" ? s.choiceCardOn : ""}`}
                    aria-pressed={runMode === "standard"}
                    onClick={() => setRunMode("standard")}
                  >
                    <strong>Standard</strong>
                    <small>10:00 survival · Custom loadout</small>
                  </button>
                  <button
                    type="button"
                    className={`${s.choiceCard} ${runMode === "daily" ? s.choiceCardOn : ""}`}
                    aria-pressed={runMode === "daily"}
                    onClick={() => setRunMode("daily")}
                    disabled={!daily}
                  >
                    <strong>Daily Run</strong>
                    <small>{daily && dailyBiome ? `${daily.key} · ${daily.modifier.name}` : "Shared seed"}</small>
                  </button>
                  <button
                    type="button"
                    className={`${s.choiceCard} ${runMode === "endless" ? s.choiceCardOn : ""}`}
                    aria-pressed={runMode === "endless"}
                    onClick={() => setRunMode("endless")}
                  >
                    <strong>Endless</strong>
                    <small>Escalating boss waves</small>
                  </button>
                </div>
              </section>

              <section className={s.sectionBlock}>
                <div className={s.coopRow}>
                  <button
                    type="button"
                    className={`${s.choiceCard} ${coop ? s.choiceCardOn : ""}`}
                    aria-pressed={coop}
                    onClick={() => onCoop(!coop)}
                  >
                    <strong>Local 2P Co-op: {coop ? "ON" : "OFF"}</strong>
                    <small>P1: WASD · P2: Arrows / Gamepad 2 · Shared XP &amp; Revive Circle (3D Top-Down)</small>
                  </button>
                  {sharedSeed !== null && (
                    <button
                      type="button"
                      className={`${s.choiceCard} ${s.choiceCardOn}`}
                      onClick={onClearSharedSeed}
                    >
                      <strong>Shared Seed #{sharedSeed}</strong>
                      <small>Active from link · Click to clear</small>
                    </button>
                  )}
                </div>
              </section>
            </div>
          )}

          {menuTab === "missions" && (
            <div className={s.achPanel}>
              <div className={s.achHead}>
                <div className={s.tabs} role="tablist" aria-label="Mission map filter">
                  {BIOME_IDS.map((bid) => (
                    <button
                      key={bid}
                      type="button"
                      role="tab"
                      aria-selected={missionBiome === bid}
                      className={missionBiome === bid ? s.tabOn : s.tab}
                      onClick={() => setMissionBiome(bid)}
                    >
                      {BIOMES[bid].name}
                    </button>
                  ))}
                </div>
                <div className={s.coopRow}>
                  <button
                    type="button"
                    className={`${s.btn} ${s.small}`}
                    aria-pressed={missionFlawless}
                    onClick={() => setMissionFlawless((v) => !v)}
                  >
                    Flawless (1 Life, +50% Gold): {missionFlawless ? "ON" : "OFF"}
                  </button>
                  <button
                    type="button"
                    className={`${s.btn} ${s.small}`}
                    aria-pressed={missionShowPath}
                    onClick={() => setMissionShowPath((v) => !v)}
                  >
                    Show Path Assist: {missionShowPath ? "ON" : "OFF"}
                  </button>
                </div>
              </div>
              <div className={s.achGrid}>
                {getMissionsForBiome(missionBiome).map((m) => {
                  const best = achievements.missionBestTimes[m.id];
                  const isFlaw = achievements.missionFlawless.includes(m.id);
                  return (
                    <div key={m.id} className={`${s.achCard} ${best ? s.achCardDone : ""}`}>
                      <div className={s.achRow}>
                        <strong>{m.title}</strong>
                        <span className={s.goldStat}>+◈{Math.round(m.rewardGold * (missionFlawless ? 1.5 : 1))}</span>
                      </div>
                      <span className={s.achUnlock}>
                        {MISSION_VARIANT_LABELS[m.variant]}
                        {best ? ` · Best ${fmt(best)}${isFlaw ? " ★FLAWLESS" : ""}` : ""}
                      </span>
                      <small>{m.briefing}</small>
                      <button
                        type="button"
                        className={`${s.btn} ${s.small}`}
                        onClick={() => onStartMission(m.id, missionBiome, missionFlawless, missionShowPath)}
                      >
                        ▶ Launch Mission
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {menuTab === "weapons" && (
            <div className={s.weaponGrid} role="group" aria-label="Starting weapon">
              {START_WEAPON_IDS.map((id) => {
                const w = START_WEAPONS[id];
                const active = startWeapon === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`${s.weaponCard} ${active ? s.weaponCardOn : ""}`}
                    style={active ? { borderColor: w.color } : undefined}
                    aria-pressed={active}
                    onClick={() => onStartWeapon(id)}
                  >
                    <div className={s.weaponCardHead}>
                      <span className={s.weaponIconBox} style={{ borderColor: w.color }}>
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path d={START_WEAPON_SVG[id]} fill={w.color} />
                        </svg>
                      </span>
                      <div>
                        <strong style={active ? { color: w.color } : undefined}>{w.name}</strong>
                        <small>{w.desc}</small>
                      </div>
                    </div>
                    <div className={s.statTags}>
                      <span>{w.dmgTag}</span>
                      <span>{w.rateTag}</span>
                      <span>{w.rangeTag}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {menuTab === "skins" && (
            <div className={s.skinGrid} role="group" aria-label="Character skin">
              {SKIN_IDS.map((id) => {
                const sk = SKINS[id];
                const active = skin === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`${s.skinCard} ${active ? s.skinCardOn : ""}`}
                    style={active ? { borderColor: sk.swatches[1] } : undefined}
                    aria-pressed={active}
                    onClick={() => onSkin(id)}
                  >
                    <div className={s.skinSwatches} aria-hidden="true">
                      {sk.swatches.map((hex, idx) => (
                        <i key={idx} style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                    <strong style={active ? { color: sk.swatches[1] } : undefined}>{sk.name}</strong>
                    <small>{sk.subtitle}</small>
                  </button>
                );
              })}
            </div>
          )}

          {menuTab === "achievements" && (
            <div className={s.achPanel}>
              <div className={s.achHead}>
                <span>
                  Unlocked: <strong>{achievements.unlocked.length} / {ACHIEVEMENTS.length}</strong>
                </span>
                {daily && (
                  <span className={s.achDaily}>
                    Daily Seeded Bonus:{" "}
                    <strong>
                      {achievements.dailyClaimedDates.includes(daily.key) ? "Claimed Today ✓" : "+25 Gold Available"}
                    </strong>
                  </span>
                )}
              </div>
              <div className={s.achGrid}>
                {ACHIEVEMENTS.map((a) => {
                  const done = achievements.unlocked.includes(a.id);
                  const cur = Math.min(a.target, achievements.stats[a.stat] ?? 0);
                  const pct = Math.min(100, Math.round((cur / a.target) * 100));
                  return (
                    <div key={a.id} className={`${s.achCard} ${done ? s.achCardDone : ""}`}>
                      <div className={s.achRow}>
                        <strong>{done ? "★ " : ""}{a.title}</strong>
                        <span className={s.goldStat}>+◈{a.rewardGold}</span>
                      </div>
                      <small>{a.desc}</small>
                      {a.unlockLabel && (
                        <span className={s.achUnlock}>Unlocks: {a.unlockLabel}</span>
                      )}
                      <div className={s.achBar}>
                        <i style={{ width: `${pct}%` }} />
                      </div>
                      <span className={s.achProgress}>
                        {cur} / {a.target}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {menuTab === "lore" && (
            <div className={s.achPanel}>
              <div className={s.tabs} role="tablist" aria-label="Lore world filter">
                {BIOME_IDS.map((bid) => (
                  <button
                    key={bid}
                    type="button"
                    role="tab"
                    aria-selected={loreBiome === bid}
                    className={loreBiome === bid ? s.tabOn : s.tab}
                    onClick={() => setLoreBiome(bid)}
                  >
                    {BIOMES[bid].name}
                  </button>
                ))}
              </div>
              <div className={s.achGrid}>
                {generateMapLore(loreBiome, 1).map((lr) => {
                  const found = achievements.collectedLore.includes(lr.id);
                  return (
                    <div key={lr.id} className={`${s.achCard} ${found ? s.achCardDone : ""}`}>
                      <div className={s.achRow}>
                        <strong>{found ? `✦ ${lr.title}` : "🔒 Undiscovered Tablet"}</strong>
                      </div>
                      <small>{found ? lr.text : `Explore ${BIOMES[loreBiome].name} to recover this tablet.`}</small>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {menuTab === "controls" && <ControlsPanel keybinds={keybinds} onChange={onKeybinds} />}

          {menuTab === "settings" && <SettingsPanel settings={settings} onChange={onSettings} />}

          {menuTab === "boards" && (
            <div className={s.boardsWrap}>
              <div className={s.tabs} role="tablist" aria-label="Leaderboard mode">
                {(["daily", "standard", "endless"] as RunMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={boardTab === m}
                    className={boardTab === m ? s.tabOn : s.tab}
                    onClick={() => setBoardTab(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {daily && <Leaderboard mode={boardTab} date={daily.key} />}
            </div>
          )}
        </div>

        <div className={s.playBar}>
          <button
            type="button"
            className={s.playBtn}
            onClick={() => onStart(launchMode)}
          >
            ▶ PLAY
            <small>
              {launchMode.toUpperCase()} · {activeWeapon.name} · {activeSkin.name} · {activeDiff.name}
            </small>
          </button>
        </div>
      </div>
    </div>
  );
}
