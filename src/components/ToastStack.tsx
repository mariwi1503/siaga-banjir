import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { playAlertSound, type SoundLevel } from '../lib/alertSound';
import { useAppStore } from '../store/useAppStore';

const SOUND_PRIORITY: Partial<Record<SoundLevel | 'info', number>> = {
  bahaya: 4,
  siaga: 3,
  waspada: 2,
  offline: 1,
};

export function ToastStack() {
  const toasts = useAppStore((s) => s.toasts);
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const [paused, setPaused] = useState(false);
  const seenToastIdsRef = useRef<Set<string> | null>(null);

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
