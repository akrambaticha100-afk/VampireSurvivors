// Shared TypeScript contract between the 2D/3D engines and the React UI layer.
// Coordinator-owned: both `opus` (src/game/engine3d/*) and `neon` (src/app/page.tsx, src/components/*) build against this.

import type { MutableRefObject } from "react";
import type { BiomeId } from "@/lib/biomes";
import type { Modifier } from "@/lib/daily";
import type { Keybinds, SkinId, StartWeaponId } from "@/lib/loadout";
import type { RunBonuses } from "@/lib/meta";
import type { DifficultyId, RunMode } from "@/lib/run";
import type { GameSettings } from "@/lib/settings";
import type {
  Callbacks,
  Card,
  Hud,
  PassiveId,
  RunResult,
  WeaponId,
} from "@/game/engine";

export { PASSIVES, WEAPONS } from "@/game/engine";
export type { Callbacks, Card, Hud, PassiveId, RunResult, WeaponId };

export type RenderMode = "3d" | "2d";
export type CameraMode = "topdown" | "thirdperson";
export type ResolvedGraphicsQuality = "low" | "high" | "overdrive";
export type GraphicsQuality = "auto" | ResolvedGraphicsQuality;

/**
 * Unified controller interface implemented by both the 2D Canvas `Game` class
 * and the 3D Three.js / React Three Fiber controller exposed via `controllerRef`.
 */
export interface GameController {
  togglePause(): void;
  pick(card: Card): void;
  rerollDraft(): Card[] | null;
  enterOverdrive(): void;
  finishVictory(): void;
  fastTravelTo?(x: number, y: number): void;
  destroy(): void;
}

/**
 * Props for the `Game3DCanvas` component exported from `@/game/engine3d`.
 * Must mount a React Three Fiber `<Canvas>` filling its parent container (`width: 100%; height: 100%`),
 * run the full Pixel Swarm simulation (weapons, passives, evolutions, enemies, bosses, braziers, drops,
 * hit-stop, screen shake, audio, overdrive), populate `controllerRef.current`, and emit HUD/draft/milestone/end callbacks.
 */
export interface Game3DCanvasProps {
  seed: number;
  modifier: Modifier | null;
  bonuses: RunBonuses;
  mode: RunMode;
  difficulty: DifficultyId;
  biome?: BiomeId;
  startWeapon?: StartWeaponId;
  skin?: SkinId;
  keybinds?: Keybinds;
  cameraMode?: CameraMode;
  graphicsQuality?: GraphicsQuality;
  settings?: GameSettings;
  coop?: boolean;
  mission?: { id: string; flawless: boolean; showPath: boolean } | null;
  onToggleCamera?: () => void;
  onToggleMute?: () => void;
  onWebGLFallback?: (reason: string) => void;
  callbacks: Callbacks;
  controllerRef: MutableRefObject<GameController | null>;
  className?: string;
}
