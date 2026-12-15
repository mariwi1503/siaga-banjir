import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Camera,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Download,
  LineChart,
  Save,
  Table2,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { CctvFeed } from '../../components/CctvFeed';
import { StatusBadge } from '../../components/StatusBadge';
import { type ChartRange, WaterLevelChart } from '../../components/WaterLevelChart';
import { computeStationStatus, getLatestValidReading } from '../../lib/status';
import { preloadPanorama } from '../../lib/panoramaPreload';
import {
  formatJakartaDate,
  formatJakartaDateTime,
  formatJakartaTime,
  formatNumberId,
  toJakartaIso,
} from '../../lib/time';
import type { StationInspectionLog, StationInspectionType } from '../../store/types';
import { useAppStore } from '../../store/useAppStore';

const INSPECTION_TYPE_LABEL: Record<StationInspectionType, string> = {
  inspeksi_kondisi: 'Inspeksi Kondisi Fisik',
  pembersihan_sensor: 'Pembersihan Sensor & Saringan',
  kalibrasi_papan_duga: 'Kalibrasi Papan Duga',
  perawatan_aki_panel: 'Perawatan Aki & Panel Surya',
};

const CONDITION_BADGE: Record<StationInspectionLog['kondisi'], string> = {
  baik: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200',
  perlu_perhatian:
    'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200',
  rusak: 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-200',
};

const CONDITION_LABEL: Record<StationInspectionLog['kondisi'], string> = {
  baik: 'Baik',
  perlu_perhatian: 'Perlu Perhatian',
  rusak: 'Rusak',
};

