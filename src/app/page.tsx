"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  defaultAchievementSave,
  migrateAchievementSave,
  recordRunAchievements,
  type AchievementSave,
} from "@/lib/achievements";
import { biomeForSeed, BIOMES, type BiomeId } from "@/lib/biomes";
import { getDaily, hashString, type Modifier } from "@/lib/daily";
import {
  defaultKeybinds,
  parseKeybinds,
  SKINS,
  START_WEAPONS,
  type Keybinds,
  type SkinId,
  type StartWeaponId,
} from "@/lib/loadout";
import {
  buyUpgrade,
  computeBonuses,
  defaultMeta,
  parseMeta,
  refundAllUpgrades,
  unlockOrSelectHero,
  type MetaState,
  type RunBonuses,
} from "@/lib/meta";
import { DIFFICULTIES, type DifficultyId, type RunMode } from "@/lib/run";
import { defaultSettings, parseSettings, type GameSettings } from "@/lib/settings";
import type { Callbacks, CameraMode, Card, GameController, GraphicsQuality, Hud, RenderMode, RunResult } from "@/game/contract";
import { audio, setMusicMuted, setMusicVolume, setSfxMuted, setSfxVolume, sfx } from "@/game/audio";
import { ArmoryScreen } from "@/components/ArmoryScreen";
import { Game2DCanvas } from "@/components/Game2DCanvas";
import { GameOverModal, LevelUpModal, MilestoneModal, PauseModal } from "@/components/GameModals";
import { HudOverlay } from "@/components/HudOverlay";
import { TitleScreen } from "@/components/TitleScreen";
import { WebGLErrorBoundary, isWebGLSupported } from "@/components/WebGLErrorBoundary";
import { WorldMapModal } from "@/components/WorldMapModal";
import s from "./page.module.css";

const Game3DCanvas = dynamic(
  () => import("@/game/engine3d").then((mod) => mod.Game3DCanvas),
  {
    ssr: false,
    loading: () => <div className={s.loadingCanvas}>Loading 3D Voxel Arena…</div>,
  },
);

const TitleBackdrop3D = dynamic(
  () => import("@/game/engine3d").then((mod) => mod.TitleBackdrop3D),
  { ssr: false },
);

type Daily = ReturnType<typeof getDaily>;

type ActiveRun = {
  id: number;
  seed: number;
  modifier: Modifier | null;
  bonuses: RunBonuses;
  mode: RunMode;
  difficulty: DifficultyId;
  biome: BiomeId;
  startWeapon: StartWeaponId;
  skin: SkinId;
  mission?: { id: string; flawless: boolean; showPath: boolean } | null;
};

const META_KEY = "ps-meta-v1";
const RENDER_KEY = "ps-render-v1";
const BIOME_KEY = "ps-biome-v1";
const DIFF_KEY = "ps-diff-v1";
const WEAPON_KEY = "ps-weapon-v1";
const SKIN_KEY = "ps-skin-v1";
const CONTROLS_KEY = "ps-controls-v1";
const GFX_KEY = "ps-gfx-v1";
const SETTINGS_KEY = "ps-settings-v1";
const ACH_KEY_V4 = "ps-ach-v4";
const ACH_KEY_V3 = "ps-ach-v3";
const ACH_KEY_V2 = "ps-ach-v2";
const ACH_KEY_V1 = "ps-ach-v1";

