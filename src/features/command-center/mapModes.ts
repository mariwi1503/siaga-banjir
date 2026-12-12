import type { MapLayerOptions } from '../../components/DepokMap';

export type MapLayerMode =
  | 'titik'
  | 'perangkat'
  | 'drainase'
  | 'laporan'
  | 'petugas'
  | 'hujan';

export const MAP_MODE_OPTIONS: {
  id: MapLayerMode;
  label: string;
  heading: string;
  layers: MapLayerOptions;
}[] = [
  {
    id: 'titik',
    label: 'Titik Pantau',
    heading: 'Peta Sebaran Titik Pantau (10 Stasiun)',
    layers: {},
  },
  {
    id: 'perangkat',
    label: 'Pompa & Pintu',
    heading: 'Peta Lokasi Pompa Air & Pintu Air',
    layers: { hideStations: true, showDevices: true },
  },
  {
    id: 'drainase',
    label: 'Drainase',
    heading: 'Peta Jaringan & Aset Drainase',
    layers: { hideStations: true, showDrainage: true },
  },
  {
    id: 'laporan',
    label: 'Laporan Warga',
    heading: 'Peta Sebaran Laporan Warga',
    layers: { hideStations: true, showReports: true },
  },
  {
    id: 'petugas',
    label: 'Petugas & Tugas',
    heading: 'Peta Posisi Petugas & Lokasi Tugas Aktif',
    layers: { hideStations: true, showOfficers: true },
  },
  {
    id: 'hujan',
    label: 'Area Hujan',
    heading: 'Peta Sebaran Area Hujan Aktif',
    layers: { hideStations: true, showRainAreas: true },
  },
];

export type ControlRoomMapMode = MapLayerMode | 'gabungan';

/** Tab lapisan peta pada mode layar penuh ruang kendali. */
export const CONTROL_ROOM_MAP_MODES: {
  id: ControlRoomMapMode;
  label: string;
  heading: string;
  layers: MapLayerOptions;
}[] = [
  {
    id: 'gabungan',
    label: 'Gabungan',
    heading: 'Titik pantau, pompa, pintu air, laporan warga & area hujan',
    layers: { showDevices: true, showRainAreas: true, showReports: true },
  },
  ...MAP_MODE_OPTIONS,
];
