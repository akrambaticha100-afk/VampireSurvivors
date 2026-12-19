"use client";

import { useEffect, useRef } from "react";
import { Game } from "@/game/engine";
import type { Game3DCanvasProps } from "@/game/contract";
import s from "@/app/page.module.css";

/**
 * Wraps the classic 2D Canvas `Game` class behind the exact same `Game3DCanvasProps`
 * interface as `Game3DCanvas` so `page.tsx` drives both renderers identically.
 */
export function Game2DCanvas({
  seed,
  modifier,
  bonuses,
  mode,
  difficulty,
  callbacks,
  controllerRef,
  className,
}: Game3DCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new Game(
      canvas,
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
    );
    controllerRef.current = game;
    return () => {
      if (controllerRef.current === game) controllerRef.current = null;
      game.destroy();
    };
  }, [seed, modifier, bonuses, mode, difficulty, controllerRef]);

  return (
    <canvas
      ref={canvasRef}
      className={className ? `${s.canvas} ${className}` : s.canvas}
      aria-label="Game view (2D Pixel). Move with WASD or arrows, dash with Space, pause with Escape."
    />
  );
}
