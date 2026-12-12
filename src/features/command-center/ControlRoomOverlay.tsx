import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BatteryCharging,
  Camera,
  CloudRain,
  Compass,
  ExternalLink,
  EyeOff,
  LayoutPanelTop,
  Minimize2,
  Minus,
  PanelBottomOpen,
  Power,
  RefreshCw,
  RotateCcw,
  Signal,
  UserPlus,
  Waves,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CctvFeed } from '../../components/CctvFeed';
import { DepokMap } from '../../components/DepokMap';
import {
  FloatingPanel,
  type PanelPosition,
  type PanelSize,
} from '../../components/FloatingPanel';
import { SimulationBanner } from '../../components/SimulationBanner';
import { StatusBadge } from '../../components/StatusBadge';
import { WaterLevelChart } from '../../components/WaterLevelChart';
import { WEATHER_LABEL } from '../../data/seed/weather';
import {
  computeWaterTrend,
  getLatestReading,
  getLatestValidReading,
  STATUS_COLOR_HEX,
  STATUS_LABEL,
  sumRainfallMinutes,
} from '../../lib/status';
import {
  diffMinutes,
  formatDurationMinutes,
  formatJakartaDateTime,
  formatJakartaTime,
  formatNumberId,
} from '../../lib/time';
import type {
  Alert,
  Gate,
  Pump,
  Status,
  Task,
  WeatherCondition,
} from '../../store/types';
import { useAppStore } from '../../store/useAppStore';
import { CONTROL_ROOM_MAP_MODES, type ControlRoomMapMode } from './mapModes';

export interface KecamatanRainRow {
  kecamatan: string;
  h1: number;
  h3: number;
  h24: number;
  prakiraan: WeatherCondition;
  bmkgWarning: boolean;
}

export interface AssignRequest {
  stationId: string;
  alertId?: string;
  title?: string;
}

interface ControlRoomOverlayProps {
  stationStatuses: Record<string, Status>;
  statusCounts: Record<Status, number>;
  activeAlerts: Alert[];
  rainByKecamatan: KecamatanRainRow[];
  ongoingTasks: Task[];
  canControlDevices: boolean;
  onAssign: (req: AssignRequest) => void;
  onPumpRequest: (pump: Pump) => void;
  onGateRequest: (gate: Gate, nextPct: number) => void;
  onExit: () => void;
}

type PanelId = 'situasi' | 'peringatan' | 'detail' | 'perangkat' | 'tugas' | 'cctv';

const PANEL_CATALOG: { id: PanelId; title: string; shortLabel: string }[] = [
  { id: 'situasi', title: 'Situasi Kota', shortLabel: 'Situasi' },
  { id: 'peringatan', title: 'Peringatan Aktif', shortLabel: 'Peringatan' },
  { id: 'detail', title: 'Detail Titik Pantau', shortLabel: 'Detail Titik' },
  { id: 'perangkat', title: 'Pompa & Pintu Air', shortLabel: 'Pompa/Pintu' },
  { id: 'tugas', title: 'Tugas Petugas', shortLabel: 'Tugas' },
  { id: 'cctv', title: 'Dinding CCTV', shortLabel: 'CCTV' },
];

const ALL_CLOSED: Record<PanelId, boolean> = {
  situasi: false,
  peringatan: false,
  detail: false,
  perangkat: false,
  tugas: false,
  cctv: false,
};

const ROTATE_SECONDS = 20;
const STATUS_ORDER_LIST: Status[] = ['bahaya', 'siaga', 'waspada', 'normal', 'offline'];

function computeDefaultLayout(vw: number, vh: number): Record<PanelId, PanelPosition> {
  return {
    situasi: { x: 14, y: 84 },
    peringatan: { x: 14, y: Math.max(400, vh - 330) },
    detail: { x: Math.max(14, vw - 394), y: 84 },
    perangkat: { x: Math.max(14, Math.round(vw / 2 - 180)), y: 90 },
    tugas: { x: 358, y: Math.max(420, vh - 270) },
    cctv: { x: Math.max(14, Math.round(vw / 2 - 260)), y: Math.max(160, vh - 440) },
  };
}

function computeDefaultOpen(vw: number): Record<PanelId, boolean> {
  if (vw < 820) return { ...ALL_CLOSED, detail: true };
  return {
    ...ALL_CLOSED,
    situasi: true,
    peringatan: true,
    detail: true,
    tugas: vw >= 1400,
  };
}

