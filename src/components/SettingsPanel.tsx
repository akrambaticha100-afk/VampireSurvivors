"use client";

import { defaultSettings, type GameSettings } from "@/lib/settings";
import s from "@/app/page.module.css";

export function SettingsPanel({
  settings,
  onChange,
}: {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
}) {
  const set = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  return (
    <div className={s.settingsPanel}>
      <div className={s.settingsGrid}>
        <label className={s.settingRow}>
          <span>Music Volume ({Math.round(settings.musicVolume * 100)}%)</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.musicVolume}
            onChange={(e) => set("musicVolume", Number(e.target.value))}
          />
        </label>

        <label className={s.settingRow}>
          <span>SFX Volume ({Math.round(settings.sfxVolume * 100)}%)</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) => set("sfxVolume", Number(e.target.value))}
          />
        </label>

        <label className={s.settingRow}>
          <span>Camera Sensitivity ({settings.cameraSensitivity.toFixed(1)}×)</span>
          <input
            type="range"
            min={0.4}
            max={2.2}
            step={0.1}
            value={settings.cameraSensitivity}
            onChange={(e) => set("cameraSensitivity", Number(e.target.value))}
          />
        </label>

        <label className={s.settingRow}>
          <span>3P Field of View ({Math.round(settings.fov)}°)</span>
          <input
            type="range"
            min={45}
            max={78}
            step={1}
            value={settings.fov}
            onChange={(e) => set("fov", Number(e.target.value))}
          />
        </label>

        <label className={s.settingRow}>
          <span>Screen Shake Intensity ({Math.round(settings.shakeIntensity * 100)}%)</span>
          <input
            type="range"
            min={0}
            max={1.5}
            step={0.1}
            value={settings.shakeIntensity}
            disabled={!settings.screenShake}
            onChange={(e) => set("shakeIntensity", Number(e.target.value))}
          />
        </label>

        <div className={s.settingToggles}>
          <button
            type="button"
            className={`${s.autoFireBtn} ${settings.screenShake ? s.autoFireOn : ""}`}
            aria-pressed={settings.screenShake}
            onClick={() => set("screenShake", !settings.screenShake)}
          >
            <span>Screen Shake</span>
            <strong>{settings.screenShake ? "ON" : "OFF"}</strong>
          </button>

          <button
            type="button"
            className={`${s.autoFireBtn} ${settings.chromaticAberration ? s.autoFireOn : ""}`}
            aria-pressed={settings.chromaticAberration}
            onClick={() => set("chromaticAberration", !settings.chromaticAberration)}
          >
            <span>Chromatic Pulse</span>
            <strong>{settings.chromaticAberration ? "ON" : "OFF"}</strong>
          </button>

          <button
            type="button"
            className={`${s.autoFireBtn} ${settings.colorblindHits ? s.autoFireOn : ""}`}
            aria-pressed={settings.colorblindHits}
            onClick={() => set("colorblindHits", !settings.colorblindHits)}
          >
            <span>Colorblind Hit Palette</span>
            <strong>{settings.colorblindHits ? "ON" : "OFF"}</strong>
          </button>

          <button
            type="button"
            className={`${s.autoFireBtn} ${settings.showDamageNumbers ? s.autoFireOn : ""}`}
            aria-pressed={settings.showDamageNumbers}
            onClick={() => set("showDamageNumbers", !settings.showDamageNumbers)}
          >
            <span>Damage Numbers</span>
            <strong>{settings.showDamageNumbers ? "ON" : "OFF"}</strong>
          </button>

          <button
            type="button"
            className={`${s.autoFireBtn} ${settings.renderStyle === "realistic" ? s.autoFireOn : ""}`}
            aria-pressed={settings.renderStyle === "realistic"}
            onClick={() => set("renderStyle", settings.renderStyle === "realistic" ? "voxel" : "realistic")}
          >
            <span>3D Render Style</span>
            <strong>{settings.renderStyle === "realistic" ? "REALISTIC PBR" : "VOXEL"}</strong>
          </button>

          <button
            type="button"
            className={s.autoFireBtn}
            onClick={() =>
              set("customizer", {
                ...settings.customizer,
                bodyType: settings.customizer.bodyType === "male" ? "female" : "male",
              })
            }
          >
            <span>Body Type (Realistic)</span>
            <strong>{settings.customizer.bodyType.toUpperCase()}</strong>
          </button>

          <button
            type="button"
            className={s.autoFireBtn}
            onClick={() =>
              set("customizer", {
                ...settings.customizer,
                build:
                  settings.customizer.build === "slim"
                    ? "athletic"
                    : settings.customizer.build === "athletic"
                      ? "heavy"
                      : "slim",
              })
            }
          >
            <span>Character Build</span>
            <strong>{settings.customizer.build.toUpperCase()}</strong>
          </button>

          <button
            type="button"
            className={s.autoFireBtn}
            onClick={() => {
              const tones = ["#f2ccb0", "#e0b394", "#b8825e", "#7a4e36", "#4d2f20"];
              const idx = (tones.indexOf(settings.customizer.skinTone) + 1) % tones.length;
              set("customizer", { ...settings.customizer, skinTone: tones[idx] });
            }}
          >
            <span>Skin Tone</span>
            <strong style={{ color: settings.customizer.skinTone }}>■ {settings.customizer.skinTone}</strong>
          </button>
        </div>
      </div>

      <div className={s.controlsFooter}>
        <button type="button" className={`${s.btn} ${s.small}`} onClick={() => onChange(defaultSettings())}>
          Reset Settings
        </button>
      </div>
    </div>
  );
}
