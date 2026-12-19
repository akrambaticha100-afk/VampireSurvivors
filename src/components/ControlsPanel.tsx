"use client";

import { useEffect, useState } from "react";
import { defaultKeybinds, formatKeycap, type BindAction, type Keybinds } from "@/lib/loadout";
import s from "@/app/page.module.css";

function KeycapButton({
  action,
  label,
  value,
  listening,
  onListen,
}: {
  action: BindAction;
  label?: string;
  value: string;
  listening: boolean;
  onListen: (a: BindAction) => void;
}) {
  return (
    <button
      type="button"
      className={`${s.keycap} ${listening ? s.keycapListening : ""}`}
      onClick={() => onListen(action)}
      title={`Click to rebind ${label ?? action}`}
      aria-label={`Rebind ${label ?? action}, currently ${formatKeycap(value)}`}
    >
      <span className={s.keycapFace}>{listening ? "..." : formatKeycap(value)}</span>
      {label && <span className={s.keycapSub}>{label}</span>}
    </button>
  );
}

export function ControlsPanel({
  keybinds,
  onChange,
  compact = false,
}: {
  keybinds: Keybinds;
  onChange: (next: Keybinds) => void;
  compact?: boolean;
}) {
  const [listening, setListening] = useState<BindAction | null>(null);

  useEffect(() => {
    if (!listening) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const raw = e.key.toLowerCase();
      if (raw === "escape" && listening !== "pause") {
        setListening(null);
        return;
      }
      onChange({ ...keybinds, [listening]: raw });
      setListening(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [listening, keybinds, onChange]);

  return (
    <div className={`${s.controlsPanel} ${compact ? s.controlsCompact : ""}`}>
      <div className={s.controlsGrid}>
        {/* Movement WASD visual cluster */}
        <div className={s.controlsBlock}>
          <div className={s.controlsTitle}>Movement</div>
          <div className={s.wasdCluster} role="group" aria-label="Movement keys">
            <div className={s.wasdTop}>
              <KeycapButton
                action="up"
                label="Up"
                value={keybinds.up}
                listening={listening === "up"}
                onListen={setListening}
              />
            </div>
            <div className={s.wasdBottom}>
              <KeycapButton
                action="left"
                label="Left"
                value={keybinds.left}
                listening={listening === "left"}
                onListen={setListening}
              />
              <KeycapButton
                action="down"
                label="Down"
                value={keybinds.down}
                listening={listening === "down"}
                onListen={setListening}
              />
              <KeycapButton
                action="right"
                label="Right"
                value={keybinds.right}
                listening={listening === "right"}
                onListen={setListening}
              />
            </div>
          </div>
          <div className={s.controlsHint}>Arrow Keys also work anytime</div>
        </div>

        {/* Aim & Shoot */}
        <div className={s.controlsBlock}>
          <div className={s.controlsTitle}>Aim &amp; Shoot</div>
          <div className={s.mouseRow}>
            <span className={s.keycapStatic}>
              <span className={s.keycapFace}>MOUSE</span>
              <span className={s.keycapSub}>Aim</span>
            </span>
            <span className={s.keycapStatic}>
              <span className={s.keycapFace}>LMB</span>
              <span className={s.keycapSub}>Fire</span>
            </span>
            <KeycapButton
              action="shoot"
              label="Alt Fire"
              value={keybinds.shoot}
              listening={listening === "shoot"}
              onListen={setListening}
            />
          </div>
          <button
            type="button"
            className={`${s.autoFireBtn} ${keybinds.autoFire ? s.autoFireOn : ""}`}
            aria-pressed={keybinds.autoFire}
            onClick={() => onChange({ ...keybinds, autoFire: !keybinds.autoFire })}
          >
            <span>Auto-Fire</span>
            <strong>{keybinds.autoFire ? "ON" : "OFF (Manual)"}</strong>
          </button>
        </div>

        {/* Actions: Dash, Pause, Mute */}
        <div className={s.controlsBlock}>
          <div className={s.controlsTitle}>Actions</div>
          <div className={s.actionKeys}>
            <KeycapButton
              action="dash"
              label="Dash"
              value={keybinds.dash}
              listening={listening === "dash"}
              onListen={setListening}
            />
            <KeycapButton
              action="pause"
              label="Pause"
              value={keybinds.pause}
              listening={listening === "pause"}
              onListen={setListening}
            />
            <KeycapButton
              action="mute"
              label="Mute"
              value={keybinds.mute}
              listening={listening === "mute"}
              onListen={setListening}
            />
          </div>
          <div className={s.controlsHint}>
            {listening ? `Press any key to bind ${listening.toUpperCase()}…` : "Click any keycap to rebind"}
          </div>
        </div>
      </div>

      <div className={s.gamepadBar} aria-label="Gamepad bindings">
        <span className={s.controlsTitle}>Gamepad (Plug &amp; Play)</span>
        <div className={s.statTags}>
          <span>L-Stick: Move</span>
          <span>R-Stick: Aim / 3P Camera</span>
          <span>RT / LT: Fire</span>
          <span>A / B: Dash</span>
          <span>Y / R3: 3P Cam</span>
          <span>Start: Pause</span>
        </div>
      </div>

      <div className={s.controlsFooter}>
        <button
          type="button"
          className={`${s.btn} ${s.small}`}
          onClick={() => {
            setListening(null);
            onChange(defaultKeybinds());
          }}
        >
          Reset to Default
        </button>
      </div>
    </div>
  );
}
