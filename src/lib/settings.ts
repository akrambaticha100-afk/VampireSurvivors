// Persisted player preferences (audio volumes, camera, visual FX, accessibility, render style & customizer).
// Kept import-free so `node --test` can load and test sanitization directly.

export type RenderStyle = "voxel" | "realistic";

export type CharacterCustomizer = {
  bodyType: "male" | "female";
  build: "slim" | "athletic" | "heavy";
  skinTone: string;
  hairColor: string;
  outfitTint: string;
};

export type GameSettings = {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  cameraSensitivity: number; // 0.3..2.2
  fov: number; // 44..78 (3rd-person FOV)
  screenShake: boolean;
  shakeIntensity: number; // 0..1.5
  chromaticAberration: boolean;
  colorblindHits: boolean;
  showDamageNumbers: boolean;
  renderStyle: RenderStyle;
  customizer: CharacterCustomizer;
};

export function defaultCustomizer(): CharacterCustomizer {
  return {
    bodyType: "male",
    build: "athletic",
    skinTone: "#e0b394",
    hairColor: "#26201c",
    outfitTint: "",
  };
}

export function defaultSettings(): GameSettings {
  return {
    musicVolume: 0.75,
    sfxVolume: 0.85,
    cameraSensitivity: 1.0,
    fov: 58,
    screenShake: true,
    shakeIntensity: 1.0,
    chromaticAberration: true,
    colorblindHits: false,
    showDamageNumbers: true,
    renderStyle: "voxel",
    customizer: defaultCustomizer(),
  };
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function safeHex(v: unknown, fallback: string): string {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;
}

export function parseSettings(raw: unknown): GameSettings {
  const def = defaultSettings();
  if (!raw || typeof raw !== "object") return def;
  const r = raw as Record<string, unknown>;
  const rc = (r.customizer && typeof r.customizer === "object" ? r.customizer : {}) as Record<string, unknown>;
  const dc = defaultCustomizer();
  return {
    musicVolume: clampNum(r.musicVolume, 0, 1, def.musicVolume),
    sfxVolume: clampNum(r.sfxVolume, 0, 1, def.sfxVolume),
    cameraSensitivity: clampNum(r.cameraSensitivity, 0.3, 2.2, def.cameraSensitivity),
    fov: Math.round(clampNum(r.fov, 44, 78, def.fov)),
    screenShake: typeof r.screenShake === "boolean" ? r.screenShake : def.screenShake,
    shakeIntensity: clampNum(r.shakeIntensity, 0, 1.5, def.shakeIntensity),
    chromaticAberration: typeof r.chromaticAberration === "boolean" ? r.chromaticAberration : def.chromaticAberration,
    colorblindHits: typeof r.colorblindHits === "boolean" ? r.colorblindHits : def.colorblindHits,
    showDamageNumbers: typeof r.showDamageNumbers === "boolean" ? r.showDamageNumbers : def.showDamageNumbers,
    renderStyle: r.renderStyle === "realistic" ? "realistic" : "voxel",
    customizer: {
      bodyType: rc.bodyType === "female" ? "female" : "male",
      build: rc.build === "slim" || rc.build === "heavy" ? rc.build : "athletic",
      skinTone: safeHex(rc.skinTone, dc.skinTone),
      hairColor: safeHex(rc.hairColor, dc.hairColor),
      outfitTint: rc.outfitTint === "" ? "" : safeHex(rc.outfitTint, ""),
    },
  };
}
