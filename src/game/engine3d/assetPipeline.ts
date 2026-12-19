// Phase C1: GLTF/GLB + Draco + KTX2 Asset Loader Pipeline with caching, progress callbacks,
// and automatic graceful fallback to procedural PBR / Voxel models if external .glb files are absent.

import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

export type AssetEntry = {
  key: string;
  url: string;
  category: "hero" | "enemy" | "boss" | "weapon";
  license: "CC0" | "CC-BY";
};

export const ASSET_MANIFEST: AssetEntry[] = [
  { key: "hero_male", url: "/assets/models/hero_male.glb", category: "hero", license: "CC0" },
  { key: "hero_female", url: "/assets/models/hero_female.glb", category: "hero", license: "CC0" },
  { key: "enemy_infected", url: "/assets/models/enemy_infected.glb", category: "enemy", license: "CC0" },
  { key: "enemy_soldier", url: "/assets/models/enemy_soldier.glb", category: "enemy", license: "CC0" },
  { key: "enemy_brute", url: "/assets/models/enemy_brute.glb", category: "enemy", license: "CC0" },
  { key: "boss_titan", url: "/assets/models/boss_titan.glb", category: "boss", license: "CC0" },
  { key: "weapon_ak47", url: "/assets/models/weapon_ak47.glb", category: "weapon", license: "CC0" },
  { key: "weapon_shotgun", url: "/assets/models/weapon_shotgun.glb", category: "weapon", license: "CC0" },
  { key: "weapon_axe", url: "/assets/models/weapon_axe.glb", category: "weapon", license: "CC0" },
];

export class AssetPipeline {
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;
  private ktx2Loader: KTX2Loader;
  private cache = new Map<string, GLTF | null>();
  private loading = new Map<string, Promise<GLTF | null>>();

  constructor(renderer?: THREE.WebGLRenderer) {
    this.gltfLoader = new GLTFLoader();
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath("/draco/");
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath("/basis/");
    if (renderer) {
      try {
        this.ktx2Loader.detectSupport(renderer);
        this.gltfLoader.setKTX2Loader(this.ktx2Loader);
      } catch {
        // KTX2 optional when transcoder files are not deployed
      }
    }
  }

  /** Loads a manifest asset asynchronously with caching. Returns null on 404/error so caller falls back cleanly. */
  async load(key: string): Promise<GLTF | null> {
    if (this.cache.has(key)) return this.cache.get(key) ?? null;
    const inflight = this.loading.get(key);
    if (inflight) return inflight;

    const entry = ASSET_MANIFEST.find((a) => a.key === key);
    if (!entry) return null;

    const task = new Promise<GLTF | null>((resolve) => {
      // Lightweight HEAD probe avoids noisy 404 console errors when optional external GLBs are not installed
      fetch(entry.url, { method: "HEAD" })
        .then((res) => {
          if (!res.ok) {
            this.cache.set(key, null);
            resolve(null);
            return;
          }
          this.gltfLoader.load(
            entry.url,
            (gltf) => {
              this.cache.set(key, gltf);
              resolve(gltf);
            },
            undefined,
            () => {
              this.cache.set(key, null);
              resolve(null);
            },
          );
        })
        .catch(() => {
          this.cache.set(key, null);
          resolve(null);
        });
    }).finally(() => {
      this.loading.delete(key);
    });

    this.loading.set(key, task);
    return task;
  }

  /** Preloads manifest entries with progress callback (0..1). */
  async preloadAll(onProgress?: (pct: number) => void): Promise<number> {
    let loaded = 0;
    let found = 0;
    for (const entry of ASSET_MANIFEST) {
      const res = await this.load(entry.key);
      if (res) found++;
      loaded++;
      onProgress?.(loaded / ASSET_MANIFEST.length);
    }
    return found;
  }

  dispose() {
    this.dracoLoader.dispose();
    this.ktx2Loader.dispose();
    this.cache.clear();
  }
}
