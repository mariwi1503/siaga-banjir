import type { Role } from '../store/types';

export interface NavItem {
  to: string;
  label: string;
  roles: Role[];
  iconName:
    | 'command'
    | 'pimpinan'
    | 'titik'
    | 'cctv'
    | 'perangkat'
    | 'drainase'
    | 'kejadian'
    | 'laporan'
    | 'petugas'
    | 'warga'
    | 'tur'
    | 'analitik'
    | 'pengaturan';
}

export const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Pusat Kendali',
    roles: ['operator', 'bpbd'],
    iconName: 'command',
  },
  {
    to: '/pimpinan',
    label: 'Ringkasan Pimpinan',
    roles: ['pimpinan'],
    iconName: 'pimpinan',
  },
  {
    to: '/titik',
    label: 'Titik Pantau',
    roles: ['operator', 'bpbd'],
    iconName: 'titik',
  },
  {
    to: '/cctv',
    label: 'Galeri CCTV',
    roles: ['operator', 'bpbd', 'pimpinan'],
    iconName: 'cctv',
  },
  {
    to: '/perangkat',
    label: 'Pompa & Pintu Air',
    roles: ['operator'],
    iconName: 'perangkat',
  },
  {
    to: '/drainase',
    label: 'Drainase',
    roles: ['operator'],
    iconName: 'drainase',
  },
  {
    to: '/kejadian',
    label: 'Kejadian & Tugas',
    roles: ['operator', 'bpbd'],
    iconName: 'kejadian',
  },
  {
    to: '/laporan',
    label: 'Laporan Warga',
    roles: ['operator', 'bpbd'],
    iconName: 'laporan',
  },
  {
    to: '/petugas',
    label: 'Tampilan Petugas',
    roles: ['petugas'],
    iconName: 'petugas',
  },
  {
    to: '/warga',
    label: 'Formulir Warga',
    roles: ['warga'],
    iconName: 'warga',
  },
  {
    to: '/tur',
    label: 'Tur Virtual 360°',
    roles: ['operator', 'bpbd', 'pimpinan', 'petugas', 'warga'],
    iconName: 'tur',
  },
  {
    to: '/analitik',
    label: 'Analitik',
    roles: ['operator', 'pimpinan'],
    iconName: 'analitik',
  },
  {
    to: '/pengaturan',
    label: 'Pengaturan',
    roles: ['operator'],
    iconName: 'pengaturan',
  },
];

export const ROLE_LABEL: Record<Role, string> = {
  operator: 'Operator PUPR',
  bpbd: 'BPBD Depok',
  pimpinan: 'Wali Kota / Pimpinan',
  petugas: 'Petugas Lapangan',
  warga: 'Warga',
};

export const ROLE_DEFAULT_ROUTE: Record<Role, string> = {
  operator: '/',
  bpbd: '/',
  pimpinan: '/pimpinan',
  petugas: '/petugas',
  warga: '/warga',
};
