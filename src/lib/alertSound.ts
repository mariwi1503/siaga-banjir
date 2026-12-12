import { useEffect, useState } from 'react';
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

/** Level peringatan yang berbunyi terus-menerus (alarm) hingga dihentikan atau maks. 30 detik */
const ALARM_LOOP_LEVELS = new Set<SoundLevel>(['waspada', 'siaga', 'bahaya']);
const ALARM_PRIORITY: Record<SoundLevel, number> = {
  bahaya: 4,
  siaga: 3,
  waspada: 2,
  offline: 1,
  normal: 0,
};

export const MAX_ALARM_DURATION_MS = 30 * 1000; // 30 detik

// Jeda antar pengulangan (ms) agar klip pendek seperti notif.mp3 (0.38s) berulang rapi seperti alarm
const CUSTOM_REPEAT_GAP_MS: Partial<Record<SoundLevel, number>> = {
  waspada: 1100,
  siaga: 200,
  bahaya: 150,
};

const SYNTH_REPEAT_MS: Partial<Record<SoundLevel, number>> = {
  waspada: 1400,
  siaga: 1400,
  bahaya: 1200,
};

export interface ActiveAlarmState {
  level: SoundLevel;
  startedAtMs: number;
  expiresAtMs: number;
}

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
  waspada: [
    { freq: 587.33, startOffsetSec: 0, durationSec: 0.16, gain: 0.5, type: 'triangle' },
    { freq: 880.0, startOffsetSec: 0.18, durationSec: 0.25, gain: 0.58, type: 'triangle' },
  ],
  siaga: [
    { freq: 659.25, harmonicFreq: 1318.5, startOffsetSec: 0, durationSec: 0.14, gain: 0.65, type: 'triangle' },
    { freq: 987.77, harmonicFreq: 1975.5, startOffsetSec: 0.15, durationSec: 0.18, gain: 0.72, type: 'sawtooth' },
    { freq: 659.25, harmonicFreq: 1318.5, startOffsetSec: 0.4, durationSec: 0.14, gain: 0.65, type: 'triangle' },
    { freq: 987.77, harmonicFreq: 1975.5, startOffsetSec: 0.55, durationSec: 0.24, gain: 0.78, type: 'sawtooth' },
  ],
  bahaya: [
    { freq: 980, endFreq: 720, harmonicFreq: 1470, startOffsetSec: 0, durationSec: 0.25, gain: 0.85, type: 'sawtooth' },
    { freq: 980, endFreq: 720, harmonicFreq: 1470, startOffsetSec: 0.28, durationSec: 0.25, gain: 0.85, type: 'sawtooth' },
    { freq: 1040, endFreq: 700, harmonicFreq: 1560, startOffsetSec: 0.56, durationSec: 0.34, gain: 0.9, type: 'sawtooth' },
  ],
  offline: [
    { freq: 520, endFreq: 300, startOffsetSec: 0, durationSec: 0.28, gain: 0.55, type: 'triangle' },
  ],
  normal: [
    { freq: 523.25, startOffsetSec: 0, durationSec: 0.14, gain: 0.35, type: 'triangle' },
    { freq: 659.25, startOffsetSec: 0.15, durationSec: 0.2, gain: 0.4, type: 'triangle' },
  ],
};

let sharedAudioCtx: AudioContext | null = null;
let masterCompressor: DynamicsCompressorNode | null = null;
let activeCustomAudio: HTMLAudioElement | null = null;
let activeEndedHandler: (() => void) | null = null;
let repeatTimerId: number | null = null;
let autoStopTimerId: number | null = null;
let synthLoopTimerId: number | null = null;
let currentAlarmState: ActiveAlarmState | null = null;
const alarmSubscribers = new Set<(state: ActiveAlarmState | null) => void>();

const cachedAudioByUrl = new Map<string, HTMLAudioElement>();
let lastAutoPlayMs = 0;
const AUTO_COOLDOWN_MS = 1200;

function notifyAlarmSubscribers(): void {
  for (const cb of alarmSubscribers) {
    cb(currentAlarmState);
  }
}

export function getActiveAlarmState(): ActiveAlarmState | null {
  return currentAlarmState;
}

export function subscribeAlarmState(
  cb: (state: ActiveAlarmState | null) => void,
): () => void {
  alarmSubscribers.add(cb);
  cb(currentAlarmState);
  return () => {
    alarmSubscribers.delete(cb);
  };
}

