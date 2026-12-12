import type { Status } from '../store/types';

export type SoundLevel = Extract<Status, 'waspada' | 'siaga' | 'bahaya' | 'offline' | 'normal'>;

/**
 * Jika Anda ingin memakai file suara sendiri (.mp3 / .wav / .ogg) dari internet:
 * 1. Taruh file di folder `public/sounds/` (misal: `public/sounds/bahaya.mp3`)
 * 2. Isi path-nya di bawah ini. Jika dikosongkan, sistem memakai suara synthesizer bawaan.
 */
export const CUSTOM_SOUND_FILES: Partial<Record<SoundLevel, string>> = {
  waspada: '/sounds/notif.mp3',
  siaga: '/sounds/siaga.mp3',
  bahaya: '/sounds/darurat.mp3',
};

interface ToneStep {
  freq: number;
  startOffsetSec: number;
  durationSec: number;
  gain: number;
  type?: OscillatorType;
  endFreq?: number;
  harmonicFreq?: number;
}

const SOUND_PROFILES: Record<SoundLevel, ToneStep[]> = {
  // Waspada: 2 nada jelas & hangat
  waspada: [
    { freq: 587.33, startOffsetSec: 0, durationSec: 0.16, gain: 0.5, type: 'triangle' },
    { freq: 880.0, startOffsetSec: 0.18, durationSec: 0.25, gain: 0.58, type: 'triangle' },
  ],
  // Siaga: 2 ketukan ganda nyaring & tegas
  siaga: [
    { freq: 659.25, harmonicFreq: 1318.5, startOffsetSec: 0, durationSec: 0.14, gain: 0.65, type: 'triangle' },
    { freq: 987.77, harmonicFreq: 1975.5, startOffsetSec: 0.15, durationSec: 0.18, gain: 0.72, type: 'sawtooth' },
    { freq: 659.25, harmonicFreq: 1318.5, startOffsetSec: 0.4, durationSec: 0.14, gain: 0.65, type: 'triangle' },
    { freq: 987.77, harmonicFreq: 1975.5, startOffsetSec: 0.55, durationSec: 0.24, gain: 0.78, type: 'sawtooth' },
  ],
  // Bahaya: sirene darurat lantang 3 siklus penuh dengan harmonik
  bahaya: [
    { freq: 980, endFreq: 720, harmonicFreq: 1470, startOffsetSec: 0, durationSec: 0.25, gain: 0.85, type: 'sawtooth' },
    { freq: 980, endFreq: 720, harmonicFreq: 1470, startOffsetSec: 0.28, durationSec: 0.25, gain: 0.85, type: 'sawtooth' },
    { freq: 1040, endFreq: 700, harmonicFreq: 1560, startOffsetSec: 0.56, durationSec: 0.34, gain: 0.9, type: 'sawtooth' },
  ],
  // Offline: nada turun jelas (gangguan koneksi sensor)
  offline: [
    { freq: 520, endFreq: 300, startOffsetSec: 0, durationSec: 0.28, gain: 0.55, type: 'triangle' },
  ],
  // Normal: nada resolusi lembut
  normal: [
    { freq: 523.25, startOffsetSec: 0, durationSec: 0.14, gain: 0.35, type: 'triangle' },
    { freq: 659.25, startOffsetSec: 0.15, durationSec: 0.2, gain: 0.4, type: 'triangle' },
  ],
};

let sharedAudioCtx: AudioContext | null = null;
let masterCompressor: DynamicsCompressorNode | null = null;
let activeCustomAudio: HTMLAudioElement | null = null;
const cachedAudioByUrl = new Map<string, HTMLAudioElement>();
let lastAutoPlayMs = 0;
const AUTO_COOLDOWN_MS = 1200;

export function stopAlertSound(): void {
  if (activeCustomAudio) {
    activeCustomAudio.pause();
    activeCustomAudio.currentTime = 0;
    activeCustomAudio = null;
  }
}

