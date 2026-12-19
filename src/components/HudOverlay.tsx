"use client";

import { BIOMES } from "@/lib/biomes";
import { getCityLayout } from "@/lib/city";
import { getParisMap } from "@/lib/parisMap";
import { PASSIVES, WEAPONS, type CameraMode, type Hud, type PassiveId, type RenderMode, type WeaponId } from "@/game/contract";
import { fmt } from "./format";
import s from "@/app/page.module.css";

// Crisp 16x16 geometric/pixel SVG paths for each weapon and passive slot
const WEAPON_ICON: Record<WeaponId, { color: string; path: string }> = {
  pulse: { color: "#73eff7", path: "M2 7h9v2H2zm8-2h4v6h-4zM5 9h2v4H5z" },
  orbit: { color: "#f4f4f4", path: "M12 2l2 2-7 7-2-2 7-7zM4 10l2 2-2 2-2-2 2-2z" },
  axe: { color: "#ef7d57", path: "M9 2h4l1 3-3 3h-2v6H7V8H5L2 5l1-3h4v2h2V2z" },
  bow: { color: "#a7f070", path: "M4 2c4 1 7 4 8 8l-2 2C9 8 6 5 2 4l2-2zm6 1l4 1-1 4-1.5-1.5-5 5L5 10l5-5L8.5 3.5z" },
  shotgun: { color: "#ffcd75", path: "M1 8h10v2H9v3H6v-3H4l-2 2H1V8zm11-2h3v1h-3V6zm0 2h3v1h-3V8zm0 2h3v1h-3v-1z" },
  ak47: { color: "#ef7d57", path: "M1 7h13v2h-3v4H9V9H6l-1 3H3l1-3H1V7zm4-2h4v2H5V5z" },
  laser: { color: "#73eff7", path: "M1 7h14v2H1V7zm2-2h3v6H3V5zm8-1l4 4-4 4V4z" },
  arc: { color: "#41a6f6", path: "M9 1L3 9h4l-1 6 7-8H9l0-6z" },
  nova: { color: "#73eff7", path: "M8 2a6 6 0 100 12A6 6 0 008 2zm0 3a3 3 0 110 6 3 3 0 010-6z" },
  homing: { color: "#ef7d57", path: "M13 3l-3 1-5 5-2 4 4-2 5-5 1-3zM4 11l1 1" },
  rail: { color: "#a7f070", path: "M1 6h14v4H1zM3 7h10v2H3z" },
  boomerang: { color: "#ffcd75", path: "M7 2h2v5h5v2H9v5H7V9H2V7h5V2z" },
  flask: { color: "#38b764", path: "M6 2h4v2H9v2l4 6a2 2 0 01-1.7 2H4.7A2 2 0 013 12l4-6V4H6V2z" },
  frost: { color: "#73eff7", path: "M7 1h2v14H7zM1 7h14v2H1zM3 3l10 10-1.4 1.4L1.6 4.4zM13 3L3 13l-1.4-1.4L11.6 1.6z" },
  meteor: { color: "#ef7d57", path: "M10 2l4 4-4 4-2 3-5-1 1-5 3-2 3-3z" },
};

const PASSIVE_ICON: Record<PassiveId, { color: string; path: string }> = {
  overclock: { color: "#41a6f6", path: "M8 2a6 6 0 100 12A6 6 0 008 2zm-1 3h2v3h3v2H7V5z" },
  thrusters: { color: "#a7f070", path: "M5 2h4v6l4 2v3H3v-3h2V2z" },
  crit: { color: "#ffcd75", path: "M7 1h2v3H7zM7 12h2v3H7zM1 7h3v2H1zM12 7h3v2h-3zM6 6h4v4H6z" },
  armor: { color: "#94b0c2", path: "M3 2h10v5c0 4-5 7-5 7s-5-3-5-7V2z" },
  magnet: { color: "#b13e53", path: "M3 3h3v6a2 2 0 004 0V3h3v6a5 5 0 01-10 0V3z" },
  amp: { color: "#73eff7", path: "M8 1l2 5h5l-4 3 1.5 5L8 11l-4.5 3L5 9 1 6h5l2-5z" },
  reach: { color: "#a7f070", path: "M2 2h5v2H4v3H2V2zm12 12H9v-2h3V9h2v5z" },
  duration: { color: "#ffcd75", path: "M4 2h8v2L9 8l3 4v2H4v-2l3-4-3-4V2z" },
  thorns: { color: "#41a6f6", path: "M8 1l6 3v5l-6 6-6-6V4l6-3z" },
  might: { color: "#ef7d57", path: "M4 4h8v5l-2 4H6L4 9V4zm2-2h4v2H6V2z" },
};