export function StationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const hourlyByStation = useAppStore((s) => s.hourlyByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const alerts = useAppStore((s) => s.alerts);
  const calibrationLogs = useAppStore((s) => s.calibrationLogs);
  const stationInspections = useAppStore((s) => s.stationInspections);
  const officers = useAppStore((s) => s.officers);
  const updateStationThresholds = useAppStore((s) => s.updateStationThresholds);
  const recordStationInspection = useAppStore((s) => s.recordStationInspection);
  const activeRole = useAppStore((s) => s.activeRole);

  const station = stations.find((s) => s.id === id) ?? stations[0];
  const readings = useMemo(
    () => readingsByStation[station.id] ?? [],
    [readingsByStation, station.id],
  );
  const hourly = useMemo(
    () => hourlyByStation[station.id] ?? [],
    [hourlyByStation, station.id],
  );
  const status = computeStationStatus(station, readings, simTimeMs, forecasts);
  const latestValid = getLatestValidReading(readings);

  const [range, setRange] = useState<ChartRange>('24j');
  const [viewMode, setViewMode] = useState<'grafik' | 'tabel'>('grafik');
  const [onlyAnomalies, setOnlyAnomalies] = useState(false);
  const [tablePage, setTablePage] = useState(1);
  const PAGE_SIZE = 10;

  const telemetryRows = useMemo(() => {
    if (range === '24j') {
      const reversed = readings.slice().reverse();
      return onlyAnomalies
        ? reversed.filter(
            (r) =>
              r.waterLevelCm === null ||
              r.waterLevelCm >= station.ambangSiagaCm ||
              r.rainfallMm > 0,
          )
        : reversed;
    }
    const maxHours = range === '7h' ? 168 : 720;
    const reversed = hourly.slice(-maxHours).reverse();
    return onlyAnomalies
      ? reversed.filter(
          (h) => h.maxWaterLevelCm >= station.ambangSiagaCm || h.totalRainfallMm > 0,
        )
      : reversed;
  }, [range, readings, hourly, onlyAnomalies, station.ambangSiagaCm]);

  const totalPages = Math.max(1, Math.ceil(telemetryRows.length / PAGE_SIZE));
  const safePage = Math.min(tablePage, totalPages);
  const pageStartIdx = (safePage - 1) * PAGE_SIZE;
  const visibleTelemetry = telemetryRows.slice(
    pageStartIdx,
    pageStartIdx + PAGE_SIZE,
  );
  const [thresholdDraft, setThresholdDraft] = useState<{
    stationId: string;
    siaga: number;
    bahaya: number;
  } | null>(null);

  const siagaInput =
    thresholdDraft?.stationId === station.id
      ? thresholdDraft.siaga
      : station.ambangSiagaCm;
  const bahayaInput =
    thresholdDraft?.stationId === station.id
      ? thresholdDraft.bahaya
      : station.ambangBahayaCm;

  const stationAlerts = alerts.filter((a) => a.stationId === station.id);
  const stationCalibrations = calibrationLogs.filter((c) => c.stationId === station.id);
  const thisStationInspections = stationInspections.filter(
    (ins) => ins.stationId === station.id,
  );

  const defaultNextSched = toJakartaIso(simTimeMs + 30 * 24 * 3600000).slice(
    0,
    10,
  );
  const [inspJenis, setInspJenis] =
    useState<StationInspectionType>('inspeksi_kondisi');
  const [inspKondisi, setInspKondisi] =
    useState<StationInspectionLog['kondisi']>('baik');
  const [inspPetugas, setInspPetugas] = useState(
    officers[0]?.nama ?? 'Petugas A',
  );
  const [inspNextDate, setInspNextDate] = useState(defaultNextSched);
  const [inspNote, setInspNote] = useState('');

  const handleRecordInspection = (e: React.FormEvent) => {
    e.preventDefault();
    recordStationInspection({
      stationId: station.id,
      jenis: inspJenis,
      kondisi: inspKondisi,
      petugas: inspPetugas,
      catatan:
        inspNote.trim() ||
        `${INSPECTION_TYPE_LABEL[inspJenis]} selesai dilaksanakan.`,
      jadwalBerikutnya: inspNextDate || defaultNextSched,
    });
    setInspNote('');
  };

  const handleSaveThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    updateStationThresholds(station.id, siagaInput, bahayaInput);
  };

  const handleExportCsv = () => {
    const header = 'waktu_wib,tinggi_air_cm,curah_hujan_mm,aki_v,sinyal_dbm\n';
    const body =
      range === '24j'
        ? readings
            .map(
              (r) =>
                `${r.t},${r.waterLevelCm ?? ''},${r.rainfallMm},${r.batteryV},${r.signalDbm}`,
            )
            .join('\n')
        : hourly
            .map((h) => `${h.hourIso},${h.maxWaterLevelCm},${h.totalRainfallMm},,`)
            .join('\n');

    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${station.id.toLowerCase()}-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/titik"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali</span>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight dark:text-white">
                {station.id} — {station.nama}
              </h1>
              <StatusBadge status={status} />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kecamatan {station.kecamatan} • Jenis {station.jenis.replace('_', ' ')} • Dasar{' '}
              {station.tinggiDasarCm} cm
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Unduh CSV</span>
          </button>
        </div>
      </div>

      {/* Chart + CCTV & Tur Virtual */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none lg:col-span-8 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold dark:text-white">
                Tinggi Air Terkini:{' '}
                <span className="text-2xl font-bold tabular-nums text-brand-fg">
                  {latestValid?.waterLevelCm ?? '--'} cm
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Data valid terakhir:{' '}
                {latestValid ? formatJakartaDateTime(latestValid.t) : '-'} WIB
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Toggle Grafik | Tabel */}
              <div
                role="tablist"
                aria-label="Mode tampilan data pembacaan"
                className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-800"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'grafik'}
                  onClick={() => setViewMode('grafik')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold ${
                    viewMode === 'grafik'
                      ? 'bg-slate-900 text-white dark:bg-cyan-500/20 dark:text-cyan-200 dark:ring-1 dark:ring-inset dark:ring-cyan-400/40'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <LineChart className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Grafik</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'tabel'}
                  onClick={() => {
                    setViewMode('tabel');
                    setTablePage(1);
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold ${
                    viewMode === 'tabel'
                      ? 'bg-slate-900 text-white dark:bg-cyan-500/20 dark:text-cyan-200 dark:ring-1 dark:ring-inset dark:ring-cyan-400/40'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tabel</span>
                </button>
              </div>

              {/* Rentang waktu */}
              <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-800">
                {(
                  [
                    { val: '24j', label: '24 Jam' },
                    { val: '7h', label: '7 Hari' },
                    { val: '30h', label: '30 Hari' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => {
                      setRange(opt.val);
                      setTablePage(1);
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold ${
                      range === opt.val
                        ? 'bg-brand text-white'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {viewMode === 'grafik' ? (
            <div className="min-h-[280px] flex-1">
              <WaterLevelChart
                station={station}
                readings={readings}
                hourly={hourly}
                range={range}
                height="100%"
              />
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-between space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  {range === '24j'
                    ? 'Rincian pembacaan sensor setiap 5 menit (terbaru di atas).'
                    : 'Ringkasan agregat telemetri per jam (terbaru di atas).'}
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={onlyAnomalies}
                    onChange={(e) => {
                      setOnlyAnomalies(e.target.checked);
                      setTablePage(1);
                    }}
                    className="h-3.5 w-3.5"
                  />
                  <span>Hanya hujan / lewat ambang / data hilang</span>
                </label>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <caption className="visually-hidden">
                    Tabel rincian pembacaan sensor {station.nama}
                  </caption>
                  <thead className="border-b border-slate-200 bg-slate-50 uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                    {range === '24j' ? (
                      <tr>
                        <th scope="col" className="px-3 py-2">
                          Waktu (WIB)
                        </th>
                        <th scope="col" className="px-3 py-2 text-right">
                          Tinggi Air
                        </th>
                        <th scope="col" className="px-3 py-2 text-right">
                          Hujan (5 mnt)
                        </th>
                        <th scope="col" className="px-3 py-2 text-right">
                          Aki
                        </th>
                        <th scope="col" className="px-3 py-2 text-right">
                          Sinyal
                        </th>
                        <th scope="col" className="px-3 py-2">
                          Keterangan
                        </th>
                      </tr>
                    ) : (
                      <tr>
                        <th scope="col" className="px-3 py-2">
                          Jam (WIB)
                        </th>
                        <th scope="col" className="px-3 py-2 text-right">
                          Rata-rata Air
                        </th>
                        <th scope="col" className="px-3 py-2 text-right">
                          Puncak Air
                        </th>
                        <th scope="col" className="px-3 py-2 text-right">
                          Total Hujan
                        </th>
                        <th scope="col" className="px-3 py-2">
                          Keterangan
                        </th>
                      </tr>
                    )}
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {visibleTelemetry.length === 0 ? (
                      <tr>
                        <td
                          colSpan={range === '24j' ? 6 : 5}
                          className="px-3 py-6 text-center text-slate-500 dark:text-slate-400"
                        >
                          Tidak ada catatan yang memenuhi filter pada rentang ini.
                        </td>
                      </tr>
                    ) : range === '24j' ? (
                      (visibleTelemetry as typeof readings).map((r, idx) => {
                        const isNull = r.waterLevelCm === null;
                        const isDanger =
                          r.waterLevelCm !== null &&
                          r.waterLevelCm >= station.ambangBahayaCm;
                        const isAlert =
                          r.waterLevelCm !== null &&
                          r.waterLevelCm >= station.ambangSiagaCm;
                        const note = isNull
                          ? 'Data hilang (null)'
                          : isDanger
                            ? 'Melampaui Bahaya'
                            : isAlert
                              ? 'Melampaui Siaga'
                              : r.rainfallMm > 0
                                ? 'Hujan tercatat'
                                : 'Normal';

                        return (
                          <tr
                            key={`${r.t}-${idx}`}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                          >
                            <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                              {formatJakartaDateTime(r.t)}
                            </td>
                            <td className="px-3 py-2 text-right font-bold tabular-nums">
                              {r.waterLevelCm !== null ? `${r.waterLevelCm} cm` : '--'}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {formatNumberId(r.rainfallMm, 1)} mm
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {r.batteryV} V
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {r.signalDbm} dBm
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  isNull
                                    ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                    : isDanger
                                      ? 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-200'
                                      : isAlert
                                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200'
                                        : r.rainfallMm > 0
                                          ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200'
                                          : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {note}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      (visibleTelemetry as typeof hourly).map((h, idx) => {
                        const isDanger = h.maxWaterLevelCm >= station.ambangBahayaCm;
                        const isAlert = h.maxWaterLevelCm >= station.ambangSiagaCm;
                        const note = isDanger
                          ? 'Melampaui Bahaya'
                          : isAlert
                            ? 'Melampaui Siaga'
                            : h.totalRainfallMm > 0
                              ? 'Hujan tercatat'
                              : 'Normal';

                        return (
                          <tr
                            key={`${h.hourIso}-${idx}`}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                          >
                            <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                              {formatJakartaDateTime(h.hourIso)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {h.avgWaterLevelCm} cm
                            </td>
                            <td className="px-3 py-2 text-right font-bold tabular-nums">
                              {h.maxWaterLevelCm} cm
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {formatNumberId(h.totalRainfallMm, 1)} mm
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  isDanger
                                    ? 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-200'
                                    : isAlert
                                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200'
                                      : h.totalRainfallMm > 0
                                        ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/70 dark:text-sky-200'
                                        : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {note}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  {telemetryRows.length === 0
                    ? '0 catatan'
                    : `Menampilkan ${pageStartIdx + 1}–${Math.min(
                        pageStartIdx + PAGE_SIZE,
                        telemetryRows.length,
                      )} dari ${telemetryRows.length} catatan`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                    aria-label="Halaman sebelumnya"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </button>
                  <span className="px-2 font-bold tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setTablePage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Halaman berikutnya"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* CCTV & Tur Virtual 360° */}
        <section
          aria-label="Pemantauan visual CCTV dan tur virtual"
          className="flex flex-col justify-between space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none lg:col-span-4 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              CCTV Simulasi
            </h2>
            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-black dark:border-slate-800">
              {station.cctvUrl ? (
                <CctvFeed
                  src={station.cctvUrl}
                  alt={`Pantauan CCTV simulasi ${station.nama}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
                  <Camera className="h-6 w-6" aria-hidden="true" />
                  <span className="mt-1 text-xs">
                    Titik ini tidak dilengkapi kamera CCTV
                  </span>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent px-2.5 py-1.5 text-[11px] font-semibold text-white">
                <span>CCTV simulasi • {station.id}</span>
                <span className="tabular-nums">
                  {formatJakartaTime(simTimeMs)} WIB
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
            <Link
              to={station.panoramaUrl ? `/tur/${station.id}` : '/tur'}
              onMouseEnter={() => preloadPanorama(station.panoramaUrl)}
              onFocus={() => preloadPanorama(station.panoramaUrl)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-xs font-bold text-white transition hover:bg-brand-hover"
            >
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {station.panoramaUrl
                  ? 'Buka Tur Virtual 360°'
                  : 'Lihat Tur Virtual 360°'}
              </span>
            </Link>
          </div>
        </section>
      </div>

      {/* Threshold Form & Device Info */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-base font-semibold dark:text-white">Ubah Ambang Siaga &amp; Bahaya</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Mengubah nilai ambang langsung memengaruhi perhitungan status titik ini secara seketika.
          </p>
          <form onSubmit={handleSaveThresholds} className="mt-4 grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold">
              Ambang Siaga (cm)
              <input
                type="number"
                min={station.tinggiDasarCm + 5}
                value={siagaInput}
                onChange={(e) =>
                  setThresholdDraft({
                    stationId: station.id,
                    siaga: Number(e.target.value),
                    bahaya: bahayaInput,
                  })
                }
                disabled={activeRole !== 'operator'}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              />
            </label>
            <label className="block text-xs font-semibold">
              Ambang Bahaya (cm)
              <input
                type="number"
                min={siagaInput + 10}
                value={bahayaInput}
                onChange={(e) =>
                  setThresholdDraft({
                    stationId: station.id,
                    siaga: siagaInput,
                    bahaya: Number(e.target.value),
                  })
                }
                disabled={activeRole !== 'operator'}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              />
            </label>
            <div className="col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={activeRole !== 'operator'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-hover disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simpan Ambang Batas</span>
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-base font-semibold dark:text-white">Informasi Perangkat &amp; Kalibrasi</h2>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900/50">
              <dt className="text-slate-500">Sensor Terpasang</dt>
              <dd className="mt-0.5 font-bold">
                {[
                  station.punyaAwlr && 'AWLR',
                  station.punyaArr && 'ARR',
                  station.punyaCctv && 'CCTV',
                ]
                  .filter(Boolean)
                  .join(', ')}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900/50">
              <dt className="text-slate-500">Tegangan Aki &amp; Sinyal</dt>
              <dd className="mt-0.5 font-bold">
                {latestValid?.batteryV ?? '--'} V • {latestValid?.signalDbm ?? '--'} dBm
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900/50">
              <dt className="text-slate-500">Koordinat</dt>
              <dd className="mt-0.5 font-bold">
                {station.lat}, {station.lng}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900/50">
              <dt className="text-slate-500">Terhubung Hilir Ke</dt>
              <dd className="mt-0.5 font-bold">{station.hilirKe ?? '– (Muara utama)'}</dd>
            </div>
          </dl>

          {stationCalibrations.length > 0 && (
            <div className="mt-3 border-t border-slate-200 pt-2.5 dark:border-slate-800">
              <p className="text-xs font-bold">Riwayat Kalibrasi Lapangan</p>
              <ul className="mt-1 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {stationCalibrations.slice(0, 3).map((c) => (
                  <li key={c.id}>
                    {formatJakartaDateTime(c.t)}: Manual {c.nilaiManualCm} cm (Sensor{' '}
                    {c.nilaiSensorCm ?? '--'} cm) — {c.catatan}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Jadwal & Histori Inspeksi / Perawatan Titik */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none lg:col-span-5 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <CalendarClock className="h-4 w-4 text-brand-fg" aria-hidden="true" />
              <span>Jadwal &amp; Catat Inspeksi</span>
            </h2>
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900/50">
              <dt className="text-slate-500">Inspeksi Terakhir</dt>
              <dd className="mt-0.5 font-bold">
                {station.inspeksiTerakhir
                  ? formatJakartaDate(station.inspeksiTerakhir)
                  : '-'}
              </dd>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-900/50">
              <dt className="text-slate-500">Jadwal Berikutnya</dt>
              <dd className="mt-0.5 font-bold text-brand-fg">
                {station.inspeksiBerikutnya
                  ? formatJakartaDate(station.inspeksiBerikutnya)
                  : '-'}
              </dd>
            </div>
          </dl>

          <form onSubmit={handleRecordInspection} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block text-xs font-semibold">
                Jenis Tindakan
                <select
                  value={inspJenis}
                  onChange={(e) =>
                    setInspJenis(e.target.value as StationInspectionType)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                >
                  {(
                    Object.keys(INSPECTION_TYPE_LABEL) as StationInspectionType[]
                  ).map((k) => (
                    <option key={k} value={k}>
                      {INSPECTION_TYPE_LABEL[k]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold">
                Hasil Kondisi
                <select
                  value={inspKondisi}
                  onChange={(e) =>
                    setInspKondisi(
                      e.target.value as StationInspectionLog['kondisi'],
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                >
                  <option value="baik">Baik</option>
                  <option value="perlu_perhatian">Perlu Perhatian</option>
                  <option value="rusak">Rusak / Perlu Perbaikan</option>
                </select>
              </label>

              <label className="block text-xs font-semibold">
                Pelaksana
                <select
                  value={inspPetugas}
                  onChange={(e) => setInspPetugas(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                >
                  {officers.map((o) => (
                    <option key={o.id} value={o.nama}>
                      {o.nama} ({o.wilayah})
                    </option>
                  ))}
                  <option value="Operator PUPR">Operator PUPR</option>
                </select>
              </label>

              <label className="block text-xs font-semibold">
                Jadwal Berikutnya
                <input
                  type="date"
                  value={inspNextDate}
                  onChange={(e) => setInspNextDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                />
              </label>
            </div>

            <label className="block text-xs font-semibold">
              Catatan Pemeriksaan
              <input
                type="text"
                value={inspNote}
                onChange={(e) => setInspNote(e.target.value)}
                placeholder="Contoh: Saringan dibersihkan, sensor AWLR terbaca akurat"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
              />
            </label>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-hover"
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              <span>Simpan Catatan &amp; Perbarui Jadwal</span>
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="mb-3 text-base font-semibold dark:text-white">
            Histori Inspeksi &amp; Perawatan ({thisStationInspections.length})
          </h2>
          {thisStationInspections.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Belum ada catatan inspeksi untuk titik ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <caption className="visually-hidden">
                  Histori inspeksi dan perawatan titik pantau
                </caption>
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th scope="col" className="pb-2 pr-3">
                      Waktu
                    </th>
                    <th scope="col" className="pb-2 pr-3">
                      Tindakan
                    </th>
                    <th scope="col" className="pb-2 pr-3">
                      Kondisi
                    </th>
                    <th scope="col" className="pb-2 pr-3">
                      Pelaksana
                    </th>
                    <th scope="col" className="pb-2">
                      Catatan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {thisStationInspections.map((ins) => (
                    <tr key={ins.id}>
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {formatJakartaDateTime(ins.t)} WIB
                      </td>
                      <td className="py-2 pr-3 font-semibold">
                        {INSPECTION_TYPE_LABEL[ins.jenis]}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            CONDITION_BADGE[ins.kondisi]
                          }`}
                        >
                          {CONDITION_LABEL[ins.kondisi]}
                        </span>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">{ins.petugas}</td>
                      <td className="py-2 text-slate-600 dark:text-slate-300">
                        {ins.catatan}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Alert History for this station */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <h2 className="mb-3 text-base font-semibold dark:text-white">Riwayat Peringatan Titik Ini</h2>
        {stationAlerts.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Belum ada catatan peringatan untuk titik ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th scope="col" className="pb-2">
                    Level
                  </th>
                  <th scope="col" className="pb-2">
                    Sumber
                  </th>
                  <th scope="col" className="pb-2">
                    Mulai
                  </th>
                  <th scope="col" className="pb-2">
                    Selesai
                  </th>
                  <th scope="col" className="pb-2 text-right">
                    Puncak
                  </th>
                  <th scope="col" className="pb-2">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {stationAlerts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2">
                      <StatusBadge status={a.level} size="sm" />
                    </td>
                    <td className="py-2 capitalize">{a.sumber}</td>
                    <td className="py-2">{formatJakartaDateTime(a.mulai)} WIB</td>
                    <td className="py-2">
                      {a.selesai ? `${formatJakartaDateTime(a.selesai)} WIB` : 'Berlangsung'}
                    </td>
                    <td className="py-2 text-right font-bold">
                      {a.puncakCm ? `${a.puncakCm} cm` : '-'}
                    </td>
                    <td className="py-2 capitalize">{a.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
