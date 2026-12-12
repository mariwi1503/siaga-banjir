import type { Station } from '../store/types';

export interface ScenarioPreset {
  id: string;
  nama: string;
  deskripsi: string;
  targetType: 'station' | 'kecamatan' | 'all';
  targetValue: string;
  durasiMenit: number;
  puncakMmPerLangkah: number;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'heavy-dpk05',
    nama: 'Hujan lebat di Kali Cabang Timur (DPK-05)',
    deskripsi: 'Membawa DPK-05 dari normal ke siaga lalu bahaya (< 2 mnt pada 1×).',
    targetType: 'station',
    targetValue: 'DPK-05',
    durasiMenit: 150,
    puncakMmPerLangkah: 6.5,
  },
  {
    id: 'heavy-dpk10',
    nama: 'Hujan lebat hulu Pesanggrahan (DPK-10)',
    deskripsi: 'Memicu kenaikan DPK-10 lalu merambat ke hilir DPK-02.',
    targetType: 'station',
    targetValue: 'DPK-10',
    durasiMenit: 160,
    puncakMmPerLangkah: 6.2,
  },
  {
    id: 'heavy-depok',
    nama: 'Hujan merata se-Depok',
    deskripsi: 'Curah hujan tinggi merata di seluruh 10 titik pantau Kota Depok.',
    targetType: 'all',
    targetValue: 'ALL',
    durasiMenit: 150,
    puncakMmPerLangkah: 5.2,
  },
];

export function matchRainTarget(
  station: Station,
  targetType: 'station' | 'kecamatan' | 'all',
  targetValue: string,
): boolean {
  if (targetType === 'all') return true;
  if (targetType === 'station') return station.id === targetValue;
  return station.kecamatan === targetValue;
}
