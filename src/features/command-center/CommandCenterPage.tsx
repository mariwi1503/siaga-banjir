import { useCallback, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BatteryCharging,
  Camera,
  Compass,
  ExternalLink,
  Maximize2,
  Minus,
  Power,
  Signal,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AssignOfficerDialog } from '../../components/AssignOfficerDialog';
import { CctvFeed } from '../../components/CctvFeed';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DepokMap } from '../../components/DepokMap';
import { StatusBadge } from '../../components/StatusBadge';
import { WaterLevelChart } from '../../components/WaterLevelChart';
import { KECAMATAN_LIST } from '../../data/seed/stations';
import { WEATHER_LABEL } from '../../data/seed/weather';
import { preloadPanorama } from '../../lib/panoramaPreload';
import {
  computeStationStatus,
  computeWaterTrend,
  getLatestReading,
  getLatestValidReading,
  STATUS_LABEL,
  STATUS_ORDER,
  sumRainfallMinutes,
} from '../../lib/status';
import {
  diffMinutes,
  formatDurationMinutes,
  formatJakartaDateTime,
  formatJakartaTime,
  formatNumberId,
} from '../../lib/time';
import type { Gate, Pump, Status } from '../../store/types';
import { useAppStore } from '../../store/useAppStore';
import { ControlRoomOverlay } from './ControlRoomOverlay';
import { MAP_MODE_OPTIONS, type MapLayerMode } from './mapModes';

