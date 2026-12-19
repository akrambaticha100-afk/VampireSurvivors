// Cross-weapon synergies shown in the level-up draft UI and applied in combat.
// Kept import-free so `node --test` can verify synergy activation directly.

export type SynergyDef = {
  id: string;
  name: string;
  weapons: [string, string];
  desc: string;
};

export const SYNERGIES: SynergyDef[] = [
  {
    id: "plasma_storm",
    name: "Plasma Storm",
    weapons: ["laser", "arc"],
    desc: "Ion Laser pierces trigger bonus chain lightning arcs",
  },
  {
    id: "shrapnel_tempest",
    name: "Shrapnel Tempest",
    weapons: ["shotgun", "axe"],
    desc: "Shotgun blasts launch a bonus spinning mini-axe",
  },
  {
    id: "frostbite_volley",
    name: "Frostbite Volley",
    weapons: ["bow", "frost"],
    desc: "Hunter Bow arrows chill struck enemies for 2.5s",
  },
  {
    id: "bullet_hell",
    name: "Bullet Hell",
    weapons: ["ak47", "orbit"],
    desc: "AK-47 boosts Orbit Blade speed & grants +10% crit",
  },
  {
    id: "pyroclasm",
    name: "Pyroclasm",
    weapons: ["meteor", "flask"],
    desc: "Skyfire meteors leave burning acid-fire pools",
  },
];

export function activeSynergies(ownedWeapons: Record<string, number>): SynergyDef[] {
  return SYNERGIES.filter((syn) => (ownedWeapons[syn.weapons[0]] ?? 0) > 0 && (ownedWeapons[syn.weapons[1]] ?? 0) > 0);
}

/** Returns a synergy label if picking `candidateId` would complete a synergy with an already-owned weapon. */
export function synergyHintForWeapon(candidateId: string, ownedWeapons: Record<string, number>): string | undefined {
  for (const syn of SYNERGIES) {
    const [a, b] = syn.weapons;
    if (candidateId === a && (ownedWeapons[b] ?? 0) > 0) return `Synergy: ${syn.name}`;
    if (candidateId === b && (ownedWeapons[a] ?? 0) > 0) return `Synergy: ${syn.name}`;
  }
  return undefined;
}
