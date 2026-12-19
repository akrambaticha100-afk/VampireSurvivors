# Pixel Swarm — 3D Asset Licenses & Optional External GLB Manifest

Pixel Swarm's **Realistic PBR** render style ships with **100% original procedural PBR models** (articulated realistic-proportion male/female humanoid rigs, 6 remapped realistic outfits, detailed metallic PBR weapons, realistic creature/humanoid enemies, and procedural normal/roughness canvas maps) that require **zero external downloads** to run cleanly out of the box.

Because automated external asset downloads are not performed in this environment, the **GLTF / GLB + Draco + KTX2 asset pipeline** (`src/game/engine3d/assetPipeline.ts`) automatically checks `public/assets/models/` at runtime and seamlessly loads any custom `.glb` models you drop in, falling back gracefully to the procedural PBR models (or Voxel style) if a file is absent or fails to load.

---

## Built-In Procedural PBR Assets (Included)
| Asset | Author | License | Notes |
| :--- | :--- | :--- | :--- |
| Procedural Realistic Humanoid Rig (`src/game/engine3d/realisticRig.ts`) | Pixel Swarm (Original) | CC0 / MIT | Male & female proportions, slim/athletic/heavy builds, 6 realistic outfits |
| Procedural PBR Held Weapons (`src/game/engine3d/realisticRig.ts`) | Pixel Swarm (Original) | CC0 / MIT | Axe, Bow, Shotgun, AK-47, Ion Laser, Orbit Blades |
| Procedural Normal & Roughness Maps (`src/game/engine3d/realisticRig.ts`) | Pixel Swarm (Original) | CC0 / MIT | Runtime-generated micro-grain normal & roughness maps |
| Voxel Architecture & Prop Library (`src/game/engine3d/*Voxels.ts`, `districtProps.ts`) | Pixel Swarm (Original) | CC0 / MIT | Fixed 1.0× scale cities, districts, and landmarks |

---

## Optional External CC0 / CC-BY GLB Drop-In Manifest
If you want to swap any procedural PBR model with a sculpted external `.glb`, download CC0 / CC-BY assets from the sources below and place them at the exact paths listed:

| Manifest Key | Target Path | Recommended Open Source | Author | License |
| :--- | :--- | :--- | :--- | :--- |
| `hero_male` | `public/assets/models/hero_male.glb` | [Quaternius Universal Animation Library](https://quaternius.com/) / [MakeHuman](http://www.makehumancommunity.org/) | Quaternius / MakeHuman | CC0 1.0 |
| `hero_female` | `public/assets/models/hero_female.glb` | [Quaternius Universal Animation Library](https://quaternius.com/) / [MakeHuman](http://www.makehumancommunity.org/) | Quaternius / MakeHuman | CC0 1.0 |
| `enemy_infected` | `public/assets/models/enemy_infected.glb` | [Quaternius Ultimate Monsters](https://quaternius.com/packs/ultimatemonsters.html) | Quaternius | CC0 1.0 |
| `enemy_soldier` | `public/assets/models/enemy_soldier.glb` | [Quaternius Cyberpunk Game Kit](https://quaternius.com/packs/cyberpunkgamekit.html) | Quaternius | CC0 1.0 |
| `enemy_brute` | `public/assets/models/enemy_brute.glb` | [Quaternius RPG Characters](https://quaternius.com/) | Quaternius | CC0 1.0 |
| `boss_titan` | `public/assets/models/boss_titan.glb` | [Poly Pizza](https://poly.pizza/) (filter CC0 / CC-BY) | Poly Pizza Creators | CC0 / CC-BY 4.0 |
| `weapon_ak47` | `public/assets/models/weapon_ak47.glb` | [Kenney Blaster Kit](https://kenney.nl/assets/blaster-kit) | Kenney | CC0 1.0 |
| `weapon_shotgun` | `public/assets/models/weapon_shotgun.glb` | [Kenney Blaster Kit](https://kenney.nl/assets/blaster-kit) | Kenney | CC0 1.0 |
| `weapon_axe` | `public/assets/models/weapon_axe.glb` | [Kenney Fantasy Town / Weapon Pack](https://kenney.nl/assets) | Kenney | CC0 1.0 |

### Draco & KTX2 Decoder Placement (Optional for compressed `.glb`/`.ktx2`)
- Place Three.js Draco decoder files under `public/draco/` (`draco_decoder.js`, `draco_wasm_wrapper.js`, `draco_decoder.wasm`).
- Place Basis Universal KTX2 transcoder files under `public/basis/` (`basis_transcoder.js`, `basis_transcoder.wasm`).
