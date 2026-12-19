// Imperative Three.js scene for Pixel Swarm 3D. Owns every mesh/material/texture, pools all entities via InstancedMesh,
// and is driven once per frame from React Three Fiber's `useFrame` — no React state is touched per frame.

import * as THREE from "three";
import { BIOMES, type BiomeDef } from "@/lib/biomes";
import { resolveCircleAABB, type CityBuilding } from "@/lib/city";
import { CYBER_CHUNK_SIZE, resolveCyberChunkCollision, type CyberBuilding } from "@/lib/cyberChunks";
import { resolveParisCollision } from "@/lib/parisMap";
import { defaultSettings, type GameSettings } from "@/lib/settings";
import { getTerrainHeight } from "@/lib/worldData";
import { DISTRICT_PROP_KINDS, DISTRICT_PROP_MODELS, type DistrictPropKind } from "./districtProps";
import {
  buildRealisticEnemyGeometry,
  buildRealisticHeroRig,
  makePbrNormalMap,
  makePbrRoughnessMap,
  type RealisticHeroRig,
} from "./realisticRig";
import type { ResolvedGraphicsQuality } from "@/game/contract";
import { KINDS, KIND_LIST, cellHash, isBrazierCell, type Kind, type Sim } from "./sim";
import {
  PARIS_FLOATER_STONE,
  cityBuildingBoxes,
  cityDestructiblePropBoxes,
  makeCityGroundTexture,
} from "./cityVoxels";
import {
  EIFFEL_TOWER_MONUMENT,
  LOUVRE_PYRAMID,
  NOTRE_DAME_CATHEDRAL,
  PARIS_BOULEVARD_TREE,
  PARIS_FOUNTAIN,
  PARIS_HEDGE,
  PARIS_LAMP,
  PARIS_SKYLINE_DOME,
  PARIS_SKYLINE_HAUSSMANN,
  parisBridgeBoxes,
  parisHaussmannBoxes,
} from "./parisVoxels";
import {
  CYBER_BOLLARD,
  CYBER_CAR_SEDAN,
  CYBER_CAR_SPORTS,
  CYBER_CAR_VAN,
  CYBER_LAMP,
  CYBER_SHELTER,
  CYBER_VENDING,
  cyberBuildingBoxes,
  makeCyberChunkRoadTexture,
  makeCyberRoughnessTexture,
} from "./cyberVoxels";
import {
  BRAZIER_BASE, BRAZIER_FLAME, C, CHEST, CROSS_BLADE, DROP_MODELS, GEM_COLORS, HERO_RIG, METEOR_ROCK, MISSILE,
  ORBIT_BLADE, PX, SHIELD_CRYSTAL, VOXEL_ARROW, VOXEL_AXE, biomeProps, buildGeo, enemyFrames, heldWeaponBoxes, heroParts, heroStaticBoxes, type Box,
} from "./voxels";

const dummy = new THREE.Object3D();
dummy.rotation.order = "YXZ";
const WHITE = new THREE.Color(1, 1, 1);
const colorCache = new Map<string, THREE.Color>();
const colorOf = (hex: string) => {
  let c = colorCache.get(hex);
  if (!c) { c = new THREE.Color(hex); colorCache.set(hex, c); }
  return c;
};
const CHILL = new THREE.Color("#9fe8ff");
const LOW_HP = new THREE.Color("#ff8a75");
const tmpC = new THREE.Color();
const tmpV = new THREE.Vector3();

const CAM_OFFSET = new THREE.Vector3(0, 24, 17);
const GROUND_TILE = 16; // Three units per ground texture repeat (4x4 sim cells)
const GROUND_SIZE = 192;
const PROP_RADIUS = 12; // cells around the hero that get props

class Pool {
  readonly mesh: THREE.InstancedMesh;
  n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly cap: number,
    opts: { shadow?: boolean; receive?: boolean; colors?: boolean; order?: number } = {}) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = !!opts.shadow;
    this.mesh.receiveShadow = !!opts.receive;
    if (opts.colors) {
      for (let i = 0; i < cap; i++) this.mesh.setColorAt(i, WHITE);
      this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    }
    if (opts.order) this.mesh.renderOrder = opts.order;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0): number {
    if (this.n >= this.cap) return -1;
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    this.mesh.setMatrixAt(this.n, dummy.matrix);
    return this.n++;
  }
  addQ(x: number, y: number, z: number, q: THREE.Quaternion, sx: number, sy = sx, sz = sx): number {
    if (this.n >= this.cap) return -1;
    dummy.position.set(x, y, z);
    dummy.quaternion.copy(q);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    this.mesh.setMatrixAt(this.n, dummy.matrix);
    return this.n++;
  }
  color(i: number, c: THREE.Color | string) {
    if (i < 0 || !this.mesh.instanceColor) return;
    this.mesh.setColorAt(i, typeof c === "string" ? colorOf(c) : c);
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }
}

type EnemySet = { frames: number; normal: Pool[]; white: Pool[]; ghost: Pool[] | null };