let cachedViewport = { w: 1440, h: 900 };

function subscribeViewport(cb: () => void) {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
}

function getViewportSnapshot() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (cachedViewport.w !== w || cachedViewport.h !== h) {
    cachedViewport = { w, h };
  }
  return cachedViewport;
}

function TrendLabel({ trend }: { trend: 'naik' | 'turun' | 'stabil' }) {
  if (trend === 'naik') {
    return (
      <span className="inline-flex items-center text-rose-300">
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        Naik
      </span>
    );
  }
  if (trend === 'turun') {
    return (
      <span className="inline-flex items-center text-emerald-300">
        <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
        Turun
      </span>
    );
  }
  return (
    <span className="inline-flex items-center text-slate-400">
      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      Stabil
    </span>
  );
}

const hudBox = 'rounded-lg border border-slate-700/80 bg-slate-900/80';
const subtleBtn =
  'inline-flex items-center justify-center gap-1 rounded-md border border-slate-700 bg-slate-900/80 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800';
const cyanBtn =
  'inline-flex items-center justify-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-500/20 px-2 py-1 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40';

export function ControlRoomOverlay({
  stationStatuses,
  statusCounts,
  activeAlerts,
  rainByKecamatan,
  ongoingTasks,
  canControlDevices,
  onAssign,
  onPumpRequest,
  onGateRequest,
  onExit,
}: ControlRoomOverlayProps) {
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const hourlyByStation = useAppStore((s) => s.hourlyByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const simSpeed = useAppStore((s) => s.simSpeed);
  const forecasts = useAppStore((s) => s.forecasts);
  const pumps = useAppStore((s) => s.pumps);
  const gates = useAppStore((s) => s.gates);
  const drainageAssets = useAppStore((s) => s.drainageAssets);
  const citizenReports = useAppStore((s) => s.citizenReports);
  const officers = useAppStore((s) => s.officers);
  const tasks = useAppStore((s) => s.tasks);
  const rainEvents = useAppStore((s) => s.rainEvents);
  const selectedStationId = useAppStore((s) => s.selectedStationId);
  const setSelectedStationId = useAppStore((s) => s.setSelectedStationId);

  const viewport = useSyncExternalStore(
    subscribeViewport,
    getViewportSnapshot,
    getViewportSnapshot,
  );

  // ---- Peta & tab lapisan ----
  const [mapMode, setMapMode] = useState<ControlRoomMapMode>('gabungan');
  const activeMapMode =
    CONTROL_ROOM_MAP_MODES.find((m) => m.id === mapMode) ?? CONTROL_ROOM_MAP_MODES[0];

  // ---- Pengumuman untuk pembaca layar ----
  const [announcement, setAnnouncement] = useState('');
  const announce = useCallback((msg: string) => setAnnouncement(msg), []);

  // ---- Status panel melayang ----
  const [customPositions, setCustomPositions] = useState<
    Partial<Record<PanelId, PanelPosition>>
  >({});
  const positions = useMemo(
    () => ({ ...computeDefaultLayout(viewport.w, viewport.h), ...customPositions }),
    [customPositions, viewport.w, viewport.h],
  );

  const [openOverrides, setOpenOverrides] = useState<Partial<Record<PanelId, boolean>>>(
    {},
  );
  const openPanels = useMemo(
    () => ({ ...computeDefaultOpen(viewport.w), ...openOverrides }),
    [openOverrides, viewport.w],
  );

  const [collapsed, setCollapsed] = useState<Record<PanelId, boolean>>(ALL_CLOSED);
  const [sizes, setSizes] = useState<Partial<Record<PanelId, PanelSize>>>({});

  const handleResize = useCallback((id: string, size: PanelSize | null) => {
    setSizes((prev) => {
      const next = { ...prev };
      if (size) next[id as PanelId] = size;
      else delete next[id as PanelId];
      return next;
    });
  }, []);
  const [zOrder, setZOrder] = useState<PanelId[]>([
    'situasi',
    'peringatan',
    'tugas',
    'perangkat',
    'cctv',
    'detail',
  ]);
  const [showPanelsMenu, setShowPanelsMenu] = useState(false);
  const [gateDrafts, setGateDrafts] = useState<Record<string, number>>({});

  const handleMove = useCallback((id: string, pos: PanelPosition) => {
    setCustomPositions((prev) => ({ ...prev, [id as PanelId]: pos }));
  }, []);

  const handleFocus = useCallback((id: string) => {
    setZOrder((prev) =>
      prev[prev.length - 1] === id
        ? prev
        : [...prev.filter((p) => p !== id), id as PanelId],
    );
  }, []);

  const handleClose = useCallback((id: string) => {
    setOpenOverrides((prev) => ({ ...prev, [id as PanelId]: false }));
  }, []);

  const handleToggleCollapse = useCallback((id: string) => {
    setCollapsed((prev) => ({ ...prev, [id as PanelId]: !prev[id as PanelId] }));
  }, []);

  const setPanelOpen = useCallback(
    (id: PanelId, open: boolean) => {
      setOpenOverrides((prev) => ({ ...prev, [id]: open }));
      if (open) {
        setCollapsed((prev) => ({ ...prev, [id]: false }));
        handleFocus(id);
      }
    },
    [handleFocus],
  );

  const resetLayout = () => {
    setCustomPositions({});
    setSizes({});
    setOpenOverrides({});
    setCollapsed(ALL_CLOSED);
    announce('Tata letak & ukuran panel dikembalikan ke semula');
  };

  const hideAllPanels = () => {
    setOpenOverrides({ ...ALL_CLOSED });
    announce('Semua panel disembunyikan, mode peta saja aktif');
  };

  const showAllPanels = () => {
    setOpenOverrides({
      situasi: true,
      peringatan: true,
      detail: true,
      perangkat: true,
      tugas: true,
      cctv: true,
    });
    setCollapsed(ALL_CLOSED);
    announce('Semua panel ditampilkan');
  };

  const hiddenPanels = PANEL_CATALOG.filter((p) => !openPanels[p.id]);

  const panelCommon = (id: PanelId) => ({
    id,
    position: positions[id],
    zIndex: 20 + zOrder.indexOf(id),
    collapsed: collapsed[id],
    onMove: handleMove,
    onFocus: handleFocus,
    onClose: handleClose,
    onToggleCollapse: handleToggleCollapse,
    onAnnounce: announce,
    size: sizes[id],
    onResize: handleResize,
  });

  // ---- Rotasi otomatis titik pantau (mode dinding ruang kendali) ----
  const [autoRotate, setAutoRotate] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(ROTATE_SECONDS);

  useEffect(() => {
    if (!autoRotate) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        const state = useAppStore.getState();
        const list = state.stations;
        const idx = list.findIndex((s) => s.id === state.selectedStationId);
        const next = list[(idx + 1) % list.length];
        if (next) state.setSelectedStationId(next.id);
        return ROTATE_SECONDS;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [autoRotate]);

  // ---- Layar penuh browser, kunci gulir, & tombol Esc ----
  const wasBrowserFullscreen = useRef(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onFsChange = () => {
      if (document.fullscreenElement) {
        wasBrowserFullscreen.current = true;
      } else if (wasBrowserFullscreen.current) {
        // Pengguna keluar dari layar penuh browser (mis. tekan Esc)
        onExit();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.fullscreenElement) return;
      if (document.querySelector('dialog[open]')) return;
      onExit();
    };
    if (document.fullscreenElement) wasBrowserFullscreen.current = true;
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => undefined);
      }
    };
  }, [onExit]);

  // ---- Data titik terpilih ----
  const selectedStation =
    stations.find((s) => s.id === selectedStationId) ?? stations[0];
  const selectedReadings = readingsByStation[selectedStation.id] ?? [];
  const selectedLatestValid = getLatestValidReading(selectedReadings);
  const selectedLatestAny = getLatestReading(selectedReadings);
  const selectedStatus = stationStatuses[selectedStation.id];
  const selectedTrend = computeWaterTrend(selectedReadings);

  const rainSorted = useMemo(
    () => rainByKecamatan.slice().sort((a, b) => b.h24 - a.h24),
    [rainByKecamatan],
  );
  const cctvStations = stations.filter((s) => s.punyaCctv && s.cctvUrl);
  const pumpsOn = pumps.filter((p) => p.status === 'menyala').length;
  // Grafik ikut membesar bila panel detail diperbesar
  const detailChartHeight = sizes.detail
    ? Math.max(150, Math.min(420, Math.round(sizes.detail.h - 500)))
    : 150;

  return (
    <div
      role="region"
      aria-label="Mode layar penuh ruang kendali"
      className="dark fixed left-0 top-0 z-[35] h-[100dvh] w-screen overflow-hidden bg-[#050a14] text-slate-100"
    >
      <h1 className="visually-hidden">Ruang Kendali Siaga Banjir Depok — layar penuh</h1>

      {/* Peta latar layar penuh */}
      <div className="control-room-map absolute inset-0">
        <DepokMap
          variant="bare"
          heightClass="h-full"
          zoom={13}
          zoomControlPosition="bottomleft"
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
          layers={activeMapMode.layers}
        />
      </div>

      {/* HUD melayang atas */}
      <header className="pointer-events-auto fixed inset-x-2.5 top-2.5 z-40 rounded-2xl border border-slate-700/70 bg-slate-950/85 px-3 py-2 shadow-2xl backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Kiri: identitas + status kota */}
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/20 text-cyan-300">
              <Waves className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-white">
                  Ruang Kendali Depok
                </span>
                <SimulationBanner compact />
              </div>
              <p className="flex items-center gap-1.5 font-mono text-[10px] text-slate-400 tabular-nums">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    simSpeed === 0 ? 'bg-slate-500' : 'bg-emerald-400'
                  }`}
                />
                {formatJakartaDateTime(simTimeMs)} WIB
                {simSpeed === 0 ? ' • JEDA' : ` • ${simSpeed}×`}
              </p>
            </div>

            <ul
              aria-label="Jumlah titik per status"
              className="hidden items-center gap-1 border-l border-slate-800 pl-2.5 2xl:flex"
            >
              {STATUS_ORDER_LIST.map((st) => (
                <li
                  key={st}
                  title={STATUS_LABEL[st]}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900/70 px-1.5 py-0.5 text-[11px]"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: STATUS_COLOR_HEX[st] }}
                  />
                  <span className="text-slate-400">{STATUS_LABEL[st]}</span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {statusCounts[st]}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Tengah: tab lapisan peta */}
          <div
            role="radiogroup"
            aria-label="Pilih lapisan peta"
            className="flex max-w-full items-center gap-1 overflow-x-auto py-0.5"
          >
            {CONTROL_ROOM_MAP_MODES.map((opt) => {
              const active = opt.id === mapMode;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMapMode(opt.id)}
                  className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-cyan-400/40 bg-cyan-500/20 text-cyan-200'
                      : 'border-transparent text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Kanan: kontrol */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={autoRotate}
              onClick={() => {
                setAutoRotate((v) => !v);
                setSecondsLeft(ROTATE_SECONDS);
                announce(autoRotate ? 'Rotasi otomatis dimatikan' : 'Rotasi otomatis titik pantau aktif');
              }}
              title="Ganti titik pantau terpilih otomatis setiap 20 detik"
              className={`inline-flex items-center gap-1.5 px-2 py-1.5 text-xs ${hudBox} ${
                autoRotate
                  ? 'border-cyan-400/50 text-cyan-200'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${autoRotate ? 'motion-safe:animate-spin [animation-duration:3s]' : ''}`}
                aria-hidden="true"
              />
              <span>Rotasi</span>
              {autoRotate && (
                <span className="font-mono text-[10px] tabular-nums">{secondsLeft}s</span>
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowPanelsMenu((v) => !v)}
                aria-expanded={showPanelsMenu}
                aria-haspopup="true"
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
              >
                <LayoutPanelTop className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Panel</span>
              </button>
              {showPanelsMenu && (
                <div className="absolute right-0 top-10 z-50 w-60 space-y-2 rounded-xl border border-slate-700/80 bg-slate-950/95 p-3 shadow-2xl backdrop-blur-md">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Tampilkan panel
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={showAllPanels}
                        className="rounded px-1.5 py-0.5 text-[10px] text-cyan-300 hover:bg-slate-800"
                      >
                        Semua
                      </button>
                      <button
                        type="button"
                        onClick={hideAllPanels}
                        className="rounded px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800"
                      >
                        Kosongkan
                      </button>
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    {PANEL_CATALOG.map((p) => (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs text-slate-200 hover:bg-slate-800/80"
                      >
                        <span>{p.title}</span>
                        <input
                          type="checkbox"
                          checked={openPanels[p.id]}
                          onChange={(e) => setPanelOpen(p.id, e.target.checked)}
                          className="h-3.5 w-3.5 rounded accent-cyan-400"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-500/15 px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
            >
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {mapMode === 'hujan' && rainEvents.length === 0 && (
        <div className="pointer-events-none fixed left-1/2 top-24 z-30 -translate-x-1/2 rounded-lg border border-slate-700/70 bg-slate-950/85 px-3 py-1.5 text-xs text-slate-300 backdrop-blur-md">
          Belum ada hujan aktif saat ini (picu hujan lewat Kontrol demo).
        </div>
      )}

      {/* PANEL: Situasi Kota */}
      {openPanels.situasi && (
        <FloatingPanel
          {...panelCommon('situasi')}
          title="Situasi Kota"
          subtitle={activeMapMode.heading}
          widthClass="w-[min(92vw,330px)]"
          maxBodyHeightClass="max-h-[min(40dvh,320px)]"
        >
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
              <div className="text-[10px] text-slate-400">Titik Pantau</div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-lg font-bold text-white tabular-nums">
                  {stations.length}
                </span>
                <span className="text-[10px] text-cyan-300">
                  {statusCounts.normal} normal
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
              <div className="text-[10px] text-slate-400">Peringatan Aktif</div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-lg font-bold text-amber-300 tabular-nums">
                  {activeAlerts.length}
                </span>
                <span className="text-[10px] text-slate-400">
                  {statusCounts.bahaya} bahaya
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
              <div className="text-[10px] text-slate-400">Pompa Menyala</div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-lg font-bold text-cyan-300 tabular-nums">
                  {pumpsOn}
                  <span className="text-xs text-slate-500">/{pumps.length}</span>
                </span>
                <span className="text-[10px] text-slate-400">
                  {gates.length} pintu air
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
              <div className="text-[10px] text-slate-400">Sensor Offline</div>
              <div className="mt-0.5 flex items-baseline justify-between">
                <span className="text-lg font-bold text-slate-200 tabular-nums">
                  {statusCounts.offline}
                </span>
                <span className="text-[10px] text-rose-300">Offline ≠ aman</span>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <CloudRain className="h-3 w-3 text-sky-400" aria-hidden="true" />
              Akumulasi hujan per kecamatan (mm)
            </div>
            <table className="w-full text-left text-[11px]">
              <caption className="visually-hidden">
                Akumulasi curah hujan 1, 3, dan 24 jam per kecamatan
              </caption>
              <thead className="text-slate-500">
                <tr>
                  <th scope="col" className="py-1 font-medium">Kecamatan</th>
                  <th scope="col" className="py-1 text-right font-medium">1j</th>
                  <th scope="col" className="py-1 text-right font-medium">3j</th>
                  <th scope="col" className="py-1 text-right font-medium">24j</th>
                  <th scope="col" className="py-1 text-right font-medium">Prakiraan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {rainSorted.map((row) => (
                  <tr key={row.kecamatan}>
                    <td className="py-1 text-slate-200">{row.kecamatan}</td>
                    <td className="py-1 text-right font-mono tabular-nums">
                      {formatNumberId(row.h1, 1)}
                    </td>
                    <td className="py-1 text-right font-mono tabular-nums">
                      {formatNumberId(row.h3, 1)}
                    </td>
                    <td className="py-1 text-right font-mono font-semibold text-sky-300 tabular-nums">
                      {formatNumberId(row.h24, 1)}
                    </td>
                    <td className="py-1 text-right">
                      <span
                        className={`rounded px-1 py-0.5 text-[10px] ${
                          row.bmkgWarning || row.prakiraan === 'hujan_lebat'
                            ? 'bg-sky-500/20 font-semibold text-sky-200'
                            : 'text-slate-400'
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
        </FloatingPanel>
      )}

      {/* PANEL: Peringatan Aktif */}
      {openPanels.peringatan && (
        <FloatingPanel
          {...panelCommon('peringatan')}
          title="Peringatan Aktif"
          subtitle="Diurutkan dari tingkat tertinggi"
          badge={
            <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
              {activeAlerts.length}
            </span>
          }
          widthClass="w-[min(92vw,330px)]"
          maxBodyHeightClass="max-h-[min(34dvh,270px)]"
        >
          {activeAlerts.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3 text-xs text-emerald-200">
              <StatusBadge status="normal" size="sm" />
              <span>Tidak ada peringatan aktif. Seluruh titik dalam batas aman.</span>
            </div>
          ) : (
            <ul className="space-y-2">
              {activeAlerts.map((alert) => {
                const st = stations.find((s) => s.id === alert.stationId);
                if (!st) return null;
                const stReadings = readingsByStation[st.id] ?? [];
                const latest = getLatestValidReading(stReadings);
                const levelCm = latest?.waterLevelCm ?? alert.puncakCm ?? 0;
                const ring =
                  alert.level === 'bahaya'
                    ? 'border-rose-500/45 bg-rose-950/30'
                    : alert.level === 'siaga'
                      ? 'border-amber-500/40 bg-amber-950/25'
                      : 'border-sky-500/35 bg-sky-950/25';
                return (
                  <li key={alert.id} className={`space-y-1.5 rounded-xl border p-2.5 ${ring}`}>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedStationId(st.id)}
                        className="min-w-0 text-left hover:underline"
                      >
                        <span className="block font-mono text-[10px] text-slate-400">
                          {st.id} • {st.kecamatan}
                        </span>
                        <span className="block text-xs font-semibold leading-snug text-white">
                          {st.nama}
                        </span>
                      </button>
                      <StatusBadge status={alert.level} size="sm" />
                    </div>
                    <div className="flex items-baseline justify-between text-[11px]">
                      <span className="flex items-baseline gap-1.5">
                        <span className="font-mono text-base font-bold text-white tabular-nums">
                          {levelCm}
                        </span>
                        <span className="text-slate-400">cm</span>
                        <TrendLabel trend={computeWaterTrend(stReadings)} />
                      </span>
                      <span className="text-slate-400">
                        {formatDurationMinutes(diffMinutes(alert.mulai, simTimeMs))}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[10px] text-slate-400">
                        {alert.status === 'ditangani' ? 'Petugas ditugaskan' : 'Belum ditangani'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onAssign({
                            stationId: st.id,
                            alertId: alert.id,
                            title: `Penanganan ${STATUS_LABEL[alert.level]} di ${st.nama}`,
                          })
                        }
                        className={cyanBtn}
                      >
                        <UserPlus className="h-3 w-3" aria-hidden="true" />
                        Tugaskan
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </FloatingPanel>
      )}

      {/* PANEL: Detail Titik Pantau */}
      {openPanels.detail && (
        <FloatingPanel
          {...panelCommon('detail')}
          title="Detail Titik Pantau"
          subtitle={`${selectedStation.id} • ${selectedStation.kecamatan}`}
          badge={<StatusBadge status={selectedStatus} size="sm" />}
          widthClass="w-[min(92vw,380px)]"
          maxBodyHeightClass="max-h-[calc(100dvh-170px)]"
        >
          <label htmlFor="cr-pilih-titik" className="visually-hidden">
            Pilih titik pantau
          </label>
          <select
            id="cr-pilih-titik"
            value={selectedStation.id}
            onChange={(e) => setSelectedStationId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
          >
            {stations.map((st) => (
              <option key={st.id} value={st.id}>
                {st.id} — {st.nama} ({STATUS_LABEL[stationStatuses[st.id]]})
              </option>
            ))}
          </select>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
            <p className="text-xs font-semibold text-white">{selectedStation.nama}</p>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              <div>
                <p className="text-[10px] text-slate-400">Tinggi air</p>
                <p className="font-mono text-xl font-bold text-cyan-300 tabular-nums">
                  {selectedLatestValid?.waterLevelCm ?? '--'}
                  <span className="ml-0.5 text-[11px] font-normal text-slate-400">cm</span>
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400">Tren • hujan 1j</p>
                <p className="text-[11px] font-medium">
                  <TrendLabel trend={selectedTrend} />
                  <span className="block font-mono text-slate-300 tabular-nums">
                    {formatNumberId(sumRainfallMinutes(selectedReadings, simTimeMs, 60), 1)} mm
                  </span>
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400">Aki • sinyal</p>
                <p className="font-mono text-[11px] text-slate-200 tabular-nums">
                  <span className="flex items-center gap-1">
                    <BatteryCharging className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    {selectedLatestAny?.batteryV ?? '--'}V
                  </span>
                  <span className="flex items-center gap-1">
                    <Signal className="h-3 w-3 text-sky-400" aria-hidden="true" />
                    {selectedLatestAny?.signalDbm ?? '--'} dBm
                  </span>
                </p>
              </div>
            </div>
          </div>

          {selectedStatus === 'offline' && (
            <p className="rounded-lg border border-dashed border-slate-500/70 bg-slate-900/90 p-2 text-[11px] text-slate-200">
              <span className="font-semibold text-amber-200">Sensor offline</span> — data
              valid terakhir{' '}
              {selectedLatestValid ? formatJakartaDateTime(selectedLatestValid.t) : '-'} WIB
            </p>
          )}

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2 text-slate-300">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Grafik 24 jam
            </p>
            <WaterLevelChart
              station={selectedStation}
              readings={selectedReadings}
              hourly={hourlyByStation[selectedStation.id] ?? []}
              range="24j"
              height={detailChartHeight}
            />
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-black">
            {selectedStation.cctvUrl ? (
              <CctvFeed
                src={selectedStation.cctvUrl}
                alt={`Pantauan CCTV simulasi ${selectedStation.nama}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center text-slate-500">
                <Camera className="h-5 w-5" aria-hidden="true" />
                <span className="mt-1 text-[11px]">Titik ini tidak dilengkapi CCTV</span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent px-2 py-1 text-[10px] font-medium text-white">
              <span>CCTV simulasi • {selectedStation.id}</span>
              <span className="font-mono tabular-nums">{formatJakartaTime(simTimeMs)} WIB</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() =>
                onAssign({
                  stationId: selectedStation.id,
                  title: `Pemeriksaan lapangan ${selectedStation.nama}`,
                })
              }
              className={`${cyanBtn} py-1.5`}
            >
              <UserPlus className="h-3 w-3" aria-hidden="true" />
              Tugaskan
            </button>
            <Link
              to={selectedStation.panoramaUrl ? `/tur/${selectedStation.id}` : '/tur'}
              className={`${subtleBtn} py-1.5`}
            >
              <Compass className="h-3 w-3" aria-hidden="true" />
              Tur virtual
            </Link>
            <Link to={`/titik/${selectedStation.id}`} className={`${subtleBtn} py-1.5`}>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
              Detail
            </Link>
          </div>
        </FloatingPanel>
      )}

      {/* PANEL: Pompa & Pintu Air */}
      {openPanels.perangkat && (
        <FloatingPanel
          {...panelCommon('perangkat')}
          title="Pompa & Pintu Air"
          subtitle={canControlDevices ? 'Kendali dengan konfirmasi & alasan' : 'Hanya-baca untuk peran ini'}
          widthClass="w-[min(92vw,360px)]"
          maxBodyHeightClass="max-h-[min(50dvh,420px)]"
        >
          <ul className="space-y-2">
            {pumps.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">
                    {p.id} • {p.nama}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {p.stationId} • {p.kapasitasM3s} m³/s • mode {p.mode}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                      p.status === 'menyala'
                        ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                        : p.status === 'gangguan'
                          ? 'border-rose-500/45 bg-rose-500/20 text-rose-200'
                          : 'border-slate-600 bg-slate-800 text-slate-300'
                    }`}
                  >
                    {p.status === 'menyala' ? 'Menyala' : p.status === 'gangguan' ? 'Gangguan' : 'Mati'}
                  </span>
                  {canControlDevices && (
                    <button
                      type="button"
                      disabled={p.status === 'gangguan'}
                      onClick={() => onPumpRequest(p)}
                      className={p.status === 'menyala' ? subtleBtn : cyanBtn}
                    >
                      {p.status === 'gangguan' ? (
                        <Wrench className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Power className="h-3 w-3" aria-hidden="true" />
                      )}
                      {p.status === 'menyala' ? 'Matikan' : 'Nyalakan'}
                    </button>
                  )}
                </div>
              </li>
            ))}
            {gates.map((g) => {
              const draft = gateDrafts[g.id] ?? g.posisiPersen;
              return (
                <li
                  key={g.id}
                  className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/70 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-white">
                      {g.id} • {g.nama}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-cyan-300 tabular-nums">
                      {g.posisiPersen}% • {g.mode}
                    </span>
                  </div>
                  {canControlDevices && (
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={10}
                        aria-label={`Atur bukaan ${g.nama}`}
                        value={draft}
                        onChange={(e) =>
                          setGateDrafts((prev) => ({ ...prev, [g.id]: Number(e.target.value) }))
                        }
                        className="flex-1 accent-cyan-400"
                      />
                      <button
                        type="button"
                        disabled={draft === g.posisiPersen}
                        onClick={() => onGateRequest(g, draft)}
                        className={cyanBtn}
                      >
                        Set {draft}%
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </FloatingPanel>
      )}

      {/* PANEL: Tugas Petugas */}
      {openPanels.tugas && (
        <FloatingPanel
          {...panelCommon('tugas')}
          title="Tugas Petugas"
          subtitle="Penugasan lapangan yang berjalan"
          badge={
            <span className="rounded-full bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200 tabular-nums">
              {ongoingTasks.length}
            </span>
          }
          widthClass="w-[min(92vw,320px)]"
          maxBodyHeightClass="max-h-[min(30dvh,220px)]"
        >
          {ongoingTasks.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-700 p-3 text-center text-[11px] text-slate-400">
              Tidak ada tugas lapangan yang sedang berjalan.
            </p>
          ) : (
            <ul className="space-y-2">
              {ongoingTasks.map((t) => {
                const officer = officers.find((o) => o.id === t.petugasId);
                return (
                  <li
                    key={t.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-cyan-300">
                        {officer?.nama ?? t.petugasId}
                      </span>
                      <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-200">
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-200">{t.judul}</p>
                    {t.fotoIds.length > 0 && (
                      <p className="mt-0.5 text-[10px] text-emerald-300">
                        {t.fotoIds.length} foto lapangan terlampir
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </FloatingPanel>
      )}

      {/* PANEL: Dinding CCTV */}
      {openPanels.cctv && (
        <FloatingPanel
          {...panelCommon('cctv')}
          title="Dinding CCTV"
          subtitle="Klik kamera untuk memilih titik"
          widthClass="w-[min(92vw,520px)]"
          maxBodyHeightClass="max-h-[min(55dvh,460px)]"
        >
          <div
            className={`grid gap-2 ${
              (sizes.cctv?.w ?? 0) >= 720 ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {cctvStations.map((s) => {
              const lv = getLatestValidReading(readingsByStation[s.id] ?? []);
              const isSel = s.id === selectedStation.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStationId(s.id)}
                  aria-pressed={isSel}
                  className={`relative aspect-video overflow-hidden rounded-lg border bg-black text-left ${
                    isSel ? 'border-cyan-400 ring-1 ring-cyan-400/60' : 'border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <CctvFeed
                    src={s.cctvUrl ?? ''}
                    alt={`CCTV simulasi ${s.nama}`}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute inset-x-0 top-0 flex items-center justify-between gap-1 bg-gradient-to-b from-black/80 to-transparent px-1.5 py-1 text-[10px] font-medium text-white">
                    <span className="truncate">{s.id}</span>
                    <StatusBadge status={stationStatuses[s.id]} size="sm" />
                  </span>
                  <span className="absolute bottom-1 left-1.5 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-white tabular-nums">
                    {lv?.waterLevelCm ?? '--'} cm
                  </span>
                </button>
              );
            })}
          </div>
        </FloatingPanel>
      )}

      {/* Dok pemulihan panel (bawah tengah) */}
      <div
        role="region"
        aria-label="Pulihkan panel tersembunyi"
        className="pointer-events-auto fixed bottom-3 left-1/2 z-40 flex max-w-[92vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-700/70 bg-slate-950/85 px-2.5 py-1.5 shadow-2xl backdrop-blur-md"
      >
        {hiddenPanels.length > 0 ? (
          <>
            <span className="inline-flex items-center gap-1 px-1 text-[10px] font-medium text-slate-400">
              <PanelBottomOpen className="h-3 w-3 text-cyan-400" aria-hidden="true" />
              Pulihkan:
            </span>
            {hiddenPanels.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPanelOpen(p.id, true);
                  announce(`Panel ${p.title} ditampilkan`);
                }}
                className="rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-2 py-1 text-[11px] font-medium text-cyan-200 transition-colors hover:bg-cyan-500/25"
              >
                + {p.shortLabel}
              </button>
            ))}
            {hiddenPanels.length > 1 && (
              <button
                type="button"
                onClick={showAllPanels}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
              >
                Tampilkan semua
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={hideAllPanels}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <EyeOff className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Peta saja
          </button>
        )}
        <button
          type="button"
          onClick={resetLayout}
          aria-label="Kembalikan tata letak panel"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span className="hidden sm:inline">Reset tata letak</span>
        </button>
      </div>

      <div role="status" aria-live="polite" className="visually-hidden">
        {announcement}
      </div>
    </div>
  );
}
