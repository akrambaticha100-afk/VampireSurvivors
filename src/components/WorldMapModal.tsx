"use client";

import type { Hud } from "@/game/contract";
import s from "@/app/page.module.css";

export function WorldMapModal({
  worldMap,
  missionGoal,
  onFastTravel,
  onClose,
}: {
  worldMap: NonNullable<Hud["worldMap"]>;
  missionGoal?: [number, number];
  onFastTravel?: (x: number, y: number) => void;
  onClose: () => void;
}) {
  const half = Math.max(200, worldMap.halfSize);
  const toPct = (v: number) => Math.max(2, Math.min(98, ((v + half) / (half * 2)) * 100));
  const px = toPct(worldMap.player[0]);
  const py = toPct(worldMap.player[1]);

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="worldmap-title" onClick={onClose}>
      <div className={`${s.modalPanel} ${s.modalWide}`} onClick={(e) => e.stopPropagation()}>
        <div className={s.mapModalHead}>
          <h2 id="worldmap-title">World Map — {worldMap.biome.toUpperCase()}</h2>
          <div className={s.mapLegend}>
            <span>POIs: <strong>{worldMap.discoveredPois}/{worldMap.totalPois}</strong></span>
            <span>Lore: <strong>{worldMap.collectedLore}/{worldMap.totalLore}</strong></span>
            <button type="button" className={`${s.btn} ${s.small}`} onClick={onClose}>
              Close [M]
            </button>
          </div>
        </div>

        <div className={s.worldMapCanvas}>
          {/* Fog-of-war discovered tiles */}
          {worldMap.fogCells.slice(0, 240).map((cell) => {
            const [cx, cy] = cell.split(",").map(Number);
            const left = toPct(cx * 120 + 60);
            const top = toPct(cy * 120 + 60);
            return (
              <span
                key={cell}
                className={s.fogTile}
                style={{ left: `${left}%`, top: `${top}%` }}
                aria-hidden="true"
              />
            );
          })}

          {/* Named Districts (click discovered districts to fast travel!) */}
          {worldMap.districts.map((d) => (
            <button
              key={d.id}
              type="button"
              disabled={!d.discovered || !onFastTravel}
              onClick={() => d.discovered && onFastTravel?.(d.x, d.y)}
              title={d.discovered ? `Fast Travel to ${d.name}` : "Undiscovered District"}
              className={`${s.mapDistrict} ${d.discovered ? s.mapDistrictSeen : ""}`}
              style={{
                left: `${toPct(d.x)}%`,
                top: `${toPct(d.y)}%`,
                borderColor: d.discovered ? d.accent : "rgba(148,176,194,0.3)",
                pointerEvents: d.discovered && onFastTravel ? "auto" : "none",
                cursor: d.discovered && onFastTravel ? "pointer" : "default",
              }}
            >
              <strong style={{ color: d.discovered ? d.accent : "#7a8da6" }}>
                {d.discovered ? `⚡ ${d.name}` : "???"}
              </strong>
            </button>
          ))}

          {/* Points of Interest */}
          {worldMap.pois.map((po) => {
            if (po.secret && !po.discovered) return null;
            return (
              <i
                key={po.id}
                title={po.discovered ? `${po.name} (Discovered)` : po.name}
                className={`${s.mapPoiDot} ${po.discovered ? s.mapPoiDone : ""}`}
                style={{ left: `${toPct(po.x)}%`, top: `${toPct(po.y)}%` }}
              />
            );
          })}

          {/* Lore Tablets */}
          {worldMap.lore.map((lr) => (
            <i
              key={lr.id}
              title={lr.collected ? `${lr.title} (Collected)` : "Lore Tablet"}
              className={`${s.mapLoreDot} ${lr.collected ? s.mapLoreDone : ""}`}
              style={{ left: `${toPct(lr.x)}%`, top: `${toPct(lr.y)}%` }}
            />
          ))}

          {/* Mission Point B marker */}
          {missionGoal && (
            <span
              className={s.mapGoalPin}
              style={{ left: `${toPct(missionGoal[0])}%`, top: `${toPct(missionGoal[1])}%` }}
              title="Mission Point B"
            >
              ★
            </span>
          )}

          {/* Player marker */}
          <span className={s.mapPlayerPin} style={{ left: `${px}%`, top: `${py}%` }} title="You" />
        </div>

        <div className={s.mapKeyRow}>
          <span><i className={s.keyDotPlayer} /> You</span>
          <span><i className={s.keyDotPoi} /> Point of Interest</span>
          <span><i className={s.keyDotLore} /> Lore Tablet</span>
          <span>Press <strong>M</strong> to toggle · <strong>F3</strong> for Debug Budgets</span>
        </div>
      </div>
    </div>
  );
}