function makeGroundTexture(seed: number, b: BiomeDef): THREE.CanvasTexture {
  const N = 128; // 4x4 cells of 32px
  const cv = document.createElement("canvas");
  cv.width = N; cv.height = N;
  const ctx = cv.getContext("2d")!;
  let s = (seed ^ 0x5bd1e995) >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  ctx.fillStyle = b.groundBase;
  ctx.fillRect(0, 0, N, N);
  for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) {
    if ((tx + ty) % 2 === 0) {
      ctx.fillStyle = b.id === "crypt" ? "rgba(22,34,62,0.34)" : b.groundTile;
      ctx.fillRect(tx * 32, ty * 32, 32, 32);
    }
    if (b.id === "crypt") {
      // Darkened blue grid lines + subdued corner intersections for crisp enemy/gem contrast
      ctx.strokeStyle = "rgba(18,26,48,0.52)";
      ctx.lineWidth = 1;
      ctx.strokeRect(tx * 32 + 0.5, ty * 32 + 0.5, 31, 31);
      ctx.fillStyle = "rgba(65,166,246,0.12)";
      ctx.fillRect(tx * 32, ty * 32, 2, 2);
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rnd() * N), y = Math.floor(rnd() * N), w = 2 + Math.floor(rnd() * 5), h = 1 + Math.floor(rnd() * 3);
    ctx.fillStyle = rnd() < 0.5 ? b.groundPatchA : b.groundPatchB;
    ctx.fillRect(x, y, w, h);
  }
  if (b.id === "ember") {
    // Glowing lava cracks across basalt
    for (let i = 0; i < 14; i++) {
      let cx = Math.floor(rnd() * N), cy = Math.floor(rnd() * N);
      for (let j = 0; j < 7; j++) {
        ctx.fillStyle = j % 3 === 0 ? C.yellow : C.orange;
        ctx.fillRect(cx, cy, 2, 1);
        cx = (cx + Math.floor(rnd() * 5) - 2 + N) % N;
        cy = (cy + Math.floor(rnd() * 5) - 2 + N) % N;
      }
    }
  }
  const speckles = b.id === "crypt" ? 150 : 210;
  for (let i = 0; i < speckles; i++) {
    const x = Math.floor(rnd() * N), y = Math.floor(rnd() * N), r = rnd();
    ctx.fillStyle = r < 0.78 ? b.speckleA : r < 0.96 ? b.speckleB : b.speckleC;
    ctx.globalAlpha = b.id === "crypt" && r >= 0.96 ? 0.35 : 0.75;
    ctx.fillRect(x, y, 1, r < 0.78 ? 2 : 1);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(GROUND_SIZE / GROUND_TILE, GROUND_SIZE / GROUND_TILE);
  tex.anisotropy = 4;
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const N = 64;
  const cv = document.createElement("canvas");
  cv.width = N; cv.height = N;
  const ctx = cv.getContext("2d")!;
  const grad = ctx.createRadialGradient(N / 2, N / 2, 2, N / 2, N / 2, N / 2);
  grad.addColorStop(0, "rgba(10, 12, 22, 0.62)");
  grad.addColorStop(0.55, "rgba(10, 12, 22, 0.36)");
  grad.addColorStop(1, "rgba(10, 12, 22, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, N, N);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoftGlowTexture(): THREE.CanvasTexture {
  const N = 64;
  const cv = document.createElement("canvas");
  cv.width = N; cv.height = N;
  const ctx = cv.getContext("2d")!;
  const grad = ctx.createRadialGradient(N / 2, N / 2, 1, N / 2, N / 2, N / 2);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.72)");
  grad.addColorStop(0.38, "rgba(255, 255, 255, 0.28)");
  grad.addColorStop(0.72, "rgba(255, 255, 255, 0.06)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, N, N);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDigitTexture(ch: string | number): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 32; cv.height = 40;
  const ctx = cv.getContext("2d")!;
  ctx.font = "bold 34px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#1a1c2c";
  ctx.strokeText(String(ch), 16, 21);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(String(ch), 16, 21);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SceneRenderer {
  readonly root = new THREE.Group();
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private texs: THREE.Texture[] = [];
  private pools: Pool[] = [];

  private sun: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private heroLight: THREE.PointLight;
  private weaponLight: THREE.PointLight;
  private bossLight: THREE.PointLight;
  private ground: THREE.Mesh;
  graphicsQuality: ResolvedGraphicsQuality = "high";
  settings: GameSettings = defaultSettings();
  private skylineGroup: THREE.Group | null = null;
  private skylineBeacons: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private projScreenMat = new THREE.Matrix4();
  private tmpSphere = new THREE.Sphere();

  private hero = new THREE.Group();
  private hero2: THREE.Mesh | null = null;
  private realisticHero: RealisticHeroRig | null = null;
  private realisticEnemyPool!: Pool;
  private realisticBossPool!: Pool;
  private realisticEnemyWhite!: Pool;
  lastAnimCostMs = 0;
  animatedCrowdCount = 0;
  private heroInner = new THREE.Group();
  private upperBody = new THREE.Group();
  private heroMeshes: THREE.Mesh[] = [];
  private legL = new THREE.Group(); private legR = new THREE.Group();
  private armL = new THREE.Group(); private armR = new THREE.Group();
  private headPivot = new THREE.Group();
  private capePivot = new THREE.Group();
  private floaterPivot = new THREE.Group();
  private weaponPivot = new THREE.Group();
  private heroMat: THREE.Material;
  private heroHurtMat: THREE.Material;
  private heroYaw = 0;
  private aimYaw = 0;
  private heroLean = 0;

  private enemySets = {} as Record<Kind, EnemySet>;
  private propTall: Pool[] = [];
  private propFlat: Pool[] = [];
  private propCellX = Number.NaN;
  private propCellY = Number.NaN;

  // Stylized Mini City meshes (fixed 1.0x scale) + camera occlusion fade + frustum/distance LOD
  private cityBuildings: { b: CityBuilding; mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial }[] = [];
  private cityPropPools: Pool[] = [];
  private cityPropWhite: Pool[] = [];
  private districtPropPools: Partial<Record<DistrictPropKind, Pool>> = {};
  private parisFloaters: THREE.Mesh[] = [];
  private gothamSpotlight: THREE.Mesh | null = null;

  // Endless Cyberpunk streaming 3x3 chunks + instanced parked cars & street props
  private cyberChunkMeshes = new Map<
    string,
    { b: CyberBuilding; mesh: THREE.Mesh; geo: THREE.BufferGeometry; mat: THREE.MeshLambertMaterial }[]
  >();
  private cyberSyncedVersion = -1;
  private carSedanPool: Pool | null = null;
  private carVanPool: Pool | null = null;
  private carSportsPool: Pool | null = null;
  private lampPool: Pool | null = null;
  private vendingPool: Pool | null = null;
  private shelterPool: Pool | null = null;
  private bollardPool: Pool | null = null;

  private gemPools: Pool[] = [];
  private dropPools: Record<string, Pool> = {};
  private chestPool: Pool;
  private brazierPool: Pool;
  private brazierWhite: Pool;
  private flamePool: Pool;
  private crystalPool: Pool;
  private crystalWhite: Pool;
  private lanePool: Pool;
  private shadowPool: Pool;
  private glowDisc: Pool;
  private ghostPool: Pool;
  private orbitPool: Pool;
  private crossPool: Pool;
  private axePool: Pool;
  private arrowPool: Pool;
  private missilePool: Pool;
  private rockPool: Pool;
  private glowBox: Pool;
  private beamPool: Pool;
  private bulletPool: Pool;
  private bulletOutline: Pool;
  private ringPool: Pool;
  private thinRing: Pool;
  private discPool: Pool;
  private poofPool: Pool;
  private particlePool: Pool;
  private digitPools: Pool[] = [];
  private plusPool: Pool;

  private frostDisc: THREE.Mesh;
  private frostRing: THREE.Mesh;
  private frostDiscMat: THREE.MeshBasicMaterial;

  private camTarget = new THREE.Vector3();
  private camPos = new THREE.Vector3(0, 24, 17);
  private camLook = new THREE.Vector3();
  private camInit = false;
  private camZoom = 1;
  private fov = 42;
  private biomeDef: BiomeDef;

  constructor(private scene: THREE.Scene, private sim: Sim) {
    const { root } = this;
    const b = BIOMES[sim.biome] ?? BIOMES.glade;
    this.biomeDef = b;
    scene.add(root);
    scene.background = colorOf(b.bg).clone();
    scene.fog = sim.endlessCyber
      ? new THREE.FogExp2(b.fogColor, 0.0128)
      : sim.parisMap
        ? new THREE.FogExp2(b.fogColor, 0.0044)
        : new THREE.Fog(b.fogColor, b.fogNear, b.fogFar);

    // ---------- lights ----------
    const hemi = new THREE.HemisphereLight(b.hemiSky, b.hemiGround, b.hemiIntensity);
    root.add(hemi);
    this.sun = new THREE.DirectionalLight(b.sunColor, b.sunIntensity);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 90;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    root.add(this.sun, this.sun.target);
    // Crisp cyan/magenta rim light so character & enemy silhouettes pop against dark wet streets
    this.rimLight = new THREE.DirectionalLight(sim.endlessCyber ? "#73eff7" : b.accent, sim.endlessCyber ? 1.15 : 0.45);
    root.add(this.rimLight, this.rimLight.target);
    this.heroLight = new THREE.PointLight(b.heroLight, 7, 14, 2);
    root.add(this.heroLight);
    // Dynamic weapon flash light & localized boss illumination
    this.weaponLight = new THREE.PointLight("#ffcd75", 0, 22, 1.7);
    root.add(this.weaponLight);
    this.bossLight = new THREE.PointLight("#ef7d57", 0, 28, 1.5);
    root.add(this.bossLight);

    // ---------- materials ----------
    const lit = this.mat(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const enemyLit = this.mat(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const flashWhite = this.mat(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    const ghostMat = this.mat(new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.38, depthWrite: false }));
    const glow = this.mat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    // Un-tonemapped emissive tint so lasers, muzzle flashes, and neon trails selectively trigger UnrealBloom
    const tint = this.mat(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    const outline = this.mat(new THREE.MeshBasicMaterial({ color: C.black, side: THREE.BackSide }));
    const discMat = this.mat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }));
    const ringMat = this.mat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    const softGlowTex = makeSoftGlowTexture();
    this.texs.push(softGlowTex);
    const additive = this.mat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: softGlowTex,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const poofMat = this.mat(new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
    const trailMat = this.mat(new THREE.MeshBasicMaterial({ color: C.white, transparent: true, opacity: 0.32, depthWrite: false }));

    // ---------- shared primitive geometries ----------
    const unitBox = this.geo(new THREE.BoxGeometry(1, 1, 1));
    const sphere = this.geo(new THREE.IcosahedronGeometry(1, 1));
    const disc = this.geo(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2));
    const ring = this.geo(new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2));
    const ringThin = this.geo(new THREE.RingGeometry(0.95, 1, 56).rotateX(-Math.PI / 2));
    const gem = this.geo(new THREE.OctahedronGeometry(1, 0));
    const puff = this.geo(new THREE.IcosahedronGeometry(1, 0));
    const quad = this.geo(new THREE.PlaneGeometry(1, 1.25));

    // ---------- ground (wet rain-slicked PBR asphalt in Neo-Tokyo, crisp Lambert elsewhere) ----------
    const groundTex = sim.endlessCyber
      ? makeCyberChunkRoadTexture()
      : sim.parisMap
        ? makeCityGroundTexture("paris")
        : sim.cityLayout
          ? makeCityGroundTexture(sim.cityLayout.city)
          : makeGroundTexture(sim.worldSeed, b);
    this.texs.push(groundTex);
    let groundMat: THREE.Material;
    if (sim.endlessCyber) {
      const roughTex = makeCyberRoughnessTexture();
      this.texs.push(roughTex);
      groundMat = this.mat(
        new THREE.MeshStandardMaterial({
          map: groundTex,
          roughnessMap: roughTex,
          roughness: 0.92,
          metalness: 0.24,
        }),
      );
    } else {
      groundMat = this.mat(new THREE.MeshLambertMaterial({ map: groundTex }));
    }
    this.ground = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE).rotateX(-Math.PI / 2)), groundMat);
    this.ground.receiveShadow = true;
    root.add(this.ground);

    // ---------- hero rig ----------
    this.heroMat = this.mat(new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.heroHurtMat = this.mat(new THREE.MeshBasicMaterial({ color: C.orange }));
    const parts = heroParts(sim.heroId, sim.skin);
    const mk = (boxes: Box[], parent: THREE.Object3D) => {
      const m = new THREE.Mesh(this.geo(buildGeo(boxes)), this.heroMat);
      m.castShadow = true;
      parent.add(m);
      this.heroMeshes.push(m);
    };
    const R = HERO_RIG;
    mk(parts.body, this.upperBody);
    this.headPivot.position.set(0, R.headY * PX, 0); mk(parts.head, this.headPivot);
    this.legL.position.set(-R.hipX * PX, R.hipY * PX, 0); mk(parts.legL, this.legL);
    this.legR.position.set(R.hipX * PX, R.hipY * PX, 0); mk(parts.legR, this.legR);
    this.armL.position.set(-R.shoulderX * PX, R.shoulderY * PX, 0); mk(parts.armL, this.armL);
    this.armR.position.set(R.shoulderX * PX, R.shoulderY * PX, 0); mk(parts.armR, this.armR);
    // Held 3D voxel weapon mounted in right hand
    this.weaponPivot.position.set(0, -3.2 * PX, 1.2 * PX);
    const weaponMesh = new THREE.Mesh(this.geo(buildGeo(heldWeaponBoxes(sim.heldWeapon))), this.heroMat);
    weaponMesh.castShadow = true;
    this.weaponPivot.add(weaponMesh);
    this.heroMeshes.push(weaponMesh);
    this.armR.add(this.weaponPivot);
    if (parts.cape) {
      this.capePivot.position.set(0, R.capeY * PX, R.capeZ * PX);
      mk(parts.cape, this.capePivot);
      this.upperBody.add(this.capePivot);
    }
    if (parts.floater) {
      this.floaterPivot.position.set(R.floaterX * PX, R.floaterY * PX, R.floaterZ * PX);
      const floaterMesh = new THREE.Mesh(this.geo(buildGeo(parts.floater, { shade: false })), glow);
      this.floaterPivot.add(floaterMesh);
      this.upperBody.add(this.floaterPivot);
    }
    this.upperBody.add(this.headPivot, this.armL, this.armR);
    this.heroInner.add(this.legL, this.legR, this.upperBody);
    this.hero.add(this.heroInner);
    root.add(this.hero);
    // Realistic PBR articulated humanoid rig + instanced PBR enemy/boss pools (with normal & roughness maps)
    const pbrNormal = makePbrNormalMap();
    const pbrRough = makePbrRoughnessMap();
    this.texs.push(pbrNormal, pbrRough);
    this.realisticHero = buildRealisticHeroRig(sim.skin, sim.heldWeapon, this.settings.customizer, pbrNormal, pbrRough);
    this.realisticHero.geometries.forEach((g) => this.geos.push(g));
    this.realisticHero.materials.forEach((m) => this.mats.push(m));
    this.realisticHero.root.visible = false;
    root.add(this.realisticHero.root);
    const pbrEnemyMat = this.mat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.28,
        roughness: 0.56,
        normalMap: pbrNormal,
        roughnessMap: pbrRough,
      }),
    );
    this.realisticEnemyPool = this.pool(new Pool(this.geo(buildRealisticEnemyGeometry(1, false)), pbrEnemyMat, 360, { shadow: true, colors: true }));
    this.realisticBossPool = this.pool(new Pool(this.geo(buildRealisticEnemyGeometry(1, true)), pbrEnemyMat, 16, { shadow: true, colors: true }));
    this.realisticEnemyWhite = this.pool(new Pool(this.geo(buildRealisticEnemyGeometry(1, false)), flashWhite, 96));
    if (sim.coop) {
      const altSkin = sim.skin === "crimson" ? "cyber" : "crimson";
      const p2Geo = this.geo(buildGeo(heroStaticBoxes(heroParts(sim.heroId, altSkin))));
      this.hero2 = new THREE.Mesh(p2Geo, this.heroMat);
      this.hero2.castShadow = true;
      root.add(this.hero2);
    }
    this.ghostPool = this.pool(new Pool(this.geo(buildGeo(heroStaticBoxes(parts))), trailMat, 24));

    // ---------- enemies ----------
    for (const kind of KIND_LIST) {
      const frames = enemyFrames(kind).map((f) => this.geo(buildGeo(f)));
      const cap = KINDS[kind].isBoss ? 12 : kind === "tank" ? 140 : 350;
      this.enemySets[kind] = {
        frames: frames.length,
        normal: frames.map((g) => this.pool(new Pool(g, enemyLit, cap, { shadow: true, colors: true }))),
        white: frames.map((g) => this.pool(new Pool(g, flashWhite, cap, { shadow: true }))),
        ghost: kind === "wraith" ? frames.map((g) => this.pool(new Pool(g, ghostMat, cap))) : null,
      };
    }

    // ---------- props (biome-specific), endless Cyberpunk city, or finite mini city ----------
    if (sim.endlessCyber) {
      this.carSedanPool = this.pool(new Pool(this.geo(buildGeo(CYBER_CAR_SEDAN)), lit, 96, { shadow: true, receive: true }));
      this.carVanPool = this.pool(new Pool(this.geo(buildGeo(CYBER_CAR_VAN)), lit, 96, { shadow: true, receive: true }));
      this.carSportsPool = this.pool(new Pool(this.geo(buildGeo(CYBER_CAR_SPORTS)), lit, 96, { shadow: true, receive: true }));
      this.lampPool = this.pool(new Pool(this.geo(buildGeo(CYBER_LAMP)), lit, 64, { shadow: true }));
      this.vendingPool = this.pool(new Pool(this.geo(buildGeo(CYBER_VENDING)), lit, 48, { shadow: true }));
      this.shelterPool = this.pool(new Pool(this.geo(buildGeo(CYBER_SHELTER)), lit, 32, { shadow: true }));
      this.bollardPool = this.pool(new Pool(this.geo(buildGeo(CYBER_BOLLARD)), lit, 64));
      this.syncCyberChunkVisuals();

      // Distant Parallax Cyberpunk Skyline: silhouetted megastructures, blinking red beacons & vertical light shafts
      const skyGroup = new THREE.Group();
      const skySilMat = this.mat(new THREE.MeshBasicMaterial({ color: "#0b0a1c", fog: true }));
      const beaconMat = this.mat(new THREE.MeshBasicMaterial({ color: "#ff2a55", toneMapped: false }));
      const shaftCyan = this.mat(
        new THREE.MeshBasicMaterial({
          color: "#73eff7",
          transparent: true,
          opacity: 0.08,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      const shaftMag = this.mat(
        new THREE.MeshBasicMaterial({
          color: "#ff4fd8",
          transparent: true,
          opacity: 0.075,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      );
      const beaconGeo = this.geo(new THREE.BoxGeometry(0.9, 0.9, 0.9));
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const dist = 88 + (i % 3) * 16;
        const w = 9 + (i % 4) * 4;
        const h = 32 + ((i * 19) % 46);
        const tower = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w, h, w)), skySilMat);
        tower.position.set(Math.cos(a) * dist, h * 0.5 - 1, Math.sin(a) * dist);
        tower.rotation.y = a;
        skyGroup.add(tower);

        // Slow-blinking red aviation rooftop beacon on taller skyline megastructures
        if (i % 2 === 0) {
          const bcn = new THREE.Mesh(beaconGeo, beaconMat);
          bcn.position.set(Math.cos(a) * dist, h + 0.6, Math.sin(a) * dist);
          skyGroup.add(bcn);
          this.skylineBeacons.push(bcn);
        }
        // Soft vertical hologram light shafts piercing the distant horizon
        if (i % 4 === 0) {
          const shaft = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.5, 2.8, 65, 8, 1, true)), i % 8 === 0 ? shaftCyan : shaftMag);
          shaft.position.set(Math.cos(a + 0.12) * (dist - 8), 32, Math.sin(a + 0.12) * (dist - 8));
          skyGroup.add(shaft);
        }
      }
      root.add(skyGroup);
      this.skylineGroup = skyGroup;
    } else if (sim.parisMap) {
      const pm = sim.parisMap;
      // 1. Wide Reflective Slate-Blue Seine River running across the entire 600m+ map
      const seineMat = this.mat(
        new THREE.MeshStandardMaterial({
          color: "#1b2e47",
          roughness: 0.14,
          metalness: 0.38,
        }),
      );
      const seine = new THREE.Mesh(
        this.geo(new THREE.PlaneGeometry(4400 * PX, pm.riverHalfY * 2 * PX).rotateX(-Math.PI / 2)),
        seineMat,
      );
      seine.position.set(0, 0.018, 0);
      seine.receiveShadow = true;
      root.add(seine);

      // Stone embankment walls along North & South riverbanks
      const embMat = this.mat(new THREE.MeshLambertMaterial({ color: "#b7ab9c" }));
      const embGeo = this.geo(new THREE.BoxGeometry(4400 * PX, 0.42, 2.2 * PX));
      for (const sy of [-pm.riverHalfY, pm.riverHalfY]) {
        const emb = new THREE.Mesh(embGeo, embMat);
        emb.position.set(0, 0.08, sy * PX);
        emb.receiveShadow = true;
        root.add(emb);
      }

      // 2. Broad Notre-Dame Island raised stone courtyard deck in the middle of the Seine
      const islandDeck = new THREE.Mesh(
        this.geo(new THREE.BoxGeometry(pm.island.w * PX, 0.32, pm.island.d * PX)),
        this.mat(new THREE.MeshLambertMaterial({ color: "#cfc2ae" })),
      );
      islandDeck.position.set(pm.island.x * PX, 0.02, pm.island.y * PX);
      islandDeck.receiveShadow = true;
      root.add(islandDeck);

      // 3. Five wide arched stone bridge crossings spanning the Seine
      for (const br of pm.bridges) {
        const bm = new THREE.Mesh(this.geo(buildGeo(parisBridgeBoxes(br.w, br.d))), lit);
        bm.position.set(br.x * PX, 0.18, br.y * PX);
        bm.castShadow = true;
        bm.receiveShadow = true;
        root.add(bm);
      }

      // 4. Grand Notre-Dame Cathedral, Giant Louvre Glass Pyramid, Colossal ~110m Eiffel Tower & Fountains
      const ndMat = this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 1 }));
      const ndMesh = new THREE.Mesh(this.geo(buildGeo(NOTRE_DAME_CATHEDRAL)), ndMat);
      ndMesh.position.set(-64 * PX, 0.18, 0);
      ndMesh.castShadow = true;
      ndMesh.receiveShadow = true;
      root.add(ndMesh);
      this.cityBuildings.push({ b: { id: "notre-dame", x: -64, y: 0, w: 54, d: 84, h: 165, style: 0 }, mesh: ndMesh, mat: ndMat });

      const pyrMesh = new THREE.Mesh(this.geo(buildGeo(LOUVRE_PYRAMID)), lit);
      pyrMesh.position.set(pm.louvrePyramid.x * PX, 0, pm.louvrePyramid.y * PX);
      pyrMesh.castShadow = true;
      pyrMesh.receiveShadow = true;
      root.add(pyrMesh);

      const eiffelMat = this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 1 }));
      const eiffelMesh = new THREE.Mesh(this.geo(buildGeo(EIFFEL_TOWER_MONUMENT)), eiffelMat);
      eiffelMesh.position.set(pm.eiffelCenter.x * PX, 0, pm.eiffelCenter.y * PX);
      eiffelMesh.castShadow = true;
      eiffelMesh.receiveShadow = true;
      root.add(eiffelMesh);
      this.cityBuildings.push({
        b: { id: "eiffel-monument", x: pm.eiffelCenter.x, y: pm.eiffelCenter.y, w: 220, d: 220, h: 780, style: 0 },
        mesh: eiffelMesh,
        mat: eiffelMat,
      });
      // Warm brass/gold uplighting illuminating the colossal Eiffel Tower base & arches
      const eiffelUpLight = new THREE.PointLight("#ffcd75", 42, 75, 1.4);
      eiffelUpLight.position.set(pm.eiffelCenter.x * PX, 14, pm.eiffelCenter.y * PX);
      root.add(eiffelUpLight);

      const fountainGeo = this.geo(buildGeo(PARIS_FOUNTAIN));
      for (const bld of pm.buildings) {
        if (bld.kind === "fountain") {
          const fm = new THREE.Mesh(fountainGeo, lit);
          fm.position.set(bld.x * PX, 0, bld.y * PX);
          fm.castShadow = true;
          fm.receiveShadow = true;
          root.add(fm);
          continue;
        }
        if (bld.kind !== "haussmann") continue;
        const mat = this.mat(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 1 }));
        const m = new THREE.Mesh(this.geo(buildGeo(parisHaussmannBoxes(bld.w, bld.d, bld.h))), mat);
        m.position.set(bld.x * PX, 0, bld.y * PX);
        m.castShadow = true;
        m.receiveShadow = true;
        root.add(m);
        this.cityBuildings.push({ b: { ...bld, style: 1 }, mesh: m, mat });
      }

      // 5. Instanced boulevard trees, sculpted hedges, and wrought-iron streetlamps (low draw calls!)
      const staticInst = (boxes: Box[], items: { x: number; y: number; rotY?: number; scale?: number }[]) => {
        if (!items.length) return;
        const mesh = new THREE.InstancedMesh(this.geo(buildGeo(boxes)), lit, items.length);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const dObj = new THREE.Object3D();
        items.forEach((it, idx) => {
          dObj.position.set(it.x * PX, 0, it.y * PX);
          dObj.rotation.set(0, it.rotY ?? 0, 0);
          dObj.scale.setScalar(it.scale ?? 1);
          dObj.updateMatrix();
          mesh.setMatrixAt(idx, dObj.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        root.add(mesh);
      };

      staticInst(PARIS_BOULEVARD_TREE, pm.trees);
      staticInst(PARIS_HEDGE, pm.hedges);
      staticInst(PARIS_LAMP, pm.lamps);

      // 6. Dense 360° Instanced Outer Paris City Ring (hundreds of Haussmann blocks & gilded church domes!)
      const outerBlocks: { x: number; y: number; rotY: number; scale: number }[] = [];
      const outerDomes: { x: number; y: number; rotY: number; scale: number }[] = [];
      for (let ring = 0; ring < 3; ring++) {
        const count = 48 + ring * 16;
        const rad = 1180 + ring * 290;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + ring * 0.11;
          const bx = Math.cos(a) * rad;
          const by = Math.sin(a) * rad;
          // Keep the Seine river channel clear on far East & West horizons
          if (Math.abs(by) < pm.riverHalfY + 70) continue;
          if (ring === 1 && i % 8 === 0) {
            outerDomes.push({ x: bx, y: by, rotY: a, scale: 1.05 + (i % 3) * 0.12 });
          } else {
            outerBlocks.push({ x: bx, y: by, rotY: a, scale: 0.92 + ((i * 7 + ring) % 5) * 0.1 });
          }
        }
      }
      staticInst(PARIS_SKYLINE_HAUSSMANN, outerBlocks);
      staticInst(PARIS_SKYLINE_DOME, outerDomes);

      // 7. Destructible gilded crates & Belle Époque planters
      for (let v = 0; v < 2; v++) {
        const g = this.geo(buildGeo(cityDestructiblePropBoxes("paris", v)));
        this.cityPropPools.push(this.pool(new Pool(g, lit, 40, { shadow: true, receive: true })));
        this.cityPropWhite.push(this.pool(new Pool(g, flashWhite, 40)));
      }

      // 8. Surreal Expedition 33 fractured stone monoliths hovering across the vast Paris sky
      const floaterGeo = this.geo(buildGeo(PARIS_FLOATER_STONE));
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + 0.2;
        const dist = 55 + (i % 4) * 32;
        const m = new THREE.Mesh(floaterGeo, lit);
        m.position.set(Math.cos(a) * dist, 18 + (i % 4) * 7, Math.sin(a) * dist);
        m.scale.setScalar(1.6 + (i % 3) * 0.55);
        m.rotation.set(0.18 * ((i % 3) - 1), a, 0.14 * (i % 2 ? 1 : -1));
        root.add(m);
        this.parisFloaters.push(m);
      }
    } else if (sim.cityLayout) {
      const city = sim.cityLayout.city;
      for (const bld of sim.cityLayout.buildings) {
        const mat = this.mat(
          new THREE.MeshLambertMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 1,
          }),
        );
        const mesh = new THREE.Mesh(this.geo(buildGeo(cityBuildingBoxes(city, bld))), mat);
        mesh.position.set(bld.x * PX, 0, bld.y * PX);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        root.add(mesh);
        this.cityBuildings.push({ b: bld, mesh, mat });
      }
      // Destructible city street props (vending machines/cyber-cars, gilded crates/planters, yellow cabs/crates)
      for (let v = 0; v < 2; v++) {
        const g = this.geo(buildGeo(cityDestructiblePropBoxes(city, v)));
        this.cityPropPools.push(this.pool(new Pool(g, lit, 40, { shadow: true, receive: true })));
        this.cityPropWhite.push(this.pool(new Pool(g, flashWhite, 40)));
      }
      // Special Touch: Lumière / Paris surreal floating stone fragments above the outer skyline
      if (city === "paris") {
        const floaterGeo = this.geo(buildGeo(PARIS_FLOATER_STONE));
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.3;
          const dist = 29 + (i % 2) * 5;
          const m = new THREE.Mesh(floaterGeo, lit);
          m.position.set(Math.cos(a) * dist, 7.5 + (i % 3) * 2.2, Math.sin(a) * dist);
          m.rotation.set(0.15 * (i % 3 - 1), a, 0.12 * (i % 2 ? 1 : -1));
          root.add(m);
          this.parisFloaters.push(m);
        }
      }
      // Special Touch: Gotham sweeping sky spotlight beam
      if (city === "gotham") {
        const coneGeo = this.geo(new THREE.ConeGeometry(4.2, 42, 16, 1, true));
        coneGeo.translate(0, 21, 0);
        const coneMat = this.mat(
          new THREE.MeshBasicMaterial({
            color: "#dce8ff",
            transparent: true,
            opacity: 0.085,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
          }),
        );
        const beam = new THREE.Mesh(coneGeo, coneMat);
        beam.position.set(0, 0.5, 0);
        root.add(beam);
        this.gothamSpotlight = beam;
      }
    } else {
      const bp = biomeProps(sim.biome);
      this.propTall = bp.tall.map((bx) => this.pool(new Pool(this.geo(buildGeo(bx)), lit, 400, { shadow: true, receive: true })));
      this.propFlat = bp.flat.map((bx) => this.pool(new Pool(this.geo(buildGeo(bx)), lit, 500)));
    }

    // ---------- pickups & world objects ----------
    this.gemPools = GEM_COLORS.map((c) =>
      this.pool(new Pool(gem, this.mat(new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.45, flatShading: true })), 420, { shadow: true })));
    for (const k of Object.keys(DROP_MODELS) as (keyof typeof DROP_MODELS)[]) {
      this.dropPools[k] = this.pool(new Pool(this.geo(buildGeo(DROP_MODELS[k])), lit, 100, { shadow: true }));
    }
    this.chestPool = this.pool(new Pool(this.geo(buildGeo(CHEST)), lit, 16, { shadow: true }));
    const brazierGeo = this.geo(buildGeo(BRAZIER_BASE));
    this.brazierPool = this.pool(new Pool(brazierGeo, lit, 64, { shadow: true, receive: true }));
    this.brazierWhite = this.pool(new Pool(brazierGeo, flashWhite, 64));
    for (const dk of DISTRICT_PROP_KINDS) {
      this.districtPropPools[dk] = this.pool(
        new Pool(this.geo(buildGeo(DISTRICT_PROP_MODELS[dk])), lit, dk === "speedpad" ? 32 : 96, {
          shadow: dk !== "speedpad",
          receive: true,
        }),
      );
    }
    this.flamePool = this.pool(new Pool(this.geo(buildGeo(BRAZIER_FLAME, { shade: false })), glow, 64));
    const crystalGeo = this.geo(buildGeo(SHIELD_CRYSTAL, { shade: false }));
    this.crystalPool = this.pool(new Pool(crystalGeo, glow, 32, { shadow: true }));
    this.crystalWhite = this.pool(new Pool(crystalGeo, flashWhite, 32));
    this.lanePool = this.pool(new Pool(unitBox, discMat, 64, { colors: true }));
    const shadowTex = makeContactShadowTexture();
    this.texs.push(shadowTex);
    const shadowMat = this.mat(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    const shadowQuad = this.geo(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    this.shadowPool = this.pool(new Pool(shadowQuad, shadowMat, 450));
    this.glowDisc = this.pool(new Pool(disc, additive, 520, { colors: true }));

    // ---------- weapons / fx ----------
    this.orbitPool = this.pool(new Pool(this.geo(buildGeo(ORBIT_BLADE)), lit, 16, { shadow: true }));
    this.crossPool = this.pool(new Pool(this.geo(buildGeo(CROSS_BLADE)), lit, 64, { shadow: true }));
    this.axePool = this.pool(new Pool(this.geo(buildGeo(VOXEL_AXE)), lit, 64, { shadow: true }));
    this.arrowPool = this.pool(new Pool(this.geo(buildGeo(VOXEL_ARROW)), lit, 120, { shadow: true }));
    this.missilePool = this.pool(new Pool(this.geo(buildGeo(MISSILE)), lit, 120, { shadow: true }));
    this.rockPool = this.pool(new Pool(this.geo(buildGeo(METEOR_ROCK, { shade: false })), glow, 48, { shadow: true }));
    this.glowBox = this.pool(new Pool(unitBox, tint, 900, { colors: true }));
    this.beamPool = this.pool(new Pool(unitBox, tint, 700, { colors: true }));
    this.bulletOutline = this.pool(new Pool(sphere, outline, 400));
    this.bulletPool = this.pool(new Pool(sphere, tint, 400, { colors: true }));
    this.discPool = this.pool(new Pool(disc, discMat, 120, { colors: true }));
    this.ringPool = this.pool(new Pool(ring, ringMat, 200, { colors: true }));
    this.thinRing = this.pool(new Pool(ringThin, ringMat, 400, { colors: true }));
    this.poofPool = this.pool(new Pool(puff, poofMat, 500, { colors: true }));
    this.particlePool = this.pool(new Pool(unitBox, tint, 500, { colors: true }));
    for (let d = 0; d < 10; d++) {
      const tex = makeDigitTexture(d);
      this.texs.push(tex);
      const m = this.mat(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
      this.digitPools.push(this.pool(new Pool(quad, m, 220, { colors: true, order: 20 })));
    }
    const plusTex = makeDigitTexture("+");
    this.texs.push(plusTex);
    const plusMat = this.mat(new THREE.MeshBasicMaterial({ map: plusTex, transparent: true, depthTest: false, depthWrite: false }));
    this.plusPool = this.pool(new Pool(quad, plusMat, 80, { colors: true, order: 20 }));

    // frost aura (single meshes)
    this.frostDiscMat = this.mat(new THREE.MeshBasicMaterial({ color: C.sky, transparent: true, opacity: 0.16, depthWrite: false })) as THREE.MeshBasicMaterial;
    this.frostDisc = new THREE.Mesh(disc, this.frostDiscMat);
    this.frostRing = new THREE.Mesh(ringThin, this.mat(new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })));
    this.frostDisc.visible = this.frostRing.visible = false;
    root.add(this.frostDisc, this.frostRing);
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T { this.geos.push(g); return g; }
  private mat<T extends THREE.Material>(m: T): T { this.mats.push(m); return m; }
  private pool(p: Pool): Pool { this.pools.push(p); this.root.add(p.mesh); return p; }

  dispose() {
    this.scene.remove(this.root);
    for (const entries of this.cyberChunkMeshes.values()) {
      for (const e of entries) {
        this.root.remove(e.mesh);
        e.geo.dispose();
        e.mat.dispose();
      }
    }
    this.cyberChunkMeshes.clear();
    for (const p of this.pools) p.mesh.dispose();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.sun.shadow.map?.dispose();
    this.scene.fog = null;
    this.scene.background = null;
  }

  // ======================================================================
  update(cam: THREE.PerspectiveCamera, dt: number) {
    const sim = this.sim;
    const t = sim.time, clock = sim.clock, p = sim.p;
    const hx = p.x * PX, hz = p.y * PX;

    // ---------- camera: Top-Down 3D or smooth scale-aware 3rd-Person follow ----------
    const is3P = sim.cameraMode === "thirdperson";
    const es = sim.entityScale;
    let targetX = hx, targetZ = hz;
    if (!is3P && sim.bossIntro) {
      const prog = 1 - sim.bossIntro.t / sim.bossIntro.dur;
      const w = Math.sin(prog * Math.PI) * 0.55;
      targetX = hx + (sim.bossIntro.x * PX - hx) * w;
      targetZ = hz + (sim.bossIntro.y * PX - hz) * w;
    }
    if (!this.camInit) {
      this.camTarget.set(targetX, 0, targetZ);
      this.camPos.set(targetX, CAM_OFFSET.y, targetZ + CAM_OFFSET.z);
      this.camLook.set(targetX, 0, targetZ - 1.5);
      this.camInit = true;
    }
    const bossActive = Boolean(sim.boss());
    let coopZoom = 1.0;
    if (!is3P && sim.coop && sim.p2) {
      targetX = ((p.x + sim.p2.x) * 0.5) * PX;
      targetZ = ((p.y + sim.p2.y) * 0.5) * PX;
      const sep = Math.hypot(p.x - sim.p2.x, p.y - sim.p2.y);
      coopZoom = 1 + Math.min(0.42, Math.max(0, sep - 40) / 180);
    }
    const follow = 1 - Math.exp(-dt * 9);
    this.camTarget.x += (targetX - this.camTarget.x) * follow;
    this.camTarget.z += (targetZ - this.camTarget.z) * follow;

    const wantZoom = (bossActive ? 1.18 : 1.0) * coopZoom;
    this.camZoom += (wantZoom - this.camZoom) * (1 - Math.exp(-dt * 3.5));

    const wantFov = is3P ? this.settings.fov : cam.aspect < 0.75 ? 64 : cam.aspect < 1.25 ? 52 : 42;
    const wantFar = sim.parisMap ? 440 : 260;
    if (Math.abs(wantFov - this.fov) > 0.01 || Math.abs(cam.fov - this.fov) > 0.01 || cam.far !== wantFar) {
      this.fov = wantFov; cam.fov = wantFov; cam.near = 0.5; cam.far = wantFar; cam.updateProjectionMatrix();
    }
    const shakeMul = this.settings.screenShake ? this.settings.shakeIntensity : 0;
    const sh = sim.shake * PX * (is3P ? 0.35 : 0.55) * shakeMul;
    const sx = sh ? Math.sin(clock * 61.3) * Math.cos(clock * 23.1) * sh : 0;
    const sy = sh ? Math.sin(clock * 47.9 + 1.3) * sh * 0.6 : 0;
    const sz = sh ? Math.cos(clock * 53.7) * Math.sin(clock * 29.3 + 0.7) * sh : 0;
    const ct = this.camTarget;

    if (is3P) {
      // Scale-aware 3rd-person shoulder follow camera behind player
      const fx = Math.sin(sim.cameraYaw);
      const fz = Math.cos(sim.cameraYaw);
      const rx = -fz;
      const rz = fx;
      const backDist = (6.8 + (es - 1) * 4.8) * (bossActive ? 1.15 : 1);
      const height = (3.4 + (es - 1) * 2.6) * (bossActive ? 1.1 : 1);
      const shoulder = 0.75 * es;
      let desiredX = hx - fx * backDist + rx * shoulder;
      const desiredY = height;
      let desiredZ = hz - fz * backDist + rz * shoulder;
      // Keep 3rd-person camera out of solid city building walls
      if (sim.endlessCyber) {
        const res = resolveCyberChunkCollision(desiredX / PX, desiredZ / PX, 6, sim.cyberChunks.values());
        desiredX = res.x * PX;
        desiredZ = res.y * PX;
      } else if (sim.parisMap) {
        const res = resolveParisCollision(desiredX / PX, desiredZ / PX, 5, false);
        desiredX = res.x * PX;
        desiredZ = res.y * PX;
      } else if (sim.cityLayout) {
        const res = resolveCircleAABB(desiredX / PX, desiredZ / PX, 6, sim.cityLayout.buildings);
        desiredX = res.x * PX;
        desiredZ = res.y * PX;
      }
      const damp = 1 - Math.exp(-dt * 10);
      this.camPos.x += (desiredX - this.camPos.x) * damp;
      this.camPos.y += (desiredY - this.camPos.y) * damp;
      this.camPos.z += (desiredZ - this.camPos.z) * damp;

      const lookX = hx + fx * 12;
      const lookY = 1.35 * es;
      const lookZ = hz + fz * 12;
      this.camLook.x += (lookX - this.camLook.x) * damp;
      this.camLook.y += (lookY - this.camLook.y) * damp;
      this.camLook.z += (lookZ - this.camLook.z) * damp;

      cam.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z + sz);
      cam.lookAt(this.camLook.x + sx, this.camLook.y + sy * 0.4, this.camLook.z + sz);
    } else {
      const desiredX = ct.x + CAM_OFFSET.x * this.camZoom;
      const desiredY = CAM_OFFSET.y * this.camZoom;
      const desiredZ = ct.z + CAM_OFFSET.z * this.camZoom;
      const damp = 1 - Math.exp(-dt * 14);
      this.camPos.x += (desiredX - this.camPos.x) * damp;
      this.camPos.y += (desiredY - this.camPos.y) * damp;
      this.camPos.z += (desiredZ - this.camPos.z) * damp;
      this.camLook.set(ct.x, 0, ct.z - 1.5);
      cam.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z + sz);
      cam.lookAt(this.camLook.x + sx, sy * 0.5, this.camLook.z + sz);
    }
    cam.updateMatrixWorld();
    // Update frustum once per frame for building & prop frustum/distance LOD culling
    this.projScreenMat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreenMat);

    // Day/Night Cycle + Dynamic Weather + Storm Lightning Flash + District Fog
    const dn = sim.dayNight;
    const wx = sim.weather;
    const sunRadius = 38;
    this.sun.position.set(
      ct.x + Math.cos(dn.sunAngle) * sunRadius * 0.7,
      14 + Math.max(4, Math.sin(dn.sunAngle) * 26),
      ct.z + Math.sin(dn.sunAngle) * sunRadius * 0.5 + 10,
    );
    this.sun.color.set(wx.lightningFlash > 0.15 ? "#eef6ff" : dn.sunHex);
    this.sun.intensity = this.biomeDef.sunIntensity * dn.sunIntensityMul + wx.lightningFlash * 4.5;
    this.sun.target.position.set(ct.x, 0, ct.z);
    this.sun.target.updateMatrixWorld();
    if (this.scene.fog instanceof THREE.FogExp2) {
      const baseDens = sim.endlessCyber ? 0.0128 : 0.0044;
      this.scene.fog.density = baseDens * dn.fogDensityMul * wx.fogBoost;
      this.scene.fog.color.set(wx.lightningFlash > 0.25 ? "#6d7fa8" : sim.activeDistrict.fogTint);
    } else if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = this.biomeDef.fogNear / wx.fogBoost;
      this.scene.fog.far = (this.biomeDef.fogFar / wx.fogBoost) * (1 / dn.fogDensityMul);
      this.scene.fog.color.set(wx.lightningFlash > 0.25 ? "#6d7fa8" : sim.activeDistrict.fogTint);
    }
    this.rimLight.position.set(ct.x - 16, 18, ct.z - 18);
    this.rimLight.target.position.set(ct.x, 1, ct.z);
    this.rimLight.target.updateMatrixWorld();
    this.heroLight.position.set(hx, 3.2 + sim.playerElevation * PX, hz + 0.6);
    this.heroLight.intensity = 6.5 + Math.sin(clock * 9) * 0.4;

    // Dynamic weapon flash point light illuminating wet asphalt, walls, and parked cars
    if (this.graphicsQuality !== "low" && sim.muzzleFlash > 0) {
      const fxYaw = this.heroYaw + this.upperBody.rotation.y;
      this.weaponLight.position.set(hx + Math.sin(fxYaw) * 1.6 * es, 1.4 * es, hz + Math.cos(fxYaw) * 1.6 * es);
      this.weaponLight.color.set(sim.heldWeapon === "laser" ? C.cyan : sim.heldWeapon === "shotgun" ? C.orange : C.yellow);
      this.weaponLight.intensity = sim.heldWeapon === "shotgun" ? 28 : sim.heldWeapon === "laser" ? 24 : 18;
    } else {
      this.weaponLight.intensity = Math.max(0, this.weaponLight.intensity - dt * 140);
    }

    // Localized boss illumination + wet asphalt glow fill
    const activeBoss = sim.boss();
    if (this.graphicsQuality !== "low" && activeBoss) {
      const bx = activeBoss.x * PX;
      const bz = activeBoss.y * PX;
      this.bossLight.position.set(bx, 3.5 * es, bz);
      this.bossLight.color.set(KINDS[activeBoss.kind].colors[0]);
      this.bossLight.intensity = 16 + Math.sin(clock * 6) * 3.5;
    } else {
      this.bossLight.intensity = 0;
    }

    // Distant parallax skyline tracks player softly with blinking aviation beacons
    if (this.skylineGroup) {
      this.skylineGroup.position.set(ct.x, 0, ct.z);
      for (let i = 0; i < this.skylineBeacons.length; i++) {
        this.skylineBeacons[i].visible = Math.sin(clock * 2.2 + i * 1.1) > 0.15;
      }
    }

    const tileStep = sim.endlessCyber ? CYBER_CHUNK_SIZE * PX : GROUND_TILE;
    this.ground.position.set(Math.round(ct.x / tileStep) * tileStep, 0, Math.round(ct.z / tileStep) * tileStep);

    // props only rebuild when the hero crosses a sim cell (wilderness biomes only)
    if (sim.endlessCyber) {
      if (this.cyberSyncedVersion !== sim.cyberChunkVersion) this.syncCyberChunkVisuals();
      this.updateCyberOcclusion(cam, hx, hz, dt);
    } else if (!sim.cityLayout && !sim.parisMap) {
      const cgx = Math.floor(p.x / 32), cgy = Math.floor(p.y / 32);
      if (cgx !== this.propCellX || cgy !== this.propCellY) this.rebuildProps(cgx, cgy);
    } else {
      this.updateCityOcclusionAndLandmarks(cam, hx, hz, dt, clock);
    }

    for (const pl of this.pools) if (!this.propTall.includes(pl) && !this.propFlat.includes(pl)) pl.begin();

    this.updateHero(dt, clock);
    this.updateEnemies(clock);
    this.updateBossSpecials(clock);
    this.updateWorld(t, clock);
    this.updateWeapons(t, clock);
    this.updateAtmosphere(clock, ct.x, ct.z);
    this.updateFx(cam);

    for (const pl of this.pools) if (!this.propTall.includes(pl) && !this.propFlat.includes(pl)) pl.end();
  }

  // ---------- props ----------
  private rebuildProps(cgx: number, cgy: number) {
    this.propCellX = cgx; this.propCellY = cgy;
    for (const pl of this.propTall) pl.begin();
    for (const pl of this.propFlat) pl.begin();
    const seed = this.sim.worldSeed;
    for (let gx = cgx - PROP_RADIUS; gx <= cgx + PROP_RADIUS; gx++) {
      for (let gy = cgy - PROP_RADIUS - 2; gy <= cgy + PROP_RADIUS - 3; gy++) {
        const h = cellHash(seed, gx, gy);
        if (isBrazierCell(h, gx, gy)) continue;
        const propRoll = (h >>> 3) & 31;
        const ox = 5 + ((h >>> 8) % 22), oy = 5 + ((h >>> 14) % 22);
        const wx = (gx * 32 + ox) * PX, wz = (gy * 32 + oy) * PX;
        if (propRoll < 12) {
          this.propFlat[propRoll % this.propFlat.length].add(wx, 0, wz, ((h >>> 20) & 7) * 0.785);
        } else if (propRoll >= 28 && (Math.abs(gx) > 1 || Math.abs(gy) > 1)) {
          const idx = (h >>> 21) & 3;
          const sc = idx === 3 ? 1.05 + ((h >>> 26) & 3) * 0.12 : 0.9 + ((h >>> 26) & 3) * 0.08;
          this.propTall[idx].add(wx, 0, wz, ((h >>> 23) & 7) * 0.785, sc);
        }
      }
    }
    for (const pl of this.propTall) pl.end();
    for (const pl of this.propFlat) pl.end();
  }

  // ---------- hero ----------
  private updateHero(dt: number, clock: number) {
    const sim = this.sim, p = sim.p;
    const hx = p.x * PX, hz = p.y * PX;
    const es = sim.entityScale * (1 + Math.sin(sim.growthPulse * Math.PI) * 0.22);
    const elevY = sim.playerElevation * PX;
    this.hero.position.set(hx, elevY, hz);
    this.hero.scale.setScalar(es);
    const want = Math.atan2(p.dirX, p.dirY);
    let d = want - this.heroYaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.heroYaw += d * (1 - Math.exp(-dt * 16));
    this.hero.rotation.y = this.heroYaw;

    // Smooth upper-body & weapon aim orientation toward vampires / mouse aim
    const aimWorldYaw = sim.aimDir
      ? Math.atan2(sim.aimDir.x, sim.aimDir.y)
      : sim.heldWeapon === "orbit"
        ? this.heroYaw
        : Math.atan2(Math.cos(sim.lastAimAngle), Math.sin(sim.lastAimAngle));
    let ad = aimWorldYaw - this.aimYaw;
    while (ad > Math.PI) ad -= Math.PI * 2;
    while (ad < -Math.PI) ad += Math.PI * 2;
    this.aimYaw += ad * (1 - Math.exp(-dt * 18));
    let relAim = this.aimYaw - this.heroYaw;
    while (relAim > Math.PI) relAim -= Math.PI * 2;
    while (relAim < -Math.PI) relAim += Math.PI * 2;
    this.upperBody.rotation.y = Math.max(-1.35, Math.min(1.35, relAim));

    const dashing = p.dashT > 0;
    const swing = p.moving ? Math.sin(p.walkT * 1.75) * (dashing ? 1.0 : 0.78) : 0;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;

    // Subtle upper-body recoil lean back during heavy shots (Shotgun, Axe cleave)
    this.upperBody.rotation.x = -sim.recoilKick * 0.22;

    // Per-weapon upper-body arm & held-weapon animations
    const recoil = sim.weaponRecoil;
    if (sim.heldWeapon === "axe") {
      // Wind-up (1.0 -> 0.72) -> fast sweeping arc cleave (0.72 -> 0.25) -> smooth follow-through (0.25 -> 0)
      const st = sim.axeSwingT;
      if (st > 0.72) {
        const w = (1 - st) / 0.28;
        this.armR.rotation.x = -1.65 - w * 0.45;
        this.armR.rotation.y = -0.65;
        this.armL.rotation.x = -swing * 0.5 - 0.3;
      } else if (st > 0.25) {
        const sw = (0.72 - st) / 0.47;
        this.armR.rotation.x = -1.8 + sw * 2.1;
        this.armR.rotation.y = -0.65 + sw * 1.55;
        this.armL.rotation.x = -swing * 0.5 + 0.2;
      } else {
        const f = st / 0.25;
        this.armR.rotation.x = -0.65 + f * 0.95;
        this.armR.rotation.y = f * 0.9;
        this.armL.rotation.x = -swing * 0.75;
      }
      this.weaponPivot.position.set(0, -3.2 * PX, 1.2 * PX);
      this.weaponPivot.scale.setScalar(1);
    } else if (sim.heldWeapon === "bow") {
      // Visible bowstring draw-back before releasing energy arrow
      const ch = sim.bowCharge;
      this.armL.rotation.x = -1.05 - ch * 0.2;
      this.armR.rotation.x = -0.95 + ch * 0.35 - recoil * 0.18;
      this.armR.rotation.y = 0;
      this.weaponPivot.position.set(0, -3.2 * PX, (1.4 - ch * 1.6) * PX);
      this.weaponPivot.scale.set(1, 1 + ch * 0.16, 1 - ch * 0.22);
    } else if (sim.heldWeapon === "ak47") {
      // Rapid oscillating recoil on automatic fire
      this.armL.rotation.x = -0.78 - recoil * 0.12;
      this.armR.rotation.x = -0.82 - recoil * 0.22;
      this.armR.rotation.y = recoil * sim.akOsc * 0.12;
      this.weaponPivot.position.set(recoil * sim.akOsc * 0.45 * PX, -3.2 * PX, (1.2 - recoil * 1.45) * PX);
      this.weaponPivot.scale.setScalar(1);
    } else if (sim.heldWeapon === "shotgun") {
      // Punchy barrel kickback recoil
      this.armL.rotation.x = -0.85 - recoil * 0.3;
      this.armR.rotation.x = -0.82 - recoil * 0.48;
      this.armR.rotation.y = 0;
      this.weaponPivot.position.set(0, (-3.2 + recoil * 0.5) * PX, (1.2 - recoil * 2.4) * PX);
      this.weaponPivot.scale.setScalar(1);
    } else if (sim.heldWeapon === "laser") {
      this.armL.rotation.x = -0.7 - sim.laserCharge * 0.15;
      this.armR.rotation.x = -0.82 - recoil * 0.24;
      this.armR.rotation.y = 0;
      this.weaponPivot.position.set(0, -3.2 * PX, (1.2 - recoil * 1.1) * PX);
      this.weaponPivot.scale.set(1 + sim.laserCharge * 0.12, 1 + sim.laserCharge * 0.12, 1);
    } else {
      // Orbit Blades
      this.armL.rotation.x = -swing * 0.75;
      this.armR.rotation.x = swing * 0.8;
      this.armR.rotation.y = 0;
      this.weaponPivot.position.set(0, -3.2 * PX, 1.2 * PX);
      this.weaponPivot.scale.setScalar(1);
    }

    this.heroInner.position.y = p.moving ? Math.abs(Math.sin(p.walkT * 1.75)) * 0.15 : Math.sin(clock * 2.6) * 0.036;
    this.headPivot.rotation.y = p.moving ? 0 : Math.sin(clock * 0.9) * 0.14;
    this.heroLean += ((dashing ? 0.45 : p.moving ? 0.12 : 0) - this.heroLean) * (1 - Math.exp(-dt * 14));
    this.heroInner.rotation.x = this.heroLean;

    // Flowing cape/scarf/headband tail sway + Frost Mage floating ice crystal
    this.capePivot.rotation.x = (p.moving ? 0.44 : 0.09) + Math.sin(p.moving ? p.walkT * 2.2 : clock * 2.4) * (p.moving ? 0.2 : 0.06);
    this.floaterPivot.position.y = (HERO_RIG.floaterY + Math.sin(clock * 3.2) * 1.1) * PX;
    this.floaterPivot.rotation.y = clock * 2.4;

    const fxYaw = this.heroYaw + this.upperBody.rotation.y;
    const tipDist = 1.22 * es;
    const tipX = hx + Math.sin(fxYaw) * tipDist;
    const tipZ = hz + Math.cos(fxYaw) * tipDist;
    const tipY = 0.92 * es;

    // Bow draw energy glint & Laser emitter coil charge-up glow (scaled with entityScale)
    if (sim.bowCharge > 0.15 && this.hero.visible) {
      const sz = (0.12 + sim.bowCharge * 0.22) * es;
      this.glowBox.color(this.glowBox.add(tipX, tipY, tipZ, clock * 14, sz, sz, sz * 1.8), C.lime);
      this.glowBox.color(this.glowBox.add(tipX, tipY, tipZ, -clock * 12, sz * 0.55), C.white);
    }
    if (sim.laserCharge > 0.1 && this.hero.visible) {
      const sz = (0.16 + sim.laserCharge * 0.34) * es;
      this.glowBox.color(this.glowBox.add(tipX, tipY, tipZ, clock * 18, sz, sz, sz), C.cyan);
      this.glowBox.color(this.glowBox.add(tipX, tipY, tipZ, -clock * 16, sz * 0.5), C.white);
      this.glowDisc.color(this.glowDisc.add(tipX, 0.06, tipZ, 0, sz * 2.2), C.cyan);
    }

    // Muzzle flash cone for Shotgun, flickering muzzle flash for AK-47, and emitter burst for Laser
    if (sim.muzzleFlash > 0 && this.hero.visible) {
      if (sim.heldWeapon === "shotgun") {
        // Punchy multi-segment muzzle flash cone
        this.glowBox.color(this.glowBox.add(tipX, tipY, tipZ, fxYaw, 0.42 * es, 0.38 * es, 0.95 * es), C.orange);
        this.glowBox.color(
          this.glowBox.add(tipX + Math.sin(fxYaw) * 0.35 * es, tipY, tipZ + Math.cos(fxYaw) * 0.35 * es, fxYaw, 0.62 * es, 0.45 * es, 0.55 * es),
          C.yellow,
        );
        this.glowBox.color(this.glowBox.add(tipX, tipY, tipZ, fxYaw, 0.24 * es, 0.24 * es, 0.45 * es), C.white);
      } else if (sim.heldWeapon === "ak47") {
        // Crisp flickering automatic muzzle flash
        const flick = 0.8 + ((Math.floor(clock * 60) % 3) * 0.18);
        this.glowBox.color(this.glowBox.add(tipX, tipY, tipZ, fxYaw, 0.28 * es * flick, 0.28 * es * flick, 0.68 * es * flick), C.yellow);
        this.glowBox.color(this.glowBox.add(tipX, tipY, tipZ, fxYaw, 0.16 * es, 0.16 * es, 0.34 * es), C.white);
      } else {
        const fSize = 0.34 * es;
        this.glowBox.color(this.glowBox.add(tipX, tipY, tipZ, clock * 25, fSize, fSize, fSize * 1.8), C.cyan);
        this.glowBox.color(this.glowBox.add(tipX, tipY, tipZ, -clock * 20, fSize * 0.55), C.white);
      }
    }

    const hurt = p.iframe > 0 && Math.floor(clock * 16) % 2 === 0 && !sim.over;
    const mat = hurt ? this.heroHurtMat : this.heroMat;
    if (this.heroMeshes[0].material !== mat) for (const m of this.heroMeshes) m.material = mat;
    const isRealistic = this.settings.renderStyle === "realistic";
    const heroAlive = !(sim.over && p.hp <= 0);
    this.hero.visible = heroAlive && !isRealistic;
    if (this.realisticHero) {
      const rh = this.realisticHero;
      rh.root.visible = heroAlive && isRealistic;
      if (rh.root.visible) {
        rh.root.position.set(hx, elevY, hz);
        rh.root.scale.setScalar(es);
        rh.root.rotation.y = this.heroYaw;
        rh.root.rotation.x = sim.p1Downed ? Math.PI * 0.48 : 0;
        rh.inner.position.y = this.heroInner.position.y;
        rh.inner.rotation.x = this.heroInner.rotation.x;
        rh.upperBody.rotation.y = this.upperBody.rotation.y;
        rh.upperBody.rotation.x = this.upperBody.rotation.x;
        rh.headPivot.rotation.y = this.headPivot.rotation.y;
        rh.legL.rotation.x = this.legL.rotation.x;
        rh.legR.rotation.x = this.legR.rotation.x;
        rh.armL.rotation.x = this.armL.rotation.x;
        rh.armR.rotation.x = this.armR.rotation.x;
        rh.armR.rotation.y = this.armR.rotation.y;
        rh.capePivot.rotation.x = this.capePivot.rotation.x;
      }
    }
    if (heroAlive) {
      const shScale = (dashing ? 0.85 : 1 - this.heroInner.position.y * 0.4) * es;
      this.shadowPool.add(hx, elevY + 0.025, hz, 0, 1.35 * shScale, 1, 1.05 * shScale);
    }
    if (sim.p1Downed) {
      this.hero.rotation.x = Math.PI * 0.48;
      this.thinRing.color(this.thinRing.add(hx, 0.08, hz, clock * 1.2, 24 * PX * es), C.yellow);
      if (sim.p1ReviveProgress > 0.01) {
        this.discPool.color(this.discPool.add(hx, 0.06, hz, 0, 24 * PX * es * sim.p1ReviveProgress), C.lime);
      }
    } else {
      this.hero.rotation.x = 0;
    }

    if (this.hero2 && sim.p2) {
      const p2 = sim.p2;
      const h2x = p2.x * PX, h2z = p2.y * PX;
      this.hero2.position.set(h2x, p2.moving ? Math.abs(Math.sin(p2.walkT * 1.75)) * 0.14 : 0, h2z);
      this.hero2.scale.setScalar(es);
      this.hero2.rotation.y = Math.atan2(p2.dirX, p2.dirY);
      this.hero2.rotation.x = p2.downed ? Math.PI * 0.48 : 0;
      this.shadowPool.add(h2x, 0.025, h2z, 0, 1.35 * es, 1, 1.05 * es);
      if (p2.downed) {
        this.thinRing.color(this.thinRing.add(h2x, 0.08, h2z, clock * 1.2, 24 * PX * es), C.orange);
        if (p2.reviveProgress > 0.01) {
          this.discPool.color(this.discPool.add(h2x, 0.06, h2z, 0, 24 * PX * es * p2.reviveProgress), C.lime);
        }
      }
    }

    for (const g of sim.ghosts) {
      const s = (0.85 + (g.life / 0.16) * 0.15) * es;
      this.ghostPool.add(g.x * PX, 0, g.y * PX, Math.atan2(g.dirX, g.dirY), s, s, s, 0.4);
    }
  }

  // ---------- enemies ----------
  private updateEnemies(clock: number) {
    const t0 = typeof performance !== "undefined" ? performance.now() : 0;
    const sim = this.sim, p = sim.p, t = sim.time;
    const es = sim.entityScale * (1 + Math.sin(sim.growthPulse * Math.PI) * 0.22);
    const isRealistic = this.settings.renderStyle === "realistic";
    let animUsed = 0;
    const MAX_ANIMATED_CROWD = 48;
    for (const e of sim.enemies) {
      if (e.dead) continue;
      const k = KINDS[e.kind];
      const distSq = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
      const canAnim = animUsed < MAX_ANIMATED_CROWD && distSq < 280 * 280;
      if (canAnim) animUsed++;
      if (isRealistic) {
        const ex = e.x * PX, ez = e.y * PX;
        const elev = getTerrainHeight(sim.biome, e.x, e.y) * PX;
        const hop = canAnim ? Math.abs(Math.sin((t + e.phase) * k.animHz * Math.PI)) * 0.14 : 0;
        const sc = k.scale * es * (e.age < 0.16 ? Math.max(0.1, e.age / 0.16) : 1);
        const yaw = Math.atan2(p.x - e.x, p.y - e.y);
        if (e.flash > 0) {
          this.realisticEnemyWhite.add(ex, elev + hop, ez, yaw, sc);
        } else if (k.isBoss) {
          this.realisticBossPool.color(this.realisticBossPool.add(ex, elev + hop, ez, yaw, sc * 0.85), k.colors[0]);
        } else {
          this.realisticEnemyPool.color(this.realisticEnemyPool.add(ex, elev + hop, ez, yaw, sc), e.chill > 0 ? C.sky : k.colors[0]);
        }
        this.shadowPool.add(ex, elev + 0.025, ez, 0, 1.2 * sc, 1, 1.0 * sc);
        continue;
      }
      const set = this.enemySets[e.kind];
      const ph = t + e.phase;
      const frame = set.frames > 1 ? Math.floor(ph * k.animHz) % set.frames : 0;
      let y: number;
      if (k.flying) y = (3 + Math.sin(ph * 6) * 1.5) * PX + (k.isBoss ? 1.0 : 0.35);
      else y = Math.abs(Math.sin(ph * k.animHz * Math.PI)) * 1.2 * PX;
      const pop = e.age < 0.16 ? Math.max(0.08, e.age / 0.16) : 1;
      let s = k.scale * pop * es, sy = s, sxz = s, rz = 0, rx = 0;
      const wave = Math.sin(ph * k.animHz * Math.PI * 2);
      if (e.kind === "flanker") {
        rx = 0.22;
        rz = Math.sin(ph * 10) * 0.14;
      } else if (e.kind === "slime" || e.kind === "bossSlime") {
        sy = s * (1 + 0.15 * wave); sxz = s * (1 - 0.08 * wave); y = Math.max(0, wave) * 0.24 * s;
        if (e.kind === "bossSlime" && e.state === 1) { y = Math.sin(Math.max(0, e.t) / 0.45 * Math.PI) * 2.2; sy = s * 1.15; sxz = s * 0.92; }
      } else if (e.kind === "tank" || e.kind === "beetle" || e.kind === "knight" || e.kind === "shaman" || e.kind === "bomber" || e.kind === "bossGolem") {
        rz = wave * 0.09;
      } else if (e.kind === "wraith" || e.kind === "eye" || e.kind === "bossLich") {
        rz = Math.sin(ph * 1.7) * 0.08;
        if (e.kind === "eye" && e.t < 0.45) {
          // Floating arcane skull/orb glows brightly before firing
          const charge = 1 - Math.max(0, e.t) / 0.45;
          this.glowBox.color(this.glowBox.add(e.x * PX, y + 0.75 * es, e.y * PX, clock * 8, 0.35 + charge * 0.35), C.cyan);
        }
      }
      if ((e.kind === "beetle" || e.kind === "knight" || e.kind === "bossGolem") && e.state === 2) rx = 0.25;
      if (e.kind === "knight" && e.state === 1) rx = 0.3;
      if (e.kind === "bomber" && e.state === 1) {
        const swell = 1 + (0.55 - Math.max(0, e.t)) * 0.6;
        sxz = s * swell; sy = s * swell;
        this.thinRing.color(this.thinRing.add(e.x * PX, 0.06, e.y * PX, 0, 24 * PX), C.red);
        this.discPool.color(this.discPool.add(e.x * PX, 0.04, e.y * PX, 0, 24 * PX * (1 - Math.max(0, e.t) / 0.55)), C.red);
      }
      if (k.isBoss) {
        const pr = e.r * PX * (1.25 + Math.sin(clock * 5) * 0.05);
        this.thinRing.color(this.thinRing.add(e.x * PX, 0.05, e.y * PX, 0, pr), C.red);
      }
      const yaw = Math.atan2(p.x - e.x, p.y - e.y);
      // Brief squash/tilt stagger recoil on struck enemies
      if (e.stagger > 0) {
        rx -= e.stagger * 0.34;
        sy *= 1 - e.stagger * 0.16;
        sxz *= 1 + e.stagger * 0.14;
      }
      const liftShrink = Math.max(0.65, 1 - y * 0.14);
      const shW = Math.max(0.95, e.r * PX * 2.5) * pop * es * liftShrink;
      this.shadowPool.add(e.x * PX, 0.025, e.y * PX, 0, shW, 1, shW * 0.78);
      const telegraph = (e.kind === "beetle" || e.kind === "bossGolem" || e.kind === "bomber") && e.state === 1 && Math.floor(clock * 22) % 2 === 0;
      const phasing = e.kind === "wraith" && e.state === 1;
      if (e.flash > 0 || telegraph) {
        set.white[frame].add(e.x * PX, y, e.y * PX, yaw, sxz, sy, sxz, rx, rz);
      } else if (phasing && set.ghost) {
        set.ghost[frame].add(e.x * PX, y, e.y * PX, yaw, sxz, sy, sxz, rx, rz);
      } else {
        const pool = set.normal[frame];
        const i = pool.add(e.x * PX, y, e.y * PX, yaw, sxz, sy, sxz, rx, rz);
        const lowHp = e.hp / e.maxHp < 0.3;
        if (e.chill > 0) {
          pool.color(i, CHILL);
        } else if (lowHp) {
          tmpC.copy(WHITE).lerp(LOW_HP, 0.55 + Math.sin(clock * 18 + e.id) * 0.25);
          pool.color(i, tmpC);
          // Subtle flicker spark on weakened (<30% HP) enemies
          if (Math.floor(clock * 10 + e.id) % 4 === 0) {
            const spX = e.x * PX + Math.sin(clock * 17 + e.id) * 0.4 * es;
            const spZ = e.y * PX + Math.cos(clock * 13 + e.id) * 0.4 * es;
            this.glowBox.color(this.glowBox.add(spX, y + 0.7 * es, spZ, clock * 12, 0.14 * es), C.orange);
          }
        } else {
          pool.color(i, WHITE);
        }
      }
    }

    // Dying enemies: snappy white scale-pop right before disappearing into voxel shards
    for (const de of sim.dyingEnemies) {
      const prog = Math.min(1, de.t / de.dur);
      const popMul = prog < 0.35 ? 1 + (prog / 0.35) * 0.42 : Math.max(0.04, 1.42 * (1 - (prog - 0.35) / 0.65));
      const sc = de.scale * popMul;
      const set = this.enemySets[de.kind];
      set.white[0].add(de.x * PX, prog * 0.45, de.y * PX, de.yaw + prog * 1.4, sc, sc * 1.15, sc);
    }
    this.animatedCrowdCount = animUsed;
    this.lastAnimCostMs = typeof performance !== "undefined" ? performance.now() - t0 : 0;
  }

  // ---------- boss shield crystals, ground telegraphs & beams ----------
  private updateBossSpecials(clock: number) {
    const sim = this.sim;

    // 1. Orbiting destructible Shield Crystals + energy tethers to their boss
    for (const c of sim.crystals) {
      if (c.dead) continue;
      const cx = c.x * PX, cz = c.y * PX;
      const cy = 1.35 + Math.sin(clock * 4 + c.id) * 0.25;
      (c.flash > 0 ? this.crystalWhite : this.crystalPool).add(cx, cy, cz, clock * 2.4 + c.id, 1);
      this.glowDisc.color(this.glowDisc.add(cx, 0.05, cz, 0, 1.05), C.cyan);

      const boss = sim.enemies.find((e) => e.id === c.bossId && !e.dead);
      if (boss) {
        const bx = boss.x * PX, bz = boss.y * PX;
        const len = Math.hypot(cx - bx, cz - bz);
        const yaw = Math.atan2(cx - bx, cz - bz);
        this.beamPool.color(this.beamPool.add((cx + bx) * 0.5, cy * 0.85, (cz + bz) * 0.5, yaw, 0.12, 0.12, len), C.cyan);
      }
    }

    // 2. Ground telegraphs (rings, summon circles, laser/charge lanes)
    for (const tg of sim.telegraphs) {
      const prog = Math.max(0, Math.min(1, 1 - tg.delay / tg.maxDelay));
      const tx = tg.x * PX, tz = tg.y * PX;
      if (tg.kind === "ring" || tg.kind === "summon") {
        const r = tg.r * PX;
        this.thinRing.color(this.thinRing.add(tx, 0.08, tz, clock * 2, r), tg.color);
        this.discPool.color(this.discPool.add(tx, 0.05, tz, 0, Math.max(0.2, r * prog)), tg.color);
        if (tg.kind === "summon") {
          this.thinRing.color(this.thinRing.add(tx, 0.1, tz, -clock * 3, r * 0.65), C.white);
          this.beamPool.color(this.beamPool.add(tx, 1.5 * prog, tz, clock * 4, 0.25, 3 * prog, 0.25), tg.color);
        }
      } else if (tg.kind === "lane") {
        const len = tg.length * PX, w = tg.width * PX;
        const dx = Math.cos(tg.angle), dz = Math.sin(tg.angle);
        const mx = tx + dx * len * 0.5, mz = tz + dz * len * 0.5;
        const yaw = Math.atan2(dx, dz);
        // Translucent filling corridor + sharp side rails
        this.lanePool.color(this.lanePool.add(mx, 0.05, mz, yaw, w * (0.25 + 0.75 * prog), 0.03, len), tg.color);
        const perpX = -dz * (w * 0.5), perpZ = dx * (w * 0.5);
        this.beamPool.color(this.beamPool.add(mx + perpX, 0.09, mz + perpZ, yaw, 0.14, 0.06, len), tg.color);
        this.beamPool.color(this.beamPool.add(mx - perpX, 0.09, mz - perpZ, yaw, 0.14, 0.06, len), tg.color);
      }
    }

    // 3. Active boss beams (Crimson Wyrm flame breath)
    for (const bm of sim.bossBeams) {
      const fade = Math.max(0.1, bm.life / bm.maxLife);
      const len = bm.length * PX, w = bm.width * PX * fade;
      const dx = Math.cos(bm.angle), dz = Math.sin(bm.angle);
      const mx = bm.x * PX + dx * len * 0.5, mz = bm.y * PX + dz * len * 0.5;
      const yaw = Math.atan2(dx, dz);
      this.beamPool.color(this.beamPool.add(mx, 1.1, mz, yaw, w * 0.85, w * 0.6, len), bm.color);
      this.beamPool.color(this.beamPool.add(mx, 1.15, mz, yaw, w * 0.35, w * 0.7, len * 1.01), C.yellow);
    }
  }

  // ---------- endless Cyberpunk 3x3 chunk streaming & camera occlusion fade ----------
  private syncCyberChunkVisuals() {
    const sim = this.sim;
    this.cyberSyncedVersion = sim.cyberChunkVersion;

    // Unload far chunks no longer in sim.cyberChunks
    for (const [key, entries] of Array.from(this.cyberChunkMeshes.entries())) {
      if (!sim.cyberChunks.has(key)) {
        for (const e of entries) {
          this.root.remove(e.mesh);
          e.geo.dispose();
          e.mat.dispose();
        }
        this.cyberChunkMeshes.delete(key);
      }
    }

    // Create fixed 1.0x scale building meshes for newly streamed chunks
    for (const [key, ch] of sim.cyberChunks.entries()) {
      if (this.cyberChunkMeshes.has(key)) continue;
      const entries: { b: CyberBuilding; mesh: THREE.Mesh; geo: THREE.BufferGeometry; mat: THREE.MeshLambertMaterial }[] = [];
      for (const b of ch.buildings) {
        const geo = buildGeo(cyberBuildingBoxes(b));
        const mat = new THREE.MeshLambertMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(b.x * PX, 0, b.y * PX);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.root.add(mesh);
        entries.push({ b, mesh, geo, mat });
      }
      this.cyberChunkMeshes.set(key, entries);
    }
  }

  private updateCyberOcclusion(cam: THREE.PerspectiveCamera, hx: number, hz: number, dt: number) {
    const camX = cam.position.x;
    const camZ = cam.position.z;
    const dx = hx - camX;
    const dz = hz - camZ;
    const segLenSq = dx * dx + dz * dz || 1;
    const lerpK = 1 - Math.exp(-dt * 12);

    const maxLodDistSq = (this.graphicsQuality === "low" ? 68 : 115) ** 2;
    for (const entries of this.cyberChunkMeshes.values()) {
      for (const entry of entries) {
        const bx = entry.b.x * PX;
        const bz = entry.b.y * PX;
        const distSq = (bx - hx) ** 2 + (bz - hz) ** 2;
        this.tmpSphere.set(tmpV.set(bx, entry.b.h * PX * 0.5, bz), Math.max(entry.b.w, entry.b.d, entry.b.h) * PX * 0.72);
        const visible = distSq < maxLodDistSq && this.frustum.intersectsSphere(this.tmpSphere);
        entry.mesh.visible = visible;
        if (!visible) continue;
        const halfW = entry.b.w * PX * 0.5 + 1.8;
        const halfD = entry.b.d * PX * 0.5 + 1.8;
        const tProj = Math.max(0, Math.min(1, ((bx - camX) * dx + (bz - camZ) * dz) / segLenSq));
        const nearX = camX + dx * tProj;
        const nearZ = camZ + dz * tProj;
        const occludes =
          this.sim.cameraMode !== "thirdperson" &&
          tProj > 0.05 &&
          tProj < 0.99 &&
          bz > hz - halfD * 0.85 &&
          Math.abs(nearX - bx) < halfW &&
          Math.abs(nearZ - bz) < halfD;
        const targetOp = occludes ? 0.17 : 1.0;
        entry.mat.opacity += (targetOp - entry.mat.opacity) * lerpK;
        entry.mat.depthWrite = entry.mat.opacity > 0.92;
      }
    }
  }

  // ---------- city camera occlusion fade & skyline specials ----------
  private updateCityOcclusionAndLandmarks(
    cam: THREE.PerspectiveCamera,
    hx: number,
    hz: number,
    dt: number,
    clock: number,
  ) {
    // Fade any tall building sitting in the camera-to-player corridor down to ~30% opacity
    const camX = cam.position.x;
    const camZ = cam.position.z;
    const dx = hx - camX;
    const dz = hz - camZ;
    const segLenSq = dx * dx + dz * dz || 1;
    const lerpK = 1 - Math.exp(-dt * 12);

    const maxLodDistSq = (this.sim.parisMap ? (this.graphicsQuality === "low" ? 175 : 320) : 135) ** 2;
    for (const entry of this.cityBuildings) {
      const bx = entry.b.x * PX;
      const bz = entry.b.y * PX;
      const distSq = (bx - hx) ** 2 + (bz - hz) ** 2;
      this.tmpSphere.set(tmpV.set(bx, entry.b.h * PX * 0.5, bz), Math.max(entry.b.w, entry.b.d, entry.b.h) * PX * 0.75);
      const visible = distSq < maxLodDistSq && this.frustum.intersectsSphere(this.tmpSphere);
      entry.mesh.visible = visible;
      if (!visible) continue;
      const halfW = entry.b.w * PX * 0.5 + 1.4;
      const halfD = entry.b.d * PX * 0.5 + 1.4;
      const tProj = Math.max(0, Math.min(1, ((bx - camX) * dx + (bz - camZ) * dz) / segLenSq));
      const nearX = camX + dx * tProj;
      const nearZ = camZ + dz * tProj;
      // Building is between camera and player if projection falls ahead of player (tProj < 0.96) and close to sightline
      const occludes =
        this.sim.cameraMode !== "thirdperson" &&
        tProj > 0.08 &&
        tProj < 0.98 &&
        bz > hz - halfD * 0.75 &&
        Math.abs(nearX - bx) < halfW &&
        Math.abs(nearZ - bz) < halfD;
      const targetOp = occludes ? 0.17 : 1.0;
      entry.mat.opacity += (targetOp - entry.mat.opacity) * lerpK;
      entry.mat.depthWrite = entry.mat.opacity > 0.92;
    }

    // Paris surreal floating stone fragments hovering subtly above outer skyline
    for (let i = 0; i < this.parisFloaters.length; i++) {
      const m = this.parisFloaters[i];
      m.position.y = 7.5 + (i % 3) * 2.2 + Math.sin(clock * 0.85 + i * 1.4) * 0.65;
      m.rotation.y += dt * 0.14;
    }

    // Gotham sweeping searchlight beam across the night sky
    if (this.gothamSpotlight) {
      this.gothamSpotlight.rotation.z = Math.sin(clock * 0.35) * 0.52;
      this.gothamSpotlight.rotation.x = Math.cos(clock * 0.24) * 0.36;
    }
  }

  // ---------- subtle biome & city atmosphere (rain / petals / steam / reflections) ----------
  private updateAtmosphere(clock: number, cx: number, cz: number) {
    const id = this.biomeDef.id;
    const colHex = this.biomeDef.ambientParticle;

    if (id === "tokyo") {
      // Instanced angled cyberpunk rain streaks scaled by Graphics Quality
      const rainCount = this.graphicsQuality === "overdrive" ? 110 : this.graphicsQuality === "high" ? 64 : 26;
      for (let i = 0; i < rainCount; i++) {
        const seed = i * 17.13;
        const ox = Math.sin(seed * 2.9 + i * 0.37) * 20;
        const oz = Math.cos(seed * 3.3 + i * 0.51) * 18;
        const y = 13 - ((clock * 16 + seed * 2.3) % 13);
        const idx = this.glowBox.add(cx + ox, y, cz + oz, 0, 0.04, 0.85, 0.04, 0.14);
        this.glowBox.color(idx, i % 4 === 0 ? "#ff4fd8" : "#73eff7");
      }

      // Subtle rain-ripple rings on wet asphalt puddles + drifting curb steam & ambient neon dust motes
      if (this.graphicsQuality !== "low") {
        const rippleCount = this.graphicsQuality === "overdrive" ? 12 : 7;
        for (let i = 0; i < rippleCount; i++) {
          const phase = (clock * 1.45 + i * 0.27) % 1;
          const seed = Math.floor(clock * 1.45 + i * 0.27) * 31 + i * 17;
          const rx = cx + Math.sin(seed * 1.9) * 12;
          const rz = cz + Math.cos(seed * 2.3) * 12;
          this.thinRing.color(this.thinRing.add(rx, 0.03, rz, 0, 0.12 + phase * 0.55), i % 2 === 0 ? C.cyan : C.white);
        }
        // Floating neon dust motes
        const moteCount = this.graphicsQuality === "overdrive" ? 24 : 12;
        for (let i = 0; i < moteCount; i++) {
          const s = i * 13.7;
          const mx = cx + Math.sin(s + clock * 0.35) * 16;
          const mz = cz + Math.cos(s * 1.4 + clock * 0.28) * 14;
          const my = 0.8 + ((clock * 0.7 + s) % 5.5);
          this.glowBox.color(this.glowBox.add(mx, my, mz, clock + i, 0.1), i % 2 === 0 ? "#73eff7" : "#ff4fd8");
        }
        // Subtle street-level steam plumes rising from avenue curb vents
        for (let v = 0; v < 4; v++) {
          const vx = Math.round(cx / 24) * 24 + (v % 2 === 0 ? -4.5 : 4.5);
          const vz = Math.round(cz / 24) * 24 + (v < 2 ? -4.5 : 4.5);
          const p = (clock * 0.65 + v * 0.25) % 1;
          const sc = (0.35 + p * 0.9) * (1 - p * 0.45);
          this.poofPool.color(
            this.poofPool.add(vx + Math.sin(clock * 1.5 + v) * 0.4 * p, 0.25 + p * 2.6, vz, clock + v, sc),
            "#94b0c2",
          );
        }
      }
      return;
    }

    if (id === "paris") {
      // Soft drifting Belle Époque floating petals & glowing golden dust motes
      const moteCount = this.graphicsQuality === "overdrive" ? 48 : this.graphicsQuality === "high" ? 32 : 16;
      for (let i = 0; i < moteCount; i++) {
        const seed = i * 19.37;
        const ox = Math.sin(seed * 2.1 + clock * 0.42) * 20;
        const oz = Math.cos(seed * 2.7 + clock * 0.35) * 16;
        const y = 8.2 - ((clock * 1.15 + seed) % 7.8);
        const isPetal = i % 3 === 0;
        const idx = this.glowBox.add(
          cx + ox,
          y,
          cz + oz,
          clock * 2 + i,
          isPetal ? 0.22 : 0.12,
          isPetal ? 0.06 : 0.12,
          isPetal ? 0.18 : 0.12,
          clock * 1.5,
        );
        this.glowBox.color(idx, isPetal ? "#f0d4dc" : "#ffcd75");
      }
      // Subtle shimmering water glints drifting downstream along the Seine River
      for (let i = 0; i < 18; i++) {
        const s = i * 29.1;
        const wx = (((clock * 2.4 + s) % 52) - 26);
        const wz = Math.sin(s * 1.7) * 4.6;
        const wLen = 0.7 + Math.sin(clock * 3 + i) * 0.25;
        this.glowBox.color(this.glowBox.add(wx, 0.04, wz, 0, wLen, 0.03, 0.12), i % 3 === 0 ? "#ffcd75" : "#9adcf0");
      }
      return;
    }

    if (id === "gotham") {
      // Falling noir rain + swirling white steam rising from manhole/subway grates
      for (let i = 0; i < 42; i++) {
        const seed = i * 13.7;
        const ox = Math.sin(seed * 3.7) * 20;
        const oz = Math.cos(seed * 2.3) * 16;
        const y = 12 - ((clock * 16 + seed * 3) % 12);
        const idx = this.glowBox.add(cx + ox, y, cz + oz, 0, 0.045, 0.85, 0.045, 0.12);
        this.glowBox.color(idx, "#94b0c2");
      }
      if (this.sim.cityLayout) {
        for (let v = 0; v < this.sim.cityLayout.steamVents.length; v++) {
          const vent = this.sim.cityLayout.steamVents[v];
          const vx = vent.x * PX;
          const vz = vent.y * PX;
          this.glowDisc.color(this.glowDisc.add(vx, 0.04, vz, 0, 0.65), "#ef9a49");
          for (let k = 0; k < 3; k++) {
            const p = ((clock * 0.85 + k * 0.33 + v * 0.19) % 1);
            const s = (0.35 + p * 0.85) * (1 - p * 0.45);
            const idP = this.poofPool.add(
              vx + Math.sin(clock * 2 + v + k) * 0.35 * p,
              0.2 + p * 3.2,
              vz + Math.cos(clock * 1.7 + v + k) * 0.35 * p,
              clock + k,
              s,
            );
            this.poofPool.color(idP, "#dce6f2");
          }
        }
      }
      return;
    }

    const count = 24;
    for (let i = 0; i < count; i++) {
      const seed = i * 19.37;
      const ox = Math.sin(seed * 3.1 + clock * (id === "crypt" ? 0.5 : 0.35)) * 18;
      const oz = Math.cos(seed * 2.7 + clock * 0.28) * 14;
      let y: number;
      if (id === "ember") {
        y = ((clock * 2.2 + seed) % 6.5) + 0.3;
      } else if (id === "crypt") {
        y = 6.5 - ((clock * 1.8 + seed) % 6.2);
      } else {
        y = 0.8 + Math.sin(clock * 1.7 + seed) * 0.55 + (i % 3) * 0.55;
      }
      const sz = id === "crypt" ? 0.14 : 0.16;
      const idx = this.glowBox.add(cx + ox, y, cz + oz, clock + i, sz);
      this.glowBox.color(idx, colHex);
    }
  }

  // ---------- pickups, drops, chests, braziers ----------
  private updateWorld(t: number, clock: number) {
    const sim = this.sim;
    for (const g of sim.gems) {
      const tier = g.v >= 15 ? 2 : g.v >= 5 ? 1 : 0;
      const s = [0.22, 0.29, 0.38][tier];
      const bob = Math.sin(t * 5.2 + g.x * 0.2) * 0.11;
      const gx = g.x * PX, gz = g.y * PX;
      this.gemPools[tier].add(gx, 0.48 + bob, gz, t * 2.8 + g.x, s, s * 1.65, s);
      const haloR = [0.42, 0.56, 0.72][tier] + bob * 0.35;
      this.glowDisc.color(this.glowDisc.add(gx, 0.032, gz, 0, haloR), GEM_COLORS[tier]);
    }
    for (const dr of sim.drops) {
      const bob = Math.sin(t * 5.5 + dr.x) * 1.1 * PX;
      const pool = this.dropPools[dr.kind];
      const spin = dr.kind === "coin" ? t * 4 + dr.x : t * 1.6 + dr.x;
      const pulse = dr.kind === "bomb" ? 1 + Math.sin(clock * 8) * 0.08 : 1;
      pool.add(dr.x * PX, 0.32 + bob, dr.y * PX, spin, pulse);
      if (dr.kind === "vacuum" || dr.kind === "bomb" || dr.kind === "pouch") {
        this.glowDisc.color(this.glowDisc.add(dr.x * PX, 0.03, dr.y * PX, 0, 0.9 + Math.sin(clock * 6) * 0.1),
          dr.kind === "vacuum" ? C.cyan : C.yellow);
      }
    }
    for (const c of sim.chests) {
      this.chestPool.add(c.x * PX, Math.max(0, Math.sin(t * 4)) * 1.5 * PX, c.y * PX, Math.sin(clock * 1.5) * 0.3);
      this.glowDisc.color(this.glowDisc.add(c.x * PX, 0.03, c.y * PX, 0, 1.6 + Math.sin(clock * 4) * 0.15), C.yellow);
      this.beamPool.color(this.beamPool.add(c.x * PX, 3, c.y * PX, clock, 0.18, 6, 0.18), C.yellow);
    }
    for (const br of sim.braziers.values()) {
      const bx = br.x * PX, bz = br.y * PX;
      (br.flash > 0 ? this.brazierWhite : this.brazierPool).add(bx, 0, bz, 0);
      const f = Math.sin(clock * 13 + br.x) * 0.12 + Math.sin(clock * 7.3 + br.y) * 0.08;
      this.flamePool.add(bx, 7.6 * PX, bz, clock * 1.5 + br.x, 1 - f * 0.4, 1 + f, 1 - f * 0.4);
      this.glowDisc.color(this.glowDisc.add(bx, 0.04, bz, 0, 1.9 + f * 1.2), C.orange);
    }

    // Endless Cyberpunk stationary parked cars, streetlights with soft radial light pools, and holographic shrine emblem
    if (sim.endlessCyber) {
      const shCol = sim.shrineActive ? C.lime : C.cyan;
      const shR = 32 * PX;
      // Subtle holographic plaza emblem: faint outer ring, inner ring, soft feathered glow & 8 rotating tick marks
      this.thinRing.color(this.thinRing.add(0, 0.06, 0, clock * 0.35, shR), shCol);
      this.thinRing.color(this.thinRing.add(0, 0.055, 0, -clock * 0.5, shR * 0.62), shCol);
      this.glowDisc.color(this.glowDisc.add(0, 0.035, 0, 0, shR * (0.95 + Math.sin(clock * 2.4) * 0.04)), shCol);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + clock * 0.45;
        this.glowBox.color(
          this.glowBox.add(Math.cos(a) * shR * 0.82, 0.065, Math.sin(a) * shR * 0.82, -a, 0.09, 0.03, 0.48),
          shCol,
        );
      }

      for (const ch of sim.cyberChunks.values()) {
        for (const car of ch.cars) {
          const cx = car.x * PX, cz = car.y * PX;
          if (car.kind === "van") this.carVanPool?.add(cx, 0, cz, car.yaw, 1);
          else if (car.kind === "sports") this.carSportsPool?.add(cx, 0, cz, car.yaw, 1);
          else this.carSedanPool?.add(cx, 0, cz, car.yaw, 1);
        }
        for (const pr of ch.props) {
          const px = pr.x * PX, pz = pr.y * PX;
          if (pr.kind === "lamp") {
            this.lampPool?.add(px, 0, pz, pr.yaw, 1);
            // Soft feathered radial-gradient light pool under streetlight
            this.glowDisc.color(this.glowDisc.add(px, 0.032, pz, 0, 2.85), C.cyan);
          } else if (pr.kind === "vending") {
            this.vendingPool?.add(px, 0, pz, pr.yaw, 1);
          } else if (pr.kind === "shelter") {
            this.shelterPool?.add(px, 0, pz, pr.yaw, 1);
          } else {
            this.bollardPool?.add(px, 0, pz, pr.yaw, 1);
          }
        }
      }
    }

    // Paris (Expedition 33) Notre-Dame Holy Armory Shrine, nearby streetlamp glow pools & destructible props
    if (sim.parisMap) {
      const pm = sim.parisMap;
      const sh = pm.shrine;
      const sr = sh.r * PX;
      const shCol = sim.shrineActive ? C.lime : C.yellow;
      this.thinRing.color(this.thinRing.add(sh.x * PX, 0.2, sh.y * PX, clock * 0.4, sr), shCol);
      this.thinRing.color(this.thinRing.add(sh.x * PX, 0.195, sh.y * PX, -clock * 0.55, sr * 0.64), shCol);
      this.glowDisc.color(this.glowDisc.add(sh.x * PX, 0.19, sh.y * PX, 0, sr * (0.95 + Math.sin(clock * 2.4) * 0.04)), shCol);
      // Warm glow halo around the Giant Louvre Glass Pyramid
      this.glowDisc.color(
        this.glowDisc.add(pm.louvrePyramid.x * PX, 0.04, pm.louvrePyramid.y * PX, 0, 14 + Math.sin(clock * 2) * 0.8),
        C.yellow,
      );
      // Soft radial warm amber light pools only for streetlamps near the player (keeps glowDisc lean)
      const pxW = sim.p.x * PX, pzW = sim.p.y * PX;
      for (const lm of pm.lamps) {
        const lx = lm.x * PX, lz = lm.y * PX;
        if ((lx - pxW) ** 2 + (lz - pzW) ** 2 < 52 * 52) {
          this.glowDisc.color(this.glowDisc.add(lx, 0.038, lz, 0, 3.1), C.yellow);
        }
      }
      for (const pr of sim.cityProps) {
        if (pr.dead) continue;
        const px = pr.x * PX, pz = pr.y * PX;
        const pool = pr.flash > 0 ? this.cityPropWhite[pr.variant] : this.cityPropPools[pr.variant];
        pool?.add(px, 0, pz, 0, 1);
      }
    }

    // Stylized city destructible street props & Central Plaza Healing/Buff Shrine
    if (sim.cityLayout) {
      const sh = sim.cityLayout.shrine;
      const sr = sh.r * PX;
      const shCol = sim.shrineActive ? C.lime : this.biomeDef.accent;
      this.thinRing.color(this.thinRing.add(sh.x * PX, 0.07, sh.y * PX, clock * 0.6, sr), shCol);
      this.discPool.color(this.discPool.add(sh.x * PX, 0.04, sh.y * PX, 0, sr * (0.94 + Math.sin(clock * 3) * 0.04)), shCol);

      for (const pr of sim.cityProps) {
        if (pr.dead) continue;
        const px = pr.x * PX, pz = pr.y * PX;
        const yaw = Math.abs(pr.x) > Math.abs(pr.y) ? Math.PI * 0.5 : 0;
        const pool = pr.flash > 0 ? this.cityPropWhite[pr.variant] : this.cityPropPools[pr.variant];
        pool?.add(px, 0, pz, yaw, 1);
      }
    }

    this.updateWorldFeatures(clock);
  }

  // ---------- instanced POIs, Lore Terminals, Interactables, Ambient Life & Map Setpieces ----------
  private updateWorldFeatures(clock: number) {
    const sim = this.sim;
    const pxW = sim.p.x * PX;
    const pzW = sim.p.y * PX;

    // 0. Bespoke Instanced District Props (cafe tables, cranes, containers, market stalls, ribcages, statues, etc.) & Speed Pads
    if (sim.mission && sim.mission.status === "active") {
      const ms = sim.mission;
      const gx = ms.def.goalX * PX, gz = ms.def.goalY * PX;
      const ge = getTerrainHeight(sim.biome, ms.def.goalX, ms.def.goalY) * PX;
      const goalCol = ms.gateBossSpawned && !ms.gateBossDefeated ? C.orange : C.yellow;
      this.thinRing.color(this.thinRing.add(gx, ge + 0.14, gz, clock * 1.1, ms.def.goalRadius * PX), goalCol);
      this.beamPool.color(this.beamPool.add(gx, ge + 18, gz, clock * 0.8, 0.55, 36, 0.55), goalCol);
      this.glowBox.color(this.glowBox.add(gx, ge + 2.4 + Math.sin(clock * 4) * 0.4, gz, clock * 2, 1.1, 1.1, 1.1), goalCol);
      // Optional "Show Path" glowing breadcrumbs leading from player toward Point B
      if (ms.showPath) {
        const dx = ms.def.goalX - sim.p.x, dy = ms.def.goalY - sim.p.y;
        const d = Math.hypot(dx, dy) || 1;
        const steps = Math.min(10, Math.floor(d / 36));
        for (let i = 1; i <= steps; i++) {
          const bx = (sim.p.x + (dx / d) * i * 36) * PX;
          const bz = (sim.p.y + (dy / d) * i * 36) * PX;
          const pulse = 0.25 + 0.15 * Math.sin(clock * 6 - i * 0.6);
          this.glowBox.color(this.glowBox.add(bx, 0.45, bz, Math.atan2(dx, dy), pulse, 0.12, pulse * 2.2), C.cyan);
        }
      }
      // Escort VIP Courier glowing marker & HP ring
      if (ms.def.variant === "escort") {
        const ex = ms.escortX * PX, ez = ms.escortY * PX;
        this.glowBox.color(this.glowBox.add(ex, 0.9, ez, clock * 1.5, 0.85, 1.65, 0.85), C.lime);
        this.thinRing.color(this.thinRing.add(ex, 0.1, ez, -clock, 1.8), C.lime);
      }
    }
    for (const dp of sim.districtProps) {
      const wx = dp.x * PX, wz = dp.y * PX;
      if ((wx - pxW) ** 2 + (wz - pzW) ** 2 > 82 * 82) continue;
      const elev = getTerrainHeight(sim.biome, dp.x, dp.y) * PX;
      this.districtPropPools[dp.kind]?.add(wx, elev, wz, dp.yaw, dp.scale);
    }
    for (const pad of sim.speedPads) {
      const wx = pad.x * PX, wz = pad.y * PX;
      if ((wx - pxW) ** 2 + (wz - pzW) ** 2 > 76 * 76) continue;
      const elev = getTerrainHeight(sim.biome, pad.x, pad.y) * PX;
      this.districtPropPools.speedpad?.add(wx, elev + 0.02, wz, pad.yaw, 1);
      this.glowDisc.color(this.glowDisc.add(wx, elev + 0.04, wz, 0, 1.8), C.cyan);
    }

    // 1. Points of Interest (22 per map: beacon rings, glowing crystals & tall landmark navigation shafts)
    for (const po of sim.pois) {
      const done = sim.discoveredPois.has(po.id);
      const wx = po.x * PX, wz = po.y * PX;
      const distSq = (wx - pxW) ** 2 + (wz - pzW) ** 2;
      if (distSq > 95 * 95) continue;
      if (po.secret && !done && distSq > 26 * 26) continue;
      const elev = getTerrainHeight(sim.biome, po.x, po.y) * PX;
      const col = done ? C.lime : po.secret ? "#ff4fd8" : po.kind === "elevator" ? C.yellow : po.kind === "heal" ? C.lime : C.cyan;
      const rad = po.radius * PX * 0.72;
      this.thinRing.color(this.thinRing.add(wx, elev + 0.08, wz, clock * 0.7, rad), col);
      if (!done) {
        const bob = 1.2 + Math.sin(clock * 3.4 + po.x) * 0.35;
        this.glowBox.color(this.glowBox.add(wx, elev + bob, wz, clock * 1.8, 0.55, 0.85, 0.55), col);
        this.beamPool.color(this.beamPool.add(wx, elev + 5.5, wz, clock * 0.5, 0.14, 11, 0.14), col);
      }
    }

    // 2. Collectible Lore Terminals / Tablets (16 per map)
    for (const lr of sim.loreTablets) {
      if (sim.collectedLore.has(lr.id)) continue;
      const wx = lr.x * PX, wz = lr.y * PX;
      if ((wx - pxW) ** 2 + (wz - pzW) ** 2 > 75 * 75) continue;
      const elev = getTerrainHeight(sim.biome, lr.x, lr.y) * PX;
      const bob = 0.85 + Math.sin(clock * 4 + lr.y) * 0.22;
      this.glowBox.color(this.glowBox.add(wx, elev + bob, wz, clock * 1.4, 0.42, 0.72, 0.18), C.cyan);
      this.glowDisc.color(this.glowDisc.add(wx, elev + 0.05, wz, 0, 1.4), C.cyan);
    }

    // 3. Destructibles & Interactables (explosive barrels, crates, switches, Tokyo vending, Gotham gargoyles)
    for (const inter of sim.interactables) {
      if (inter.triggered) continue;
      const wx = inter.x * PX, wz = inter.y * PX;
      if ((wx - pxW) ** 2 + (wz - pzW) ** 2 > 68 * 68) continue;
      const elev = getTerrainHeight(sim.biome, inter.x, inter.y) * PX;
      const col =
        inter.flash > 0
          ? C.white
          : inter.kind === "barrel"
            ? C.orange
            : inter.kind === "switch"
              ? C.cyan
              : inter.kind === "vending"
                ? "#ff4fd8"
                : inter.kind === "gargoyle"
                  ? "#94b0c2"
                  : C.yellow;
      const h = inter.kind === "vending" ? 1.55 : inter.kind === "gargoyle" ? 1.8 : inter.kind === "switch" ? 1.1 : 0.95;
      const w = inter.kind === "switch" ? 0.45 : 0.85;
      this.glowBox.color(this.glowBox.add(wx, elev + h * 0.5, wz, 0, w, h, w), col);
      this.shadowPool.add(wx, elev + 0.025, wz, 0, 1.15, 1, 1.15);
    }

    // 4. Reactive Ambient Life (instanced crowds, drones, boats, pigeons, fireflies, wildlife)
    for (const a of sim.ambientLife) {
      const wx = a.x * PX, wz = a.y * PX;
      if ((wx - pxW) ** 2 + (wz - pzW) ** 2 > 58 * 58) continue;
      const yaw = Math.atan2(a.vx, a.vy);
      if (sim.biome === "tokyo") {
        if (a.kind === 0) {
          // Hovering neon courier drone
          this.glowBox.color(this.glowBox.add(wx, 3.6 + Math.sin(a.phase) * 0.4, wz, yaw, 0.55, 0.22, 0.55), C.cyan);
        } else {
          // Sidewalk cyberpunk pedestrian silhouette
          this.glowBox.color(this.glowBox.add(wx, 0.65, wz, yaw, 0.34, 1.2, 0.34), a.kind === 1 ? "#ff4fd8" : "#c8b8ff");
        }
      } else if (sim.biome === "paris") {
        if (a.kind === 0) {
          // Seine river barge/boat gliding along water
          this.glowBox.color(this.glowBox.add(wx, 0.25, wz, yaw, 0.9, 0.35, 2.2), "#d9a959");
        } else {
          // Scattering Belle Époque pigeons
          const flap = a.fleeT > 0 ? 1.6 + Math.abs(Math.sin(a.phase * 5)) * 1.2 : 0.22;
          this.glowBox.color(this.glowBox.add(wx, flap, wz, yaw, 0.28, 0.2, 0.35), "#f4f4f4");
        }
      } else if (sim.biome === "gotham") {
        if (a.kind === 0) {
          // Swooping noir bat
          this.glowBox.color(this.glowBox.add(wx, 2.8 + Math.sin(a.phase * 4) * 0.4, wz, yaw, 0.6, 0.12, 0.25), "#94b0c2");
        } else {
          // Fleeing city pedestrian
          this.glowBox.color(this.glowBox.add(wx, 0.65, wz, yaw, 0.34, 1.15, 0.34), "#ef9a49");
        }
      } else if (sim.biome === "glade") {
        // Glowing emerald fireflies & forest wildlife
        const y = a.kind === 0 ? 0.55 : 1.4 + Math.sin(a.phase * 2) * 0.6;
        const sz = a.kind === 0 ? 0.48 : 0.18;
        this.glowBox.color(this.glowBox.add(wx, y, wz, yaw, sz, sz, sz * (a.kind === 0 ? 1.5 : 1)), a.kind === 0 ? "#ffcd75" : C.lime);
      } else if (sim.biome === "ember") {
        // Drifting volcanic cinder wisps
        this.glowBox.color(this.glowBox.add(wx, 1.3 + Math.sin(a.phase * 2.5) * 0.7, wz, a.phase, 0.24, 0.24, 0.24), a.kind === 0 ? C.orange : C.yellow);
      } else {
        // Frozen Crypt frost owls & snow sprites
        this.glowBox.color(this.glowBox.add(wx, 2.2 + Math.sin(a.phase * 2) * 0.5, wz, yaw, 0.45, 0.2, 0.32), C.cyan);
      }
    }

    // 5. Iconic Per-Map Moving & Environmental Setpieces (instanced, zero extra draw calls)
    if (sim.biome === "tokyo") {
      // Elevated monorail train gliding smoothly along overhead neon viaduct (z = -12)
      const trainX = pxW + (((clock * 14) % 120) - 60);
      const railZ = Math.round(pzW / 24) * 24 - 12;
      for (let car = 0; car < 4; car++) {
        this.glowBox.color(this.glowBox.add(trainX - car * 3.2, 7.6, railZ, 0, 2.8, 1.1, 1.25), car === 0 ? C.cyan : "#ff4fd8");
      }
      // Giant rotating holographic cyber-mascot high above Corporate Spire
      this.glowBox.color(this.glowBox.add(pxW + 18, 14 + Math.sin(clock * 2) * 1.1, pzW - 22, clock * 0.9, 3.2, 4.2, 3.2), "#ff4fd8");
    } else if (sim.biome === "paris") {
      // Colorful Belle Époque hot-air balloons drifting gently across the twilight sky
      for (let b = 0; b < 4; b++) {
        const bx = pxW + Math.cos(clock * 0.08 + b * 1.6) * 44;
        const bz = pzW + Math.sin(clock * 0.06 + b * 1.9) * 44;
        const by = 22 + Math.sin(clock * 0.7 + b) * 2.2;
        this.glowBox.color(this.glowBox.add(bx, by, bz, clock * 0.2 + b, 3.2, 4.0, 3.2), b % 2 ? C.yellow : "#ff4fd8");
        this.glowBox.color(this.glowBox.add(bx, by - 3.0, bz, 0, 1.1, 0.9, 1.1), "#a89d91");
      }
    } else if (sim.biome === "gotham") {
      // Elevated noir train & red/blue flickering police lights along avenues
      const trainZ = pzW + (((clock * 12) % 110) - 55);
      const railX = Math.round(pxW / 28) * 28 + 14;
      for (let car = 0; car < 4; car++) {
        this.glowBox.color(this.glowBox.add(railX, 6.8, trainZ - car * 3.0, 0, 1.2, 1.0, 2.7), "#ef9a49");
      }
      const strobe = Math.floor(clock * 8) % 2 === 0;
      this.glowDisc.color(this.glowDisc.add(pxW + 10, 0.06, pzW - 10, 0, 3.4), strobe ? "#ff2a55" : "#41a6f6");
    } else if (sim.biome === "glade") {
      // Canopy sunbeam light shafts piercing the ancient forest
      for (let i = 0; i < 4; i++) {
        const sx = Math.round(pxW / 18) * 18 + (i - 1.5) * 14;
        const sz = Math.round(pzW / 18) * 18 + ((i % 2) - 0.5) * 14;
        this.beamPool.color(this.beamPool.add(sx, 8, sz, 0.15, 0.65, 16, 0.65), C.lime);
      }
    } else if (sim.biome === "ember") {
      // Periodic volcanic geyser plumes & glowing magma vents
      const erupt = Math.max(0, Math.sin(clock * 2.1));
      if (erupt > 0.2) {
        this.beamPool.color(this.beamPool.add(pxW + 14, 4 * erupt, pzW - 12, clock, 0.65, 9 * erupt, 0.65), C.orange);
      }
    } else if (sim.biome === "crypt") {
      // Shimmering Aurora Borealis ribbons across the midnight sky!
      for (let i = 0; i < 6; i++) {
        const ax = pxW + (i - 2.5) * 11;
        const az = pzW - 26 + Math.sin(clock * 0.6 + i * 0.8) * 5;
        this.glowBox.color(this.glowBox.add(ax, 22 + Math.sin(clock + i) * 1.8, az, 0.2, 9.5, 2.2, 0.5), i % 2 ? C.lime : C.cyan);
      }
    }
  }

  // ---------- weapons / projectiles / ground effects ----------
  private updateWeapons(t: number, clock: number) {
    const sim = this.sim, p = sim.p;
    const hx = p.x * PX, hz = p.y * PX;

    // frost aura
    const frostR = sim.frostRadius();
    const frostOn = frostR > 0 && !sim.over;
    this.frostDisc.visible = this.frostRing.visible = frostOn;
    if (frostOn) {
      const r = frostR * PX, evo = sim.evo.has("frost");
      this.frostDisc.position.set(hx, 0.03, hz);
      this.frostDisc.scale.setScalar(r);
      this.frostDiscMat.color.set(evo ? C.cyan : C.sky);
      this.frostDiscMat.opacity = 0.13 + sim.frostPulse * 0.14;
      this.frostRing.position.set(hx, 0.05, hz);
      this.frostRing.scale.setScalar(r * (1 + sim.frostPulse * 0.04));
      const flakes = evo ? 18 : 12;
      for (let i = 0; i < flakes; i++) {
        const a = (i / flakes) * Math.PI * 2 + t * 0.8;
        const yy = 0.25 + Math.sin(t * 3 + i) * 0.15;
        const id = this.glowBox.add(hx + Math.cos(a) * r, yy, hz + Math.sin(a) * r, t * 2 + i, 0.13);
        this.glowBox.color(id, i % 2 ? C.white : C.cyan);
      }
    }

    // orbit blades — crystalline/metallic voxel swords with glowing ribbon trail that brightens on enemy slice
    const ob = sim.orbitBlades();
    if (ob.n) {
      const evo = sim.evo.has("orbit");
      const hitBoost = 1 + sim.orbitHitFlash * 0.65;
      const rad = ob.rad * PX, s = (evo ? 1.35 : 1) * Math.min(1.6, p.area);
      for (let i = 0; i < ob.n; i++) {
        const a = sim.orbitAngle + (i / ob.n) * Math.PI * 2;
        const bx = hx + Math.cos(a) * rad, bz = hz + Math.sin(a) * rad;
        this.orbitPool.add(bx, 0.78, bz, -a + Math.PI * 0.5, s, s, s, 0.22);
        // 4-segment glowing energy ribbon trail behind each spinning sword
        for (let seg = 1; seg <= 4; seg++) {
          const ta = a - seg * 0.14;
          const fade = 1 - seg * 0.2;
          const tid = this.glowBox.add(
            hx + Math.cos(ta) * rad,
            0.76,
            hz + Math.sin(ta) * rad,
            -ta,
            0.15 * s * fade * hitBoost,
            0.08 * fade * hitBoost,
            0.66 * s * fade,
          );
          const col = sim.orbitHitFlash > 0.35 && seg <= 2
            ? C.white
            : evo
              ? (seg === 1 ? C.white : C.yellow)
              : seg === 1
                ? C.white
                : C.cyan;
          this.glowBox.color(tid, col);
        }
        if (evo || sim.orbitHitFlash > 0.3) {
          this.glowDisc.color(this.glowDisc.add(bx, 0.04, bz, 0, 0.55 * hitBoost), evo ? C.yellow : C.cyan);
        }
      }
    }

    // Sweeping Axe cleave glowing slash ribbon around player
    for (const sa of sim.slashArcs) {
      const fade = Math.max(0.05, sa.life / sa.maxLife);
      const r = sa.radius * PX;
      const cx = sa.x * PX, cz = sa.y * PX;
      const segments = 9;
      const arcSpan = 2.1;
      for (let i = 0; i < segments; i++) {
        const frac = i / (segments - 1) - 0.5;
        const a = sa.angle + frac * arcSpan;
        const px = cx + Math.cos(a) * r;
        const pz = cz + Math.sin(a) * r;
        const yaw = Math.atan2(-Math.sin(a), Math.cos(a));
        const thick = (1 - Math.abs(frac) * 1.1) * fade;
        this.glowBox.color(this.glowBox.add(px, 0.85, pz, yaw, 0.34 * thick, 0.09, 0.65), sa.color);
        this.glowBox.color(this.glowBox.add(px, 0.88, pz, yaw, 0.14 * thick, 0.1, 0.58), C.white);
      }
    }

    // player projectiles
    for (const s of sim.shots) {
      const x = s.x * PX, z = s.y * PX, yaw = Math.atan2(s.vx, s.vy);
      const sp = Math.hypot(s.vx, s.vy) || 1;
      if (s.boomerang) {
        this.crossPool.add(x, 0.75, z, t * 22, s.r / 4);
      } else if (s.axe) {
        const sc = Math.max(0.85, s.r / 4.2);
        this.axePool.add(x, 0.85, z, yaw, sc, sc, sc, t * 24);
        // Crimson & silver spinning smear trail behind thrown axe
        const tx = x - (s.vx / sp) * 0.55;
        const tz = z - (s.vy / sp) * 0.55;
        this.glowBox.color(this.glowBox.add(tx, 0.85, tz, yaw, 0.42 * sc, 0.1, 0.75 * sc), C.red);
        this.glowBox.color(this.glowBox.add(tx, 0.86, tz, yaw, 0.18 * sc, 0.12, 0.65 * sc), C.white);
      } else if (s.arrow) {
        this.arrowPool.add(x, 0.85, z, yaw, 1.05);
        // Subtle fletching & energy streak trail behind piercing arrows
        this.glowBox.color(this.glowBox.add(x - (s.vx / sp) * 0.55, 0.85, z - (s.vy / sp) * 0.55, yaw, 0.16, 0.12, 1.05), s.color);
        this.glowBox.color(this.glowBox.add(x - (s.vx / sp) * 1.0, 0.85, z - (s.vy / sp) * 1.0, yaw, 0.09, 0.08, 0.75), C.white);
      } else if (s.homing) {
        this.missilePool.add(x, 0.85, z, yaw, 1);
        for (let i = 1; i <= 3; i++) {
          const id = this.glowBox.add(x - (s.vx / sp) * i * 0.28, 0.85, z - (s.vy / sp) * i * 0.28, t * 9 + i, 0.2 - i * 0.04);
          this.glowBox.color(id, i === 1 ? C.yellow : C.orange);
        }
      } else if (s.rail) {
        const w = s.r * 2 * PX, len = 4.2 * (s.life / s.maxLife + 0.3);
        this.beamPool.color(this.beamPool.add(x - (s.vx / sp) * len * 0.4, 0.8, z - (s.vy / sp) * len * 0.4, yaw, w * 1.7, w * 1.2, len), s.color);
        this.beamPool.color(this.beamPool.add(x - (s.vx / sp) * len * 0.4, 0.8, z - (s.vy / sp) * len * 0.4, yaw, w * 0.7, w * 1.5, len * 1.02), C.white);
      } else if (s.weapon === "shotgun" || s.weapon === "ak47") {
        // Elongated bright ballistic bullet / pellet tracers
        const r = s.r * PX;
        const len = s.weapon === "ak47" ? r * 8.5 : r * 6.2;
        this.glowBox.color(this.glowBox.add(x, 0.84, z, yaw, r * 1.3, r * 1.3, len), s.color);
        this.glowBox.color(this.glowBox.add(x - (s.vx / sp) * len * 0.3, 0.84, z - (s.vy / sp) * len * 0.3, yaw, r * 0.75, r * 0.75, len * 0.7), C.white);
      } else {
        const r = s.r * PX;
        this.glowBox.color(this.glowBox.add(x, 0.8, z, yaw, r * 1.8, r * 1.8, r * 4.5), s.color);
        this.glowBox.color(this.glowBox.add(x - (s.vx / sp) * r * 2.6, 0.8, z - (s.vy / sp) * r * 2.6, yaw, r, r, r * 3), C.white);
      }
    }

    // player laser beams
    for (const bm of sim.playerBeams) {
      const fade = Math.max(0.08, bm.life / bm.maxLife);
      const len = bm.length * PX, w = bm.width * PX * (0.45 + 0.55 * fade);
      const dx = Math.cos(bm.angle), dz = Math.sin(bm.angle);
      const mx = bm.x * PX + dx * len * 0.5, mz = bm.y * PX + dz * len * 0.5;
      const yaw = Math.atan2(dx, dz);
      this.beamPool.color(this.beamPool.add(mx, 0.88, mz, yaw, w * 0.9, w * 0.55, len), bm.color);
      this.beamPool.color(this.beamPool.add(mx, 0.9, mz, yaw, w * 0.35, w * 0.75, len * 1.01), C.white);
      this.glowDisc.color(this.glowDisc.add(bm.x * PX, 0.08, bm.y * PX, 0, w * 1.4), bm.color);
    }

    // enemy bullets — bright core with dark outline so they always read
    for (const b of sim.bullets) {
      const x = b.x * PX, z = b.y * PX, pulse = 0.3 + Math.sin(clock * 18 + b.x) * 0.03;
      this.bulletOutline.add(x, 0.75, z, 0, pulse * 1.35);
      this.bulletPool.color(this.bulletPool.add(x, 0.75, z, 0, pulse), b.color);
    }

    // lightning bolts — jittered beam segments
    for (const b of sim.bolts) {
      for (let i = 0; i + 3 < b.pts.length; i += 2) {
        const x0 = b.pts[i], y0 = b.pts[i + 1], x1 = b.pts[i + 2], y1 = b.pts[i + 3];
        const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 9));
        let px0 = x0, py0 = y0, h0 = 0.9;
        for (let j = 1; j <= n; j++) {
          const f = j / n;
          const jit = j === n ? 0 : 3.5;
          const px1 = x0 + (x1 - x0) * f + (Math.random() - 0.5) * jit * 2;
          const py1 = y0 + (y1 - y0) * f + (Math.random() - 0.5) * jit * 2;
          const h1 = 0.9 + (j === n ? -0.2 : (Math.random() - 0.5) * 0.5);
          const mxp = (px0 + px1) / 2 * PX, mzp = (py0 + py1) / 2 * PX;
          const len = Math.hypot(px1 - px0, py1 - py0) * PX;
          const yaw = Math.atan2(px1 - px0, py1 - py0);
          const pitch = -Math.atan2(h1 - h0, len || 1);
          this.beamPool.color(this.beamPool.add(mxp, (h0 + h1) / 2, mzp, yaw, 0.22, 0.22, len + 0.05, pitch), C.sky);
          this.beamPool.color(this.beamPool.add(mxp, (h0 + h1) / 2, mzp, yaw, 0.09, 0.09, len + 0.08, pitch), C.white);
          px0 = px1; py0 = py1; h0 = h1;
        }
        this.glowDisc.color(this.glowDisc.add(x1 * PX, 0.04, y1 * PX, 0, 0.9), C.sky);
      }
    }

    // shockwave rings
    for (const r of sim.rings) {
      const rr = Math.max(0.05, r.r * PX);
      this.ringPool.color(this.ringPool.add(r.x * PX, 0.12, r.y * PX, 0, rr), r.color);
      if (r.dmg > 0) this.thinRing.color(this.thinRing.add(r.x * PX, 0.5, r.y * PX, 0, rr * 0.97), C.white);
    }

    // acid / ember pools
    for (const z of sim.zones) {
      const fade = Math.min(1, z.life / 0.35, (z.maxLife - z.life) / 0.12 + 0.2);
      const r = z.r * PX * fade;
      this.discPool.color(this.discPool.add(z.x * PX, 0.035, z.y * PX, 0, r), z.color);
      this.thinRing.color(this.thinRing.add(z.x * PX, 0.06, z.y * PX, clock, r), z.color);
      if (z.color === C.orange) this.glowDisc.color(this.glowDisc.add(z.x * PX, 0.05, z.y * PX, 0, r * 0.8), C.orange);
    }

    // falling skyfire meteors
    for (const mt of sim.meteors) {
      const prog = 1 - mt.delay / mt.maxDelay;
      const tx = mt.tx * PX, tz = mt.ty * PX, r = mt.r * PX;
      this.thinRing.color(this.thinRing.add(tx, 0.07, tz, 0, r), C.orange);
      this.discPool.color(this.discPool.add(tx, 0.05, tz, 0, Math.max(0.2, r * prog)), C.red);
      const dist = (mt.delay / mt.maxDelay) * 18;
      const mx = tx + dist * 0.45, my = 0.4 + dist, mz = tz - dist * 0.2;
      const s = mt.burn ? 1.35 : 1;
      this.rockPool.add(mx, my, mz, t * 7, s, s, s, t * 5);
      for (let i = 1; i <= 4; i++) {
        const id = this.glowBox.add(mx + i * 0.45 * 0.45, my + i * 0.45, mz - i * 0.45 * 0.2, t * 11 + i, (0.55 - i * 0.1) * s);
        this.glowBox.color(id, i < 2 ? C.yellow : i < 3 ? C.orange : C.red);
      }
    }
  }

  // ---------- poofs, particles, damage numbers ----------
  private updateFx(cam: THREE.PerspectiveCamera) {
    const sim = this.sim, t = sim.time;
    for (const pf of sim.poofs) {
      const prog = pf.t / pf.dur;
      const base = pf.scale * PX;
      const s = base * (2.5 + prog * 5) * (1 - prog * 0.35);
      tmpC.copy(WHITE).lerp(colorOf(C.silver), prog);
      const x = pf.x * PX, z = pf.y * PX, y = 0.35 * pf.scale + prog * 0.5;
      this.poofPool.color(this.poofPool.add(x, y, z, pf.x, s), tmpC);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + pf.x;
        const d = base * (2 + prog * 7);
        this.poofPool.color(this.poofPool.add(x + Math.cos(a) * d, y * 0.7, z + Math.sin(a) * d, a, s * 0.6), tmpC);
      }
    }
    for (let i = 0; i < sim.particles.length; i++) {
      const q = sim.particles[i];
      const s = (q.life > q.maxLife * 0.55 ? 2 : 1.2) * PX * 1.2;
      const id = this.particlePool.add(q.x * PX, q.h * PX, q.y * PX, i + t * 6, s, s, s, t * 4 + i);
      this.particlePool.color(id, q.color);
    }
    // Spinning ejected brass shell casings for AK-47
    for (const bc of sim.brassCasings) {
      const id = this.particlePool.add(bc.x * PX, bc.h * PX, bc.y * PX, bc.ry, 0.08, 0.08, 0.22, bc.rx);
      this.particlePool.color(id, C.yellow);
    }
    // billboarded damage numbers (respects showDamageNumbers & colorblindHits settings)
    if (!this.settings.showDamageNumbers) return;
    const q = cam.quaternion;
    const right = tmpV.set(1, 0, 0).applyQuaternion(q);
    for (const tx of sim.texts) {
      const displayCol = this.settings.colorblindHits
        ? tx.heal
          ? "#56b4e9"
          : tx.crit
            ? "#f0e442"
            : tx.shielded
              ? "#94b0c2"
              : "#ffffff"
        : tx.color;
      const str = (tx.heal ? "+" : "") + String(tx.n);
      const age = Math.max(0, tx.maxLife - tx.life);
      const pop = age < 0.085 ? 0.65 + (age / 0.085) * 0.67 : age < 0.16 ? 1.32 - ((age - 0.085) / 0.075) * 0.32 : 1.0;
      const baseMul = tx.shielded ? 0.84 : tx.crit ? 1.32 : tx.heal ? 1.08 : 1.0;
      const w = 0.42 * baseMul * pop;
      const x0 = tx.x * PX - ((str.length - 1) * w) / 2 * right.x;
      const z0 = tx.y * PX - ((str.length - 1) * w) / 2 * right.z;
      const y = 1.95 + (age / Math.max(0.1, tx.maxLife)) * 1.35;
      for (let c = 0; c < str.length; c++) {
        const ch = str[c];
        if (ch === "+") {
          const id = this.plusPool.addQ(x0 + right.x * w * c, y, z0 + right.z * w * c, q, w * 1.1);
          this.plusPool.color(id, displayCol);
          continue;
        }
        const d = str.charCodeAt(c) - 48;
        if (d < 0 || d > 9) continue;
        const pool = this.digitPools[d];
        const id = pool.addQ(x0 + right.x * w * c, y, z0 + right.z * w * c, q, w * 1.1);
        pool.color(id, displayCol);
      }
    }
  }
}
