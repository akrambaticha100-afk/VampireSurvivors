"use client";

import { useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BIOMES, isCityBiome, type BiomeId } from "@/lib/biomes";
import type { SkinId, StartWeaponId } from "@/lib/loadout";
import type { HeroId } from "@/lib/meta";
import { cityBuildingBoxes, cityDestructiblePropBoxes, makeCityGroundTexture } from "./cityVoxels";
import {
  BRAZIER_BASE,
  BRAZIER_FLAME,
  HERO_RIG,
  ORBIT_BLADE,
  PX,
  biomeProps,
  buildGeo,
  heldWeaponBoxes,
  heroParts,
  heroStaticBoxes,
} from "./voxels";

function makeTitleGroundTex(biome: BiomeId): THREE.CanvasTexture {
  const b = BIOMES[biome] ?? BIOMES.glade;
  const N = 128;
  const cv = document.createElement("canvas");
  cv.width = N;
  cv.height = N;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = b.groundBase;
  ctx.fillRect(0, 0, N, N);
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      if ((tx + ty) % 2 === 0) {
        ctx.fillStyle = b.id === "crypt" ? "rgba(22,34,62,0.34)" : b.groundTile;
        ctx.fillRect(tx * 32, ty * 32, 32, 32);
      }
      if (b.id === "crypt") {
        ctx.strokeStyle = "rgba(18,26,48,0.52)";
        ctx.lineWidth = 1;
        ctx.strokeRect(tx * 32 + 0.5, ty * 32 + 0.5, 31, 31);
        ctx.fillStyle = "rgba(65,166,246,0.12)";
        ctx.fillRect(tx * 32, ty * 32, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function BackdropScene({
  biome,
  heroId,
  skin,
  startWeapon,
}: {
  biome: BiomeId;
  heroId: HeroId;
  skin: SkinId;
  startWeapon: StartWeaponId;
}) {
  const rootRef = useRef<THREE.Group | null>(null);
  const heroRef = useRef<THREE.Group | null>(null);
  const weaponRef = useRef<THREE.Group | null>(null);
  const motesRef = useRef<THREE.InstancedMesh | null>(null);
  const dummyRef = useRef(new THREE.Object3D());

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const b = BIOMES[biome] ?? BIOMES.glade;
    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const texs: THREE.Texture[] = [];

    const addGeo = <T extends THREE.BufferGeometry>(g: T) => {
      geos.push(g);
      return g;
    };
    const addMat = <T extends THREE.Material>(m: T) => {
      mats.push(m);
      return m;
    };

    const lit = addMat(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const glow = addMat(new THREE.MeshBasicMaterial({ vertexColors: true }));

    // Ground
    const groundTex = isCityBiome(biome) ? makeCityGroundTexture(biome) : makeTitleGroundTex(biome);
    texs.push(groundTex);
    const ground = new THREE.Mesh(
      addGeo(new THREE.PlaneGeometry(96, 96).rotateX(-Math.PI / 2)),
      addMat(new THREE.MeshLambertMaterial({ map: groundTex })),
    );
    ground.receiveShadow = true;
    root.add(ground);

    // Pedestal under hero
    const ped = new THREE.Mesh(
      addGeo(new THREE.CylinderGeometry(1.75, 2.05, 0.45, 8)),
      addMat(new THREE.MeshLambertMaterial({ color: b.id === "ember" ? "#3b232a" : b.id === "crypt" ? "#26324d" : "#333c57" })),
    );
    ped.position.set(0, 0.22, 0);
    ped.receiveShadow = true;
    root.add(ped);

    const pedRing = new THREE.Mesh(
      addGeo(new THREE.RingGeometry(1.82, 2.02, 32).rotateX(-Math.PI / 2)),
      addMat(new THREE.MeshBasicMaterial({ color: b.accent, transparent: true, opacity: 0.72, side: THREE.DoubleSide })),
    );
    pedRing.position.set(0, 0.04, 0);
    root.add(pedRing);

    // Hero voxel model with selected skin + held 3D weapon in right hand
    const heroGroup = new THREE.Group();
    heroGroup.position.set(0, 0.46, 0);
    heroGroup.scale.setScalar(1.55);
    const parts = heroParts(heroId, skin);
    const heroMesh = new THREE.Mesh(addGeo(buildGeo(heroStaticBoxes(parts))), lit);
    heroMesh.castShadow = true;
    heroGroup.add(heroMesh);
    const heldMesh = new THREE.Mesh(addGeo(buildGeo(heldWeaponBoxes(startWeapon))), lit);
    heldMesh.position.set(HERO_RIG.shoulderX * PX, (HERO_RIG.shoulderY - 3.0) * PX, 1.8 * PX);
    heldMesh.castShadow = true;
    heroGroup.add(heldMesh);
    root.add(heroGroup);
    heroRef.current = heroGroup;

    // Orbiting weapon showcase emblem next to hero (for Orbit Blades)
    const weaponGroup = new THREE.Group();
    weaponGroup.position.set(0, 1.5, 0);
    if (startWeapon === "orbit") {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const m = new THREE.Mesh(addGeo(buildGeo(ORBIT_BLADE)), lit);
        m.position.set(Math.cos(a) * 2.2, 0.2, Math.sin(a) * 2.2);
        m.rotation.y = -a + Math.PI * 0.5;
        m.scale.setScalar(1.3);
        weaponGroup.add(m);
      }
    }
    root.add(weaponGroup);
    weaponRef.current = weaponGroup;

    // Scenic ring of biome props or stylized city skyscrapers & street props
    if (isCityBiome(biome)) {
      const styles = [1, 2, 3];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.25;
        const dist = 10.5 + (i % 2) * 3.2;
        const bld = {
          id: `bg-${i}`,
          x: 0,
          y: 0,
          w: 24,
          d: 24,
          h: 34 + (i % 3) * 10,
          style: styles[i % styles.length],
        };
        const m = new THREE.Mesh(addGeo(buildGeo(cityBuildingBoxes(biome, bld))), lit);
        m.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
        m.rotation.y = -a;
        root.add(m);
      }
      const p0 = addGeo(buildGeo(cityDestructiblePropBoxes(biome, 0)));
      const p1 = addGeo(buildGeo(cityDestructiblePropBoxes(biome, 1)));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        const m = new THREE.Mesh(i % 2 === 0 ? p0 : p1, lit);
        m.position.set(Math.cos(a) * 5.6, 0, Math.sin(a) * 5.6);
        m.rotation.y = a;
        root.add(m);
      }
    } else {
      const bp = biomeProps(biome);
      const propGeos = bp.tall.map((boxes) => addGeo(buildGeo(boxes)));
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + 0.18;
        const dist = 7.5 + (i % 3) * 3.8;
        const m = new THREE.Mesh(propGeos[i % propGeos.length], lit);
        m.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
        m.rotation.y = a * 2;
        m.scale.setScalar(1.05 + (i % 3) * 0.15);
        root.add(m);
      }

      const brazierGeo = addGeo(buildGeo(BRAZIER_BASE));
      const flameGeo = addGeo(buildGeo(BRAZIER_FLAME, { shade: false }));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const bx = Math.cos(a) * 5.2;
        const bz = Math.sin(a) * 5.2;
        const base = new THREE.Mesh(brazierGeo, lit);
        base.position.set(bx, 0, bz);
        root.add(base);
        const flame = new THREE.Mesh(flameGeo, glow);
        flame.position.set(bx, 7.6 * PX, bz);
        root.add(flame);
      }
    }

    // Floating biome ambient motes
    const moteGeo = addGeo(new THREE.BoxGeometry(0.14, 0.14, 0.14));
    const moteMat = addMat(new THREE.MeshBasicMaterial({ color: b.ambientParticle }));
    const motes = new THREE.InstancedMesh(moteGeo, moteMat, 36);
    motes.frustumCulled = false;
    root.add(motes);
    motesRef.current = motes;

    return () => {
      while (root.children.length > 0) root.remove(root.children[0]);
      heroRef.current = null;
      weaponRef.current = null;
      motesRef.current = null;
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    };
  }, [biome, heroId, skin, startWeapon]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const b = BIOMES[biome] ?? BIOMES.glade;
    state.scene.background = new THREE.Color(b.bg);
    if (!state.scene.fog || !(state.scene.fog instanceof THREE.Fog)) {
      state.scene.fog = new THREE.Fog(b.fogColor, 18, 52);
    } else {
      state.scene.fog.color.set(b.fogColor);
    }

    // Gentle orbital camera framing hero slightly off-center so UI overlay reads clearly
    const camAngle = Math.sin(t * 0.22) * 0.42;
    state.camera.position.set(Math.sin(camAngle) * 10.5, 5.8 + Math.sin(t * 0.4) * 0.25, Math.cos(camAngle) * 10.5);
    state.camera.lookAt(0, 1.35, 0);

    if (heroRef.current) {
      heroRef.current.rotation.y = t * 0.65;
      heroRef.current.position.y = 0.46 + Math.sin(t * 2.4) * 0.06;
    }
    if (weaponRef.current) {
      weaponRef.current.rotation.y = -t * 1.4;
      weaponRef.current.position.y = 1.45 + Math.sin(t * 3.1) * 0.14;
    }
    if (motesRef.current) {
      const d = dummyRef.current;
      for (let i = 0; i < 36; i++) {
        const s = i * 17.3;
        const x = Math.sin(s + t * 0.25) * 11;
        const z = Math.cos(s * 1.3 + t * 0.21) * 11;
        const y =
          biome === "ember"
            ? ((t * 1.4 + s) % 6) + 0.3
            : biome === "crypt"
              ? 6.2 - ((t * 1.2 + s) % 5.8)
              : 0.7 + Math.sin(t * 1.5 + s) * 0.6 + (i % 4) * 0.7;
        d.position.set(x, y, z);
        d.rotation.set(t + i, t * 0.7, 0);
        d.scale.setScalar(0.8 + (i % 3) * 0.25);
        d.updateMatrix();
        motesRef.current.setMatrixAt(i, d.matrix);
      }
      motesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const b = BIOMES[biome] ?? BIOMES.glade;
  return (
    <>
      <hemisphereLight args={[b.hemiSky, b.hemiGround, b.hemiIntensity]} />
      <directionalLight position={[10, 18, 10]} intensity={b.sunIntensity} color={b.sunColor} />
      <pointLight position={[0, 3.6, 2.4]} intensity={9} distance={14} color={b.heroLight} />
      <group ref={rootRef} />
    </>
  );
}

export function TitleBackdrop3D({
  biome,
  heroId,
  skin,
  startWeapon,
  className,
}: {
  biome: BiomeId;
  heroId: HeroId;
  skin: SkinId;
  startWeapon: StartWeaponId;
  className?: string;
}) {
  return (
    <div
      className={className}
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 0,
      }}
    >
      <Canvas
        flat
        dpr={[1, 1.5]}
        camera={{ fov: 40, near: 0.5, far: 120, position: [0, 6, 10.5] }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        style={{ width: "100%", height: "100%", display: "block" }}
      >
        <BackdropScene biome={biome} heroId={heroId} skin={skin} startWeapon={startWeapon} />
      </Canvas>
    </div>
  );
}
