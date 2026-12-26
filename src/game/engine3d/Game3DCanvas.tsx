"use client";

import {
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BIOMES } from "@/lib/biomes";
import { defaultSettings, type GameSettings } from "@/lib/settings";
import { MAP_BUDGETS } from "@/lib/worldData";
import type { Game3DCanvasProps, GraphicsQuality } from "@/game/contract";
import { VIEW_H, VIEW_W } from "@/game/engine";
import { defaultKeybinds } from "@/lib/loadout";
import { AutoQualityMonitor } from "./perfMonitor";
import { AssetPipeline } from "./assetPipeline";
import { PostFxPipeline } from "./postfx";
import { Sim } from "./sim";
import { SceneRenderer } from "./scene";

function ArenaDriver({
  simRef,
  flashRef,
  debugRef,
  qualityRef,
  settingsRef,
  onToggleCameraRef,
  onReady,
}: {
  simRef: MutableRefObject<Sim | null>;
  flashRef: MutableRefObject<HTMLDivElement | null>;
  debugRef: MutableRefObject<HTMLPreElement | null>;
  qualityRef: MutableRefObject<GraphicsQuality>;
  settingsRef: MutableRefObject<GameSettings>;
  onToggleCameraRef: MutableRefObject<(() => void) | undefined>;
  onReady: () => void;
}) {
  const entryRef = useRef<{ sim: Sim; renderer: SceneRenderer } | null>(null);
  const postfxRef = useRef<PostFxPipeline | null>(null);
  const assetsRef = useRef<AssetPipeline | null>(null);
  const perfRef = useRef<AutoQualityMonitor>(new AutoQualityMonitor("high"));
  const gpPrevRef = useRef({ dash: false, pause: false, cam: false });
  const gpActiveRef = useRef(false);
  const flashActiveRef = useRef(false);
  const readySentRef = useRef(false);
  const debugAccRef = useRef(0);

  useEffect(() => {
    return () => {
      postfxRef.current?.dispose();
      postfxRef.current = null;
      assetsRef.current?.dispose();
      assetsRef.current = null;
      entryRef.current?.renderer.dispose();
      entryRef.current = null;
    };
  }, []);

  useFrame((state, delta) => {
    const sim = simRef.current;
    if (!sim || sim.destroyed) return;

    if (!entryRef.current || entryRef.current.sim !== sim) {
      entryRef.current?.renderer.dispose();
      entryRef.current = {
        sim,
        renderer: new SceneRenderer(state.scene, sim),
      };
      readySentRef.current = false;
    }

    if (!postfxRef.current) {
      postfxRef.current = new PostFxPipeline(state.gl, state.scene, state.camera);
    }
    if (!assetsRef.current) {
      assetsRef.current = new AssetPipeline(state.gl);
    }

    const dt = Math.min(delta, 0.25);
    const settings = settingsRef.current;

    // Gamepad API polling: left stick move, right stick aim/camera + light 3P aim assist, triggers fire
    if (typeof navigator !== "undefined" && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      let pad: Gamepad | null = null;
      let pad2: Gamepad | null = null;
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i]!.connected) {
          if (!pad) pad = pads[i];
          else if (!pad2) { pad2 = pads[i]; break; }
        }
      }
      if (sim.coop && pad2) {
        const lx2 = Math.abs(pad2.axes[0] ?? 0) > 0.16 ? pad2.axes[0] : 0;
        const ly2 = Math.abs(pad2.axes[1] ?? 0) > 0.16 ? pad2.axes[1] : 0;
        sim.p2Stick = lx2 !== 0 || ly2 !== 0 ? { x: lx2, y: ly2 } : null;
      } else if (sim.coop) {
        sim.p2Stick = null;
      }
      if (pad) {
        gpActiveRef.current = true;
        const lx = Math.abs(pad.axes[0] ?? 0) > 0.16 ? pad.axes[0] : 0;
        const ly = Math.abs(pad.axes[1] ?? 0) > 0.16 ? pad.axes[1] : 0;
        if (lx !== 0 || ly !== 0) sim.stick = { x: lx, y: ly };
        else sim.stick = null;

        const rx = Math.abs(pad.axes[2] ?? 0) > 0.18 ? pad.axes[2] : 0;
        const ry = Math.abs(pad.axes[3] ?? 0) > 0.18 ? pad.axes[3] : 0;
        if (sim.cameraMode === "thirdperson") {
          if (rx !== 0) {
            sim.cameraYaw -= rx * dt * 2.6 * settings.cameraSensitivity;
          }
          let bestDiff = 0.28;
          let assistDiff = 0;
          for (const e of sim.enemies) {
            if (e.dead) continue;
            const dx = e.x - sim.p.x, dy = e.y - sim.p.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 220 * 220 || distSq < 16) continue;
            const targetYaw = Math.atan2(dx, dy);
            let diff = targetYaw - sim.cameraYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (Math.abs(diff) < bestDiff) {
              bestDiff = Math.abs(diff);
              assistDiff = diff;
            }
          }
          if (assistDiff !== 0) sim.cameraYaw += assistDiff * Math.min(1, dt * 2.8);
          sim.aimDir = { x: Math.sin(sim.cameraYaw), y: Math.cos(sim.cameraYaw) };
        } else if (rx !== 0 || ry !== 0) {
          const rl = Math.hypot(rx, ry) || 1;
          sim.aimDir = { x: rx / rl, y: ry / rl };
        }

        const fireHeld = (pad.buttons[7]?.value ?? 0) > 0.35 || (pad.buttons[6]?.value ?? 0) > 0.35;
        sim.manualFiring = fireHeld;

        const dashBtn = Boolean(pad.buttons[0]?.pressed || pad.buttons[1]?.pressed);
        const pauseBtn = Boolean(pad.buttons[9]?.pressed);
        const camBtn = Boolean(pad.buttons[3]?.pressed || pad.buttons[11]?.pressed);
        if (dashBtn && !gpPrevRef.current.dash) sim.tryDash();
        if (pauseBtn && !gpPrevRef.current.pause) sim.togglePause();
        if (camBtn && !gpPrevRef.current.cam) onToggleCameraRef.current?.();
        gpPrevRef.current.dash = dashBtn;
        gpPrevRef.current.pause = pauseBtn;
        gpPrevRef.current.cam = camBtn;
      } else if (gpActiveRef.current) {
        gpActiveRef.current = false;
        sim.stick = null;
        sim.manualFiring = false;
      }
    }

    const resolvedQuality = perfRef.current.update(dt, qualityRef.current);
    entryRef.current.renderer.graphicsQuality = resolvedQuality;
    entryRef.current.renderer.settings = settings;

    sim.frame(dt);
    entryRef.current.renderer.update(state.camera as THREE.PerspectiveCamera, dt);

    const chromaticPulse =
      settings.chromaticAberration && sim.shake > 1.2 ? Math.min(1, (sim.shake - 1.2) / 6.5) : 0;
    postfxRef.current.render(state.scene, state.camera, resolvedQuality, chromaticPulse, Boolean(sim.parisMap));

    if (!readySentRef.current) {
      readySentRef.current = true;
      onReady();
    }

    // Update F3 debug telemetry & budget monitor at 4Hz (zero per-frame React state updates)
    debugAccRef.current += dt;
    if (debugAccRef.current >= 0.25) {
      debugAccRef.current = 0;
      const budget = MAP_BUDGETS[sim.biome];
      const calls = postfxRef.current?.lastSceneCalls || state.gl.info.render.calls;
      const triangles = postfxRef.current?.lastSceneTriangles || state.gl.info.render.triangles;
      const fps = perfRef.current.fps;
      const snap = {
        biome: sim.biome,
        fps,
        quality: resolvedQuality,
        calls,
        maxDrawCalls: budget.maxDrawCalls,
        triangles,
        maxTriangles: budget.maxTriangles,
        enemies: sim.enemies.length,
        ambient: sim.ambientLife.length,
        particles: sim.particles.length,
        district: sim.activeDistrict.name,
        districtId: sim.activeDistrict.id,
        weather: sim.weather.label,
        phase: sim.dayNight.phase,
        elevation: Math.round(sim.playerElevation),
        pois: `${sim.discoveredPois.size}/${sim.pois.length}`,
        lore: `${sim.collectedLore.size}/${sim.loreTablets.length}`,
        teleportTo: (x: number, y: number) => {
          sim.p.x = x;
          sim.p.y = y;
        },
        teleportToGoal: () => {
          if (sim.mission) {
            sim.p.x = sim.mission.def.goalX;
            sim.p.y = sim.mission.def.goalY;
            sim.mission.escortX = sim.mission.def.goalX;
            sim.mission.escortY = sim.mission.def.goalY;
            sim.mission.gateBossSpawned = true;
            sim.mission.gateBossDefeated = true;
          }
        },
        forceFailMission: () => {
          sim.forceFailMission("Player defeated");
        },
      };
      (window as unknown as { __pixelSwarmDebug?: typeof snap }).__pixelSwarmDebug = snap;
      const mem = state.gl.info.memory;
      const gpuMemMb = Math.round((mem.geometries * 0.18 + mem.textures * 0.85) * 10) / 10;
      const animMs = Math.round((entryRef.current?.renderer.lastAnimCostMs ?? 0) * 100) / 100;
      const animCrowd = entryRef.current?.renderer.animatedCrowdCount ?? 0;
      const dbgEl = debugRef.current;
      if (dbgEl) {
        dbgEl.textContent =
          `F3 DEBUG · ${sim.biome.toUpperCase()} · ${settings.renderStyle.toUpperCase()} (${resolvedQuality.toUpperCase()})\n` +
          `FPS: ${fps} / ${budget.targetFps}  |  Draws: ${calls} / ${budget.maxDrawCalls}  |  Tris: ${triangles.toLocaleString()} / ${budget.maxTriangles.toLocaleString()}\n` +
          `GPU Mem Est: ~${gpuMemMb}MB (${mem.geometries} geo · ${mem.textures} tex)  |  Crowd Anim: ${animCrowd}/48 (${animMs}ms)\n` +
          `Entities: ${sim.enemies.length} foes · ${sim.ambientLife.length}/${budget.maxAmbientEntities} ambient · ${sim.particles.length} fx\n` +
          `District: ${sim.activeDistrict.name}  |  ${sim.dayNight.phase.toUpperCase()} · ${sim.weather.label}  |  Elev: ${Math.round(sim.playerElevation)}px\n` +
          `POIs: ${sim.discoveredPois.size}/${sim.pois.length}  |  Lore: ${sim.collectedLore.size}/${sim.loreTablets.length}  |  Pos: (${Math.round(sim.p.x)}, ${Math.round(sim.p.y)})`;
      }
    }

    const flashEl = flashRef.current;
    if (flashEl) {
      if (sim.screenFlash && sim.screenFlash.alpha > 0) {
        flashEl.style.backgroundColor = sim.screenFlash.color;
        flashEl.style.opacity = String(Math.min(0.5, sim.screenFlash.alpha));
        flashActiveRef.current = true;
      } else if (flashActiveRef.current) {
        flashEl.style.opacity = "0";
        flashActiveRef.current = false;
      }
    }
  }, 1);

  return null;
}