export function CommandCenterPage() {
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const hourlyByStation = useAppStore((s) => s.hourlyByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const alerts = useAppStore((s) => s.alerts);
  const pumps = useAppStore((s) => s.pumps);
  const gates = useAppStore((s) => s.gates);
  const drainageAssets = useAppStore((s) => s.drainageAssets);
  const citizenReports = useAppStore((s) => s.citizenReports);
  const officers = useAppStore((s) => s.officers);
  const tasks = useAppStore((s) => s.tasks);
  const rainEvents = useAppStore((s) => s.rainEvents);
  const activeRole = useAppStore((s) => s.activeRole);
  const selectedStationId = useAppStore((s) => s.selectedStationId);
  const setSelectedStationId = useAppStore((s) => s.setSelectedStationId);
  const togglePumpStatus = useAppStore((s) => s.togglePumpStatus);
  const setGatePosition = useAppStore((s) => s.setGatePosition);

  const [mapMode, setMapMode] = useState<MapLayerMode>('titik');
  const activeMapOption =
    MAP_MODE_OPTIONS.find((m) => m.id === mapMode) ?? MAP_MODE_OPTIONS[0];
  const layers = activeMapOption.layers;

  const [assignTarget, setAssignTarget] = useState<{
    stationId: string;
    alertId?: string;
    title?: string;
  } | null>(null);

  const [pumpConfirm, setPumpConfirm] = useState<Pump | null>(null);
  const [gateDrafts, setGateDrafts] = useState<Record<string, number>>({});
  const [gateConfirm, setGateConfirm] = useState<{
    gate: Gate;
    nextPct: number;
  } | null>(null);

  // Mode layar penuh ruang kendali (peta penuh + panel melayang)
  const [fullscreen, setFullscreen] = useState(false);
  const exitFullscreen = useCallback(() => setFullscreen(false), []);

  const enterFullscreen = () => {
    setFullscreen(true);
    // Layar penuh browser (dipicu langsung dari klik pengguna)
    document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  const stationStatuses = useMemo(() => {
    const map: Record<string, Status> = {};
    for (const st of stations) {
      map[st.id] = computeStationStatus(
        st,
        readingsByStation[st.id] ?? [],
        simTimeMs,
        forecasts,
      );
    }
    return map;
  }, [stations, readingsByStation, simTimeMs, forecasts]);

  const statusCounts = useMemo(() => {
    const counts: Record<Status, number> = {
      bahaya: 0,
      siaga: 0,
      waspada: 0,
      offline: 0,
      normal: 0,
    };
    for (const st of stations) {
      counts[stationStatuses[st.id]] += 1;
    }
    return counts;
  }, [stations, stationStatuses]);

  const activeAlertsSorted = useMemo(() => {
    return alerts
      .filter((a) => a.status !== 'selesai')
      .slice()
      .sort((a, b) => STATUS_ORDER[b.level] - STATUS_ORDER[a.level]);
  }, [alerts]);

  const selectedStation =
    stations.find((s) => s.id === selectedStationId) ?? stations[0];
  const selectedReadings = readingsByStation[selectedStation.id] ?? [];
  const selectedHourly = hourlyByStation[selectedStation.id] ?? [];
  const selectedLatestValid = getLatestValidReading(selectedReadings);
  const selectedLatestAny = getLatestReading(selectedReadings);
  const selectedStatus = stationStatuses[selectedStation.id];
  const selectedTrend = computeWaterTrend(selectedReadings);

  // Kecamatan rainfall summary 1h / 3h / 24h
  const rainByKecamatan = useMemo(() => {
    return KECAMATAN_LIST.map((kec) => {
      const kecStations = stations.filter((s) => s.kecamatan === kec);
      let r1 = 0;
      let r3 = 0;
      let r24 = 0;
      for (const st of kecStations) {
        const list = readingsByStation[st.id] ?? [];
        r1 = Math.max(r1, sumRainfallMinutes(list, simTimeMs, 60));
        r3 = Math.max(r3, sumRainfallMinutes(list, simTimeMs, 180));
        r24 = Math.max(r24, sumRainfallMinutes(list, simTimeMs, 1440));
      }
      const fc = forecasts.find((f) => f.kecamatan === kec);
      return {
        kecamatan: kec,
        h1: r1,
        h3: r3,
        h24: r24,
        prakiraan: fc?.prakiraan3Jam ?? 'berawan',
        bmkgWarning: fc?.peringatanDiniBmkg ?? false,
      };
    });
  }, [stations, readingsByStation, simTimeMs, forecasts]);

  const ongoingTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'selesai').slice(0, 6),
    [tasks],
  );

  const canControlDevices = activeRole === 'operator';

  return (
    <div className="space-y-4">
      {/* Summary Bar */}
      <section
        aria-label="Ringkasan status kota"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
      >
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <h1 className="mr-2 text-base font-bold sm:text-lg">
            Pusat Kendali Kota Depok
          </h1>
          {(
            ['bahaya', 'siaga', 'waspada', 'normal', 'offline'] as Status[]
          ).map((st) => (
            <div
              key={st}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <StatusBadge status={st} size="sm" />
              <span className="text-base font-bold tabular-nums">
                {statusCounts[st]}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={enterFullscreen}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand dark:bg-brand dark:hover:bg-brand-hover"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Layar penuh ruang kendali</span>
        </button>
      </section>

      {/* Baris 1: 3 Kolom Utama (Peringatan Aktif | Peta | Detail Titik Terpilih + CCTV) */}
      <div className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-[265px_minmax(0,1fr)_395px] 2xl:grid-cols-[290px_minmax(0,1fr)_450px]">
        {/* Left Column: Active Alerts */}
        <section
          aria-label="Peringatan aktif"
          className="flex flex-col rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Peringatan Aktif ({activeAlertsSorted.length})
            </h2>
            <Link
              to="/kejadian"
              className="text-xs font-semibold text-brand-fg hover:underline dark:text-sky-300"
            >
              Semua kejadian
            </Link>
          </div>

          {activeAlertsSorted.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
              <StatusBadge status="normal" />
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Tidak ada peringatan aktif. Seluruh titik terpantau dalam batas aman.
              </p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5 xl:max-h-[600px]">
              {activeAlertsSorted.map((alert) => {
                const st = stations.find((s) => s.id === alert.stationId);
                if (!st) return null;
                const stReadings = readingsByStation[st.id] ?? [];
                const latest = getLatestValidReading(stReadings);
                const trend = computeWaterTrend(stReadings);
                const levelCm = latest?.waterLevelCm ?? alert.puncakCm ?? 0;
                const durMin = diffMinutes(alert.mulai, simTimeMs);
                const cardRing =
                  alert.level === 'bahaya'
                    ? 'border-red-400 bg-red-50/70 dark:border-red-800 dark:bg-red-950/35'
                    : alert.level === 'siaga'
                      ? 'border-amber-400 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/35'
                      : 'border-sky-300 bg-sky-50/70 dark:border-sky-800 dark:bg-sky-950/35';

                return (
                  <article
                    key={alert.id}
                    className={`rounded-xl border p-3 transition ${cardRing}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedStationId(st.id)}
                        className="text-left hover:underline"
                      >
                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          {st.id} • {st.kecamatan}
                        </p>
                        <h3 className="text-sm font-bold leading-snug">{st.nama}</h3>
                      </button>
                      <StatusBadge status={alert.level} size="sm" />
                    </div>

                    <div className="mt-2 flex items-baseline justify-between">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-bold tabular-nums">
                          {levelCm}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">cm</span>
                        <span className="ml-1 inline-flex items-center text-xs font-semibold">
                          {trend === 'naik' ? (
                            <span className="inline-flex items-center text-red-700 dark:text-red-300">
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                              Naik
                            </span>
                          ) : trend === 'turun' ? (
                            <span className="inline-flex items-center text-emerald-700 dark:text-emerald-300">
                              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                              Turun
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-slate-500">
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                              Stabil
                            </span>
                          )}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Durasi: {formatDurationMinutes(durMin)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between border-t border-black/10 pt-2 text-xs dark:border-white/10">
                      <span className="font-semibold capitalize text-slate-700 dark:text-slate-300">
                        Penanganan:{' '}
                        {alert.status === 'ditangani' ? 'Petugas ditugaskan' : 'Belum ditangani'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setAssignTarget({
                            stationId: st.id,
                            alertId: alert.id,
                            title: `Penanganan ${STATUS_LABEL[alert.level]} di ${st.nama}`,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-brand dark:bg-brand dark:hover:bg-brand-hover"
                      >
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tugaskan</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Center Column: Interactive Map & Single-Layer Switcher */}
        <section
          aria-label="Peta pemantauan Depok"
          className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {activeMapOption.heading}
            </h2>
            <div
              role="radiogroup"
              aria-label="Pilih tampilan lapisan peta"
              className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900"
            >
              {MAP_MODE_OPTIONS.map((opt) => {
                const active = opt.id === mapMode;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setMapMode(opt.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-brand text-white shadow-sm'
                        : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative min-h-[440px] flex-1">
            <DepokMap
              stations={stations}
              readingsByStation={readingsByStation}
              simTimeMs={simTimeMs}
              forecasts={forecasts}
              pumps={pumps}
              gates={gates}
              drainageAssets={drainageAssets}
              citizenReports={citizenReports}
              officers={officers}
              tasks={tasks}
              rainEvents={rainEvents}
              selectedStationId={selectedStation.id}
              onSelectStation={setSelectedStationId}
              layers={layers}
              heightClass="h-[440px] xl:h-full"
            />
            {mapMode === 'hujan' && rainEvents.length === 0 && (
              <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg border border-slate-300 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-md dark:border-slate-800 dark:bg-surface/95 dark:text-slate-200">
                Belum ada hujan aktif saat ini (picu hujan lewat Kontrol demo).
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Detail Titik Terpilih + CCTV 16:9 Proporsional */}
        <section
          aria-label="Detail titik terpilih"
          className="flex min-w-0 flex-col justify-between space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5 dark:border-slate-800">
              <label
                htmlFor="pilih-titik-detail"
                className="shrink-0 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
                Titik Pantau:
              </label>
              <select
                id="pilih-titik-detail"
                value={selectedStation.id}
                onChange={(e) => setSelectedStationId(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-brand-line focus:outline-none focus:ring-2 focus:ring-brand-line/25 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                {stations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.id} — {st.nama} ({STATUS_LABEL[stationStatuses[st.id]]})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-brand-fg">
                  {selectedStation.id} • {selectedStation.kecamatan}
                </p>
                <h2 className="truncate text-base font-bold leading-snug">
                  {selectedStation.nama}
                </h2>
              </div>
              <StatusBadge status={selectedStatus} />
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/50">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tinggi Air
                </p>
                <p className="text-2xl font-bold tabular-nums">
                  {selectedLatestValid?.waterLevelCm ?? '--'}{' '}
                  <span className="text-xs font-semibold">cm</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tren &amp; Hujan 1j
                </p>
                <p className="text-xs font-bold capitalize">
                  {selectedTrend} •{' '}
                  {formatNumberId(
                    sumRainfallMinutes(selectedReadings, simTimeMs, 60),
                    1,
                  )}{' '}
                  mm
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Aki &amp; Sinyal
                </p>
                <p className="flex items-center gap-1 text-xs font-semibold">
                  <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  {selectedLatestAny?.batteryV ?? '--'}V
                  <Signal className="ml-0.5 h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                  {selectedLatestAny?.signalDbm ?? '--'}
                </p>
              </div>
            </div>

            {selectedStatus === 'offline' && (
              <p className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Sensor offline — data valid terakhir pada{' '}
                {selectedLatestValid ? formatJakartaDateTime(selectedLatestValid.t) : '-'} WIB
              </p>
            )}

            <div>
              <p className="mb-1 text-xs font-bold text-slate-600 dark:text-slate-300">
                Grafik 24 Jam (Tinggi Air &amp; Curah Hujan)
              </p>
              <WaterLevelChart
                station={selectedStation}
                readings={selectedReadings}
                hourly={selectedHourly}
                range="24j"
                height={180}
              />
            </div>

            {/* Video CCTV Proporsional 16:9 Tanpa Terpotong */}
            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-black dark:border-slate-800">
              {selectedStation.cctvUrl ? (
                <CctvFeed
                  src={selectedStation.cctvUrl}
                  alt={`Pantauan CCTV simulasi ${selectedStation.nama}`}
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
                <span>CCTV simulasi • {selectedStation.id}</span>
                <span className="tabular-nums">
                  {formatJakartaTime(simTimeMs)} WIB
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                setAssignTarget({
                  stationId: selectedStation.id,
                  title: `Pemeriksaan lapangan ${selectedStation.nama}`,
                })
              }
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-brand px-2 py-2 text-xs font-bold text-white hover:bg-brand-hover"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tugaskan</span>
            </button>
            <Link
              to={
                selectedStation.panoramaUrl
                  ? `/tur/${selectedStation.id}`
                  : '/tur'
              }
              onMouseEnter={() => preloadPanorama(selectedStation.panoramaUrl)}
              onFocus={() => preloadPanorama(selectedStation.panoramaUrl)}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tur virtual</span>
            </Link>
            <Link
              to={`/titik/${selectedStation.id}`}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buka detail</span>
            </Link>
          </div>
        </section>
      </div>

      {/* Bottom Panel: Pumps & Gates + Rainfall by Kecamatan + Ongoing Tasks */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Pumps and Gates */}
        <section
          aria-label="Kendali cepat pompa dan pintu air"
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Pompa &amp; Pintu Air
            </h2>
            {canControlDevices && (
              <Link
                to="/perangkat"
                className="text-xs font-semibold text-brand-fg hover:underline dark:text-sky-300"
              >
                Kelola perangkat
              </Link>
            )}
          </div>
          <div className="space-y-2.5">
            {pumps.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 dark:border-slate-800"
              >
                <div>
                  <p className="text-xs font-bold">
                    {p.id} • {p.nama}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {p.stationId} • {p.kapasitasM3s} m³/s • Mode{' '}
                    <strong className="capitalize">{p.mode}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      p.status === 'menyala'
                        ? 'bg-sky-100 text-sky-900 dark:bg-sky-900/60 dark:text-sky-200'
                        : p.status === 'gangguan'
                          ? 'bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-200'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {p.status === 'menyala'
                      ? 'Menyala'
                      : p.status === 'gangguan'
                        ? 'Gangguan'
                        : 'Mati'}
                  </span>
                  {canControlDevices && (
                    <button
                      type="button"
                      disabled={p.status === 'gangguan'}
                      onClick={() => setPumpConfirm(p)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-white disabled:opacity-40 ${
                        p.status === 'menyala'
                          ? 'bg-slate-700 hover:bg-slate-800'
                          : 'bg-brand hover:bg-brand-hover'
                      }`}
                    >
                      {p.status === 'gangguan' ? (
                        <Wrench className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Power className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{p.status === 'menyala' ? 'Matikan' : 'Nyalakan'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}

            {gates.map((g) => {
              const draft = gateDrafts[g.id] ?? g.posisiPersen;
              return (
                <div
                  key={g.id}
                  className="rounded-lg border border-slate-200 p-2.5 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">
                      {g.id} • {g.nama}
                    </span>
                    <span className="font-bold text-brand-fg">
                      Bukaan {g.posisiPersen}% ({g.mode})
                    </span>
                  </div>
                  {canControlDevices && (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={10}
                        aria-label={`Atur bukaan ${g.nama}`}
                        value={draft}
                        onChange={(e) =>
                          setGateDrafts((prev) => ({
                            ...prev,
                            [g.id]: Number(e.target.value),
                          }))
                        }
                        className="flex-1"
                      />
                      <button
                        type="button"
                        disabled={draft === g.posisiPersen}
                        onClick={() => setGateConfirm({ gate: g, nextPct: draft })}
                        className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white disabled:opacity-40 dark:bg-brand"
                      >
                        Set {draft}%
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Rainfall Accumulation by Kecamatan */}
        <section
          aria-label="Akumulasi hujan per kecamatan"
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
        >
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Akumulasi Hujan per Kecamatan (mm)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <caption className="visually-hidden">
                Akumulasi curah hujan 1 jam, 3 jam, dan 24 jam per kecamatan
              </caption>
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th scope="col" className="pb-2 font-semibold">
                    Kecamatan
                  </th>
                  <th scope="col" className="pb-2 text-right font-semibold">
                    1j
                  </th>
                  <th scope="col" className="pb-2 text-right font-semibold">
                    3j
                  </th>
                  <th scope="col" className="pb-2 text-right font-semibold">
                    24j
                  </th>
                  <th scope="col" className="pb-2 text-right font-semibold">
                    Prakiraan 3j
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rainByKecamatan.map((row) => (
                  <tr key={row.kecamatan}>
                    <td className="py-1.5 font-semibold">{row.kecamatan}</td>
                    <td className="py-1.5 text-right tabular-nums">
                      {formatNumberId(row.h1, 1)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {formatNumberId(row.h3, 1)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {formatNumberId(row.h24, 1)}
                    </td>
                    <td className="py-1.5 text-right">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          row.bmkgWarning || row.prakiraan === 'hujan_lebat'
                            ? 'bg-sky-100 text-sky-900 dark:bg-sky-900/60 dark:text-sky-200'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {WEATHER_LABEL[row.prakiraan]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Ongoing Field Tasks */}
        <section
          aria-label="Tugas petugas berjalan"
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Tugas Petugas Berjalan ({ongoingTasks.length})
            </h2>
            <Link
              to="/kejadian"
              className="text-xs font-semibold text-brand-fg hover:underline dark:text-sky-300"
            >
              Lihat semua
            </Link>
          </div>
          {ongoingTasks.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Tidak ada tugas lapangan yang sedang berjalan.
            </p>
          ) : (
            <ul className="space-y-2">
              {ongoingTasks.map((t) => {
                const officer = officers.find((o) => o.id === t.petugasId);
                return (
                  <li
                    key={t.id}
                    className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-brand-fg">
                        {officer?.nama ?? t.petugasId}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold">{t.judul}</p>
                    {t.catatan && (
                      <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                        Catatan: {t.catatan}
                      </p>
                    )}
                    {t.fotoIds.length > 0 && (
                      <p className="mt-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {t.fotoIds.length} foto lapangan terlampir
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Fullscreen Control Room Mode: peta penuh + panel melayang */}
      {fullscreen && (
        <ControlRoomOverlay
          stationStatuses={stationStatuses}
          statusCounts={statusCounts}
          activeAlerts={activeAlertsSorted}
          rainByKecamatan={rainByKecamatan}
          ongoingTasks={ongoingTasks}
          canControlDevices={canControlDevices}
          onAssign={setAssignTarget}
          onPumpRequest={setPumpConfirm}
          onGateRequest={(gate, nextPct) => setGateConfirm({ gate, nextPct })}
          onExit={exitFullscreen}
        />
      )}

      {/* Dialogs */}
      <AssignOfficerDialog
        open={Boolean(assignTarget)}
        stationId={assignTarget?.stationId}
        alertId={assignTarget?.alertId}
        defaultTitle={assignTarget?.title}
        onClose={() => setAssignTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(pumpConfirm)}
        title={
          pumpConfirm?.status === 'menyala'
            ? `Matikan ${pumpConfirm.nama}?`
            : `Nyalakan ${pumpConfirm?.nama ?? 'pompa'}?`
        }
        description={
          pumpConfirm?.status === 'menyala'
            ? 'Pompa akan dimatikan dan laju pengurangan air kembali ke aliran alami.'
            : `Pompa berkapasitas ${pumpConfirm?.kapasitasM3s ?? 0} m³/detik akan dijalankan untuk menurunkan tinggi muka air.`
        }
        confirmLabel={
          pumpConfirm?.status === 'menyala' ? 'Ya, matikan pompa' : 'Ya, nyalakan pompa'
        }
        requireReason
        onConfirm={(reason) => {
          if (pumpConfirm) {
            togglePumpStatus(
              pumpConfirm.id,
              pumpConfirm.status === 'menyala' ? 'mati' : 'menyala',
              activeRole,
              reason,
            );
          }
          setPumpConfirm(null);
        }}
        onCancel={() => setPumpConfirm(null)}
      />

      <ConfirmDialog
        open={Boolean(gateConfirm)}
        title={`Ubah bukaan ${gateConfirm?.gate.nama ?? 'pintu air'} ke ${
          gateConfirm?.nextPct ?? 0
        }%?`}
        description="Perubahan posisi pintu air memengaruhi kecepatan pembuangan air pada stasiun terkait dan dicatat di log perintah."
        confirmLabel="Ya, terapkan bukaan"
        requireReason
        onConfirm={(reason) => {
          if (gateConfirm) {
            setGatePosition(
              gateConfirm.gate.id,
              gateConfirm.nextPct,
              activeRole,
              reason,
            );
          }
          setGateConfirm(null);
        }}
        onCancel={() => setGateConfirm(null)}
      />
    </div>
  );
}
