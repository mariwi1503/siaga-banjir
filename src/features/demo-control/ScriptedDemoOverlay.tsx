import { EyeOff, PlayCircle, Square } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { stopScriptedDemo } from '../../sim/scriptedDemo';
import { useAppStore } from '../../store/useAppStore';

function formatClock(sec: number): string {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function ScriptedDemoOverlay() {
  const scripted = useAppStore((s) => s.scriptedDemo);
  const setScriptedDemoState = useAppStore((s) => s.setScriptedDemoState);
  const togglePumpStatus = useAppStore((s) => s.togglePumpStatus);

  if (!scripted.active && !scripted.finished) return null;

  return (
    <>
      {scripted.showCaption && (
        <div className="no-print fixed bottom-5 left-5 z-40 max-w-md rounded-2xl border border-slate-700/65 bg-slate-950/85 p-3.5 text-slate-100 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
              <PlayCircle className="h-4 w-4" aria-hidden="true" />
              <span>
                Naskah Demo 5 Menit • {formatClock(scripted.elapsedSec)} / 05:00
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setScriptedDemoState({ showCaption: false })}
                title="Sembunyikan keterangan naskah"
                className="rounded p-1 text-slate-300 hover:bg-white/10"
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {scripted.active ? (
                <button
                  type="button"
                  onClick={stopScriptedDemo}
                  title="Hentikan naskah demo"
                  className="rounded p-1 text-red-300 hover:bg-white/10"
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setScriptedDemoState({ finished: false })}
                  className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                >
                  Tutup
                </button>
              )}
            </div>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-100">
            {scripted.caption}
          </p>
        </div>
      )}

      <ConfirmDialog
        open={scripted.pendingPumpConfirm}
        title="Nyalakan Pompa Kali Cabang (P-02)?"
        description="Kali Cabang Timur (DPK-05) berstatus Bahaya. Menyalakan Pompa P-02 (1,0 m³/detik) akan mempercepat penurunan muka air."
        confirmLabel="Ya, nyalakan P-02"
        cancelLabel="Tunda"
        defaultReason="Penanganan status Bahaya DPK-05 (Naskah Demo)"
        requireReason
        onConfirm={(reason) => {
          togglePumpStatus('P-02', 'menyala', 'operator', reason);
          setScriptedDemoState({ pendingPumpConfirm: false });
        }}
        onCancel={() => setScriptedDemoState({ pendingPumpConfirm: false })}
      />
    </>
  );
}
