import { SEED_DRAINAGE } from '../data/seed/drainage';
import { createSeededRandom } from '../lib/seedRandom';
import { getJakartaHour, toJakartaHourIso, toJakartaIso } from '../lib/time';
import type {
  Alert,
  CommandLog,
  DrainageAsset,
  DrainageMaintenanceLog,
  HourlyAggregate,
  Incident,
  Notification,
  Reading,
  Station,
  StationInspectionLog,
  Task,
} from '../store/types';

export const INITIAL_SIM_TIME_MS = Date.parse('2026-12-09T14:00:00+07:00');
export const SIM_STEP_MS = 5 * 60 * 1000;

interface HistorySeedOutput {
  readingsByStation: Record<string, Reading[]>;
  hourlyByStation: Record<string, HourlyAggregate[]>;
  alerts: Alert[];
  incidents: Incident[];
  tasks: Task[];
  commandLogs: CommandLog[];
  notifications: Notification[];
  stationInspections: StationInspectionLog[];
  drainageLogs: DrainageMaintenanceLog[];
}

/**
 * Generates deterministic 30-day hourly aggregates and 24-hour 5-minute readings,
 * including 3 historical rain events and 1 completed flood incident so charts
 * and analytics are populated on initial load.
 */
export function generateDeterministicHistory(
  stations: Station[],
  drainageAssets: DrainageAsset[] = SEED_DRAINAGE,
): HistorySeedOutput {
  const rand = createSeededRandom(20261209);
  const readingsByStation: Record<string, Reading[]> = {};
  const hourlyByStation: Record<string, HourlyAggregate[]> = {};

  const nowMs = INITIAL_SIM_TIME_MS;
  const thirtyDaysHours = 30 * 24;
  const detailedWindowStart = nowMs - 24 * 3600000;

  // Historical rain windows relative to nowMs (in hours ago)
  const rainWindows = [
    { startAgoH: 138, durH: 3, intensity: 1.0, focusStations: ['DPK-01', 'DPK-05'] }, // ~5.7d ago
    { startAgoH: 54, durH: 4, intensity: 1.75, focusStations: ['DPK-05', 'DPK-04', 'DPK-01'] }, // ~2.2d ago (flood incident)
    { startAgoH: 18, durH: 2.5, intensity: 0.85, focusStations: ['DPK-08', 'DPK-10', 'DPK-02'] }, // 18h ago
    { startAgoH: 240, durH: 3, intensity: 1.2, focusStations: ['DPK-03', 'DPK-09'] }, // 10d ago
    { startAgoH: 420, durH: 2.5, intensity: 1.1, focusStations: ['DPK-06', 'DPK-02'] }, // 17d ago
    { startAgoH: 600, durH: 3.5, intensity: 1.35, focusStations: ['DPK-01', 'DPK-05', 'DPK-07'] }, // 25d ago
  ];

  for (const st of stations) {
    const hourlyList: HourlyAggregate[] = [];
    const detailedList: Reading[] = [];

    let currentLevel = st.tinggiDasarCm;
    let currentBat = 12.7 + (rand() - 0.5) * 0.3;

    // 1. Generate 30 days of hourly aggregates
    for (let hOffset = thirtyDaysHours; hOffset >= 1; hOffset -= 1) {
      const hourMs = nowMs - hOffset * 3600000;
      const hourIso = toJakartaHourIso(hourMs);

      let rainMmHour = 0;
      for (const w of rainWindows) {
        const startH = w.startAgoH;
        const endH = w.startAgoH - w.durH;
        if (hOffset <= startH && hOffset >= endH) {
          const progress = (startH - hOffset) / Math.max(1, w.durH);
          const bell = Math.sin(Math.PI * Math.min(1, Math.max(0.05, progress)));
          const isFocus = w.focusStations.includes(st.id);
          rainMmHour += (isFocus ? 22 : 9) * w.intensity * bell + rand() * 3;
        }
      }

      const targetBoost =
        rainMmHour > 0
          ? (rainMmHour / 26) * (st.ambangSiagaCm - st.tinggiDasarCm) * 1.18
          : 0;
      currentLevel =
        currentLevel * 0.72 + (st.tinggiDasarCm + targetBoost) * 0.28 + (rand() - 0.5) * 3;
      currentLevel = Math.max(st.tinggiDasarCm - 4, currentLevel);

      hourlyList.push({
        stationId: st.id,
        hourIso,
        avgWaterLevelCm: Math.round(currentLevel),
        maxWaterLevelCm: Math.round(currentLevel + (rainMmHour > 12 ? 8 : 2)),
        totalRainfallMm: Number(rainMmHour.toFixed(1)),
      });
    }

    // 2. Generate detailed 5-minute readings for the last 24 hours (288 steps)
    let level5m = st.tinggiDasarCm;
    for (let step = 0; step <= 288; step += 1) {
      const tMs = detailedWindowStart + step * SIM_STEP_MS;
      const agoH = (nowMs - tMs) / 3600000;
      const hourJkt = getJakartaHour(tMs);

      let stepRain = 0;
      // 18h ago rain window falls inside last 24h
      if (agoH <= 18 && agoH >= 15.5) {
        const prog = (18 - agoH) / 2.5;
        const bell = Math.sin(Math.PI * Math.min(1, Math.max(0.05, prog)));
        const isFocus = ['DPK-08', 'DPK-10', 'DPK-02'].includes(st.id);
        stepRain = Number(((isFocus ? 2.8 : 1.0) * bell).toFixed(1));
      }

      const inflowBoost =
        agoH <= 17.3 && agoH >= 14.5
          ? (['DPK-08', 'DPK-10', 'DPK-02'].includes(st.id) ? 55 : 22) *
            Math.sin(Math.PI * Math.min(1, Math.max(0.02, (17.3 - agoH) / 2.8)))
          : 0;

      const target = st.tinggiDasarCm + inflowBoost;
      level5m = level5m * 0.85 + target * 0.15 + (rand() - 0.5) * 2.2;
      level5m = Math.max(st.tinggiDasarCm - 3, level5m);

      // Battery diurnal cycle
      if (hourJkt >= 6 && hourJkt <= 17) {
        currentBat = Math.min(13.3, currentBat + 0.012);
      } else {
        currentBat = Math.max(12.1, currentBat - 0.008);
      }

      const isDrop = rand() < 0.008 && step < 285;
      detailedList.push({
        stationId: st.id,
        t: toJakartaIso(tMs),
        waterLevelCm: isDrop ? null : Math.round(level5m),
        rainfallMm: stepRain,
        batteryV: Number(currentBat.toFixed(2)),
        signalDbm: Math.round(-68 - rand() * 14),
      });
    }

    readingsByStation[st.id] = detailedList;
    hourlyByStation[st.id] = hourlyList;
  }

  // Historical closed alerts & completed flood incident (~54h ago at DPK-05 & DPK-01)
  const incStart = toJakartaIso(nowMs - 53 * 3600000);
  const incEnd = toJakartaIso(nowMs - 49 * 3600000);

  const alerts: Alert[] = [
    {
      id: 'ALT-HIST-01',
      stationId: 'DPK-05',
      level: 'bahaya',
      sumber: 'sensor',
      mulai: incStart,
      ditanganiPada: toJakartaIso(nowMs - 52.5 * 3600000),
      selesai: incEnd,
      puncakCm: 236,
      status: 'selesai',
    },
    {
      id: 'ALT-HIST-02',
      stationId: 'DPK-01',
      level: 'siaga',
      sumber: 'sensor',
      mulai: toJakartaIso(nowMs - 52.6 * 3600000),
      ditanganiPada: toJakartaIso(nowMs - 52 * 3600000),
      selesai: toJakartaIso(nowMs - 49.5 * 3600000),
      puncakCm: 328,
      status: 'selesai',
    },
    {
      id: 'ALT-HIST-03',
      stationId: 'DPK-08',
      level: 'siaga',
      sumber: 'sensor',
      mulai: toJakartaIso(nowMs - 17 * 3600000),
      ditanganiPada: toJakartaIso(nowMs - 16.5 * 3600000),
      selesai: toJakartaIso(nowMs - 14.5 * 3600000),
      puncakCm: 84,
      status: 'selesai',
    },
  ];

  const incidents: Incident[] = [
    {
      id: 'INC-HIST-01',
      alertIds: ['ALT-HIST-01', 'ALT-HIST-02'],
      stationIds: ['DPK-05', 'DPK-01'],
      mulai: incStart,
      selesai: incEnd,
      puncakCm: 236,
      tindakan: [
        'Menyalakan Pompa Kali Cabang (P-02)',
        'Penugasan Petugas B cek pintu air & gorong-gorong Pancoran Mas',
        'Peringatan dini WhatsApp terkirim ke pimpinan & warga sekitar',
      ],
    },
    {
      id: 'INC-HIST-02',
      alertIds: ['ALT-HIST-03'],
      stationIds: ['DPK-08'],
      mulai: toJakartaIso(nowMs - 17 * 3600000),
      selesai: toJakartaIso(nowMs - 14.5 * 3600000),
      puncakCm: 84,
      tindakan: [
        'Penugasan Petugas E pembersihan sampah saluran Cilodong',
      ],
    },
  ];

  const tasks: Task[] = [
    {
      id: 'TGS-HIST-01',
      alertId: 'ALT-HIST-01',
      stationId: 'DPK-05',
      petugasId: 'PTG-B',
      judul: 'Pemeriksaan luapan & sumbatan Kali Cabang Timur',
      lokasiText: 'Kali Cabang Timur, Pancoran Mas',
      lat: -6.405,
      lng: 106.808,
      status: 'selesai',
      catatan: 'Pompa P-02 beroperasi normal, sampah ranting dibersihkan dari saringan.',
      fotoIds: [],
      riwayat: [
        { status: 'dikirim', t: toJakartaIso(nowMs - 52.8 * 3600000) },
        { status: 'diterima', t: toJakartaIso(nowMs - 52.7 * 3600000) },
        { status: 'di_lokasi', t: toJakartaIso(nowMs - 52.4 * 3600000) },
        { status: 'selesai', t: toJakartaIso(nowMs - 50.2 * 3600000) },
      ],
    },
    {
      id: 'TGS-HIST-02',
      alertId: 'ALT-HIST-03',
      stationId: 'DPK-08',
      petugasId: 'PTG-E',
      judul: 'Cek saluran tersier Cilodong saat hujan malam',
      lokasiText: 'Saluran Tersier Cilodong',
      lat: -6.43,
      lng: 106.845,
      status: 'selesai',
      catatan: 'Aliran kembali lancar setelah pengangkatan sedimentasi ringan.',
      fotoIds: [],
      riwayat: [
        { status: 'dikirim', t: toJakartaIso(nowMs - 16.8 * 3600000) },
        { status: 'diterima', t: toJakartaIso(nowMs - 16.7 * 3600000) },
        { status: 'di_lokasi', t: toJakartaIso(nowMs - 16.3 * 3600000) },
        { status: 'selesai', t: toJakartaIso(nowMs - 15.1 * 3600000) },
      ],
    },
  ];

  const commandLogs: CommandLog[] = [
    {
      id: 'CMD-HIST-01',
      perangkatId: 'P-02',
      aksi: 'Menyalakan pompa (1.0 m³/s)',
      oleh: 'operator',
      t: toJakartaIso(nowMs - 52.5 * 3600000),
      alasan: 'Tinggi air Kali Cabang Timur melampaui ambang siaga',
    },
    {
      id: 'CMD-HIST-02',
      perangkatId: 'P-02',
      aksi: 'Mematikan pompa',
      oleh: 'operator',
      t: toJakartaIso(nowMs - 49.8 * 3600000),
      alasan: 'Debit surut di bawah ambang normal',
    },
    {
      id: 'CMD-HIST-03',
      perangkatId: 'G-01',
      aksi: 'Mengatur bukaan pintu air ke 20%',
      oleh: 'operator',
      t: toJakartaIso(nowMs - 20 * 3600000),
      alasan: 'Pengaturan rutin elevasi Situ Pengarengan',
    },
  ];

  const notifications: Notification[] = [
    {
      id: 'NOTIF-HIST-01',
      kanal: 'whatsapp',
      penerima: 'Petugas B & Pimpinan Daerah',
      isi: '[DARURAT BAHAYA] Kali Cabang Timur naik ke 236 cm (ambang bahaya 220 cm). Pompa P-02 diaktifkan.',
      t: toJakartaIso(nowMs - 52.5 * 3600000),
      alertId: 'ALT-HIST-01',
    },
    {
      id: 'NOTIF-HIST-02',
      kanal: 'whatsapp',
      penerima: 'Operator PUPR & BPBD Depok',
      isi: '[SELESAI] Kali Cabang Timur telah kembali normal selama 30 menit. Peringatan ditutup.',
      t: incEnd,
      alertId: 'ALT-HIST-01',
    },
  ];

  const stationInspections: StationInspectionLog[] = stations.map((st, idx) => {
    const baseDate = st.inspeksiTerakhir ?? '2026-11-25';
    const officerNames = ['Petugas A', 'Petugas B', 'Petugas C', 'Petugas D', 'Petugas E'];
    const jenisList: StationInspectionLog['jenis'][] = [
      'inspeksi_kondisi',
      'pembersihan_sensor',
      'kalibrasi_papan_duga',
      'perawatan_aki_panel',
    ];
    const needAttention = st.id === 'DPK-05' || st.id === 'DPK-07';
    return {
      id: `INS-HIST-${st.id}`,
      stationId: st.id,
      jenis: jenisList[idx % jenisList.length],
      kondisi: needAttention ? 'perlu_perhatian' : 'baik',
      catatan: needAttention
        ? 'Perlu pembersihan lumut & pengecekan ulang saringan sensor.'
        : 'Kondisi fisik sensor, papan duga, dan panel surya dalam keadaan baik.',
      petugas: officerNames[idx % officerNames.length],
      t: `${baseDate}T09:30:00+07:00`,
    };
  });

  const drainageLogs: DrainageMaintenanceLog[] = drainageAssets.map((asset, idx) => {
    const baseDate = asset.pengerukanTerakhir ?? '2026-08-15';
    const officerNames = ['Petugas A', 'Petugas B', 'Petugas C', 'Petugas D', 'Petugas E'];
    const jenisList: DrainageMaintenanceLog['jenis'][] = [
      'pengerukan_sedimen',
      'pembersihan_sampah',
      'inspeksi_saluran',
    ];
    return {
      id: `DRN-HIST-${asset.id}`,
      assetId: asset.id,
      jenis: jenisList[idx % jenisList.length],
      kondisiSetelah: 'baik',
      pelaksana: officerNames[idx % officerNames.length],
      catatan: 'Pengerukan dan pembersihan berkala selesai dilaksanakan sesuai jadwal.',
      t: `${baseDate}T10:15:00+07:00`,
    };
  });

  return {
    readingsByStation,
    hourlyByStation,
    alerts,
    incidents,
    tasks,
    commandLogs,
    notifications,
    stationInspections,
    drainageLogs,
  };
}