type JoyState = {
  id: number;
  oxVirt: number;
  oyVirt: number;
  oxCss: number;
  oyCss: number;
  radiusCss: number;
};

export function Game3DCanvas({
  seed,
  modifier,
  bonuses,
  mode,
  difficulty,
  biome = "glade",
  startWeapon,
  skin = "cyber",
  keybinds,
  cameraMode = "topdown",
  graphicsQuality = "auto",
  settings,
  coop = false,
  mission = null,
  onToggleCamera,
  onToggleMute,
  onWebGLFallback,
  callbacks,
  controllerRef,
  className,
}: Game3DCanvasProps) {
  const [sceneReady, setSceneReady] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const debugRef = useRef<HTMLPreElement | null>(null);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;
  const keybindsRef = useRef(keybinds ?? defaultKeybinds());
  keybindsRef.current = keybinds ?? defaultKeybinds();
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;
  const qualityRef = useRef<GraphicsQuality>(graphicsQuality);
  qualityRef.current = graphicsQuality;
  const settingsRef = useRef<GameSettings>(settings ?? defaultSettings());
  settingsRef.current = settings ?? defaultSettings();
  const onToggleCameraRef = useRef(onToggleCamera);
  onToggleCameraRef.current = onToggleCamera;
  const onToggleMuteRef = useRef(onToggleMute);
  onToggleMuteRef.current = onToggleMute;
  const onWebGLFallbackRef = useRef(onWebGLFallback);
  onWebGLFallbackRef.current = onWebGLFallback;
  const lastMouseXRef = useRef<number | null>(null);
  const aimTouchIdRef = useRef<number | null>(null);
  const aimTouchLastXRef = useRef<number | null>(null);

  useEffect(() => {
    setIsTouch(typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0));
  }, []);

  const simRef = useRef<Sim | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const joyRingRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyRef = useRef<JoyState | null>(null);

  useEffect(() => {
    if (simRef.current) simRef.current.keybinds = keybindsRef.current;
  }, [keybinds]);

  useEffect(() => {
    if (simRef.current) {
      simRef.current.cameraMode = cameraMode;
      if (cameraMode === "thirdperson") {
        // Align 3rd-person camera smoothly behind player's current facing direction
        simRef.current.cameraYaw = Math.atan2(simRef.current.p.dirX, simRef.current.p.dirY);
      }
      lastMouseXRef.current = null;
    }
  }, [cameraMode]);

  useEffect(() => {
    const sim = new Sim(
      seed,
      modifier,
      {
        onHud: (h) => callbacksRef.current.onHud(h),
        onDraft: (c) => callbacksRef.current.onDraft(c),
        onEnd: (r) => callbacksRef.current.onEnd(r),
        onMilestone: () => callbacksRef.current.onMilestone?.(),
      },
      bonuses,
      mode,
      difficulty,
      biome,
      startWeapon,
      skin,
      keybindsRef.current,
      coop,
      mission,
    );
    sim.cameraMode = cameraModeRef.current;
    simRef.current = sim;
    controllerRef.current = sim;
    sim.emitHud();

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      const kb = keybindsRef.current;
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        e.preventDefault();
      }
      if (e.type === "keydown") {
        if (k === kb.pause || k === "escape" || k === "p") {
          if (!e.repeat) sim.togglePause();
          return;
        }
        if (k === kb.mute) {
          if (!e.repeat) onToggleMuteRef.current?.();
          return;
        }
        if (k === "f3") {
          e.preventDefault();
          if (!e.repeat) setShowDebug((v) => !v);
          return;
        }
        if (k === "c") {
          if (!e.repeat) onToggleCameraRef.current?.();
          return;
        }
        if (k === kb.dash && !e.repeat) sim.tryDash();
        if (k === kb.shoot) {
          sim.manualFiring = true;
          if (!e.repeat) sim.fireQueued = true;
        }
        sim.keys.add(k);
      } else {
        if (k === kb.shoot) sim.manualFiring = false;
        sim.keys.delete(k);
      }
    };

    const onBlur = () => {
      sim.keys.clear();
      sim.manualFiring = false;
      sim.fireQueued = false;
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);

    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
      joyRef.current = null;
      if (controllerRef.current === sim) controllerRef.current = null;
      if (simRef.current === sim) simRef.current = null;
      sim.destroy();
    };
  }, [seed, modifier, bonuses, mode, difficulty, biome, startWeapon, skin, coop, mission, controllerRef]);

  const hideJoystick = () => {
    if (joyRingRef.current) joyRingRef.current.style.display = "none";
    if (joyKnobRef.current) joyKnobRef.current.style.display = "none";
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") {
      if (e.button === 0 && simRef.current) {
        if (simRef.current.cameraMode === "thirdperson") {
          const yaw = simRef.current.cameraYaw;
          simRef.current.aimDir = { x: Math.sin(yaw), y: Math.cos(yaw) };
        } else {
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width && rect.height) {
            const dx = e.clientX - (rect.left + rect.width * 0.5);
            const dy = e.clientY - (rect.top + rect.height * 0.5);
            const d = Math.hypot(dx, dy) || 1;
            simRef.current.aimDir = { x: dx / d, y: dy / d };
          }
        }
        simRef.current.manualFiring = true;
        simRef.current.fireQueued = true;
      }
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const oxCss = e.clientX - rect.left;
    const oyCss = e.clientY - rect.top;

    // Right half on touch devices = Aim & Fire zone
    if (oxCss > rect.width * 0.5 && aimTouchIdRef.current === null) {
      aimTouchIdRef.current = e.pointerId;
      aimTouchLastXRef.current = e.clientX;
      if (simRef.current) {
        simRef.current.manualFiring = true;
        simRef.current.fireQueued = true;
      }
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      return;
    }

    if (joyRef.current) {
      simRef.current?.tryDash();
      return;
    }
    const oxVirt = (oxCss / rect.width) * VIEW_W;
    const oyVirt = (oyCss / rect.height) * VIEW_H;
    const radiusCss = Math.max(24, (16 / VIEW_W) * rect.width);

    joyRef.current = {
      id: e.pointerId,
      oxVirt,
      oyVirt,
      oxCss,
      oyCss,
      radiusCss,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    if (joyRingRef.current) {
      const r = radiusCss;
      joyRingRef.current.style.display = "block";
      joyRingRef.current.style.width = `${r * 2}px`;
      joyRingRef.current.style.height = `${r * 2}px`;
      joyRingRef.current.style.transform = `translate3d(${oxCss - r}px, ${oyCss - r}px, 0)`;
    }
    if (joyKnobRef.current) {
      joyKnobRef.current.style.display = "block";
      joyKnobRef.current.style.transform = `translate3d(${oxCss - 7}px, ${oyCss - 7}px, 0)`;
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") {
      if (simRef.current) {
        if (simRef.current.cameraMode === "thirdperson") {
          // Smooth cursor-based horizontal orbit steering without trapping the mouse
          const prevX = lastMouseXRef.current;
          lastMouseXRef.current = e.clientX;
          if (prevX !== null) {
            const dx = e.clientX - prevX;
            simRef.current.cameraYaw -= dx * 0.0065 * settingsRef.current.cameraSensitivity;
          }
          const yaw = simRef.current.cameraYaw;
          simRef.current.aimDir = { x: Math.sin(yaw), y: Math.cos(yaw) };
        } else {
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width && rect.height) {
            const dx = e.clientX - (rect.left + rect.width * 0.5);
            const dy = e.clientY - (rect.top + rect.height * 0.5);
            const d = Math.hypot(dx, dy) || 1;
            simRef.current.aimDir = { x: dx / d, y: dy / d };
          }
        }
      }
      return;
    }
    if (aimTouchIdRef.current === e.pointerId && simRef.current) {
      const prevX = aimTouchLastXRef.current;
      aimTouchLastXRef.current = e.clientX;
      if (simRef.current.cameraMode === "thirdperson" && prevX !== null) {
        simRef.current.cameraYaw -= (e.clientX - prevX) * 0.008 * settingsRef.current.cameraSensitivity;
        const y = simRef.current.cameraYaw;
        simRef.current.aimDir = { x: Math.sin(y), y: Math.cos(y) };
      } else {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width && rect.height) {
          const dx = e.clientX - (rect.left + rect.width * 0.5);
          const dy = e.clientY - (rect.top + rect.height * 0.5);
          const d = Math.hypot(dx, dy) || 1;
          simRef.current.aimDir = { x: dx / d, y: dy / d };
        }
      }
      return;
    }
    const joy = joyRef.current;
    if (!joy || e.pointerId !== joy.id) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const xCss = e.clientX - rect.left;
    const yCss = e.clientY - rect.top;
    const xVirt = (xCss / rect.width) * VIEW_W;
    const yVirt = (yCss / rect.height) * VIEW_H;

    const jx = xVirt - joy.oxVirt;
    const jy = yVirt - joy.oyVirt;
    const jl = Math.hypot(jx, jy);
    if (simRef.current) {
      simRef.current.stick =
        jl > 3
          ? {
              x: Math.max(-1, Math.min(1, jx / Math.max(jl, 16))),
              y: Math.max(-1, Math.min(1, jy / Math.max(jl, 16))),
            }
          : { x: 0, y: 0 };
    }

    if (joyKnobRef.current) {
      const dx = xCss - joy.oxCss;
      const dy = yCss - joy.oyCss;
      const dl = Math.hypot(dx, dy);
      const scale = dl > joy.radiusCss ? joy.radiusCss / dl : 1;
      const kx = joy.oxCss + dx * scale;
      const ky = joy.oyCss + dy * scale;
      joyKnobRef.current.style.transform = `translate3d(${kx - 7}px, ${ky - 7}px, 0)`;
    }
  };

  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") {
      if (simRef.current) simRef.current.manualFiring = false;
      return;
    }
    if (aimTouchIdRef.current === e.pointerId) {
      aimTouchIdRef.current = null;
      aimTouchLastXRef.current = null;
      if (simRef.current) simRef.current.manualFiring = false;
      return;
    }
    const joy = joyRef.current;
    if (!joy || e.pointerId !== joy.id) return;
    joyRef.current = null;
    if (simRef.current) simRef.current.stick = null;
    hideJoystick();
  };

  return (
    <div
      className={className}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        touchAction: "none",
        userSelect: "none",
        overflow: "hidden",
        background: "#1a1c2c",
      }}
    >
      <Canvas
        flat
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ fov: 42, near: 0.5, far: 220, position: [0, 24, 17] }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener(
            "webglcontextlost",
            (ev) => {
              ev.preventDefault();
              onWebGLFallbackRef.current?.("WebGL context lost — switched to 2D Pixel mode");
            },
            false,
          );
        }}
        style={{ width: "100%", height: "100%", display: "block" }}
      >
        <ArenaDriver
          simRef={simRef}
          flashRef={flashRef}
          debugRef={debugRef}
          qualityRef={qualityRef}
          settingsRef={settingsRef}
          onToggleCameraRef={onToggleCameraRef}
          onReady={() => setSceneReady(true)}
        />
      </Canvas>
      {isTouch && (
        <div
          style={{
            position: "absolute",
            right: "1rem",
            bottom: "6.5rem",
            zIndex: 18,
            display: "flex",
            flexDirection: "column",
            gap: "0.6rem",
          }}
        >
          <button
            type="button"
            onPointerDown={(ev) => {
              ev.stopPropagation();
              simRef.current?.tryDash();
            }}
            style={{
              width: "3.4rem",
              height: "3.4rem",
              borderRadius: "50%",
              background: "rgba(42, 68, 96, 0.78)",
              border: "2px solid #73eff7",
              color: "#f4f4f4",
              fontSize: "0.62rem",
              fontWeight: 700,
            }}
          >
            DASH
          </button>
          <button
            type="button"
            onPointerDown={(ev) => {
              ev.stopPropagation();
              simRef.current?.togglePause();
            }}
            style={{
              width: "3.4rem",
              height: "2.4rem",
              borderRadius: "8px",
              background: "rgba(26, 30, 48, 0.78)",
              border: "2px solid #ffcd75",
              color: "#ffcd75",
              fontSize: "0.6rem",
              fontWeight: 700,
            }}
          >
            PAUSE
          </button>
        </div>
      )}
      {showDebug && (
        <pre
          ref={debugRef}
          aria-live="off"
          style={{
            position: "absolute",
            left: "0.75rem",
            top: "3.2rem",
            zIndex: 30,
            margin: 0,
            padding: "0.5rem 0.7rem",
            background: "rgba(10, 14, 24, 0.86)",
            border: "1px solid #73eff7",
            color: "#c9f7ff",
            fontSize: "0.64rem",
            lineHeight: 1.45,
            pointerEvents: "none",
            whiteSpace: "pre",
          }}
        >
          Loading F3 telemetry…
        </pre>
      )}
      {!sceneReady && (
        <div
          role="status"
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 25,
            display: "grid",
            placeItems: "center",
            background: "rgba(14, 16, 28, 0.92)",
            color: BIOMES[biome]?.accent ?? "#73eff7",
            fontSize: "0.95em",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          Building {BIOMES[biome]?.name ?? "3D Arena"}…
        </div>
      )}
      <div
        ref={flashRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          opacity: 0,
        }}
      />
      <div
        ref={joyRingRef}
        aria-hidden="true"
        style={{
          display: "none",
          position: "absolute",
          left: 0,
          top: 0,
          borderRadius: "50%",
          border: "2px dashed rgba(244, 244, 244, 0.55)",
          background: "rgba(26, 28, 44, 0.22)",
          pointerEvents: "none",
        }}
      />
      <div
        ref={joyKnobRef}
        aria-hidden="true"
        style={{
          display: "none",
          position: "absolute",
          left: 0,
          top: 0,
          width: 14,
          height: 14,
          borderRadius: 2,
          background: "rgba(115, 239, 247, 0.85)",
          boxShadow: "0 0 0 2px #1a1c2c",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}
