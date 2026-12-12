import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { SEED_PUMPS, SEED_GATES } from '../data/seed/devices';
import { SEED_DRAINAGE } from '../data/seed/drainage';
import {
  DEFAULT_NOTIFICATION_TEMPLATES,
  SEED_DEMO_USERS,
  SEED_OFFICERS,
} from '../data/seed/officers';
import { buildInitialCitizenReports } from '../data/seed/reports';
import { SEED_STATIONS } from '../data/seed/stations';
import { buildInitialForecasts } from '../data/seed/weather';
import { clearAllPhotos } from '../lib/photoDb';
import { stopAlertSound } from '../lib/alertSound';
import { getBahayaSignature } from '../lib/status';
import { toJakartaIso } from '../lib/time';
import { stepSimulation } from '../sim/engine';
import { generateDeterministicHistory, INITIAL_SIM_TIME_MS } from '../sim/historySeed';
import { TAB_ID } from '../sim/leaderLock';
import type {
  Alert,
  CalibrationLog,
  CitizenReport,
  CommandLog,
  DemoUser,
  DrainageAsset,
  DrainageMaintenanceLog,
  DrainageMaintenanceType,
  Gate,
  HourlyAggregate,
  Incident,
  InflowQueueItem,
  KecamatanForecast,
  Notification,
  NotificationTemplates,
  Officer,
  Pump,
  RainEvent,
  Reading,
  Role,
  Station,
  StationInspectionLog,
  StationInspectionType,
  Task,
  ThemePreference,
  ToastItem,
} from './types';

export interface ScriptedDemoState {
  active: boolean;
  stepIndex: number;
  elapsedSec: number;
  caption: string;
  showCaption: boolean;
  pendingPumpConfirm: boolean;
  finished: boolean;
}

export interface PersistedSlice {
  activeRole: Role;
  selectedOfficerId: string;
  selectedStationId: string;
  theme: ThemePreference;
  soundEnabled: boolean;
  simTimeMs: number;
  simSpeed: 0 | 1 | 5 | 20;
  stepIntervalMs: number;
  simStepCount: number;
  simRngState: number;
  stations: Station[];
  readingsByStation: Record<string, Reading[]>;
  hourlyByStation: Record<string, HourlyAggregate[]>;
  pumps: Pump[];
  gates: Gate[];
  alerts: Alert[];
  tasks: Task[];
  citizenReports: CitizenReport[];
  drainageAssets: DrainageAsset[];
  commandLogs: CommandLog[];
  notifications: Notification[];
  incidents: Incident[];
  forecasts: KecamatanForecast[];
  calibrationLogs: CalibrationLog[];
  stationInspections: StationInspectionLog[];
  drainageLogs: DrainageMaintenanceLog[];
  rainEvents: RainEvent[];
  inflowQueues: Record<string, InflowQueueItem[]>;
  notificationTemplates: NotificationTemplates;
  demoUsers: DemoUser[];
  officers: Officer[];
  scriptedDemo: ScriptedDemoState;
}

export interface AppState extends PersistedSlice {
  toasts: ToastItem[];
  demoPanelOpen: boolean;
  controlRoomFullscreen: boolean;
  dismissedBahayaSig: string | null;

  setActiveRole: (role: Role) => void;
  setSelectedOfficerId: (id: string) => void;
  setSelectedStationId: (id: string) => void;
  setTheme: (theme: ThemePreference) => void;
  setSoundEnabled: (enabled: boolean) => void;
  stopAllAlarms: () => void;
  clearDismissedBahayaSig: () => void;
  setDemoPanelOpen: (open: boolean) => void;
  setControlRoomFullscreen: (fs: boolean) => void;
  setSimSpeed: (speed: 0 | 1 | 5 | 20) => void;
  setStepIntervalMs: (ms: number) => void;
  tickSimulation: () => void;

  triggerRainEvent: (
    targetType: 'station' | 'kecamatan' | 'all',
    targetValue: string,
    durasiMenit: number,
    puncakMmPerLangkah: number,
  ) => void;
  returnToNormal: () => void;
  triggerBmkgWarning: (kecamatan: string, active: boolean) => void;
  toggleStationOffline: (stationId: string, offline: boolean) => void;
  setPumpFault: (pumpId: string, fault: boolean) => void;

  togglePumpStatus: (
    pumpId: string,
    status: 'menyala' | 'mati',
    oleh: Role | 'sistem',
    alasan?: string,
  ) => void;
  setPumpMode: (
    pumpId: string,
    mode: 'otomatis' | 'manual',
    oleh: Role | 'sistem',
    alasan?: string,
  ) => void;
  setGatePosition: (
    gateId: string,
    posisiPersen: number,
    oleh: Role | 'sistem',
    alasan?: string,
  ) => void;
  setGateMode: (
    gateId: string,
    mode: 'otomatis' | 'manual',
    oleh: Role | 'sistem',
    alasan?: string,
  ) => void;

  updateStationThresholds: (
    stationId: string,
    ambangSiagaCm: number,
    ambangBahayaCm: number,
  ) => void;

