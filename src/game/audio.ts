// Procedural Positional Web Audio SFX + Per-Map Ambient & Cross-Fading Boss Soundtrack.
// Zero external audio files — 100% Web Audio API synthesis.

import type { BiomeId } from "@/lib/biomes";

type SfxDef = [OscillatorType, number, number, number, number]; // wave, startHz, endHz, seconds, volume
const SFX: Record<string, SfxDef> = {
  shoot: ["square", 880, 440, 0.06, 0.026],
  axe: ["sawtooth", 240, 68, 0.14, 0.06],
  bow: ["triangle", 540, 220, 0.11, 0.052],
  shotgun: ["sawtooth", 140, 36, 0.19, 0.085],
  ak47: ["square", 520, 145, 0.055, 0.045],
  laser: ["sine", 1180, 320, 0.16, 0.058],
  orbit_slice: ["sine", 1280, 1760, 0.07, 0.036],
  hit: ["square", 220, 110, 0.05, 0.036],
  death: ["sawtooth", 190, 58, 0.13, 0.048],
  clink: ["triangle", 340, 175, 0.075, 0.055],
  crit: ["square", 520, 260, 0.07, 0.05],
  gem: ["triangle", 660, 990, 0.08, 0.05],
  coin: ["square", 988, 1319, 0.09, 0.045],
  heal: ["triangle", 440, 880, 0.22, 0.062],
  powerup: ["square", 392, 1175, 0.32, 0.065],
  nuke: ["sawtooth", 180, 32, 0.55, 0.095],
  hurt: ["sawtooth", 200, 60, 0.2, 0.075],
  level: ["square", 523, 1046, 0.35, 0.06],
  boom: ["sawtooth", 120, 30, 0.3, 0.07],
  dash: ["triangle", 300, 900, 0.1, 0.045],
  boss: ["sawtooth", 90, 180, 0.8, 0.09],
};

export type SfxName = keyof typeof SFX;

let ctx: AudioContext | null = null;
let musicGain: GainNode | null = null;
let ambientBus: GainNode | null = null;
let bossBus: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
const last: Record<string, number> = {};

export const audio = {
  sfxMuted: false,
  musicMuted: false,
  musicVolume: 0.75,
  sfxVolume: 0.85,
};

export function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    ctx = new AudioContext();
    musicGain = ctx.createGain();
    musicGain.gain.value = audio.musicVolume;
    musicGain.connect(ctx.destination);

    // Separate ambient and boss buses for smooth cross-fading
    ambientBus = ctx.createGain();
    ambientBus.gain.value = 1.0;
    bossBus = ctx.createGain();
    bossBus.gain.value = 0.0001;

    const mixBus = ctx.createGain();
    ambientBus.connect(mixBus);
    bossBus.connect(mixBus);

    // Warm low-pass + stereo-style feedback delay for atmospheric tail
    const dry = ctx.createGain();
    dry.gain.value = 0.84;
    mixBus.connect(dry).connect(musicGain);

    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.42;
    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = "lowpass";
    wetFilter.frequency.value = 1200;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.34;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.36;

    mixBus.connect(delay);
    delay.connect(wetFilter);
    wetFilter.connect(feedback);
    feedback.connect(delay);
    wetFilter.connect(wetGain);
    wetGain.connect(musicGain);

    // Pre-generate 0.3s white noise buffer for shotgun blasts, AK-47 cracks & footsteps
    const len = Math.floor(ctx.sampleRate * 0.3);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function connectPanned(ac: AudioContext, node: AudioNode, pan: number) {
  if (typeof ac.createStereoPanner === "function" && Math.abs(pan) > 0.02) {
    const panner = ac.createStereoPanner();
    panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    node.connect(panner).connect(ac.destination);
  } else {
    node.connect(ac.destination);
  }
}

