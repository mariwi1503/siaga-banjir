import type { Gate, Pump } from '../../store/types';

export const SEED_PUMPS: Pump[] = [
  {
    id: 'P-01',
    nama: 'Pompa Margonda',
    stationId: 'DPK-04',
    kapasitasM3s: 0.5,
    status: 'mati',
    mode: 'manual',
    jamOperasi: 1.5,
  },
  {
    id: 'P-02',
    nama: 'Pompa Kali Cabang',
    stationId: 'DPK-05',
    kapasitasM3s: 1.0,
    status: 'mati',
    mode: 'manual',
    jamOperasi: 2.0,
  },
  {
    id: 'P-03',
    nama: 'Pompa Kolam Retensi',
    stationId: 'DPK-09',
    kapasitasM3s: 1.5,
    status: 'mati',
    mode: 'otomatis',
    jamOperasi: 0.8,
  },
];

export const SEED_GATES: Gate[] = [
  {
    id: 'G-01',
    nama: 'Pintu Air Situ Pengarengan',
    stationId: 'DPK-03',
    posisiPersen: 20,
    mode: 'manual',
  },
  {
    id: 'G-02',
    nama: 'Pintu Air Kolam Retensi',
    stationId: 'DPK-09',
    posisiPersen: 0,
    mode: 'otomatis',
  },
];
