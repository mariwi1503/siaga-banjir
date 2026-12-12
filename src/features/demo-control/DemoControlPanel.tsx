import { useEffect, useState } from 'react';
import {
  CloudLightning,
  Gauge,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { KECAMATAN_LIST } from '../../data/seed/stations';
import { startScriptedDemo, stopScriptedDemo } from '../../sim/scriptedDemo';
import { useAppStore } from '../../store/useAppStore';

export function DemoControlPanel() {
  const open = useAppStore((s) => s.demoPanelOpen);
  const setOpen = useAppStore((s) => s.setDemoPanelOpen);
  const [hiddenDuringPresentation, setHiddenDuringPresentation] = useState(false);

  const stations = useAppStore((s) => s.stations);
  const pumps = useAppStore((s) => s.pumps);
  const forecasts = useAppStore((s) => s.forecasts);
  const simSpeed = useAppStore((s) => s.simSpeed);
  const setSimSpeed = useAppStore((s) => s.setSimSpeed);
  const scriptedActive = useAppStore((s) => s.scriptedDemo.active);

  const triggerRainEvent = useAppStore((s) => s.triggerRainEvent);
  const returnToNormal = useAppStore((s) => s.returnToNormal);
  const triggerBmkgWarning = useAppStore((s) => s.triggerBmkgWarning);
  const toggleStationOffline = useAppStore((s) => s.toggleStationOffline);
  const setPumpFault = useAppStore((s) => s.setPumpFault);
  const resetDemoData = useAppStore((s) => s.resetDemoData);

  const [rainTarget, setRainTarget] = useState('station:DPK-05');
  const [rainDuration, setRainDuration] = useState(120);
  const [bmkgKec, setBmkgKec] = useState('Pancoran Mas');
  const [offlineStationId, setOfflineStationId] = useState('DPK-06');
  const [faultPumpId, setFaultPumpId] = useState('P-01');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Shift+D toggles visibility of the Demo Control trigger & panel during presentations
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        setHiddenDuringPresentation((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (hiddenDuringPresentation) return null;

  const selectedStationObj = stations.find((s) => s.id === offlineStationId);
  const selectedPumpObj = pumps.find((p) => p.id === faultPumpId);
  const selectedBmkgObj = forecasts.find((f) => f.kecamatan === bmkgKec);

  const handleStartRain = () => {
    const [kind, val] = rainTarget.split(':');
    if (kind === 'station' && val) {
      triggerRainEvent('station', val, rainDuration, 6.6);
    } else if (kind === 'kecamatan' && val) {
      triggerRainEvent('kecamatan', val, rainDuration, 6.0);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Buka panel kontrol demo (pintasan Shift+D untuk sembunyikan)"
          className="no-print fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full border border-cyan-400/40 bg-slate-950/90 px-4 py-2.5 text-sm font-semibold text-cyan-100 shadow-2xl backdrop-blur-md transition hover:border-cyan-300/70 hover:bg-slate-900"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>Kontrol demo</span>
        </button>
      )}

      {open && (
        <aside
          aria-label="Panel kontrol demo"
          className="no-print fixed inset-y-0 right-0 z-50 flex w-[min(94vw,380px)] flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-surface"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold dark:text-white">Kontrol Demo Simulasi</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tekan Shift+D untuk menyembunyikan tombol saat presentasi
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup panel kontrol demo"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-4 text-sm">
            {/* Scripted 5-minute demo */}
            <section className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 dark:border-sky-800 dark:bg-sky-950/40">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-900 dark:text-sky-200">
                Naskah Demo Terskrip
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Urutan tetap 5 menit: normal → waspada BMKG → hujan DPK-05 &amp; DPK-10 → bahaya → pompa P-02 → petugas → surut &amp; rekap.
              </p>
              <div className="mt-3 flex gap-2">
                {!scriptedActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      void startScriptedDemo();
                      setOpen(false);
                    }}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-bold text-white hover:bg-brand-hover"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>Putar demo 5 menit</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopScriptedDemo}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700"
                  >
                    <Square className="h-4 w-4" aria-hidden="true" />
                    <span>Hentikan naskah demo</span>
                  </button>
                )}
              </div>
            </section>

            {/* Speed control */}
            <section>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kecepatan Simulasi</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { val: 0, label: 'Jeda' },
                    { val: 1, label: '1×' },
                    { val: 5, label: '5×' },
                    { val: 20, label: '20×' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setSimSpeed(item.val)}
                    className={`rounded-lg border px-2 py-2 text-xs font-bold transition ${
                      simSpeed === item.val
                        ? 'border-brand-line bg-brand text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </section>

            {/* Rain scenarios */}
            <section className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <CloudLightning className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Skenario Curah Hujan</span>
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Target titik / kecamatan
                  <select
                    value={rainTarget}
                    onChange={(e) => setRainTarget(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                  >
                    <optgroup label="Titik Pantau">
                      {stations.map((s) => (
                        <option key={s.id} value={`station:${s.id}`}>
                          {s.id} — {s.nama}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Kecamatan">
                      {KECAMATAN_LIST.map((k) => (
                        <option key={k} value={`kecamatan:${k}`}>
                          Kec. {k}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>

                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Durasi simulasi
                  <select
                    value={rainDuration}
                    onChange={(e) => setRainDuration(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                  >
                    <option value={60}>1 jam waktu simulasi</option>
                    <option value={120}>2 jam waktu simulasi</option>
                    <option value={180}>3 jam waktu simulasi</option>
                  </select>
                </label>

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleStartRain}
                    className="rounded-lg bg-brand px-3 py-2 text-xs font-bold text-white hover:bg-brand-hover"
                  >
                    Picu Hujan Lebat di Lokasi Terpilih
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerRainEvent('all', 'ALL', rainDuration, 5.4)}
                    className="rounded-lg border border-sky-400 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200"
                  >
                    Hujan Merata Se-Depok
                  </button>
                  <button
                    type="button"
                    onClick={returnToNormal}
                    className="rounded-lg border border-emerald-400 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200"
                  >
                    Kembali Normal
                  </button>
                </div>
              </div>
            </section>

            {/* Weather forecast BMKG mock */}
            <section className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Prakiraan Cuaca (Tiruan BMKG)
              </h3>
              <select
                aria-label="Pilih kecamatan prakiraan BMKG"
                value={bmkgKec}
                onChange={(e) => setBmkgKec(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
              >
                {KECAMATAN_LIST.map((k) => (
                  <option key={k} value={k}>
                    Kec. {k}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  triggerBmkgWarning(bmkgKec, !selectedBmkgObj?.peringatanDiniBmkg)
                }
                className="w-full rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
              >
                {selectedBmkgObj?.peringatanDiniBmkg
                  ? `Cabut Peringatan Dini (${bmkgKec})`
                  : `Kirim Peringatan Dini Cuaca (${bmkgKec})`}
              </button>
            </section>

            {/* Fault simulation */}
            <section className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simulasi Gangguan</span>
              </div>

              <div className="space-y-1.5">
                <div className="flex gap-2">
                  <select
                    aria-label="Pilih stasiun untuk simulasi offline"
                    value={offlineStationId}
                    onChange={(e) => setOfflineStationId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                  >
                    {stations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} ({s.offline ? 'Offline' : 'Online'})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      toggleStationOffline(
                        offlineStationId,
                        !selectedStationObj?.offline,
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {selectedStationObj?.offline ? 'Onlinekan' : 'Buat Offline'}
                  </button>
                </div>

                <div className="flex gap-2">
                  <select
                    aria-label="Pilih pompa untuk simulasi gangguan"
                    value={faultPumpId}
                    onChange={(e) => setFaultPumpId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                  >
                    {pumps.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id} — {p.nama}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setPumpFault(faultPumpId, selectedPumpObj?.status !== 'gangguan')
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {selectedPumpObj?.status === 'gangguan' ? 'Pulihkan' : 'Gangguan'}
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {/* Reset */}
            <section className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset Data Demo</span>
              </button>
            </section>
          </div>
        </aside>
      )}

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset seluruh data demo?"
        description="Semua tugas, laporan warga, foto, log perintah, dan pengaturan akan dikembalikan ke kondisi awal simulasi."
        confirmLabel="Ya, reset data"
        danger
        onConfirm={() => {
          setConfirmResetOpen(false);
          void resetDemoData();
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </>
  );
}