export function sfx(name: SfxName, pitch = 1, pan = 0, distGain = 1) {
  if (audio.sfxMuted || typeof window === "undefined") return;
  const now = performance.now();
  const minGap = name === "ak47" ? 28 : 38;
  if (now - (last[name] ?? 0) < minGap) return;
  last[name] = now;
  const ac = getAudioContext();
  if (!ac) return;
  const [wave, f0, f1, dur, vol] = SFX[name];
  const scaledVol = vol * audio.sfxVolume * Math.max(0.15, Math.min(1.2, distGain));
  if (scaledVol <= 0.0002) return;

  const t = ac.currentTime;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = wave;
  o.frequency.setValueAtTime(f0 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * pitch), t + dur);
  g.gain.setValueAtTime(scaledVol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  connectPanned(ac, g, pan);
  o.start(t);
  o.stop(t + dur);

  // Add filtered noise punch for Shotgun & AK-47
  if ((name === "shotgun" || name === "ak47") && noiseBuf) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ac.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.value = name === "shotgun" ? 650 : 1850;
    const ng = ac.createGain();
    const ndur = name === "shotgun" ? 0.14 : 0.04;
    ng.gain.setValueAtTime(scaledVol * (name === "shotgun" ? 0.85 : 0.55), t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + ndur);
    src.connect(flt).connect(ng);
    connectPanned(ac, ng, pan);
    src.start(t);
    src.stop(t + ndur);
  }
}

/** Plays a positional SFX panned & attenuated relative to the player (dx, dy in sim px). */
export function sfxAt(name: SfxName, dx: number, dy: number, pitch = 1) {
  const dist = Math.hypot(dx, dy);
  if (dist > 280) return;
  const pan = Math.max(-0.85, Math.min(0.85, dx / 130));
  const atten = Math.max(0.2, 1 - dist / 300);
  sfx(name, pitch, pan, atten);
}

