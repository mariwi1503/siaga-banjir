import type { KecamatanForecast, Reading, Station, Status } from '../store/types';

export const STATUS_ORDER: Record<Status, number> = {
  bahaya: 4,
  siaga: 3,
  waspada: 2,
  offline: 1,
  normal: 0,
};

export const STATUS_LABEL: Record<Status, string> = {
  normal: 'Normal',
  waspada: 'Waspada',
  siaga: 'Siaga',
  bahaya: 'Bahaya',
  offline: 'Offline',
};

export const STATUS_COLOR_HEX: Record<Status, string> = {
  normal: '#15803D', // green-700
  waspada: '#0284C7', // sky-600 (biru muda yang kontras >4.5:1 dengan teks putih)
  siaga: '#D97706', // amber-600
  bahaya: '#DC2626', // red-600
  offline: '#64748B', // slate-500
};

export const STATUS_BADGE_CLASSES: Record<Status, string> = {
  normal:
    'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35',
  waspada:
    'bg-sky-50 text-sky-800 border-sky-300 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/40',
  siaga:
    'bg-amber-50 text-amber-900 border-amber-400 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/45',
  bahaya:
    'bg-red-50 text-red-800 border-red-400 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/60',
  offline:
    'bg-slate-100 text-slate-700 border-slate-300 border-dashed dark:bg-slate-600/30 dark:text-slate-200 dark:border-slate-400/50',
};

export function getLatestValidReading(readings: Reading[]): Reading | undefined {
  for (let i = readings.length - 1; i >= 0; i -= 1) {
    if (readings[i].waterLevelCm !== null) {
      return readings[i];
    }
  }
  return undefined;
}

export function getLatestReading(readings: Reading[]): Reading | undefined {
  return readings.length > 0 ? readings[readings.length - 1] : undefined;
}

/**
 * Menghitung status stasiun sesuai aturan di role.md:
 * 1. `offline` jika flag offline aktif ATAU tidak ada pembacaan valid > 15 menit waktu simulasi.
 * 2. `bahaya` jika tinggi air >= ambangBahayaCm.
 * 3. `siaga` jika tinggi air >= ambangSiagaCm.
 * 4. `waspada` jika prakiraan hujan lebat (atau peringatan dini) untuk kecamatan stasiun dalam 3 jam ke depan.
 * 5. Selain itu `normal`.
 */
export function computeStationStatus(
  station: Station,
  stationReadings: Reading[],
  simNowMs: number,
  forecasts: KecamatanForecast[],
): Status {
  if (station.offline) return 'offline';

  const latestValid = getLatestValidReading(stationReadings);
  if (!latestValid) return 'offline';

  const ageMinutes = (simNowMs - Date.parse(latestValid.t)) / 60000;
  if (ageMinutes > 15) return 'offline';

  const level = latestValid.waterLevelCm ?? station.tinggiDasarCm;
  if (level >= station.ambangBahayaCm) return 'bahaya';
  if (level >= station.ambangSiagaCm) return 'siaga';

  const fc = forecasts.find((f) => f.kecamatan === station.kecamatan);
  if (fc && (fc.peringatanDiniBmkg || fc.prakiraan3Jam === 'hujan_lebat')) {
    return 'waspada';
  }

  return 'normal';
}

export function computeWaterTrend(stationReadings: Reading[]): 'naik' | 'turun' | 'stabil' {
  const valid = stationReadings.filter((r) => r.waterLevelCm !== null);
  if (valid.length < 3) return 'stabil';
  const curr = valid[valid.length - 1].waterLevelCm ?? 0;
  const prev = valid[valid.length - 3].waterLevelCm ?? curr;
  const diff = curr - prev;
  if (diff >= 3) return 'naik';
  if (diff <= -3) return 'turun';
  return 'stabil';
}

export function sumRainfallMinutes(
  stationReadings: Reading[],
  simNowMs: number,
  minutes: number,
): number {
  const cutoff = simNowMs - minutes * 60000;
  let sum = 0;
  for (let i = stationReadings.length - 1; i >= 0; i -= 1) {
    const r = stationReadings[i];
    const t = Date.parse(r.t);
    if (t < cutoff) break;
    sum += r.rainfallMm;
  }
  return Number(sum.toFixed(1));
}

/**
 * Mengembalikan tanda pengenal unik (urutan ID stasiun) bagi stasiun yang
 * sedang berstatus 'bahaya', atau string kosong jika tidak ada.
 */
export function getBahayaSignature(
  stations: Station[],
  readingsByStation: Record<string, Reading[]>,
  simNowMs: number,
  forecasts: KecamatanForecast[],
): string {
  const ids: string[] = [];
  for (const st of stations) {
    if (
      computeStationStatus(
        st,
        readingsByStation[st.id] ?? [],
        simNowMs,
        forecasts,
      ) === 'bahaya'
    ) {
      ids.push(st.id);
    }
  }
  return ids.sort().join(',');
}
