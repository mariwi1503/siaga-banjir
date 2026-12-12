import type { DrainageAsset, DrainageMaintenanceType } from '../../store/types';

export const DRAINAGE_KONDISI_STYLE: Record<DrainageAsset['kondisi'], string> = {
  baik: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700',
  sedimentasi:
    'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700',
  tersumbat:
    'bg-red-50 text-red-800 border-red-300 dark:bg-red-950/60 dark:text-red-200 dark:border-red-700',
};

export const DRAINAGE_KONDISI_LABEL: Record<DrainageAsset['kondisi'], string> = {
  baik: 'Baik',
  sedimentasi: 'Sedimentasi',
  tersumbat: 'Tersumbat',
};

export const DRAINAGE_JENIS_LABEL: Record<DrainageAsset['jenis'], string> = {
  saluran_primer: 'Saluran Primer',
  saluran_sekunder: 'Saluran Sekunder',
  gorong_gorong: 'Gorong-Gorong',
  situ: 'Situ',
  kolam_retensi: 'Kolam Retensi',
};

export const DRAINAGE_MAINTENANCE_LABEL: Record<DrainageMaintenanceType, string> = {
  pengerukan_sedimen: 'Pengerukan Sedimen',
  pembersihan_sampah: 'Pembersihan Sampah / Sumbatan',
  inspeksi_saluran: 'Inspeksi Kondisi Saluran',
  perbaikan_dinding: 'Perbaikan Dinding / Struktur',
};