function EquipSlot({
  kind,
  name,
  level,
  evo,
  cdRatio = 0,
  color,
  path,
}: {
  kind: "weapon" | "passive";
  name: string;
  level: number;
  evo?: boolean;
  cdRatio?: number;
  color: string;
  path: string;
}) {
  const label = evo ? `${name} (Evolved)` : `${name} Lv ${level}`;
  return (
    <div
      className={`${s.equipSlot} ${evo ? s.equipEvo : kind === "passive" ? s.equipPassive : s.equipWeapon}`}
      title={label}
      aria-label={label}
    >
      {cdRatio > 0.02 && (
        <span className={s.equipCd} style={{ height: `${Math.min(100, cdRatio * 100)}%` }} aria-hidden="true" />
      )}
      <svg className={s.equipIcon} viewBox="0 0 16 16" aria-hidden="true">
        <path d={path} fill={evo ? "#ffcd75" : color} />
      </svg>
      <span className={s.equipLvl}>{evo ? "★" : level}</span>
      <span className={s.equipPips} aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={evo ? s.pipEvo : n <= level ? s.pipOn : s.pipOff} />
        ))}
      </span>
    </div>
  );
}

function Minimap({ data, shrineActive }: { data: NonNullable<Hud["minimap"]>; shrineActive?: boolean }) {
  const isEndlessCyber = Boolean(data.cyberBlocks);
  const isParis = data.city === "paris" && !isEndlessCyber;
  const parisMap = isParis ? getParisMap() : null;
  const layout = data.city && !isEndlessCyber && !isParis ? getCityLayout(data.city) : null;
  const accent = data.city ? BIOMES[data.city].accent : "#73eff7";
  const span = data.halfSize * 2.15;
  const mapCoord = (v: number) => ((v + span * 0.5) / span) * 100;
  const mapSize = (v: number) => (v / span) * 100;
  const [px, py] = data.player;
  const centerX = layout ? 0 : px;
  const centerY = layout ? 0 : py;

  return (
    <div className={s.minimap} aria-label={data.city ? `${BIOMES[data.city].name} minimap` : "Arena minimap"}>
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        {/* Street / arena backdrop */}
        <rect x="0" y="0" width="100" height="100" fill={isParis ? "#332f3d" : "#111422"} />
        {parisMap && (
          <>
            {/* The Seine River horizontal barrier (scrolls smoothly around player) */}
            <rect
              x="0"
              y={mapCoord(-parisMap.riverHalfY - centerY)}
              width="100"
              height={mapSize(parisMap.riverHalfY * 2)}
              fill="#1c3554"
            />
            {/* Notre-Dame Island */}
            <rect
              x={mapCoord(parisMap.island.x - parisMap.island.w * 0.5 - centerX)}
              y={mapCoord(parisMap.island.y - parisMap.island.d * 0.5 - centerY)}
              width={mapSize(parisMap.island.w)}
              height={mapSize(parisMap.island.d)}
              fill="#8f8478"
              stroke="#ffcd75"
              strokeWidth="0.7"
            />
            {/* Arched Stone Bridges (all 5 Seine crossings) */}
            {parisMap.bridges.map((br) => (
              <rect
                key={br.id}
                x={mapCoord(br.x - br.w * 0.5 - centerX)}
                y={mapCoord(br.y - br.d * 0.5 - centerY)}
                width={mapSize(br.w)}
                height={mapSize(br.d)}
                fill="#c7b9a5"
                stroke="#262836"
                strokeWidth="0.5"
              />
            ))}
            {/* Haussmann wings, Notre-Dame Cathedral, Louvre Glass Pyramid, Fountains, and Eiffel Tower legs */}
            {parisMap.buildings.map((b) =>
              b.kind === "louvre" ? (
                <polygon
                  key={b.id}
                  points={`${mapCoord(b.x - centerX)},${mapCoord(b.y - 72 - centerY)} ${mapCoord(b.x + 72 - centerX)},${mapCoord(b.y - centerY)} ${mapCoord(b.x - centerX)},${mapCoord(b.y + 72 - centerY)} ${mapCoord(b.x - 72 - centerX)},${mapCoord(b.y - centerY)}`}
                  fill="#9adcf0"
                  stroke="#ffcd75"
                  strokeWidth="0.9"
                />
              ) : (
                <rect
                  key={b.id}
                  x={mapCoord(b.x - b.w * 0.5 - centerX)}
                  y={mapCoord(b.y - b.d * 0.5 - centerY)}
                  width={mapSize(b.w)}
                  height={mapSize(b.d)}
                  fill={b.kind === "eiffelLeg" ? "#ffcd75" : b.kind === "notredame" ? "#e4d7c3" : b.kind === "fountain" ? "#9adcf0" : "#565064"}
                  stroke="#1c1926"
                  strokeWidth="0.5"
                />
              ),
            )}
          </>
        )}
        {isEndlessCyber && data.cyberBlocks && (
          <>
            {data.cyberBlocks.map(([bx, by, bw, bd], i) => {
              const rx = mapCoord(bx - bw * 0.5 - centerX);
              const ry = mapCoord(by - bd * 0.5 - centerY);
              const rw = mapSize(bw);
              const rh = mapSize(bd);
              if (rx + rw < 0 || rx > 100 || ry + rh < 0 || ry > 100) return null;
              return (
                <rect
                  key={i}
                  x={rx}
                  y={ry}
                  width={rw}
                  height={rh}
                  fill="#313b5c"
                  stroke="#73eff7"
                  strokeOpacity="0.35"
                  strokeWidth="0.6"
                />
              );
            })}
          </>
        )}
        {layout && (
          <>
            {/* Main avenues & outer ring road highlight */}
            <rect x="0" y={mapCoord(-34)} width="100" height={mapSize(68)} fill="rgba(255,255,255,0.06)" />
            <rect x={mapCoord(-34)} y="0" width={mapSize(68)} height="100" fill="rgba(255,255,255,0.06)" />
            {/* Solid building footprints */}
            {layout.buildings.map((b) => (
              <rect
                key={b.id}
                x={mapCoord(b.x - b.w * 0.5)}
                y={mapCoord(b.y - b.d * 0.5)}
                width={mapSize(b.w)}
                height={mapSize(b.d)}
                fill={b.landmark ? accent : "#3c4766"}
                fillOpacity={b.landmark ? 0.85 : 0.92}
                stroke="#101320"
                strokeWidth="0.8"
              />
            ))}
          </>
        )}
        {/* Central Plaza Healing/Buff Shrine ring */}
        {data.shrine && (
          <circle
            cx={mapCoord(data.shrine[0] - centerX)}
            cy={mapCoord(data.shrine[1] - centerY)}
            r={mapSize(34)}
            fill={shrineActive ? "rgba(167,240,112,0.22)" : "rgba(115,239,247,0.12)"}
            stroke={shrineActive ? "#a7f070" : accent}
            strokeWidth="1.2"
          />
        )}
        {/* Active destructible props / braziers */}
        {data.props.map(([x, y], i) => {
          const mx = mapCoord(x - centerX);
          const my = mapCoord(y - centerY);
          if (mx < 1 || mx > 99 || my < 1 || my > 99) return null;
          return <circle key={i} cx={mx} cy={my} r="1.45" fill="#ffcd75" opacity="0.85" />;
        })}
        {/* POI & Lore markers on minimap */}
        {data.pois?.map(([x, y, done], i) => {
          const mx = mapCoord(x - centerX);
          const my = mapCoord(y - centerY);
          if (mx < 2 || mx > 98 || my < 2 || my > 98) return null;
          return <circle key={`poi-${i}`} cx={mx} cy={my} r="1.5" fill={done ? "#a7f070" : "#ffcd75"} opacity={done ? 0.55 : 0.95} />;
        })}
        {data.lore?.map(([x, y, done], i) => {
          if (done) return null;
          const mx = mapCoord(x - centerX);
          const my = mapCoord(y - centerY);
          if (mx < 2 || mx > 98 || my < 2 || my > 98) return null;
          return <rect key={`lore-${i}`} x={mx - 1} y={my - 1} width="2" height="2" fill="#73eff7" />;
        })}
        {/* Mission Goal (Point B) marker & route hint line on minimap */}
        {data.missionGoal && (
          <>
            <line
              x1={Math.max(3, Math.min(97, mapCoord(px - centerX)))}
              y1={Math.max(3, Math.min(97, mapCoord(py - centerY)))}
              x2={Math.max(4, Math.min(96, mapCoord(data.missionGoal[0] - centerX)))}
              y2={Math.max(4, Math.min(96, mapCoord(data.missionGoal[1] - centerY)))}
              stroke="#ffcd75"
              strokeWidth="0.9"
              strokeDasharray="2 2"
              opacity="0.75"
            />
            <circle
              cx={Math.max(4, Math.min(96, mapCoord(data.missionGoal[0] - centerX)))}
              cy={Math.max(4, Math.min(96, mapCoord(data.missionGoal[1] - centerY)))}
              r="3.2"
              fill="#ffcd75"
              stroke="#141624"
              strokeWidth="0.9"
            />
          </>
        )}
        {/* Boss markers */}
        {data.bosses.map(([x, y], i) => {
          const mx = Math.max(4, Math.min(96, mapCoord(x - centerX)));
          const my = Math.max(4, Math.min(96, mapCoord(y - centerY)));
          return (
            <polygon
              key={i}
              points={`${mx},${my - 4} ${mx + 3.6},${my} ${mx},${my + 4} ${mx - 3.6},${my}`}
              fill="#ef7d57"
              stroke="#ffffff"
              strokeWidth="0.8"
            />
          );
        })}
        {/* Player dot */}
        <circle
          cx={Math.max(3, Math.min(97, mapCoord(px - centerX)))}
          cy={Math.max(3, Math.min(97, mapCoord(py - centerY)))}
          r="2.8"
          fill="#73eff7"
          stroke="#ffffff"
          strokeWidth="1"
        />
      </svg>
      <span className={s.minimapLabel}>
        {data.city ? BIOMES[data.city].name : "Arena"}
        {data.pois ? ` · ${data.pois.filter((p) => p[2]).length}/${data.pois.length} [M]` : ""}
      </span>
    </div>
  );
}