export default function Home() {
  const [screen, setScreen] = useState<"title" | "armory" | "playing">("title");
  const [mode, setMode] = useState<RunMode>("daily");
  const [difficulty, setDifficulty] = useState<DifficultyId>("normal");
  const [biome, setBiome] = useState<BiomeId>("glade");
  const [startWeapon, setStartWeapon] = useState<StartWeaponId>("axe");
  const [skin, setSkin] = useState<SkinId>("cyber");
  const [keybinds, setKeybinds] = useState<Keybinds>(defaultKeybinds);
  const [settings, setSettings] = useState<GameSettings>(defaultSettings);
  const [achievements, setAchievements] = useState<AchievementSave>(defaultAchievementSave);
  const [renderMode, setRenderMode] = useState<RenderMode>("3d");
  const [cameraMode, setCameraMode] = useState<CameraMode>("topdown");
  const [coop, setCoop] = useState(false);
  const [sharedSeed, setSharedSeed] = useState<number | null>(null);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>("auto");
  const [webglNotice, setWebglNotice] = useState<string | null>(null);
  const [daily, setDaily] = useState<Daily | null>(null);
  const [meta, setMeta] = useState<MetaState>(defaultMeta);
  const [activeRun, setActiveRun] = useState<ActiveRun | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [cards, setCards] = useState<Card[] | null>(null);
  const [milestone, setMilestone] = useState(false);
  const [worldMapOpen, setWorldMapOpen] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [sfxMuted, setSfxMutedState] = useState(false);
  const [musicMuted, setMusicMutedState] = useState(false);

  const controllerRef = useRef<GameController | null>(null);
  const runCounterRef = useRef(0);
  const metaRef = useRef<MetaState>(meta);
  metaRef.current = meta;
  const achRef = useRef<AchievementSave>(achievements);
  achRef.current = achievements;
  const activeRunRef = useRef<ActiveRun | null>(activeRun);
  activeRunRef.current = activeRun;
  const dailyRef = useRef<Daily | null>(daily);
  dailyRef.current = daily;

  const saveMeta = useCallback((updater: (prev: MetaState) => MetaState) => {
    setMeta((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(META_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const updateRenderMode = useCallback((next: RenderMode) => {
    setRenderMode(next);
    try {
      localStorage.setItem(RENDER_KEY, next);
    } catch {}
  }, []);

  const updateBiome = useCallback((next: BiomeId) => {
    setBiome(next);
    try {
      localStorage.setItem(BIOME_KEY, next);
    } catch {}
  }, []);

  const updateDifficulty = useCallback((next: DifficultyId) => {
    setDifficulty(next);
    try {
      localStorage.setItem(DIFF_KEY, next);
    } catch {}
  }, []);

  const updateStartWeapon = useCallback((next: StartWeaponId) => {
    setStartWeapon(next);
    try {
      localStorage.setItem(WEAPON_KEY, next);
    } catch {}
  }, []);

  const updateSkin = useCallback((next: SkinId) => {
    setSkin(next);
    try {
      localStorage.setItem(SKIN_KEY, next);
    } catch {}
  }, []);

  const updateKeybinds = useCallback((next: Keybinds) => {
    setKeybinds(next);
    try {
      localStorage.setItem(CONTROLS_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const updateGraphicsQuality = useCallback((next: GraphicsQuality) => {
    setGraphicsQuality(next);
    try {
      localStorage.setItem(GFX_KEY, next);
    } catch {}
  }, []);

  const updateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    setMusicVolume(next.musicVolume);
    setSfxVolume(next.sfxVolume);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  useEffect(() => {
    setDaily(getDaily());
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw) setMeta(parseMeta(JSON.parse(raw)));
    } catch {}
    try {
      const savedRender = localStorage.getItem(RENDER_KEY);
      if (savedRender === "2d" || savedRender === "3d") {
        setRenderMode(savedRender);
      }
    } catch {}
    try {
      const savedBiome = localStorage.getItem(BIOME_KEY);
      if (savedBiome && savedBiome in BIOMES) {
        setBiome(savedBiome as BiomeId);
      }
    } catch {}
    try {
      const savedDiff = localStorage.getItem(DIFF_KEY);
      if (savedDiff && savedDiff in DIFFICULTIES) {
        setDifficulty(savedDiff as DifficultyId);
      }
    } catch {}
    try {
      const savedWeapon = localStorage.getItem(WEAPON_KEY);
      if (savedWeapon && savedWeapon in START_WEAPONS) {
        setStartWeapon(savedWeapon as StartWeaponId);
      }
    } catch {}
    try {
      const savedSkin = localStorage.getItem(SKIN_KEY);
      if (savedSkin && savedSkin in SKINS) {
        setSkin(savedSkin as SkinId);
      }
    } catch {}
    try {
      const savedControls = localStorage.getItem(CONTROLS_KEY);
      if (savedControls) {
        setKeybinds(parseKeybinds(JSON.parse(savedControls)));
      }
    } catch {}
    try {
      const savedGfx = localStorage.getItem(GFX_KEY);
      if (savedGfx === "auto" || savedGfx === "low" || savedGfx === "high" || savedGfx === "overdrive") {
        setGraphicsQuality(savedGfx);
      } else if (typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0)) {
        setGraphicsQuality("low");
      }
    } catch {}
    try {
      const savedSettings = localStorage.getItem(SETTINGS_KEY);
      if (savedSettings) {
        const parsed = parseSettings(JSON.parse(savedSettings));
        setSettings(parsed);
        setMusicVolume(parsed.musicVolume);
        setSfxVolume(parsed.sfxVolume);
      }
    } catch {}
    try {
      const savedAch =
        localStorage.getItem(ACH_KEY_V4) ??
        localStorage.getItem(ACH_KEY_V3) ??
        localStorage.getItem(ACH_KEY_V2) ??
        localStorage.getItem(ACH_KEY_V1);
      if (savedAch) {
        const migrated = migrateAchievementSave(JSON.parse(savedAch));
        setAchievements(migrated);
        localStorage.setItem(ACH_KEY_V4, JSON.stringify(migrated));
      }
    } catch {}
    if (!isWebGLSupported()) {
      setRenderMode("2d");
      setWebglNotice("WebGL unsupported on this browser — using 2D Pixel mode.");
    }
    // Parse shared seed link params (?seed=...&mode=...&biome=...&diff=...)
    try {
      const sp = new URLSearchParams(window.location.search);
      const rawSeed = sp.get("seed");
      if (rawSeed && /^\d+$/.test(rawSeed)) {
        setSharedSeed(Number(rawSeed) >>> 0);
      }
      const rawBiome = sp.get("biome");
      if (rawBiome && rawBiome in BIOMES) setBiome(rawBiome as BiomeId);
      const rawDiff = sp.get("diff");
      if (rawDiff && rawDiff in DIFFICULTIES) setDifficulty(rawDiff as DifficultyId);
      const rawMode = sp.get("mode");
      if (rawMode === "daily" || rawMode === "standard" || rawMode === "endless") setMode(rawMode);
    } catch {}
  }, []);

  const start = useCallback(
    (m: RunMode) => {
      const d = getDaily();
      setDaily(d);
      setMode(m);
      setResult(null);
      setCards(null);
      setMilestone(false);
      setHud(null);
      runCounterRef.current += 1;
      setActiveRun({
        id: runCounterRef.current,
        seed: sharedSeed !== null ? sharedSeed : m === "daily" ? d.seed : hashString(String(Math.random())),
        modifier: m === "daily" ? d.modifier : null,
        bonuses: computeBonuses(metaRef.current, m === "daily"),
        mode: m,
        difficulty,
        biome: sharedSeed !== null ? biome : m === "daily" ? biomeForSeed(d.seed) : biome,
        startWeapon,
        skin,
        mission: null,
      });
      setScreen("playing");
    },
    [difficulty, biome, startWeapon, skin, sharedSeed],
  );

  const startMission = useCallback(
    (missionId: string, missionBiome: BiomeId, flawless: boolean, showPath: boolean) => {
      const d = getDaily();
      setDaily(d);
      setMode("standard");
      setBiome(missionBiome);
      setResult(null);
      setCards(null);
      setMilestone(false);
      setHud(null);
      runCounterRef.current += 1;
      setActiveRun({
        id: runCounterRef.current,
        seed: sharedSeed !== null ? sharedSeed : hashString(missionId),
        modifier: null,
        bonuses: computeBonuses(metaRef.current, false),
        mode: "standard",
        difficulty,
        biome: missionBiome,
        startWeapon,
        skin,
        mission: { id: missionId, flawless, showPath },
      });
      setScreen("playing");
    },
    [difficulty, startWeapon, skin, sharedSeed],
  );

  const callbacks = useMemo<Callbacks>(
    () => ({
      onHud: setHud,
      onDraft: setCards,
      onMilestone: () => setMilestone(true),
      onEnd: (res) => {
        setMilestone(false);
        setCards(null);
        setResult(res);
        const run = activeRunRef.current;
        const achUpdate = recordRunAchievements(achRef.current, {
          kills: res.kills,
          time: res.time,
          level: res.level,
          gold: res.gold,
          bossesKilled: res.bossesKilled ?? 0,
          evolutions: res.evolutions ?? 0,
          synergies: res.synergies ?? 0,
          mode: res.mode,
          biome: run?.biome ?? "glade",
          startWeapon: run?.startWeapon ?? "axe",
          dailyDate: res.mode === "daily" ? (dailyRef.current?.key ?? "") : "",
          discoveredDistricts: res.discoveredDistricts,
          discoveredPois: res.discoveredPois,
          collectedLore: res.collectedLore,
          missionId: res.missionId,
          missionWon: res.won,
          missionFlawless: res.missionFlawless,
          missionVariant: res.missionVariant,
        });
        setAchievements(achUpdate.next);
        try {
          localStorage.setItem(ACH_KEY_V4, JSON.stringify(achUpdate.next));
        } catch {}
        saveMeta((prev) => ({
          ...prev,
          gold: prev.gold + res.gold + achUpdate.bonusGold,
          totalKills: prev.totalKills + res.kills,
          bestTime: Math.max(prev.bestTime, res.time),
        }));
      },
    }),
    [saveMeta],
  );

  const pick = useCallback((c: Card) => {
    controllerRef.current?.pick(c);
    setCards(null);
  }, []);

  const reroll = useCallback(() => {
    const fresh = controllerRef.current?.rerollDraft();
    if (fresh) setCards(fresh);
  }, []);

  useEffect(() => {
    if (!cards) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "r") {
        reroll();
        return;
      }
      const i = Number(e.key) - 1;
      if (cards[i]) pick(cards[i]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cards, pick, reroll]);

  const toggleSfx = () => {
    const next = !audio.sfxMuted;
    setSfxMuted(next);
    setSfxMutedState(next);
  };

  const toggleCamera = useCallback(() => {
    setCameraMode((prev) => (prev === "topdown" ? "thirdperson" : "topdown"));
  }, []);

  const toggleMusic = () => {
    const next = !audio.musicMuted;
    setMusicMuted(next);
    setMusicMutedState(next);
  };

  const handleWebGLFallback = useCallback((reason: string) => {
    setRenderMode("2d");
    setWebglNotice(reason || "WebGL unavailable — switched to 2D Pixel mode.");
  }, []);

  const switchRenderModeInRun = useCallback(
    (next: RenderMode) => {
      updateRenderMode(next);
      start(mode);
    },
    [mode, start, updateRenderMode],
  );

  useEffect(() => {
    if (screen !== "playing") {
      setWorldMapOpen(false);
      return;
    }
    const onMapKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.key.toLowerCase() === "m") {
        setWorldMapOpen((v) => !v);
      } else if (e.key === "Escape" && worldMapOpen) {
        setWorldMapOpen(false);
      }
    };
    window.addEventListener("keydown", onMapKey);
    return () => window.removeEventListener("keydown", onMapKey);
  }, [screen, worldMapOpen]);

  const modalOpen = Boolean(screen === "playing" && (hud?.paused || cards || milestone || result || worldMapOpen));

  return (
    <main className={s.main}>
      <div className={s.stage}>
        {webglNotice && (
          <div className={s.noticeBar} role="status">
            <span>⚠ {webglNotice}</span>
            <button type="button" className={`${s.btn} ${s.small}`} onClick={() => setWebglNotice(null)}>
              OK
            </button>
          </div>
        )}
        {screen === "title" && (
          <div className={s.titleShell}>
            {renderMode === "3d" && (
              <TitleBackdrop3D
                biome={biome}
                heroId={meta.selectedHero}
                skin={skin}
                startWeapon={startWeapon}
              />
            )}
            <TitleScreen
              daily={daily}
              meta={meta}
              difficulty={difficulty}
              biome={biome}
              startWeapon={startWeapon}
              skin={skin}
              keybinds={keybinds}
              settings={settings}
              achievements={achievements}
              coop={coop}
              sharedSeed={sharedSeed}
              renderMode={renderMode}
              onDifficulty={updateDifficulty}
              onBiome={updateBiome}
              onStartWeapon={updateStartWeapon}
              onSkin={updateSkin}
              onKeybinds={updateKeybinds}
              onSettings={updateSettings}
              onCoop={setCoop}
              onClearSharedSeed={() => setSharedSeed(null)}
              onRenderMode={updateRenderMode}
              onStart={start}
              onStartMission={startMission}
              onOpenArmory={() => setScreen("armory")}
              onSelectHero={(id) => saveMeta((prev) => unlockOrSelectHero(prev, id))}
            />
          </div>
        )}

        {screen === "armory" && (
          <ArmoryScreen
            meta={meta}
            onBuy={(id) => {
              sfx("coin", 1.1);
              saveMeta((prev) => buyUpgrade(prev, id));
            }}
            onRefund={() => {
              sfx("heal");
              saveMeta(refundAllUpgrades);
            }}
            onHero={(id) => {
              sfx("powerup");
              saveMeta((prev) => unlockOrSelectHero(prev, id));
            }}
            onClose={() => setScreen("title")}
          />
        )}

        {screen === "playing" && activeRun && (
          <>
            <div className={s.gameLayer} {...(modalOpen ? { inert: true } : {})}>
              {renderMode === "3d" ? (
                <div
                  className={s.canvas3d}
                  aria-label="Game view (3D Voxel). Move with WASD or arrows, dash with Space, pause with Escape."
                >
                  <WebGLErrorBoundary onFallback={handleWebGLFallback}>
                    <Game3DCanvas
                      key={`3d-${activeRun.id}`}
                      seed={activeRun.seed}
                      modifier={activeRun.modifier}
                      bonuses={activeRun.bonuses}
                      mode={activeRun.mode}
                      difficulty={activeRun.difficulty}
                      biome={activeRun.biome}
                      startWeapon={activeRun.startWeapon}
                      skin={activeRun.skin}
                      keybinds={keybinds}
                      cameraMode={cameraMode}
                      graphicsQuality={graphicsQuality}
                      settings={settings}
                      coop={coop}
                      mission={activeRun.mission}
                      onToggleCamera={toggleCamera}
                      onToggleMute={toggleMusic}
                      onWebGLFallback={handleWebGLFallback}
                      callbacks={callbacks}
                      controllerRef={controllerRef}
                      className={s.canvasFill}
                    />
                  </WebGLErrorBoundary>
                </div>
              ) : (
                <Game2DCanvas
                  key={`2d-${activeRun.id}`}
                  seed={activeRun.seed}
                  modifier={activeRun.modifier}
                  bonuses={activeRun.bonuses}
                  mode={activeRun.mode}
                  difficulty={activeRun.difficulty}
                  callbacks={callbacks}
                  controllerRef={controllerRef}
                />
              )}

              <HudOverlay
                hud={hud}
                renderMode={renderMode}
                cameraMode={cameraMode}
                musicMuted={musicMuted}
                sfxMuted={sfxMuted}
                onToggleCamera={toggleCamera}
                onToggleMap={() => setWorldMapOpen((v) => !v)}
                onPause={() => controllerRef.current?.togglePause()}
                onToggleMusic={toggleMusic}
                onToggleSfx={toggleSfx}
              />
            </div>

            {worldMapOpen && hud?.worldMap && !result && (
              <WorldMapModal
                worldMap={hud.worldMap}
                missionGoal={hud.minimap?.missionGoal}
                onFastTravel={(x, y) => {
                  controllerRef.current?.fastTravelTo?.(x, y);
                  setWorldMapOpen(false);
                }}
                onClose={() => setWorldMapOpen(false)}
              />
            )}

            {hud?.paused && !result && !milestone && !cards && (
              <PauseModal
                renderMode={renderMode}
                graphicsQuality={graphicsQuality}
                onGraphicsQuality={updateGraphicsQuality}
                keybinds={keybinds}
                onKeybinds={updateKeybinds}
                settings={settings}
                onSettings={updateSettings}
                onResume={() => controllerRef.current?.togglePause()}
                onSwitchRenderMode={switchRenderModeInRun}
                onQuit={() => setScreen("title")}
              />
            )}

            {milestone && !result && (
              <MilestoneModal
                onEnterOverdrive={() => {
                  setMilestone(false);
                  controllerRef.current?.enterOverdrive();
                }}
                onFinishVictory={() => {
                  setMilestone(false);
                  controllerRef.current?.finishVictory();
                }}
              />
            )}

            {cards && !result && !milestone && (
              <LevelUpModal
                cards={cards}
                rerolls={hud?.rerolls ?? 0}
                onPick={pick}
                onReroll={reroll}
              />
            )}

            {result && daily && activeRun && (
              <GameOverModal
                result={result}
                totalGold={meta.gold}
                date={daily.key}
                seed={activeRun.seed}
                biome={activeRun.biome}
                onRetry={() => {
                  if (activeRun.mission) {
                    startMission(activeRun.mission.id, activeRun.biome, activeRun.mission.flawless, activeRun.mission.showPath);
                  } else {
                    start(mode);
                  }
                }}
                onArmory={() => setScreen("armory")}
                onTitle={() => setScreen("title")}
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}
