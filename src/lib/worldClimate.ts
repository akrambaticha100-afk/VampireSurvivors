// Seed-deterministic Day/Night cycle and Dynamic Weather per map.
// Kept import-free so `node --test` can verify determinism directly.

export type WeatherKind = "clear" | "rain" | "storm" | "fog" | "snow" | "ash" | "wind";
export type DayPhase = "dawn" | "day" | "dusk" | "night";

export type DayNightState = {
  phase: DayPhase;
  /** 0..1 position within the 180s full day/night cycle. */
  cycleT: number;
  /** -1 (midnight) to +1 (noon). */
  daylight: number;
  sunAngle: number;
  sunIntensityMul: number;
  hemiIntensityMul: number;
  fogDensityMul: number;
  sunHex: string;
  skyTintHex: string;
};

export type WeatherState = {
  kind: WeatherKind;
  label: string;
  intensity: number; // 0..1
  fogBoost: number; // multiplier >= 1
  windX: number;
  windZ: number;
  /** 0..1 brief bright lightning flash during storms. */
  lightningFlash: number;
  /** Deterministic strike index that increments on each lightning bolt (used to trigger thunder SFX once). */
  strikeIndex: number;
};

const CYCLE_SECONDS = 180;

function hashInt(seed: number, n: number): number {
  let h = (seed ^ Math.imul(n + 1, 0x27d4eb2d)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Smooth continuous Day/Night cycle. Starts near late-day/dusk (0.18 offset) so every biome's signature mood shines immediately. */
export function getDayNightState(time: number, biome: string): DayNightState {
  const startOffset =
    biome === "tokyo" || biome === "gotham"
      ? 0.62
      : biome === "paris"
        ? 0.44
        : biome === "crypt"
          ? 0.55
          : 0.22;
  const cycleT = ((time / CYCLE_SECONDS) + startOffset) % 1;
  // 0.00-0.18 Dawn, 0.18-0.52 Day, 0.52-0.70 Dusk, 0.70-1.00 Night
  const daylight = Math.sin(cycleT * Math.PI * 2); // +1 at 0.25 (noon), -1 at 0.75 (midnight)
  const norm = (daylight + 1) * 0.5; // 0..1

  let phase: DayPhase = "day";
  let sunHex = "#fff3dc";
  let skyTintHex = "#ffffff";
  if (cycleT < 0.16) {
    phase = "dawn";
    sunHex = "#ffb685";
    skyTintHex = "#ffcfb3";
  } else if (cycleT < 0.52) {
    phase = "day";
    sunHex = "#fff4de";
    skyTintHex = "#eef7ff";
  } else if (cycleT < 0.7) {
    phase = "dusk";
    sunHex = "#ff8b66";
    skyTintHex = "#c792a8";
  } else {
    phase = "night";
    sunHex = "#9cb8ff";
    skyTintHex = "#6c7eb8";
  }

  return {
    phase,
    cycleT,
    daylight,
    sunAngle: cycleT * Math.PI * 2,
    sunIntensityMul: 0.55 + norm * 0.65,
    hemiIntensityMul: 0.68 + norm * 0.45,
    fogDensityMul: 1.18 - norm * 0.24,
    sunHex,
    skyTintHex,
  };
}

const BIOME_WEATHER_POOL: Record<string, WeatherKind[]> = {
  tokyo: ["rain", "storm", "fog", "clear", "rain"],
  paris: ["clear", "fog", "rain", "wind", "storm"],
  gotham: ["rain", "storm", "fog", "storm", "wind"],
  glade: ["clear", "wind", "rain", "fog", "storm"],
  ember: ["ash", "wind", "storm", "ash", "fog"],
  crypt: ["snow", "storm", "fog", "snow", "wind"],
};

const WEATHER_LABELS: Record<WeatherKind, string> = {
  clear: "Clear Skies",
  rain: "Rainfall",
  storm: "Thunderstorm",
  fog: "Heavy Mist",
  snow: "Blizzard",
  ash: "Ash Storm",
  wind: "High Winds",
};

/** Seed-deterministic dynamic weather per map with storm lightning flashes and thunder indices. */
export function getWeatherState(biome: string, seed: number, time: number): WeatherState {
  const pool = BIOME_WEATHER_POOL[biome] ?? BIOME_WEATHER_POOL.glade;
  const segDur = 52;
  const seg = Math.floor(Math.max(0, time) / segDur);
  const segT = (Math.max(0, time) % segDur) / segDur;
  const h = hashInt(seed ^ 0x51a7b3c1, seg);
  const kind = pool[h % pool.length];
  const baseIntensity = kind === "clear" ? 0.15 : kind === "storm" ? 1.0 : 0.65 + ((h >>> 8) % 35) / 100;
  // Smooth fade-in/out at weather segment transitions
  const envelope = Math.min(1, segT * 8, (1 - segT) * 8);
  const intensity = Math.max(0.15, baseIntensity * (0.4 + 0.6 * envelope));

  const windAng = ((h >>> 12) % 360) * (Math.PI / 180);
  const windSpd = kind === "wind" || kind === "storm" ? 1.4 : kind === "snow" || kind === "ash" ? 0.9 : 0.4;

  // Deterministic storm lightning every ~9.5s during storms
  let lightningFlash = 0;
  let strikeIndex = 0;
  if (kind === "storm") {
    const strikePeriod = 9.5;
    strikeIndex = Math.floor(time / strikePeriod) + 1;
    const localT = time % strikePeriod;
    const jitter = ((hashInt(seed, strikeIndex) % 100) / 100) * 2.5;
    const dt = localT - (2.0 + jitter);
    if (dt >= 0 && dt < 0.34) {
      lightningFlash = dt < 0.08 ? 1.0 : dt < 0.16 ? 0.25 : dt < 0.24 ? 0.85 : Math.max(0, 1 - (dt - 0.24) * 10);
    }
  }

  return {
    kind,
    label: WEATHER_LABELS[kind],
    intensity,
    fogBoost: kind === "fog" ? 1.48 : kind === "storm" || kind === "snow" || kind === "ash" ? 1.24 : 1.0,
    windX: Math.cos(windAng) * windSpd,
    windZ: Math.sin(windAng) * windSpd,
    lightningFlash,
    strikeIndex,
  };
}
