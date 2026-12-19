"use client";

import {
  HERO_IDS,
  HEROES,
  META_UPGRADE_IDS,
  META_UPGRADES,
  upgradeCost,
  type HeroId,
  type MetaState,
  type MetaUpgradeId,
} from "@/lib/meta";
import s from "@/app/page.module.css";

export function ArmoryScreen({
  meta,
  onBuy,
  onRefund,
  onHero,
  onClose,
}: {
  meta: MetaState;
  onBuy: (id: MetaUpgradeId) => void;
  onRefund: () => void;
  onHero: (id: HeroId) => void;
  onClose: () => void;
}) {
  const spentAny = META_UPGRADE_IDS.some((id) => meta.upgrades[id] > 0);
  return (
    <div className={s.armory}>
      <div className={s.armoryHead}>
        <h2>Armory & Heroes</h2>
        <span className={s.goldBadge}>◈ {meta.gold} Gold</span>
        <div className={s.modes}>
          {spentAny && (
            <button type="button" className={`${s.btn} ${s.small}`} onClick={onRefund}>
              Refund Upgrades
            </button>
          )}
          <button type="button" className={`${s.btn} ${s.small}`} onClick={onClose}>
            Back to Title
          </button>
        </div>
      </div>

      <div className={s.heroGrid}>
        {HERO_IDS.map((id) => {
          const h = HEROES[id];
          const unlocked = meta.unlockedHeroes.includes(id);
          const selected = meta.selectedHero === id;
          return (
            <div key={id} className={`${s.shopCard} ${selected ? s.shopCardOn : ""}`}>
              <strong>{h.name}</strong>
              <span className={s.cardTag}>{h.weaponName}</span>
              <span className={s.shopDesc}>{h.perk}</span>
              <button
                type="button"
                className={`${s.btn} ${s.small}`}
                disabled={!unlocked && meta.gold < h.cost}
                onClick={() => onHero(id)}
              >
                {selected ? "Selected" : unlocked ? "Select" : `Unlock ◈${h.cost}`}
              </button>
            </div>
          );
        })}
      </div>

      <div className={s.upgradeGrid}>
        {META_UPGRADE_IDS.map((id) => {
          const def = META_UPGRADES[id];
          const rank = meta.upgrades[id];
          const cost = upgradeCost(id, rank);
          return (
            <div key={id} className={s.shopCard}>
              <div className={s.shopRow}>
                <strong>{def.name}</strong>
                <span className={s.pips}>
                  {rank}/{def.maxRank}
                </span>
              </div>
              <span className={s.shopDesc}>{def.desc}</span>
              <button
                type="button"
                className={`${s.btn} ${s.small}`}
                disabled={cost === null || meta.gold < cost}
                onClick={() => onBuy(id)}
              >
                {cost === null ? "Maxed" : `Buy ◈${cost}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