export function useActiveAlarm(): ActiveAlarmState | null {
  const [state, setState] = useState<ActiveAlarmState | null>(() => getActiveAlarmState());
  useEffect(() => subscribeAlarmState(setState), []);
  return state;
}

function clearLoopTimersAndAudio(): void {
  if (repeatTimerId !== null) {
    window.clearTimeout(repeatTimerId);
    repeatTimerId = null;
  }
  if (autoStopTimerId !== null) {
    window.clearTimeout(autoStopTimerId);
    autoStopTimerId = null;
  }
  if (synthLoopTimerId !== null) {
    window.clearInterval(synthLoopTimerId);
    synthLoopTimerId = null;
  }
  if (activeCustomAudio) {
    if (activeEndedHandler) {
      activeCustomAudio.removeEventListener('ended', activeEndedHandler);
      activeEndedHandler = null;
    }
    activeCustomAudio.loop = false;
    activeCustomAudio.pause();
    activeCustomAudio.currentTime = 0;
    activeCustomAudio = null;
  }
}

export function stopAlertSound(): void {
  clearLoopTimersAndAudio();
  if (currentAlarmState !== null) {
    currentAlarmState = null;
    notifyAlarmSubscribers();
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

function startSynthLoop(level: SoundLevel): void {
  playSynthLevel(level);
  const intervalMs = SYNTH_REPEAT_MS[level] ?? 1400;
  synthLoopTimerId = window.setInterval(() => {
    if (!currentAlarmState || Date.now() >= currentAlarmState.expiresAtMs) {
      stopAlertSound();
      return;
    }
    playSynthLevel(level);
  }, intervalMs);
}

export function playAlertSound(
  level: SoundLevel,
  options?: { force?: boolean },
): void {
  const nowMs = Date.now();
  const isLoopLevel = ALARM_LOOP_LEVELS.has(level);

  if (!options?.force && nowMs - lastAutoPlayMs < AUTO_COOLDOWN_MS) {
    // Tetap izinkan eskalasi langsung jika level baru lebih tinggi dari alarm yang sedang berbunyi
    if (
      !currentAlarmState ||
      ALARM_PRIORITY[level] <= ALARM_PRIORITY[currentAlarmState.level]
    ) {
      return;
    }
  }

  // Jika alarm sudah berbunyi pada level sama/lebih tinggi & bukan klik uji manual, pertahankan alarm aktif
  if (
    !options?.force &&
    isLoopLevel &&
    currentAlarmState &&
    ALARM_PRIORITY[level] <= ALARM_PRIORITY[currentAlarmState.level]
  ) {
    return;
  }

  if (!options?.force) {
    lastAutoPlayMs = nowMs;
  }

  clearLoopTimersAndAudio();

  if (isLoopLevel) {
    currentAlarmState = {
      level,
      startedAtMs: nowMs,
      expiresAtMs: nowMs + MAX_ALARM_DURATION_MS,
    };
    notifyAlarmSubscribers();
    autoStopTimerId = window.setTimeout(() => {
      stopAlertSound();
    }, MAX_ALARM_DURATION_MS);
  } else if (currentAlarmState !== null) {
    currentAlarmState = null;
    notifyAlarmSubscribers();
  }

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

    if (isLoopLevel) {
      const gapMs = CUSTOM_REPEAT_GAP_MS[level] ?? 200;
      audio.loop = false;
      const onEnded = () => {
        if (
          !currentAlarmState ||
          currentAlarmState.level !== level ||
          Date.now() >= currentAlarmState.expiresAtMs
        ) {
          stopAlertSound();
          return;
        }
        repeatTimerId = window.setTimeout(() => {
          if (
            !currentAlarmState ||
            currentAlarmState.level !== level ||
            Date.now() >= currentAlarmState.expiresAtMs ||
            activeCustomAudio !== audio
          ) {
            return;
          }
          audio.currentTime = 0;
          void audio.play().catch(() => {
            stopAlertSound();
          });
        }, gapMs);
      };
      activeEndedHandler = onEnded;
      audio.addEventListener('ended', onEnded);
    } else {
      audio.loop = false;
    }

    void audio.play().catch(() => {
      if (activeCustomAudio === audio) {
        if (activeEndedHandler) {
          audio.removeEventListener('ended', activeEndedHandler);
          activeEndedHandler = null;
        }
        activeCustomAudio = null;
      }
      if (isLoopLevel) {
        startSynthLoop(level);
      } else {
        playSynthLevel(level);
      }
    });
    return;
  }

  if (isLoopLevel) {
    startSynthLoop(level);
  } else {
    playSynthLevel(level);
  }
}
