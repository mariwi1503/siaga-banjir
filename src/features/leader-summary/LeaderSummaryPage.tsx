import { Printer } from 'lucide-react';
import { DepokMap } from '../../components/DepokMap';
import { SimulationBanner } from '../../components/SimulationBanner';
import { StatusBadge } from '../../components/StatusBadge';
import {
  computeStationStatus,
  getLatestValidReading,
  STATUS_ORDER,
} from '../../lib/status';
import { formatJakartaDateTime } from '../../lib/time';
import type { Status } from '../../store/types';
import { useAppStore } from '../../store/useAppStore';

export function LeaderSummaryPage() {
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const alerts = useAppStore((s) => s.alerts);
  const pumps = useAppStore((s) => s.pumps);
  const tasks = useAppStore((s) => s.tasks);
  const citizenReports = useAppStore((s) => s.citizenReports);

  const counts: Record<Status, number> = {
    bahaya: 0,
    siaga: 0,
    waspada: 0,
    offline: 0,
    normal: 0,
  };
  for (const st of stations) {
    const status = computeStationStatus(
      st,
      readingsByStation[st.id] ?? [],
      simTimeMs,
      forecasts,
    );
    counts[status] += 1;
  }

  const headlineParts: string[] = [];
  if (counts.bahaya > 0) headlineParts.push(`${counts.bahaya} titik bahaya`);
  if (counts.siaga > 0) headlineParts.push(`${counts.siaga} siaga`);
  if (counts.waspada > 0) headlineParts.push(`${counts.waspada} waspada`);
  if (counts.offline > 0) headlineParts.push(`${counts.offline} offline`);

  const headline =
    headlineParts.length > 0
      ? headlineParts.join(', ')
      : `Seluruh ${stations.length} titik dalam kondisi normal`;

  const activeAlerts = alerts
    .filter((a) => a.status !== 'selesai')
    .slice()
    .sort((a, b) => STATUS_ORDER[b.level] - STATUS_ORDER[a.level]);

  const activePumpsCount = pumps.filter((p) => p.status === 'menyala').length;
  const completedTasksCount = tasks.filter((t) => t.status === 'selesai').length;

  return (
    <div className="mx-auto max-w-[430px] space-y-4 pb-10 print:max-w-none">
      {/* Big City Headline */}
      <section className="rounded-2xl border border-slate-800 bg-slate-950 p-5 text-white shadow-md dark:border-cyan-500/25 dark:bg-gradient-to-br dark:from-cyan-950/50 dark:to-slate-950">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-sky-300">
            Status Kota Depok
          </span>
          <SimulationBanner compact />
        </div>
        <h1 className="mt-2 text-2xl font-bold tabular-nums leading-tight">{headline}</h1>
        <p className="mt-2 text-xs text-slate-300">
          Pembaruan data simulasi: {formatJakartaDateTime(simTimeMs)} WIB
        </p>
      </section>

      {/* Active Alerts List (no controls) */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Peringatan Aktif ({activeAlerts.length})
        </h2>
        {activeAlerts.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100">
            Tidak ada kejadian banjir atau peringatan aktif saat ini.
          </div>
        ) : (
          activeAlerts.map((a) => {
            const st = stations.find((s) => s.id === a.stationId);
            const latest = st
              ? getLatestValidReading(readingsByStation[st.id] ?? [])
              : undefined;
            return (
              <article
                key={a.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-500">
                      Kec. {st?.kecamatan ?? '-'}
                    </p>
                    <h3 className="text-base font-semibold dark:text-white">{st?.nama ?? a.stationId}</h3>
                  </div>
                  <StatusBadge status={a.level} />
                </div>
                <p className="mt-2 text-xl font-bold text-brand-fg">
                  {latest?.waterLevelCm ?? a.puncakCm ?? '--'} cm
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Status penanganan:{' '}
                  <strong>
                    {a.status === 'ditangani'
                      ? 'Petugas sudah ditugaskan'
                      : 'Dalam pemantauan ruang kendali'}
                  </strong>
                </p>
              </article>
            );
          })
        )}
      </section>

      {/* Compact Map */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
          Peta Ringkas Titik Pantau
        </h2>
        <DepokMap
          stations={stations}
          readingsByStation={readingsByStation}
          simTimeMs={simTimeMs}
          forecasts={forecasts}
          heightClass="h-52"
          zoom={11}
        />
      </section>

      {/* Today's KPI Summary */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Peringatan</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{alerts.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pompa Menyala</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {activePumpsCount} / {pumps.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tugas Selesai</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{completedTasksCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">Laporan Warga</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{citizenReports.length}</p>
        </div>
      </section>

      <button
        type="button"
        onClick={() => window.print()}
        className="no-print flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-hover"
      >
        <Printer className="h-4 w-4" aria-hidden="true" />
        <span>Unduh laporan harian</span>
      </button>
    </div>
  );
}