function getAudioGraph(): { ctx: AudioContext; output: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();

    // Limiter/compressor keeps alerts punchy and loud without distorting speakers
    masterCompressor = sharedAudioCtx.createDynamicsCompressor();
    masterCompressor.threshold.setValueAtTime(-12, sharedAudioCtx.currentTime);
    masterCompressor.knee.setValueAtTime(12, sharedAudioCtx.currentTime);
    masterCompressor.ratio.setValueAtTime(8, sharedAudioCtx.currentTime);
    masterCompressor.attack.setValueAtTime(0.003, sharedAudioCtx.currentTime);
    masterCompressor.release.setValueAtTime(0.15, sharedAudioCtx.currentTime);
    masterCompressor.connect(sharedAudioCtx.destination);
  }
  return {
    ctx: sharedAudioCtx,
    output: masterCompressor ?? sharedAudioCtx.destination,
  };
}

/**
 * Unlocks the Web Audio API context on the user's first interaction so
 * background simulation alerts can play immediately without browser blocking.
 */
export function unlockAlertAudio(): void {
  const graph = getAudioGraph();
  if (graph && graph.ctx.state === 'suspended') {
    void graph.ctx.resume().catch(() => {});
  }
}

function scheduleToneSequence(
  ctx: AudioContext,
  output: AudioNode,
  level: SoundLevel,
): void {
  const steps = SOUND_PROFILES[level];
  const baseTime = ctx.currentTime + 0.01;

  for (const step of steps) {
    const gainNode = ctx.createGain();
    const start = baseTime + step.startOffsetSec;
    const end = start + step.durationSec;

    gainNode.gain.setValueAtTime(0.0001, start);
    gainNode.gain.linearRampToValueAtTime(step.gain, start + 0.012);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, end);
    gainNode.connect(output);

    const osc = ctx.createOscillator();
    osc.type = step.type ?? 'triangle';
    osc.frequency.setValueAtTime(step.freq, start);
    if (step.endFreq !== undefined) {
      osc.frequency.linearRampToValueAtTime(step.endFreq, end);
    }
    osc.connect(gainNode);
    osc.start(start);
    osc.stop(end + 0.02);

    if (step.harmonicFreq) {
      const harmOsc = ctx.createOscillator();
      const harmGain = ctx.createGain();
      harmOsc.type = 'sine';
      harmOsc.frequency.setValueAtTime(step.harmonicFreq, start);
      if (step.endFreq !== undefined) {
        harmOsc.frequency.linearRampToValueAtTime(step.endFreq * 1.5, end);
      }
      harmGain.gain.setValueAtTime(0.35, start);
      harmOsc.connect(harmGain);
      harmGain.connect(gainNode);
      harmOsc.start(start);
      harmOsc.stop(end + 0.02);
    }
  }
}

function playSynthLevel(level: SoundLevel): void {
  const graph = getAudioGraph();
  if (!graph) return;
  const { ctx, output } = graph;

  if (ctx.state === 'suspended') {
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === 'running') {
          scheduleToneSequence(ctx, output, level);
        }
      })
      .catch(() => {});
    return;
  }

  scheduleToneSequence(ctx, output, level);
}

export function playAlertSound(
  level: SoundLevel,
  options?: { force?: boolean },
): void {
  const nowMs = Date.now();
  if (!options?.force && nowMs - lastAutoPlayMs < AUTO_COOLDOWN_MS) {
    return;
  }
  if (!options?.force) {
    lastAutoPlayMs = nowMs;
  }

  stopAlertSound();

  const customUrl = CUSTOM_SOUND_FILES[level];
  if (customUrl && typeof Audio !== 'undefined') {
    let audio = cachedAudioByUrl.get(customUrl);
    if (!audio) {
      audio = new Audio(customUrl);
      audio.preload = 'auto';
      cachedAudioByUrl.set(customUrl, audio);
    }
    audio.currentTime = 0;
    audio.volume = 1.0;
    activeCustomAudio = audio;
    void audio.play().catch(() => {
      if (activeCustomAudio === audio) {
        activeCustomAudio = null;
      }
      playSynthLevel(level);
    });
    return;
  }

  playSynthLevel(level);
}