export function HudOverlay({
  hud,
  renderMode,
  cameraMode = "topdown",
  musicMuted,
  sfxMuted,
  onToggleCamera,
  onToggleMap,
  onPause,
  onToggleMusic,
  onToggleSfx,
}: {
  hud: Hud | null;
  renderMode: RenderMode;
  cameraMode?: CameraMode;
  musicMuted: boolean;
  sfxMuted: boolean;
  onToggleCamera?: () => void;
  onToggleMap?: () => void;
  onPause: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
}) {
  return (
    <>
      {hud && (
        <>
          <div className={s.xp} aria-label={`Experience ${Math.round((hud.xp / Math.max(1, hud.xpNext)) * 100)}%`}>
            <div style={{ width: `${Math.min(100, (hud.xp / Math.max(1, hud.xpNext)) * 100)}%` }} />
          </div>

          <div className={s.hud}>
            <div className={s.hudRow}>
              <span className={s.hudPill}>
                LV{hud.level}
                {hud.growthScale && hud.growthScale > 1.05 ? ` · ${hud.growthScale.toFixed(1)}x` : ""}
              </span>
              <span className={`${s.timer} ${s.hudPill} ${hud.overdrive ? s.timerOverdrive : ""}`}>
                {hud.overdrive ? `⚡${fmt(hud.time)}` : fmt(hud.time)}
              </span>
              <span className={`${s.statsRight} ${s.hudPill}`}>
                {hud.revives > 0 && <span className={s.reviveStat}>♥{hud.revives}</span>}
                <span className={s.goldStat}>◈{hud.gold}</span>
                <span>☠{hud.kills}</span>
              </span>
            </div>

            <div className={s.barsStack}>
              <div
                className={`${s.hp} ${hud.healFlash ? s.hpHeal : ""}`}
                aria-label={`HP ${Math.max(0, hud.hp)} of ${hud.maxHp}`}
              >
                <div style={{ width: `${Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100))}%` }} />
                <span>
                  {Math.max(0, hud.hp)}/{hud.maxHp}
                </span>
              </div>
              <div className={s.dash} aria-label={`Dash charge ${Math.round(hud.dash * 100)}%`}>
                <div style={{ width: `${Math.max(0, Math.min(100, hud.dash * 100))}%` }} />
              </div>
              {hud.shrineActive && (
                <span className={s.shrinePill}>
                  {hud.minimap?.city === "paris" ? "✦ HOLY SHRINE: HEAL + FIRE RATE" : "✦ PLAZA SHRINE: HEAL + SPD"}
                </span>
              )}
              {hud.district && (
                <span className={s.districtChip} style={{ borderColor: hud.district.accent, color: hud.district.accent }}>
                  {hud.district.name}
                  {hud.weather ? ` · ${hud.weather.phase.toUpperCase()} · ${hud.weather.label}` : ""}
                </span>
              )}
              {hud.mission && (
                <div className={s.missionTracker} role="status" aria-label={`Mission ${hud.mission.title}`}>
                  <strong>
                    ★ {hud.mission.title} {hud.mission.flawless ? "[FLAWLESS]" : ""}
                  </strong>
                  <span>
                    Point B: <strong>{hud.mission.distance}m</strong> ({hud.mission.bearingDeg >= 0 ? `+${hud.mission.bearingDeg}°` : `${hud.mission.bearingDeg}°`})
                    {hud.mission.timeLeft !== undefined ? ` · ⏱ ${hud.mission.timeLeft}s` : ""}
                    {hud.mission.escortHp !== undefined ? ` · VIP ${hud.mission.escortHp}/${hud.mission.escortMaxHp}` : ""}
                    {hud.mission.gateBossActive ? " · ⚔ DEFEAT GATEKEEPER" : ""}
                  </span>
                </div>
              )}
            </div>

            {hud.district && hud.district.bannerT > 0 && (
              <div className={s.districtBanner} style={{ borderColor: hud.district.accent }} role="status">
                <strong style={{ color: hud.district.accent }}>{hud.district.name}</strong>
                <span>{hud.district.subtitle}</span>
              </div>
            )}

            {hud.boss !== null && (
              <div className={s.boss} role="status" aria-label={`Boss ${hud.boss.name}`}>
                <div style={{ width: `${Math.max(0, Math.min(100, hud.boss.ratio * 100))}%` }} />
                <span>
                  {hud.boss.crystals && hud.boss.crystals > 0
                    ? `🛡 ${hud.boss.name} (${hud.boss.crystals} CRYSTALS)`
                    : hud.boss.name}
                </span>
              </div>
            )}

            {hud.banner !== null && (
              <div className={s.banner} style={{ color: hud.banner.color }} role="status">
                {hud.banner.text}
              </div>
            )}

            <div className={s.equipBar} aria-label="Equipped weapons and passives">
              {hud.weapons.map((w) => (
                <EquipSlot
                  key={`w-${w.id}`}
                  kind="weapon"
                  name={w.evo ? WEAPONS[w.id].evo : WEAPONS[w.id].name}
                  level={w.level}
                  evo={w.evo}
                  cdRatio={w.cdRatio}
                  color={WEAPON_ICON[w.id].color}
                  path={WEAPON_ICON[w.id].path}
                />
              ))}
              {hud.passives.length > 0 && <span className={s.equipDivider} aria-hidden="true" />}
              {hud.passives.map((p) => (
                <EquipSlot
                  key={`p-${p.id}`}
                  kind="passive"
                  name={PASSIVES[p.id].name}
                  level={p.level}
                  color={PASSIVE_ICON[p.id].color}
                  path={PASSIVE_ICON[p.id].path}
                />
              ))}
            </div>

            {hud.minimap && <Minimap data={hud.minimap} shrineActive={hud.shrineActive} />}
          </div>
        </>
      )}

      <div className={s.corner}>
        {renderMode === "3d" && onToggleMap && (
          <button
            type="button"
            className={`${s.btn} ${s.small}`}
            onClick={onToggleMap}
            title="Toggle Full-Screen World Map [M]"
            aria-label="Open World Map"
          >
            MAP
          </button>
        )}
        {renderMode === "3d" && onToggleCamera && (
          <button
            type="button"
            className={`${s.btn} ${s.small}`}
            onClick={onToggleCamera}
            aria-pressed={cameraMode === "thirdperson"}
            title="Toggle Camera View (Top-Down / 3rd-Person) [C]"
            aria-label={cameraMode === "thirdperson" ? "Switch to Top-Down camera" : "Switch to 3rd-Person camera"}
          >
            {cameraMode === "thirdperson" ? "3P" : "TOP"}
          </button>
        )}
        <span className={s.modeTag} aria-label={`Renderer mode ${renderMode === "3d" ? "3D Voxel" : "2D Pixel"}`}>
          {renderMode === "3d" ? "3D" : "2D"}
        </span>
        <button className={`${s.btn} ${s.small}`} onClick={onPause} aria-label="Pause">
          II
        </button>
        <button
          className={`${s.btn} ${s.small}`}
          onClick={onToggleMusic}
          aria-pressed={!musicMuted}
          aria-label={musicMuted ? "Unmute music" : "Mute music"}
        >
          {musicMuted ? "♫x" : "♫"}
        </button>
        <button
          className={`${s.btn} ${s.small}`}
          onClick={onToggleSfx}
          aria-pressed={!sfxMuted}
          aria-label={sfxMuted ? "Unmute sound effects" : "Mute sound effects"}
        >
          {sfxMuted ? "♪x" : "♪"}
        </button>
      </div>
    </>
  );
}