/** Procedural biome-specific footstep SFX (wet asphalt in Tokyo, cobblestone in Paris/Gotham, snow in Crypt, earth in Glade/Ember). */
export function playFootstep(biome: BiomeId) {
  if (audio.sfxMuted || typeof window === "undefined") return;
  const now = performance.now();
  if (now - (last.step ?? 0) < 220) return;
  last.step = now;
  const ac = getAudioContext();
  if (!ac || !noiseBuf) return;
  const vol = 0.022 * audio.sfxVolume;
  if (vol <= 0.0003) return;

  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const flt = ac.createBiquadFilter();
  const g = ac.createGain();

  if (biome === "tokyo") {
    flt.type = "highpass";
    flt.frequency.value = 1900 + Math.random() * 400; // wet asphalt splash
    g.gain.setValueAtTime(vol * 0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  } else if (biome === "paris" || biome === "gotham") {
    flt.type = "bandpass";
    flt.frequency.value = 950 + Math.random() * 250; // stone / cobblestone tap
    flt.Q.value = 2.4;
    g.gain.setValueAtTime(vol * 1.0, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
  } else if (biome === "crypt") {
    flt.type = "bandpass";
    flt.frequency.value = 2600 + Math.random() * 400; // icy crunch
    g.gain.setValueAtTime(vol * 0.8, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
  } else {
    flt.type = "lowpass";
    flt.frequency.value = 460 + Math.random() * 140; // soft earth / basalt step
    g.gain.setValueAtTime(vol * 0.95, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
  }

  src.connect(flt).connect(g).connect(ac.destination);
  src.start(t);
  src.stop(t + 0.065);
}

// ---------------- Per-Map Procedural Ambient Music + Cross-Fading Boss Track ----------------
const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const BIOME_SCORES: Record<BiomeId, { chords: number[][]; phrase: number[]; wave: OscillatorType; tempo: number }> = {
  glade: {
    chords: [[50, 57, 61, 66], [47, 54, 57, 62], [43, 50, 54, 59], [45, 52, 57, 62]],
    phrase: [78, 0, 74, 0, 73, 0, 69, 0, 71, 0, 0, 66, 69, 0, 74, 0],
    wave: "triangle",
    tempo: 1.25,
  },
  ember: {
    chords: [[45, 52, 57, 60], [43, 50, 55, 58], [41, 48, 53, 57], [40, 47, 52, 56]],
    phrase: [69, 0, 72, 0, 67, 0, 65, 0, 64, 0, 69, 0, 71, 0, 0, 0],
    wave: "sawtooth",
    tempo: 1.15,
  },
  crypt: {
    chords: [[48, 55, 59, 63], [44, 51, 55, 60], [46, 53, 58, 62], [43, 50, 55, 59]],
    phrase: [75, 0, 79, 0, 74, 0, 72, 0, 0, 75, 0, 70, 72, 0, 0, 0],
    wave: "sine",
    tempo: 1.32,
  },
  tokyo: {
    // Cyberpunk synth minor-9th progression (Cm9 -> Abmaj7 -> Fm9 -> G7)
    chords: [[48, 55, 58, 62], [44, 51, 55, 60], [41, 48, 51, 55], [43, 50, 53, 59]],
    phrase: [74, 72, 0, 75, 79, 0, 74, 0, 72, 70, 0, 67, 70, 0, 74, 0],
    wave: "sawtooth",
    tempo: 0.92,
  },
  paris: {
    // Expedition 33 / Belle Époque melancholic felt piano (Em9 -> Cmaj7 -> Am9 -> B7)
    chords: [[52, 59, 62, 66], [48, 55, 59, 64], [45, 52, 55, 59], [47, 54, 57, 63]],
    phrase: [79, 0, 78, 76, 71, 0, 74, 0, 76, 0, 72, 71, 69, 0, 71, 0],
    wave: "triangle",
    tempo: 1.18,
  },
  gotham: {
    // Arkham Noir brooding low minor (Dm -> Bbm -> Gm -> A7)
    chords: [[50, 57, 60, 65], [46, 53, 56, 61], [43, 50, 53, 58], [45, 52, 55, 61]],
    phrase: [65, 0, 69, 0, 64, 0, 0, 62, 61, 0, 64, 0, 65, 0, 0, 0],
    wave: "sine",
    tempo: 1.28,
  },
};

const BOSS_CHORDS: number[][] = [
  [38, 45, 50, 53], // Dm heavy
  [34, 41, 46, 50], // Bb
  [36, 43, 48, 51], // Cm
  [33, 40, 45, 49], // A7
];
const BOSS_LEAD: number[] = [74, 77, 76, 74, 72, 74, 69, 72, 70, 74, 72, 70, 69, 65, 69, 73];

let timerId: ReturnType<typeof setInterval> | null = null;
let stepIndex = 0;
let bossStepIndex = 0;
let nextEventTime = 0;
let districtTranspose = 0;
let lastThunderTime = 0;
let nextBossTime = 0;
let musicPlaying = false;
let musicBossMode = false;
let musicDucked = false;
let activeBiome: BiomeId = "glade";

function playVoice(
  ac: AudioContext,
  dest: AudioNode,
  midi: number,
  start: number,
  dur: number,
  vol: number,
  wave: OscillatorType,
  cutoff = 1550,
) {
  const hz = midiHz(midi);
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(cutoff, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(260, cutoff * 0.3), start + dur);

  const env = ac.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(vol, start + 0.04);
  env.gain.exponentialRampToValueAtTime(vol * 0.35, start + dur * 0.45);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  const osc1 = ac.createOscillator();
  osc1.type = "sine";
  osc1.frequency.setValueAtTime(hz, start);

  const osc2 = ac.createOscillator();
  osc2.type = wave;
  osc2.frequency.setValueAtTime(hz * 1.002, start);
  const g2 = ac.createGain();
  g2.gain.value = wave === "sawtooth" ? 0.16 : 0.26;

  osc1.connect(filter);
  osc2.connect(g2).connect(filter);
  filter.connect(env).connect(dest);

  osc1.start(start);
  osc2.start(start);
  osc1.stop(start + dur + 0.05);
  osc2.stop(start + dur + 0.05);
}

function playPadChord(ac: AudioContext, dest: AudioNode, notes: number[], start: number, dur: number, vol: number) {
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(600, start);
  const env = ac.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(vol, start + dur * 0.3);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  filter.connect(env).connect(dest);

  for (let i = 0; i < notes.length; i++) {
    const o = ac.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(midiHz(notes[i]), start);
    o.connect(filter);
    o.start(start);
    o.stop(start + dur + 0.08);
  }
}

function tickMusic() {
  if (!musicPlaying || audio.musicMuted || !ambientBus || !bossBus) return;
  const ac = getAudioContext();
  if (!ac) return;

  const score = BIOME_SCORES[activeBiome] ?? BIOME_SCORES.glade;
  if (nextEventTime < ac.currentTime) nextEventTime = ac.currentTime + 0.05;
  while (nextEventTime < ac.currentTime + 0.25) {
    const s = stepIndex++;
    const chord = score.chords[Math.floor(s / 4) % score.chords.length].map((n) => n + districtTranspose);
    if (s % 4 === 0) {
      playPadChord(ac, ambientBus, chord, nextEventTime, score.tempo * 4.2, 0.036);
      playVoice(ac, ambientBus, chord[0], nextEventTime + 0.04, score.tempo * 3.2, 0.048, score.wave, 1100);
    }
    const note = score.phrase[s % score.phrase.length];
    if (note > 0) {
      playVoice(ac, ambientBus, note + districtTranspose, nextEventTime, score.tempo * 2.4, 0.062, score.wave, 1650);
    }
    nextEventTime += score.tempo;
  }

  // Distinct driving Boss track scheduled on bossBus (smoothly cross-faded in/out)
  if (musicBossMode) {
    const bossBeat = 0.38;
    if (nextBossTime < ac.currentTime) nextBossTime = ac.currentTime + 0.04;
    while (nextBossTime < ac.currentTime + 0.22) {
      const bs = bossStepIndex++;
      const bc = BOSS_CHORDS[Math.floor(bs / 4) % BOSS_CHORDS.length];
      // Driving bass ostinato
      playVoice(ac, bossBus, bc[0], nextBossTime, bossBeat * 0.85, 0.075, "sawtooth", 720);
      if (bs % 2 === 0) {
        const lead = BOSS_LEAD[(bs >> 1) % BOSS_LEAD.length];
        playVoice(ac, bossBus, lead, nextBossTime, bossBeat * 1.6, 0.055, "sawtooth", 1850);
      }
      nextBossTime += bossBeat;
    }
  }
}

export function startMusic(biome: BiomeId = "glade") {
  if (typeof window === "undefined") return;
  const ac = getAudioContext();
  if (!ac) return;
  activeBiome = biome;
  musicPlaying = true;
  musicBossMode = false;
  musicDucked = false;
  stepIndex = 0;
  bossStepIndex = 0;
  nextEventTime = ac.currentTime + 0.08;
  nextBossTime = ac.currentTime + 0.08;
  syncMusicGain();
  if (!timerId) timerId = setInterval(tickMusic, 100);
}

export function setDistrictMusicLayer(layer: number) {
  districtTranspose = (Math.max(0, Math.min(5, Math.floor(layer))) - 2);
}

/** Procedural rolling thunder rumble for dynamic storm lightning strikes. */
export function playThunder() {
  if (audio.sfxMuted || typeof window === "undefined") return;
  const ac = getAudioContext();
  if (!ac) return;
  const now = ac.currentTime;
  if (now - lastThunderTime < 2.0) return;
  lastThunderTime = now;
  const dur = 1.6;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.5);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const lp = ac.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(210, now);
  lp.frequency.exponentialRampToValueAtTime(48, now + dur);
  const g = ac.createGain();
  const vol = Math.max(0.001, 0.28 * audio.sfxVolume);
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(vol, now + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(lp).connect(g).connect(ac.destination);
  src.start(now);
}

export function stopMusic() {
  musicPlaying = false;
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

export function setMusicState(bossActive: boolean, ducked: boolean) {
  const bossChanged = musicBossMode !== bossActive;
  musicBossMode = bossActive;
  if (bossChanged && ctx && ambientBus && bossBus) {
    const now = ctx.currentTime;
    // Smooth 0.7s cross-fade between per-map ambient track and driving boss track
    ambientBus.gain.setTargetAtTime(bossActive ? 0.08 : 1.0, now, 0.45);
    bossBus.gain.setTargetAtTime(bossActive ? 1.0 : 0.0001, now, 0.45);
    if (bossActive) nextBossTime = now + 0.06;
  }
  if (musicDucked !== ducked) {
    musicDucked = ducked;
    syncMusicGain();
  }
}

function syncMusicGain() {
  if (!ctx || !musicGain) return;
  const base = Math.max(0.0001, audio.musicVolume);
  const target = audio.musicMuted ? 0.0001 : musicDucked ? base * 0.34 : base;
  musicGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
}

export function setSfxMuted(m: boolean) {
  audio.sfxMuted = m;
}

export function setMusicMuted(m: boolean) {
  audio.musicMuted = m;
  syncMusicGain();
}

export function setMusicVolume(vol: number) {
  audio.musicVolume = Math.max(0, Math.min(1, vol));
  syncMusicGain();
}

export function setSfxVolume(vol: number) {
  audio.sfxVolume = Math.max(0, Math.min(1, vol));
}
