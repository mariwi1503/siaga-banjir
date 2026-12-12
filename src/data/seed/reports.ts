import { toJakartaIso } from '../../lib/time';
import type { CitizenReport } from '../../store/types';

export function buildInitialCitizenReports(simNowMs: number): CitizenReport[] {
  return [
    {
      id: 'LAP-101',
      jenis: 'sumbatan',
      lat: -6.373,
      lng: 106.816,
      kecamatan: 'Beji',
      keterangan: 'Sampah dan ranting menumpuk di mulut gorong-gorong Jl. H. Terin, aliran melambat.',
      fotoIds: [],
      t: toJakartaIso(simNowMs - 85 * 60000),
      status: 'baru',
    },
    {
      id: 'LAP-102',
      jenis: 'genangan',
      lat: -6.404,
      lng: 106.81,
      kecamatan: 'Pancoran Mas',
      keterangan: 'Genangan sekitar 20 cm di bahu jalan dekat jembatan Kali Cabang Timur saat hujan sore kemarin.',
      fotoIds: [],
      t: toJakartaIso(simNowMs - 14 * 3600000),
      status: 'terverifikasi',
    },
    {
      id: 'LAP-103',
      jenis: 'sumbatan',
      lat: -6.429,
      lng: 106.846,
      kecamatan: 'Cilodong',
      keterangan: 'Sedimentasi lumpur di saluran tersier Cilodong sudah dibersihkan tim PU.',
      fotoIds: [],
      t: toJakartaIso(simNowMs - 40 * 3600000),
      status: 'selesai',
    },
  ];
}