  createTask: (input: {
    alertId?: string;
    reportId?: string;
    stationId?: string;
    petugasId: string;
    judul: string;
    lokasiText?: string;
    lat?: number;
    lng?: number;
  }) => Task;
  advanceTaskStatus: (
    taskId: string,
    nextStatus: Task['status'],
    opts?: { catatan?: string; fotoIds?: string[] },
  ) => void;

  submitCitizenReport: (input: {
    jenis: CitizenReport['jenis'];
    lat: number;
    lng: number;
    kecamatan?: string;
    keterangan: string;
    fotoIds: string[];
  }) => CitizenReport;
  verifyCitizenReport: (reportId: string, status: 'terverifikasi' | 'ditolak') => void;
  convertReportToTask: (reportId: string, petugasId: string, judul?: string) => void;

  markDrainageDredged: (assetId: string) => void;
  recordDrainageMaintenance: (input: {
    assetId: string;
    jenis: DrainageMaintenanceType;
    kondisiSetelah: DrainageAsset['kondisi'];
    pelaksana: string;
    catatan: string;
    jadwalBerikutnya?: string;
  }) => void;
  addCalibrationLog: (input: {
    stationId: string;
    petugasId: string;
    nilaiSensorCm: number | null;
    nilaiManualCm: number;
    catatan: string;
  }) => void;
  recordStationInspection: (input: {
    stationId: string;
    jenis: StationInspectionType;
    kondisi: StationInspectionLog['kondisi'];
    petugas: string;
    catatan: string;
    jadwalBerikutnya?: string;
  }) => void;
  updateStationInspectionSchedule: (
    stationId: string,
    inspeksiBerikutnya: string,
  ) => void;
  updateNotificationTemplates: (templates: NotificationTemplates) => void;

  pushToast: (toast: Omit<ToastItem, 'id' | 'createdAt'>) => void;
  dismissToast: (id: string) => void;
  setScriptedDemoState: (patch: Partial<ScriptedDemoState>) => void;
  resetDemoData: () => Promise<void>;
}

const STORAGE_KEY = 'sbd:v1:state';

function createInitialPersistedSlice(): PersistedSlice {
  const stations = SEED_STATIONS.map((s) => ({ ...s, offline: false }));
  const drainageAssets = SEED_DRAINAGE.map((d) => ({ ...d, geometri: [...d.geometri] }));
  const history = generateDeterministicHistory(stations, drainageAssets);
  const inflowQueues: Record<string, InflowQueueItem[]> = {};
  for (const s of stations) {
    inflowQueues[s.id] = [];
  }

  let initialTheme: ThemePreference = 'dark';
  try {
    const saved = localStorage.getItem('sbd:v1:theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      initialTheme = saved;
    }
  } catch {
    // ignore
  }

  return {
    activeRole: 'operator',
    selectedOfficerId: 'PTG-B',
    selectedStationId: 'DPK-01',
    theme: initialTheme,
    soundEnabled: true,
    simTimeMs: INITIAL_SIM_TIME_MS,
    simSpeed: 1,
    stepIntervalMs: 2000,
    simStepCount: 0,
    simRngState: 987654321,
    stations,
    readingsByStation: history.readingsByStation,
    hourlyByStation: history.hourlyByStation,
    pumps: SEED_PUMPS.map((p) => ({ ...p })),
    gates: SEED_GATES.map((g) => ({ ...g })),
    alerts: history.alerts,
    tasks: history.tasks,
    citizenReports: buildInitialCitizenReports(INITIAL_SIM_TIME_MS),
    drainageAssets,
    commandLogs: history.commandLogs,
    notifications: history.notifications,
    incidents: history.incidents,
    forecasts: buildInitialForecasts(INITIAL_SIM_TIME_MS),
    calibrationLogs: [],
    stationInspections: history.stationInspections,
    drainageLogs: history.drainageLogs,
    rainEvents: [],
    inflowQueues,
    notificationTemplates: { ...DEFAULT_NOTIFICATION_TEMPLATES },
    demoUsers: SEED_DEMO_USERS,
    officers: SEED_OFFICERS,
    scriptedDemo: {
      active: false,
      stepIndex: 0,
      elapsedSec: 0,
      caption: '',
      showCaption: true,
      pendingPumpConfirm: false,
      finished: false,
    },
  };
}

export const broadcastChannel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('sbd') : null;

let isApplyingExternalSync = false;

