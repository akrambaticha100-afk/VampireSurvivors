// Cinematic WebGL Post-Processing Pipeline for Pixel Swarm 3D:
// - Selective UnrealBloomPass (threshold > 0.82 so only neon/lasers/muzzle flashes glow)
// - Custom Vignette + Hit Chromatic Aberration ShaderPass
// - ACESFilmicToneMapping via OutputPass
// Automatically bypasses composer in "low" quality mode for maximum FPS.

import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { ResolvedGraphicsQuality } from "@/game/contract";

const CyberpunkGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.34 },
    uChromatic: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uChromatic;
    varying vec2 vUv;

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);

      // Subtle chromatic aberration pulse on heavy hits / boss shatters / shotgun blasts
      vec2 offset = center * uChromatic * 0.018;
      float r = texture2D(tDiffuse, vUv + offset).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - offset).b;
      vec3 col = vec3(r, g, b);

      // Smooth cinematic edge vignette
      float vig = smoothstep(0.92, 0.28, dist);
      col *= mix(1.0 - uVignette, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class PostFxPipeline {
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private gradePass: ShaderPass;
  private width = 0;
  private height = 0;
  private tmpSize = new THREE.Vector2();
  lastSceneCalls = 0;
  lastSceneTriangles = 0;

  constructor(
    private gl: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ) {
    const size = new THREE.Vector2();
    gl.getSize(size);
    this.width = Math.max(1, size.x);
    this.height = Math.max(1, size.y);

    this.composer = new EffectComposer(gl);
    this.composer.setPixelRatio(Math.min(gl.getPixelRatio(), 1.5));
    this.composer.setSize(this.width, this.height);

    const renderPass = new RenderPass(scene, camera);
    const origRender = renderPass.render.bind(renderPass);
    renderPass.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
      origRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
      this.lastSceneCalls = renderer.info.render.calls;
      this.lastSceneTriangles = renderer.info.render.triangles;
    };
    this.composer.addPass(renderPass);

    // Selective bloom: threshold 0.84 ensures normal lit geometry stays crisp while neon/VFX glow
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      0.52, // strength
      0.42, // radius
      0.84, // threshold
    );
    this.composer.addPass(this.bloomPass);

    this.gradePass = new ShaderPass(CyberpunkGradeShader);
    this.composer.addPass(this.gradePass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  render(
    scene: THREE.Scene,
    camera: THREE.Camera,
    quality: ResolvedGraphicsQuality,
    chromaticPulse: number,
    softWarm = false,
  ) {
    if (quality === "low") {
      this.gl.toneMapping = THREE.NoToneMapping;
      this.gl.toneMappingExposure = 1.0;
      this.gl.render(scene, camera);
      this.lastSceneCalls = this.gl.info.render.calls;
      this.lastSceneTriangles = this.gl.info.render.triangles;
      return;
    }

    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = softWarm
      ? (quality === "overdrive" ? 1.04 : 1.0)
      : quality === "overdrive"
        ? 1.12
        : 1.06;

    this.gl.getSize(this.tmpSize);
    const w = Math.max(1, this.tmpSize.x);
    const h = Math.max(1, this.tmpSize.y);
    if (w !== this.width || h !== this.height) {
      this.width = w;
      this.height = h;
      this.composer.setSize(w, h);
    }

    if (softWarm) {
      // Softer warm Belle Époque gold/ivory glow without blowing out into white
      this.bloomPass.strength = quality === "overdrive" ? 0.44 : 0.32;
      this.bloomPass.radius = 0.46;
      this.bloomPass.threshold = 0.88;
    } else {
      this.bloomPass.strength = quality === "overdrive" ? 0.68 : 0.48;
      this.bloomPass.radius = quality === "overdrive" ? 0.5 : 0.38;
      this.bloomPass.threshold = quality === "overdrive" ? 0.8 : 0.85;
    }
    this.gradePass.uniforms.uVignette.value = quality === "overdrive" ? 0.38 : 0.28;
    this.gradePass.uniforms.uChromatic.value = Math.min(1.0, chromaticPulse);

    this.composer.render();
  }

  dispose() {
    this.bloomPass.dispose();
    this.composer.dispose();
  }
}
