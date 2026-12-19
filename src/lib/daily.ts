// Shared by client (seeding runs) and server (validating submissions). Keep import-free so `node --test` can load it.

export type Modifier = {
  name: string;
  desc: string;
  might?: number;
  maxHp?: number;
  cooldown?: number;
  magnet?: number;
  xp?: number;
  enemySpeed?: number;
  enemyHp?: number;
  spawn?: number;
};

export const MODIFIERS: Modifier[] = [
  { name: "Glass Cannon", desc: "+40% damage, -25% max HP", might: 1.4, maxHp: 0.75 },
  { name: "Hyper Swarm", desc: "+30% enemy speed, +40% XP", enemySpeed: 1.3, xp: 1.4 },
  { name: "The Horde", desc: "+50% spawns, +20% XP", spawn: 1.5, xp: 1.2 },
  { name: "Iron Will", desc: "+50% max HP, -15% fire rate", maxHp: 1.5, cooldown: 1.15 },
  { name: "Lodestone", desc: "2x pickup range, +20% enemy HP", magnet: 2, enemyHp: 1.2 },
];

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// FNV-1a: stable string -> 32-bit seed.
export function hashString(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export const dateKey = (d = new Date()) => d.toISOString().slice(0, 10);

export function getDaily(d = new Date()) {
  const key = dateKey(d);
  const seed = hashString("pixel-swarm:" + key);
  return { key, seed, modifier: MODIFIERS[seed % MODIFIERS.length] };
}