function applyThemeToDocument(theme: ThemePreference): void {
  if (typeof document === 'undefined') return;
  try {
    // Simpan juga 'system' secara eksplisit karena default tanpa simpanan = gelap
    localStorage.setItem('sbd:v1:theme', theme);
  } catch {
    // ignore
  }
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (theme === 'light' || theme === 'dark') {
    meta?.setAttribute('content', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  } else {
    meta?.setAttribute('content', 'light dark');
    const sysDark =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark', sysDark);
  }
}

function prependToast(
  existing: ToastItem[],
  item: Omit<ToastItem, 'id' | 'createdAt'>,
  idPrefix = 'toast',
): ToastItem[] {
  return [
    {
      ...item,
      id: `${idPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    },
    ...existing,
  ].slice(0, 6);
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...createInitialPersistedSlice(),
      toasts: [],
      demoPanelOpen: false,
      controlRoomFullscreen: false,
      dismissedBahayaSig: null,

      setActiveRole: (role) => set({ activeRole: role }),
      setSelectedOfficerId: (id) => set({ selectedOfficerId: id }),
      setSelectedStationId: (id) => set({ selectedStationId: id }),

      setTheme: (theme) => {
        applyThemeToDocument(theme);
        set({ theme });
      },

      setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),

      stopAllAlarms: () => {
        stopAlertSound();
        const s = get();
        const sig = getBahayaSignature(
          s.stations,
          s.readingsByStation,
          s.simTimeMs,
          s.forecasts,
        );
        set({ dismissedBahayaSig: sig || null });
      },

      clearDismissedBahayaSig: () => set({ dismissedBahayaSig: null }),

      setDemoPanelOpen: (open) => set({ demoPanelOpen: open }),
      setControlRoomFullscreen: (fs) => set({ controlRoomFullscreen: fs }),
      setSimSpeed: (speed) => set({ simSpeed: speed }),
      setStepIntervalMs: (ms) => set({ stepIntervalMs: Math.max(500, ms) }),

      tickSimulation: () => {
        const s = get();
        const result = stepSimulation({
          simTimeMs: s.simTimeMs,
          simStepCount: s.simStepCount,
          simRngState: s.simRngState,
          stations: s.stations,
          readingsByStation: s.readingsByStation,
          hourlyByStation: s.hourlyByStation,
          pumps: s.pumps,
          gates: s.gates,
          alerts: s.alerts,
          incidents: s.incidents,
          tasks: s.tasks,
          commandLogs: s.commandLogs,
          notifications: s.notifications,
          forecasts: s.forecasts,
          rainEvents: s.rainEvents,
          inflowQueues: s.inflowQueues,
          notificationTemplates: s.notificationTemplates,
          officers: s.officers,
        });

        const addedToasts: ToastItem[] = result.newToasts.map((t, i) => ({
          ...t,
          id: `toast-${result.simStepCount}-${i}-${Date.now()}`,
          createdAt: Date.now(),
        }));

        set({
          simTimeMs: result.simTimeMs,
          simStepCount: result.simStepCount,
          simRngState: result.simRngState,
          readingsByStation: result.readingsByStation,
          hourlyByStation: result.hourlyByStation,
          pumps: result.pumps,
          gates: result.gates,
          alerts: result.alerts,
          incidents: result.incidents,
          commandLogs: result.commandLogs,
          notifications: result.notifications,
          rainEvents: result.rainEvents,
          inflowQueues: result.inflowQueues,
          toasts: [...addedToasts, ...s.toasts].slice(0, 6),
        });
      },

      triggerRainEvent: (targetType, targetValue, durasiMenit, puncakMmPerLangkah) => {
        const s = get();
        const ev: RainEvent = {
          id: `RAIN-${Date.now()}`,
          targetType,
          targetValue,
          mulai: toJakartaIso(s.simTimeMs),
          durasiMenit,
          puncakMmPerLangkah,
        };
        const label =
          targetType === 'all'
            ? 'Seluruh Kota Depok'
            : targetType === 'station'
              ? s.stations.find((st) => st.id === targetValue)?.nama ?? targetValue
              : `Kec. ${targetValue}`;

        set({
          rainEvents: [...s.rainEvents, ev],
          toasts: prependToast(
            s.toasts,
            {
              title: 'Skenario Hujan Aktif',
              message: `Hujan lebat dipicu di ${label} selama ${durasiMenit} mnt waktu simulasi.`,
              level: 'info',
            },
            'toast-rain',
          ),
        });
      },

      returnToNormal: () => {
        const s = get();
        const emptyQueues: Record<string, InflowQueueItem[]> = {};
        const resetReadings: Record<string, Reading[]> = { ...s.readingsByStation };
        const nowIso = toJakartaIso(s.simTimeMs);
        for (const st of s.stations) {
          emptyQueues[st.id] = [];
          const list = [...(resetReadings[st.id] ?? [])];
          if (list.length > 0) {
            list[list.length - 1] = {
              ...list[list.length - 1],
              t: nowIso,
              waterLevelCm: st.tinggiDasarCm + 2,
              rainfallMm: 0,
            };
            resetReadings[st.id] = list;
          }
        }
        set({
          rainEvents: [],
          inflowQueues: emptyQueues,
          readingsByStation: resetReadings,
          forecasts: s.forecasts.map((f) => ({
            ...f,
            kondisiSaatIni: 'cerah',
            prakiraan3Jam: 'cerah',
            peringatanDiniBmkg: false,
          })),
          toasts: prependToast(
            s.toasts,
            {
              title: 'Simulasi Kembali Normal',
              message: 'Hujan dihentikan dan elevasi air dikembalikan ke batas dasar.',
              level: 'normal',
            },
            'toast-normal',
          ),
        });
      },

      triggerBmkgWarning: (kecamatan, active) => {
        const s = get();
        const nowIso = toJakartaIso(s.simTimeMs);
        const updatedForecasts = s.forecasts.map((f) =>
          f.kecamatan === kecamatan
            ? {
                ...f,
                peringatanDiniBmkg: active,
                prakiraan3Jam: active ? ('hujan_lebat' as const) : ('berawan' as const),
                jamPeringatanMulai: active ? nowIso : undefined,
              }
            : f,
        );
        set({
          forecasts: updatedForecasts,
          toasts: prependToast(
            s.toasts,
            {
              title: active
                ? `Peringatan Dini BMKG (Tiruan): ${kecamatan}`
                : `Peringatan Dini Dicabut: ${kecamatan}`,
              message: active
                ? `Potensi hujan lebat dalam 2–3 jam ke depan. Titik di ${kecamatan} naik ke status Waspada.`
                : `Prakiraan cuaca ${kecamatan} kembali berawan normal.`,
              level: active ? 'waspada' : 'normal',
            },
            'toast-bmkg',
          ),
        });
      },

      toggleStationOffline: (stationId, offline) => {
        const s = get();
        const st = s.stations.find((item) => item.id === stationId);
        set({
          stations: s.stations.map((item) =>
            item.id === stationId ? { ...item, offline } : item,
          ),
          toasts: prependToast(
            s.toasts,
            {
              title: offline
                ? `Stasiun Offline: ${st?.nama ?? stationId}`
                : `Stasiun Kembali Online: ${st?.nama ?? stationId}`,
              message: offline
                ? 'Pengiriman telemetri dihentikan (simulasi gangguan).'
                : 'Koneksi sensor pulih kembali.',
              level: offline ? 'offline' : 'normal',
            },
            'toast-off',
          ),
        });
      },

      setPumpFault: (pumpId, fault) => {
        const s = get();
        const pump = s.pumps.find((p) => p.id === pumpId);
        const nowIso = toJakartaIso(s.simTimeMs);
        set({
          pumps: s.pumps.map((p) =>
            p.id === pumpId ? { ...p, status: fault ? 'gangguan' : 'mati' } : p,
          ),
          commandLogs: [
            {
              id: `CMD-${Date.now()}`,
              perangkatId: pumpId,
              aksi: fault ? 'Simulasi gangguan pompa' : 'Pemulihan gangguan pompa',
              oleh: 'sistem' as const,
              t: nowIso,
              alasan: 'Diatur melalui panel kontrol demo',
            },
            ...s.commandLogs,
          ].slice(0, 200),
          toasts: prependToast(
            s.toasts,
            {
              title: fault
                ? `Gangguan Perangkat: ${pump?.nama ?? pumpId}`
                : `Perangkat Pulih: ${pump?.nama ?? pumpId}`,
              message: fault
                ? 'Pompa mengalami gangguan teknis dan tidak dapat dinyalakan.'
                : 'Status pompa kembali siap dioperasikan.',
              level: fault ? 'siaga' : 'normal',
            },
            'toast-fault',
          ),
        });
      },

      togglePumpStatus: (pumpId, status, oleh, alasan) => {
        const s = get();
        const pump = s.pumps.find((p) => p.id === pumpId);
        if (!pump || pump.status === 'gangguan') return;
        const nowIso = toJakartaIso(s.simTimeMs);
        const aksi =
          status === 'menyala'
            ? `Menyalakan pompa (${pump.kapasitasM3s} m³/s)`
            : 'Mematikan pompa';

        set({
          pumps: s.pumps.map((p) => (p.id === pumpId ? { ...p, status } : p)),
          commandLogs: [
            {
              id: `CMD-${Date.now()}`,
              perangkatId: pumpId,
              aksi,
              oleh,
              t: nowIso,
              alasan: alasan || (status === 'menyala' ? 'Penanganan elevasi air' : 'Situasi terkendali'),
            },
            ...s.commandLogs,
          ].slice(0, 200),
          toasts: prependToast(
            s.toasts,
            {
              title: `${pump.nama}: ${status === 'menyala' ? 'Menyala' : 'Dimatikan'}`,
              message: `Perintah dicatat oleh ${oleh}.`,
              level: 'info',
            },
            'toast-pump',
          ),
        });
      },

      setPumpMode: (pumpId, mode, oleh, alasan) => {
        const s = get();
        const nowIso = toJakartaIso(s.simTimeMs);
        set({
          pumps: s.pumps.map((p) => (p.id === pumpId ? { ...p, mode } : p)),
          commandLogs: [
            {
              id: `CMD-${Date.now()}`,
              perangkatId: pumpId,
              aksi: `Ubah mode ke ${mode}`,
              oleh,
              t: nowIso,
              alasan,
            },
            ...s.commandLogs,
          ].slice(0, 200),
        });
      },

      setGatePosition: (gateId, posisiPersen, oleh, alasan) => {
        const s = get();
        const clamped = Math.max(0, Math.min(100, Math.round(posisiPersen)));
        const gate = s.gates.find((g) => g.id === gateId);
        const nowIso = toJakartaIso(s.simTimeMs);
        set({
          gates: s.gates.map((g) =>
            g.id === gateId ? { ...g, posisiPersen: clamped } : g,
          ),
          commandLogs: [
            {
              id: `CMD-${Date.now()}`,
              perangkatId: gateId,
              aksi: `Mengatur bukaan pintu air ke ${clamped}%`,
              oleh,
              t: nowIso,
              alasan: alasan || 'Pengaturan debit aliran',
            },
            ...s.commandLogs,
          ].slice(0, 200),
          toasts: prependToast(
            s.toasts,
            {
              title: `${gate?.nama ?? gateId}: ${clamped}%`,
              message: `Bukaan pintu air diperbarui oleh ${oleh}.`,
              level: 'info',
            },
            'toast-gate',
          ),
        });
      },

      setGateMode: (gateId, mode, oleh, alasan) => {
        const s = get();
        const nowIso = toJakartaIso(s.simTimeMs);
        set({
          gates: s.gates.map((g) => (g.id === gateId ? { ...g, mode } : g)),
          commandLogs: [
            {
              id: `CMD-${Date.now()}`,
              perangkatId: gateId,
              aksi: `Ubah mode pintu air ke ${mode}`,
              oleh,
              t: nowIso,
              alasan,
            },
            ...s.commandLogs,
          ].slice(0, 200),
        });
      },

      updateStationThresholds: (stationId, ambangSiagaCm, ambangBahayaCm) => {
        const s = get();
        set({
          stations: s.stations.map((st) =>
            st.id === stationId
              ? {
                  ...st,
                  ambangSiagaCm: Math.max(st.tinggiDasarCm + 5, ambangSiagaCm),
                  ambangBahayaCm: Math.max(ambangSiagaCm + 10, ambangBahayaCm),
                }
              : st,
          ),
          toasts: prependToast(
            s.toasts,
            {
              title: `Ambang Batas ${stationId} Diperbarui`,
              message: `Siaga ${ambangSiagaCm} cm • Bahaya ${ambangBahayaCm} cm`,
              level: 'info',
            },
            'toast-thresh',
          ),
        });
      },

      createTask: (input) => {
        const s = get();
        const nowIso = toJakartaIso(s.simTimeMs);
        const st = input.stationId
          ? s.stations.find((item) => item.id === input.stationId)
          : undefined;
        const officer = s.officers.find((o) => o.id === input.petugasId);

        const newTask: Task = {
          id: `TGS-${Date.now().toString().slice(-6)}`,
          alertId: input.alertId,
          reportId: input.reportId,
          stationId: input.stationId,
          petugasId: input.petugasId,
          judul: input.judul,
          lokasiText: input.lokasiText ?? st?.nama ?? 'Lokasi Lapangan Depok',
          lat: input.lat ?? st?.lat,
          lng: input.lng ?? st?.lng,
          status: 'dikirim',
          fotoIds: [],
          riwayat: [{ status: 'dikirim', t: nowIso }],
        };

        const updatedAlerts = input.alertId
          ? s.alerts.map((a) =>
              a.id === input.alertId && a.status === 'aktif'
                ? { ...a, status: 'ditangani' as const, ditanganiPada: nowIso }
                : a,
            )
          : s.alerts;

        const notif: Notification = {
          id: `NOTIF-TGS-${Date.now()}`,
          kanal: 'aplikasi',
          penerima: officer?.nama ?? input.petugasId,
          isi: `Tugas baru: ${input.judul} (${newTask.lokasiText})`,
          t: nowIso,
          alertId: input.alertId,
        };

        set({
          tasks: [newTask, ...s.tasks],
          alerts: updatedAlerts,
          notifications: [notif, ...s.notifications].slice(0, 200),
          toasts: prependToast(
            s.toasts,
            {
              title: `Tugas Dikirim ke ${officer?.nama ?? input.petugasId}`,
              message: input.judul,
              level: 'info',
            },
            'toast-tgs',
          ),
        });

        return newTask;
      },

      advanceTaskStatus: (taskId, nextStatus, opts) => {
        const s = get();
        const nowIso = toJakartaIso(s.simTimeMs);
        const task = s.tasks.find((t) => t.id === taskId);
        if (!task) return;

        const updatedTasks = s.tasks.map((t) => {
          if (t.id !== taskId) return t;
          return {
            ...t,
            status: nextStatus,
            catatan: opts?.catatan !== undefined ? opts.catatan : t.catatan,
            fotoIds: opts?.fotoIds ? [...t.fotoIds, ...opts.fotoIds] : t.fotoIds,
            riwayat: [...t.riwayat, { status: nextStatus, t: nowIso }],
          };
        });

        // If task linked to citizen report and finished, mark report finished too
        const updatedReports =
          nextStatus === 'selesai' && task.reportId
            ? s.citizenReports.map((r) =>
                r.id === task.reportId ? { ...r, status: 'selesai' as const } : r,
              )
            : s.citizenReports;

        const statusLabel =
          nextStatus === 'diterima'
            ? 'Diterima'
            : nextStatus === 'di_lokasi'
              ? 'Di Lokasi'
              : 'Selesai';

        set({
          tasks: updatedTasks,
          citizenReports: updatedReports,
          toasts: prependToast(
            s.toasts,
            {
              title: `Pembaruan Tugas (${statusLabel})`,
              message: `${task.judul}`,
              level: nextStatus === 'selesai' ? 'normal' : 'info',
            },
            'toast-task-upd',
          ),
        });
      },

      submitCitizenReport: (input) => {
        const s = get();
        const nowIso = toJakartaIso(s.simTimeMs);
        const newReport: CitizenReport = {
          id: `LAP-${Date.now().toString().slice(-5)}`,
          jenis: input.jenis,
          lat: input.lat,
          lng: input.lng,
          kecamatan: input.kecamatan ?? 'Kota Depok',
          keterangan: input.keterangan,
          fotoIds: input.fotoIds,
          t: nowIso,
          status: 'baru',
        };
        set({
          citizenReports: [newReport, ...s.citizenReports],
          toasts: prependToast(
            s.toasts,
            {
              title: `Laporan Warga Baru (${newReport.id})`,
              message: `${input.jenis.toUpperCase()}: ${input.keterangan.slice(0, 70)}`,
              level: 'waspada',
            },
            'toast-lap',
          ),
        });
        return newReport;
      },

      verifyCitizenReport: (reportId, status) => {
        const s = get();
        set({
          citizenReports: s.citizenReports.map((r) =>
            r.id === reportId ? { ...r, status } : r,
          ),
        });
      },

      convertReportToTask: (reportId, petugasId, judul) => {
        const s = get();
        const report = s.citizenReports.find((r) => r.id === reportId);
        if (!report) return;

        const jenisText =
          report.jenis === 'genangan'
            ? 'Penanganan genangan'
            : report.jenis === 'sumbatan'
              ? 'Pembersihan sumbatan'
              : 'Tindak lanjut laporan warga';

        get().createTask({
          reportId: report.id,
          petugasId,
          judul: judul || `${jenisText} (${report.id})`,
          lokasiText: `${report.kecamatan ?? 'Depok'} — ${report.keterangan.slice(0, 48)}`,
          lat: report.lat,
          lng: report.lng,
        });

        set({
          citizenReports: get().citizenReports.map((r) =>
            r.id === reportId ? { ...r, status: 'ditugaskan' as const } : r,
          ),
        });
      },

      markDrainageDredged: (assetId) => {
        const s = get();
        const nowIso = toJakartaIso(s.simTimeMs);
        const nowDate = nowIso.slice(0, 10);
        const nextMs = s.simTimeMs + 90 * 24 * 3600000;
        const nextDate = toJakartaIso(nextMs).slice(0, 10);
        const asset = s.drainageAssets.find((d) => d.id === assetId);
        const newLog: DrainageMaintenanceLog = {
          id: `DRN-LOG-${Date.now().toString().slice(-6)}`,
          assetId,
          jenis: 'pengerukan_sedimen',
          kondisiSetelah: 'baik',
          pelaksana: 'Tim Pemeliharaan PUPR',
          catatan: 'Pengerukan sedimen ditandai selesai melalui daftar aset drainase.',
          t: nowIso,
        };

        set({
          drainageLogs: [newLog, ...s.drainageLogs].slice(0, 200),
          drainageAssets: s.drainageAssets.map((d) =>
            d.id === assetId
              ? {
                  ...d,
                  kondisi: 'baik',
                  pengerukanTerakhir: nowDate,
                  pengerukanBerikutnya: nextDate,
                }
              : d,
          ),
          toasts: prependToast(
            s.toasts,
            {
              title: 'Pengerukan Ditandai Selesai',
              message: `${asset?.nama ?? assetId} berstatus Baik. Jadwal berikut: ${nextDate}.`,
              level: 'normal',
            },
            'toast-drn',
          ),
        });
      },

      recordDrainageMaintenance: (input) => {
        const s = get();
        const nowIso = toJakartaIso(s.simTimeMs);
        const todayDate = nowIso.slice(0, 10);
        const defaultNextDate = toJakartaIso(s.simTimeMs + 90 * 24 * 3600000).slice(
          0,
          10,
        );
        const nextDate = input.jadwalBerikutnya || defaultNextDate;
        const asset = s.drainageAssets.find((d) => d.id === input.assetId);

        const newLog: DrainageMaintenanceLog = {
          id: `DRN-LOG-${Date.now().toString().slice(-6)}`,
          assetId: input.assetId,
          jenis: input.jenis,
          kondisiSetelah: input.kondisiSetelah,
          pelaksana: input.pelaksana,
          catatan: input.catatan,
          t: nowIso,
        };

        const isDredgeOrClear =
          input.jenis === 'pengerukan_sedimen' || input.jenis === 'pembersihan_sampah';

        set({
          drainageLogs: [newLog, ...s.drainageLogs].slice(0, 200),
          drainageAssets: s.drainageAssets.map((d) =>
            d.id === input.assetId
              ? {
                  ...d,
                  kondisi: input.kondisiSetelah,
                  pengerukanTerakhir: isDredgeOrClear ? todayDate : d.pengerukanTerakhir,
                  pengerukanBerikutnya: nextDate,
                }
              : d,
          ),
          toasts: prependToast(
            s.toasts,
            {
              title: `Pemeliharaan ${input.assetId} Tercatat`,
              message: `${asset?.nama ?? input.assetId} (${input.kondisiSetelah.toUpperCase()}) • Jadwal berikutnya: ${nextDate}.`,
              level: input.kondisiSetelah === 'baik' ? 'normal' : 'waspada',
            },
            'toast-drn-maint',
          ),
        });
      },

      addCalibrationLog: (input) => {
        const s = get();
        const nowIso = toJakartaIso(s.simTimeMs);
        const log: CalibrationLog = {
          id: `KAL-${Date.now().toString().slice(-6)}`,
          stationId: input.stationId,
          petugasId: input.petugasId,
          nilaiSensorCm: input.nilaiSensorCm,
          nilaiManualCm: input.nilaiManualCm,
          catatan: input.catatan,
          t: nowIso,
        };
        set({
          calibrationLogs: [log, ...s.calibrationLogs].slice(0, 100),
          toasts: prependToast(
            s.toasts,
            {
              title: `Kalibrasi ${input.stationId} Tercatat`,
              message: `Ukur manual: ${input.nilaiManualCm} cm oleh ${input.petugasId}.`,
              level: 'info',
            },
            'toast-kal',
          ),
        });
      },

      recordStationInspection: (input) => {
        const s = get();
        const nowIso = toJakartaIso(s.simTimeMs);
        const todayDate = nowIso.slice(0, 10);
        const defaultNextDate = toJakartaIso(s.simTimeMs + 30 * 24 * 3600000).slice(
          0,
          10,
        );
        const nextDate = input.jadwalBerikutnya || defaultNextDate;

        const newLog: StationInspectionLog = {
          id: `INS-${Date.now().toString().slice(-6)}`,
          stationId: input.stationId,
          jenis: input.jenis,
          kondisi: input.kondisi,
          catatan: input.catatan,
          petugas: input.petugas,
          t: nowIso,
        };

        set({
          stationInspections: [newLog, ...s.stationInspections].slice(0, 200),
          stations: s.stations.map((st) =>
            st.id === input.stationId
              ? {
                  ...st,
                  inspeksiTerakhir: todayDate,
                  inspeksiBerikutnya: nextDate,
                }
              : st,
          ),
          toasts: prependToast(
            s.toasts,
            {
              title: `Inspeksi ${input.stationId} Tercatat`,
              message: `Kondisi: ${input.kondisi.replace('_', ' ')} • Jadwal berikutnya: ${nextDate}.`,
              level: input.kondisi === 'baik' ? 'normal' : 'waspada',
            },
            'toast-ins',
          ),
        });
      },

      updateStationInspectionSchedule: (stationId, inspeksiBerikutnya) => {
        const s = get();
        set({
          stations: s.stations.map((st) =>
            st.id === stationId ? { ...st, inspeksiBerikutnya } : st,
          ),
          toasts: prependToast(
            s.toasts,
            {
              title: `Jadwal Inspeksi ${stationId} Diperbarui`,
              message: `Jadwal inspeksi berikutnya: ${inspeksiBerikutnya}.`,
              level: 'info',
            },
            'toast-ins-sched',
          ),
        });
      },

      updateNotificationTemplates: (templates) =>
        set({ notificationTemplates: templates }),

      pushToast: (toast) =>
        set((s) => ({
          toasts: [
            { ...toast, id: `toast-${Date.now()}-${Math.random()}`, createdAt: Date.now() },
            ...s.toasts,
          ].slice(0, 6),
        })),

      dismissToast: (id) =>
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      setScriptedDemoState: (patch) =>
        set((s) => ({ scriptedDemo: { ...s.scriptedDemo, ...patch } })),

      resetDemoData: async () => {
        stopAlertSound();
        await clearAllPhotos();
        const fresh = createInitialPersistedSlice();
        applyThemeToDocument(fresh.theme);
        set({
          ...fresh,
          dismissedBahayaSig: null,
          toasts: [
            {
              id: `toast-reset-${Date.now()}`,
              title: 'Data Demo Direset',
              message: 'Seluruh data kembali ke kondisi awal simulasi.',
              level: 'info',
              createdAt: Date.now(),
            },
          ],
        });
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<PersistedSlice>;
        const seedById = new Map(SEED_STATIONS.map((st) => [st.id, st]));
        const migratedStations = persisted.stations
          ? persisted.stations.map((st) => {
              const seed = seedById.get(st.id);
              return seed
                ? {
                    ...st,
                    cctvUrl: seed.cctvUrl,
                    panoramaUrl: seed.panoramaUrl,
                    inspeksiTerakhir: st.inspeksiTerakhir ?? seed.inspeksiTerakhir,
                    inspeksiBerikutnya:
                      st.inspeksiBerikutnya ?? seed.inspeksiBerikutnya,
                  }
                : st;
            })
          : currentState.stations;
        const drainageSeedById = new Map(SEED_DRAINAGE.map((d) => [d.id, d]));
        const migratedDrainage = persisted.drainageAssets
          ? persisted.drainageAssets.map((d) => {
              const seed = drainageSeedById.get(d.id);
              return seed
                ? {
                    ...d,
                    panjangMeter: d.panjangMeter ?? seed.panjangMeter,
                    lebarMeter: d.lebarMeter ?? seed.lebarMeter,
                    kedalamanMeter: d.kedalamanMeter ?? seed.kedalamanMeter,
                    kapasitasM3: d.kapasitasM3 ?? seed.kapasitasM3,
                    catatanTeknis: d.catatanTeknis ?? seed.catatanTeknis,
                  }
                : d;
            })
          : currentState.drainageAssets;
        return {
          ...currentState,
          ...persisted,
          stations: migratedStations,
          drainageAssets: migratedDrainage,
          stationInspections:
            persisted.stationInspections ?? currentState.stationInspections,
          drainageLogs: persisted.drainageLogs ?? currentState.drainageLogs,
          soundEnabled: persisted.soundEnabled ?? currentState.soundEnabled,
        };
      },
      partialize: (state): PersistedSlice => ({
        activeRole: state.activeRole,
        selectedOfficerId: state.selectedOfficerId,
        selectedStationId: state.selectedStationId,
        theme: state.theme,
        soundEnabled: state.soundEnabled,
        simTimeMs: state.simTimeMs,
        simSpeed: state.simSpeed,
        stepIntervalMs: state.stepIntervalMs,
        simStepCount: state.simStepCount,
        simRngState: state.simRngState,
        stations: state.stations,
        readingsByStation: state.readingsByStation,
        hourlyByStation: state.hourlyByStation,
        pumps: state.pumps,
        gates: state.gates,
        alerts: state.alerts,
        tasks: state.tasks,
        citizenReports: state.citizenReports,
        drainageAssets: state.drainageAssets,
        commandLogs: state.commandLogs,
        notifications: state.notifications,
        incidents: state.incidents,
        forecasts: state.forecasts,
        calibrationLogs: state.calibrationLogs,
        stationInspections: state.stationInspections,
        drainageLogs: state.drainageLogs,
        rainEvents: state.rainEvents,
        inflowQueues: state.inflowQueues,
        notificationTemplates: state.notificationTemplates,
        demoUsers: state.demoUsers,
        officers: state.officers,
        scriptedDemo: state.scriptedDemo,
      }),
    },
  ),
);

// Cross-tab synchronization via BroadcastChannel('sbd') and storage event fallback
const SYNC_KEYS: (keyof PersistedSlice)[] = [
  'simTimeMs',
  'simSpeed',
  'stepIntervalMs',
  'simStepCount',
  'simRngState',
  'stations',
  'readingsByStation',
  'hourlyByStation',
  'pumps',
  'gates',
  'alerts',
  'tasks',
  'citizenReports',
  'drainageAssets',
  'commandLogs',
  'notifications',
  'incidents',
  'forecasts',
  'calibrationLogs',
  'stationInspections',
  'drainageLogs',
  'rainEvents',
  'inflowQueues',
  'notificationTemplates',
  'scriptedDemo',
  'theme',
];

function extractSharedSlice(state: AppState): Partial<PersistedSlice> {
  const out: Partial<PersistedSlice> = {};
  for (const k of SYNC_KEYS) {
    (out as Record<string, unknown>)[k] = state[k];
  }
  return out;
}

if (typeof window !== 'undefined') {
  useAppStore.subscribe((state, prevState) => {
    if (isApplyingExternalSync) return;
    let changed = false;
    for (const k of SYNC_KEYS) {
      if (state[k] !== prevState[k]) {
        changed = true;
        break;
      }
    }
    if (changed && broadcastChannel) {
      broadcastChannel.postMessage({
        type: 'SYNC_STATE',
        senderId: TAB_ID,
        payload: extractSharedSlice(state),
      });
    }
  });

  if (broadcastChannel) {
    broadcastChannel.onmessage = (event) => {
      const data = event.data as {
        type?: string;
        senderId?: string;
        payload?: Partial<PersistedSlice>;
      };
      if (data?.type === 'SYNC_STATE' && data.senderId !== TAB_ID && data.payload) {
        isApplyingExternalSync = true;
        if (data.payload.theme) {
          applyThemeToDocument(data.payload.theme);
        }
        useAppStore.setState(data.payload);
        isApplyingExternalSync = false;
      }
    };
  }

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue) as { state?: Partial<PersistedSlice> };
        if (parsed?.state) {
          const filtered: Partial<PersistedSlice> = {};
          for (const k of SYNC_KEYS) {
            if (k in parsed.state) {
              (filtered as Record<string, unknown>)[k] = parsed.state[k];
            }
          }
          isApplyingExternalSync = true;
          useAppStore.setState(filtered);
          isApplyingExternalSync = false;
        }
      } catch {
        // ignore malformed storage JSON
      }
    }
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (useAppStore.getState().theme === 'system') {
      applyThemeToDocument('system');
    }
  });
}
