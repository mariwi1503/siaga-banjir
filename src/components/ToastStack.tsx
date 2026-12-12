import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, Volume2, X } from 'lucide-react';
import {
  playAlertSound,
  stopAlertSound,
  type SoundLevel,
  useActiveAlarm,
} from '../lib/alertSound';
import { getBahayaSignature } from '../lib/status';
import { useAppStore } from '../store/useAppStore';

const SOUND_PRIORITY: Partial<Record<SoundLevel | 'info', number>> = {
  bahaya: 4,
  siaga: 3,
  waspada: 2,
  offline: 1,
};

const ALARM_TITLE: Record<SoundLevel, string> = {
  bahaya: 'Alarm Darurat (Bahaya)',
  siaga: 'Alarm Siaga',
  waspada: 'Alarm Waspada',
  offline: 'Peringatan Sensor Offline',
  normal: 'Kondisi Normal',
};

function formatRemainingSec(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function ToastStack() {
  const toasts = useAppStore((s) => s.toasts);
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const dismissedBahayaSig = useAppStore((s) => s.dismissedBahayaSig);
  const stopAllAlarms = useAppStore((s) => s.stopAllAlarms);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const [paused, setPaused] = useState(false);
  const seenToastIdsRef = useRef<Set<string> | null>(null);
  const activeAlarm = useActiveAlarm();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const bahayaSig = getBahayaSignature(
    stations,
    readingsByStation,
    simTimeMs,
    forecasts,
  );
  const hasUnacknowledgedBahaya =
    bahayaSig !== '' && bahayaSig !== dismissedBahayaSig;
  const showAlarmBanner = Boolean(activeAlarm || hasUnacknowledgedBahaya);
  const bannerLevel: SoundLevel = activeAlarm?.level ?? 'bahaya';

  useEffect(() => {
    if (!soundEnabled && activeAlarm) {
      stopAlertSound();
    }
  }, [soundEnabled, activeAlarm]);

  useEffect(() => {
    if (!activeAlarm) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeAlarm]);

  useEffect(() => {
    if (seenToastIdsRef.current === null) {
      seenToastIdsRef.current = new Set(toasts.map((t) => t.id));
      return;
    }

    const seen = seenToastIdsRef.current;
    let highestLevel: SoundLevel | null = null;
    let highestScore = 0;

    for (const t of toasts) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      const score = SOUND_PRIORITY[t.level] ?? 0;
      if (score > highestScore) {
        highestScore = score;
        highestLevel = t.level as SoundLevel;
      }
    }

    if (soundEnabled && highestLevel) {
      playAlertSound(highestLevel);
    }
  }, [toasts, soundEnabled]);

  useEffect(() => {
    if (toasts.length === 0 || paused) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      for (const t of useAppStore.getState().toasts) {
        if (now - t.createdAt > 7000) {
          useAppStore.getState().dismissToast(t.id);
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [toasts.length, paused]);

  return (
    <div
      role="region"
      aria-label="Notifikasi sistem"
      aria-live="polite"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="no-print pointer-events-none fixed right-4 top-16 z-40 flex w-[min(92vw,360px)] flex-col gap-2"
    >
      {showAlarmBanner && (
        <div
          role="alert"
          className={`pointer-events-auto flex items-center justify-between gap-2.5 rounded-xl border p-3 text-white shadow-2xl backdrop-blur-md ${
            bannerLevel === 'bahaya'
              ? 'border-rose-400 bg-rose-950/95'
              : bannerLevel === 'siaga'
                ? 'border-amber-400 bg-amber-950/95'
                : 'border-sky-400 bg-sky-950/95'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 animate-pulse items-center justify-center rounded-lg bg-white/15">
              <Volume2 className="h-4 w-4 text-white" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">
                {ALARM_TITLE[bannerLevel]}
              </p>
              <p className="text-[11px] text-white/85 tabular-nums">
                {activeAlarm
                  ? `Berbunyi otomatis maks. ${formatRemainingSec((activeAlarm.expiresAtMs - nowMs) / 1000)}`
                  : 'Efek darurat layar merah aktif'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={stopAllAlarms}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/30 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 shadow hover:bg-slate-100"
          >
            <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hentikan Alarm</span>
          </button>
        </div>
      )}
      {toasts.map((t) => {
        const borderCls =
          t.level === 'bahaya'
            ? 'border-l-4 border-l-rose-500 border-red-200 dark:border-rose-500/45'
            : t.level === 'siaga'
              ? 'border-l-4 border-l-amber-500 border-amber-200 dark:border-amber-500/40'
              : t.level === 'waspada'
                ? 'border-l-4 border-l-sky-500 border-sky-200 dark:border-sky-500/40'
                : t.level === 'normal'
                  ? 'border-l-4 border-l-emerald-500 border-emerald-200 dark:border-emerald-500/35'
                  : 'border-l-4 border-l-cyan-500 border-slate-200 dark:border-slate-700/80';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-white/95 p-3 text-slate-900 shadow-2xl backdrop-blur-md dark:bg-slate-950/90 dark:text-slate-100 ${borderCls}`}
          >
            <Bell className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-300" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold leading-snug">{t.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                {t.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label={`Tutup notifikasi ${t.title}`}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
