import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KECAMATAN_LIST } from '../../data/seed/stations';
import { diffMinutes, formatDurationMinutes, formatJakartaDate, formatNumberId } from '../../lib/time';
import { useAppStore } from '../../store/useAppStore';

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(2,6,23,0.95)',
  borderColor: '#334155',
  color: '#f1f5f9',
  borderRadius: '0.5rem',
  fontSize: '12px',
};

export function AnalyticsPage() {
  const stations = useAppStore((s) => s.stations);
  const alerts = useAppStore((s) => s.alerts);
  const tasks = useAppStore((s) => s.tasks);
  const pumps = useAppStore((s) => s.pumps);
  const citizenReports = useAppStore((s) => s.citizenReports);
  const hourlyByStation = useAppStore((s) => s.hourlyByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);

  // 1. Alert count per station
  const alertsPerStation = useMemo(() => {
    const data = stations.map((st) => ({
      kode: st.id,
      nama: st.nama,
      jumlah: alerts.filter((a) => a.stationId === st.id).length,
    }));
    const top = data.slice().sort((a, b) => b.jumlah - a.jumlah)[0];
    return { data, top };
  }, [stations, alerts]);

  // 2. Average duration of bahaya alerts & average task response time (dikirim -> di_lokasi)
  const kpiStats = useMemo(() => {
    const bahayaAlerts = alerts.filter((a) => a.level === 'bahaya');
    const avgBahayaMin =
      bahayaAlerts.length > 0
        ? Math.round(
            bahayaAlerts.reduce(
              (acc, a) => acc + diffMinutes(a.mulai, a.selesai ?? simTimeMs),
              0,
            ) / bahayaAlerts.length,
          )
        : 0;

    const responseDurations: number[] = [];
    for (const t of tasks) {
      const sent = t.riwayat.find((r) => r.status === 'dikirim')?.t;
      const arrived = t.riwayat.find((r) => r.status === 'di_lokasi')?.t;
      if (sent && arrived) {
        responseDurations.push(diffMinutes(sent, arrived));
      }
    }
    const avgResponseMin =
      responseDurations.length > 0
        ? Math.round(
            responseDurations.reduce((a, b) => a + b, 0) / responseDurations.length,
          )
        : 0;

    return { avgBahayaMin, avgResponseMin, bahayaCount: bahayaAlerts.length };
  }, [alerts, tasks, simTimeMs]);

  // 3. Pump operating hours
  const pumpHoursData = useMemo(() => {
    const data = pumps.map((p) => ({
      nama: p.id,
      label: p.nama,
      jam: p.jamOperasi,
    }));
    const top = data.slice().sort((a, b) => b.jam - a.jam)[0];
    return { data, top };
  }, [pumps]);

  // 4. Citizen reports per kecamatan
  const reportsPerKecamatan = useMemo(() => {
    const data = KECAMATAN_LIST.map((k) => ({
      kecamatan: k,
      jumlah: citizenReports.filter(
        (r) => (r.kecamatan ?? '').toLowerCase() === k.toLowerCase(),
      ).length,
    }));
    const top = data.slice().sort((a, b) => b.jumlah - a.jumlah)[0];
    return { data, top };
  }, [citizenReports]);

  // 5. 30-day daily rainfall (averaged across Depok stations)
  const dailyRainfall30d = useMemo(() => {
    const dayMap = new Map<string, { sum: number; count: number; dateLabel: string }>();
    for (const st of stations) {
      const list = hourlyByStation[st.id] ?? [];
      for (const h of list) {
        const dayKey = h.hourIso.slice(0, 10);
        const entry = dayMap.get(dayKey) ?? {
          sum: 0,
          count: 0,
          dateLabel: formatJakartaDate(h.hourIso).slice(0, 6),
        };
        entry.sum += h.totalRainfallMm;
        entry.count += 1;
        dayMap.set(dayKey, entry);
      }
    }
    const sorted = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-30)
      .map(([, v]) => ({
        tanggal: v.dateLabel,
        curahMm: Number(((v.sum / Math.max(1, v.count)) * 24).toFixed(1)),
      }));
    const peak = sorted.slice().sort((a, b) => b.curahMm - a.curahMm)[0];
    return { data: sorted, peak };
  }, [stations, hourlyByStation]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight dark:text-white">Analitik &amp; Evaluasi Kejadian</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Statistik historis 30 hari dari data simulasi yang tersimpan di peramban.
        </p>
      </div>

      {/* Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Rata-rata Durasi Status Bahaya
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
            {kpiStats.bahayaCount > 0
              ? formatDurationMinutes(kpiStats.avgBahayaMin)
              : '0 menit'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dari {kpiStats.bahayaCount} kejadian level bahaya tercatat
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Waktu Respons Tugas Petugas
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-brand-fg">
            {kpiStats.avgResponseMin > 0
              ? formatDurationMinutes(kpiStats.avgResponseMin)
              : '< 1 menit'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Rata-rata dari tugas dikirim hingga petugas tiba di lokasi
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Total Jam Operasi Pompa
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {formatNumberId(
              pumps.reduce((acc, p) => acc + p.jamOperasi, 0),
              1,
            )}{' '}
            jam
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Akumulasi seluruh 3 stasiun pompa pengendali
          </p>
        </div>
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 1. Alerts per station */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {alertsPerStation.top && alertsPerStation.top.jumlah > 0
              ? `${alertsPerStation.top.kode} (${alertsPerStation.top.nama}) mencatat peringatan terbanyak (${alertsPerStation.top.jumlah} kali)`
              : 'Belum ada lonjakan peringatan antar titik pantau'}
          </h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={alertsPerStation.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="kode" tick={{ fontSize: 11, fill: 'currentColor' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor' }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(148,163,184,0.12)' }} />
                <Bar dataKey="jumlah" name="Peringatan" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 2. Pump operating hours */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {pumpHoursData.top
              ? `${pumpHoursData.top.label} (${pumpHoursData.top.nama}) beroperasi paling lama (${formatNumberId(pumpHoursData.top.jam, 1)} jam)`
              : 'Jam operasi seluruh unit pompa'}
          </h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pumpHoursData.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'currentColor' }} />
                <YAxis tick={{ fontSize: 11, fill: 'currentColor' }} unit=" j" />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(148,163,184,0.12)' }} />
                <Bar dataKey="jam" name="Jam Operasi" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 3. Citizen reports per kecamatan */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {reportsPerKecamatan.top && reportsPerKecamatan.top.jumlah > 0
              ? `Kecamatan ${reportsPerKecamatan.top.kecamatan} menerima laporan warga terbanyak (${reportsPerKecamatan.top.jumlah} laporan)`
              : 'Sebaran laporan warga per kecamatan masih merata'}
          </h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reportsPerKecamatan.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="kecamatan" tick={{ fontSize: 10, fill: 'currentColor' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor' }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(148,163,184,0.12)' }} />
                <Bar dataKey="jumlah" name="Laporan" fill="#d97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 4. 30-day daily rainfall */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {dailyRainfall30d.peak
              ? `Curah hujan harian tertinggi 30 hari terakhir terjadi pada ${dailyRainfall30d.peak.tanggal} (${dailyRainfall30d.peak.curahMm} mm)`
              : 'Tren curah hujan harian 30 hari terakhir'}
          </h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyRainfall30d.data}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis
                  dataKey="tanggal"
                  tick={{ fontSize: 10, fill: 'currentColor' }}
                  minTickGap={16}
                />
                <YAxis tick={{ fontSize: 11, fill: 'currentColor' }} unit=" mm" />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(148,163,184,0.12)' }} />
                <Bar dataKey="curahMm" name="Hujan Harian (mm)" fill="#0284c7" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
