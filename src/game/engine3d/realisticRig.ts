// Phase C2 & C4: Realistic AAA-Proportioned Procedural PBR Humanoid Rig, Outfits, Held Weapons,
// and Procedural Normal/Roughness PBR Maps (zero external assets required; gracefully replaced if GLB present).

import * as THREE from "three";
import type { SkinId, StartWeaponId } from "@/lib/loadout";
import type { CharacterCustomizer } from "@/lib/settings";

/** Generates a seamless tiling procedural micro-bump roughness texture for PBR materials. */
export function makePbrRoughnessMap(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#888888";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const x = (i * 47) % 128;
    const y = (i * 89) % 128;
    const v = 95 + ((i * 31) % 90);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/** Generates a subtle tangent-space normal map for grounded PBR surface micro-detail. */
export function makePbrNormalMap(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgb(128,128,255)";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 600; i++) {
    const x = (i * 53) % 128;
    const y = (i * 71) % 128;
    const nx = 114 + ((i * 19) % 28);
    const ny = 114 + ((i * 29) % 28);
    ctx.fillStyle = `rgb(${nx},${ny},248)`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

const OUTFIT_PALETTES: Record<SkinId, { primary: string; secondary: string; metal: number; rough: number; accent: string }> = {
  cyber: { primary: "#222b3e", secondary: "#394866", metal: 0.45, rough: 0.38, accent: "#73eff7" }, // Modern Streetwear / Tactical
  crimson: { primary: "#4f222c", secondary: "#2c1e24", metal: 0.25, rough: 0.65, accent: "#ef7d57" }, // Rugged Survivor w/ Scarf & Hat
  emerald: { primary: "#274031", secondary: "#4d3826", metal: 0.2, rough: 0.72, accent: "#a7f070" }, // Forest Ranger w/ Hood & Quiver
  golden: { primary: "#a68b52", secondary: "#5e6573", metal: 0.82, rough: 0.28, accent: "#ffcd75" }, // Medieval Knight Armor w/ Cape
  shadow: { primary: "#1a1c26", secondary: "#2c3145", metal: 0.35, rough: 0.55, accent: "#ff4fd8" }, // Stealth Ninja Gear
  frost: { primary: "#223b66", secondary: "#c8dff0", metal: 0.3, rough: 0.48, accent: "#73eff7" }, // Ice-Mage Robe
};

export type RealisticHeroRig = {
  root: THREE.Group;
  inner: THREE.Group;
  upperBody: THREE.Group;
  headPivot: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  weaponPivot: THREE.Group;
  capePivot: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  geometries: THREE.BufferGeometry[];
};

/** Builds a grounded, realistic-proportion articulated PBR humanoid rig (~1.8m tall = 1.65 Three.js units). */
export function buildRealisticHeroRig(
  skin: SkinId,
  weapon: StartWeaponId,
  customizer: CharacterCustomizer,
  normalMap: THREE.Texture,
  roughMap: THREE.Texture,
): RealisticHeroRig {
  const pal = OUTFIT_PALETTES[skin] ?? OUTFIT_PALETTES.cyber;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.MeshStandardMaterial[] = [];
  const g = <T extends THREE.BufferGeometry>(geo: T): T => { geos.push(geo); return geo; };
  const m = (color: string, metalness = 0.2, roughness = 0.6, emissive?: string) => {
    const mat = new THREE.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      normalMap,
      roughnessMap: roughMap,
      emissive: emissive ? new THREE.Color(emissive) : undefined,
      emissiveIntensity: emissive ? 1.4 : 0,
    });
    mats.push(mat);
    return mat;
  };

  const isFemale = customizer.bodyType === "female";
  const buildMul = customizer.build === "slim" ? 0.88 : customizer.build === "heavy" ? 1.18 : 1.0;
  const shoulderW = (isFemale ? 0.24 : 0.29) * buildMul;
  const torsoW = (isFemale ? 0.21 : 0.26) * buildMul;
  const hipW = (isFemale ? 0.13 : 0.12) * buildMul;

  const skinMat = m(customizer.skinTone, 0.05, 0.72);
  const hairMat = m(customizer.hairColor, 0.1, 0.65);
  const outfitMat = m(customizer.outfitTint || pal.primary, pal.metal, pal.rough);
  const secMat = m(pal.secondary, pal.metal * 0.8, pal.rough + 0.1);
  const accentMat = m(pal.accent, 0.5, 0.25, pal.accent);
  const bootMat = m("#1b1d26", 0.3, 0.55);
  const gunMetal = m("#383f52", 0.85, 0.25);
  const woodMat = m("#5c3a24", 0.1, 0.75);

  const root = new THREE.Group();
  const inner = new THREE.Group();
  const upperBody = new THREE.Group();
  const headPivot = new THREE.Group();
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  const weaponPivot = new THREE.Group();
  const capePivot = new THREE.Group();

  // Legs (hip at y = 0.82)
  const legGeo = g(new THREE.CapsuleGeometry(0.085 * buildMul, 0.52, 6, 10));
  const bootGeo = g(new THREE.BoxGeometry(0.14 * buildMul, 0.14, 0.24));
  for (const [leg, sx] of [[legL, -hipW], [legR, hipW]] as const) {
    leg.position.set(sx, 0.82, 0);
    const lMesh = new THREE.Mesh(legGeo, secMat);
    lMesh.position.y = -0.34;
    lMesh.castShadow = true;
    const bMesh = new THREE.Mesh(bootGeo, bootMat);
    bMesh.position.set(0, -0.72, 0.04);
    bMesh.castShadow = true;
    leg.add(lMesh, bMesh);
  }

  // Torso (upper body pivot at waist y = 0.84)
  upperBody.position.set(0, 0.84, 0);
  const torsoMesh = new THREE.Mesh(g(new THREE.CapsuleGeometry(torsoW, 0.38, 6, 12)), outfitMat);
  torsoMesh.position.y = 0.3;
  torsoMesh.scale.set(1, 1, 0.72);
  torsoMesh.castShadow = true;
  const beltMesh = new THREE.Mesh(g(new THREE.CylinderGeometry(torsoW * 0.96, torsoW * 0.98, 0.1, 12)), bootMat);
  beltMesh.position.y = 0.06;
  const chestTrim = new THREE.Mesh(g(new THREE.BoxGeometry(torsoW * 1.45, 0.1, 0.24)), accentMat);
  chestTrim.position.set(0, 0.36, 0.08);
  upperBody.add(torsoMesh, beltMesh, chestTrim);

  // Head + Hair + Skin-specific realistic headgear
  headPivot.position.set(0, 0.64, 0);
  const headMesh = new THREE.Mesh(g(new THREE.SphereGeometry(0.165, 12, 10)), skinMat);
  headMesh.position.y = 0.18;
  headMesh.scale.set(0.92, 1.08, 0.96);
  headMesh.castShadow = true;
  const hairMesh = new THREE.Mesh(g(new THREE.SphereGeometry(0.175, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)), hairMat);
  hairMesh.position.set(0, 0.21, -0.02);
  headPivot.add(headMesh, hairMesh);

  if (skin === "cyber") {
    const visor = new THREE.Mesh(g(new THREE.BoxGeometry(0.24, 0.065, 0.12)), accentMat);
    visor.position.set(0, 0.2, 0.12);
    headPivot.add(visor);
  } else if (skin === "crimson") {
    const brim = new THREE.Mesh(g(new THREE.CylinderGeometry(0.32, 0.34, 0.03, 14)), secMat);
    brim.position.set(0, 0.32, 0);
    const crown = new THREE.Mesh(g(new THREE.CylinderGeometry(0.16, 0.18, 0.16, 12)), outfitMat);
    crown.position.set(0, 0.4, 0);
    headPivot.add(brim, crown);
  } else if (skin === "golden") {
    const helm = new THREE.Mesh(g(new THREE.SphereGeometry(0.19, 10, 10)), outfitMat);
    helm.position.set(0, 0.2, 0);
    const plume = new THREE.Mesh(g(new THREE.BoxGeometry(0.05, 0.18, 0.24)), accentMat);
    plume.position.set(0, 0.42, -0.02);
    headPivot.add(helm, plume);
  } else if (skin === "frost") {
    const hat = new THREE.Mesh(g(new THREE.ConeGeometry(0.24, 0.44, 12)), outfitMat);
    hat.position.set(0, 0.52, -0.02);
    headPivot.add(hat);
  }

  // Arms
  const armGeo = g(new THREE.CapsuleGeometry(0.065 * buildMul, 0.44, 6, 8));
  const handGeo = g(new THREE.SphereGeometry(0.065, 8, 8));
  for (const [arm, sx] of [[armL, -shoulderW], [armR, shoulderW]] as const) {
    arm.position.set(sx, 0.54, 0);
    const aMesh = new THREE.Mesh(armGeo, outfitMat);
    aMesh.position.y = -0.25;
    aMesh.castShadow = true;
    const hMesh = new THREE.Mesh(handGeo, skinMat);
    hMesh.position.y = -0.5;
    arm.add(aMesh, hMesh);
  }

  // Detailed PBR Held Weapon mounted in right hand
  weaponPivot.position.set(0, -0.5, 0.12);
  if (weapon === "axe") {
    const shaft = new THREE.Mesh(g(new THREE.CylinderGeometry(0.028, 0.032, 0.95, 8)), woodMat);
    shaft.rotation.x = Math.PI * 0.42;
    shaft.position.set(0, 0.05, 0.3);
    const blade = new THREE.Mesh(g(new THREE.BoxGeometry(0.06, 0.34, 0.26)), gunMetal);
    blade.position.set(0, 0.18, 0.65);
    weaponPivot.add(shaft, blade);
  } else if (weapon === "bow") {
    const arc = new THREE.Mesh(g(new THREE.TorusGeometry(0.38, 0.028, 6, 14, Math.PI)), woodMat);
    arc.rotation.y = Math.PI * 0.5;
    arc.position.set(0, 0, 0.22);
    weaponPivot.add(arc);
  } else if (weapon === "shotgun") {
    const body = new THREE.Mesh(g(new THREE.BoxGeometry(0.09, 0.12, 0.72)), gunMetal);
    body.position.set(0, 0.02, 0.34);
    const stock = new THREE.Mesh(g(new THREE.BoxGeometry(0.08, 0.14, 0.26)), woodMat);
    stock.position.set(0, -0.02, -0.04);
    weaponPivot.add(body, stock);
  } else if (weapon === "ak47") {
    const barrel = new THREE.Mesh(g(new THREE.CylinderGeometry(0.025, 0.025, 0.82, 8)), gunMetal);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.04, 0.36);
    const mag = new THREE.Mesh(g(new THREE.BoxGeometry(0.05, 0.24, 0.1)), gunMetal);
    mag.rotation.x = 0.25;
    mag.position.set(0, -0.1, 0.32);
    const stock = new THREE.Mesh(g(new THREE.BoxGeometry(0.07, 0.12, 0.28)), woodMat);
    stock.position.set(0, 0.0, -0.05);
    weaponPivot.add(barrel, mag, stock);
  } else if (weapon === "laser") {
    const emitter = new THREE.Mesh(g(new THREE.CylinderGeometry(0.055, 0.07, 0.78, 10)), gunMetal);
    emitter.rotation.x = Math.PI * 0.5;
    emitter.position.set(0, 0.04, 0.34);
    const coil = new THREE.Mesh(g(new THREE.TorusGeometry(0.075, 0.018, 6, 12)), accentMat);
    coil.position.set(0, 0.04, 0.56);
    weaponPivot.add(emitter, coil);
  } else {
    const hilt = new THREE.Mesh(g(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8)), accentMat);
    hilt.rotation.x = Math.PI * 0.45;
    hilt.position.set(0, 0.06, 0.32);
    weaponPivot.add(hilt);
  }
  armR.add(weaponPivot);

  // Flowing Cape / Tactical Cloak
  capePivot.position.set(0, 0.56, -0.15);
  const capeMesh = new THREE.Mesh(g(new THREE.BoxGeometry(torsoW * 1.9, 0.78, 0.04)), secMat);
  capeMesh.position.set(0, -0.38, -0.04);
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);
  upperBody.add(headPivot, armL, armR, capePivot);

  inner.add(legL, legR, upperBody);
  root.add(inner);

  return {
    root,
    inner,
    upperBody,
    headPivot,
    armL,
    armR,
    legL,
    legR,
    weaponPivot,
    capePivot,
    materials: mats,
    geometries: geos,
  };
}

/** Builds a smooth realistic-proportion PBR humanoid/creature enemy geometry for Realistic mode. */
export function buildRealisticEnemyGeometry(scale = 1, isBoss = false): THREE.BufferGeometry {
  // Smooth articulated capsule-like silhouette merged cleanly into a single instanced BufferGeometry
  const r = (isBoss ? 0.62 : 0.34) * scale;
  const h = (isBoss ? 1.55 : 0.92) * scale;
  const geo = new THREE.CapsuleGeometry(r, h, 6, 12);
  geo.translate(0, h * 0.5 + r, 0);
  return geo;
}
