// Rolling FPS monitor for Auto Graphics Quality:
// - Steps down (overdrive -> high -> low) if rolling FPS stays below 45 for 3.0s
// - Steps up (low -> high -> overdrive) only after 10.0s of stable >= 58 FPS

import type { GraphicsQuality, ResolvedGraphicsQuality } from "@/game/contract";

const TIERS: ResolvedGraphicsQuality[] = ["low", "high", "overdrive"];

export class AutoQualityMonitor {
  private tierIndex: number;
  private emaFps = 60;
  private lowTime = 0;
  private highTime = 0;

  constructor(initial: ResolvedGraphicsQuality = "high") {
    this.tierIndex = Math.max(0, TIERS.indexOf(initial));
  }

  get current(): ResolvedGraphicsQuality {
    return TIERS[this.tierIndex];
  }

  get fps(): number {
    return Math.round(this.emaFps);
  }

  reset(initial: ResolvedGraphicsQuality = "high") {
    this.tierIndex = Math.max(0, TIERS.indexOf(initial));
    this.emaFps = 60;
    this.lowTime = 0;
    this.highTime = 0;
  }

  update(dt: number, mode: GraphicsQuality): ResolvedGraphicsQuality {
    if (mode !== "auto") {
      return mode;
    }
    if (dt <= 0.0005 || dt > 0.25) return this.current;

    const instFps = 1 / dt;
    // Exponential moving average for smooth rolling FPS
    this.emaFps += (instFps - this.emaFps) * Math.min(1, dt * 4);

    if (this.emaFps < 45) {
      this.lowTime += dt;
      this.highTime = 0;
      if (this.lowTime >= 3.0 && this.tierIndex > 0) {
        this.tierIndex--;
        this.lowTime = 0;
      }
    } else if (this.emaFps >= 58) {
      this.highTime += dt;
      this.lowTime = 0;
      if (this.highTime >= 10.0 && this.tierIndex < TIERS.length - 1) {
        this.tierIndex++;
        this.highTime = 0;
      }
    } else {
      // Mid-band (45..58 FPS): slowly decay counters so transient spikes don't flap
      this.lowTime = Math.max(0, this.lowTime - dt * 0.5);
      this.highTime = Math.max(0, this.highTime - dt * 0.5);
    }

    return this.current;
  }
}
