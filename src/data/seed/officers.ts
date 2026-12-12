import type { DemoUser, NotificationTemplates, Officer } from '../../store/types';

export const SEED_OFFICERS: Officer[] = [
  {
    id: 'PTG-A',
    nama: 'Petugas A',
    wilayah: 'Beji & Margonda',
    lat: -6.373,
    lng: 106.827,
    telepon: '0812-0001-0101',
  },
  {
    id: 'PTG-B',
    nama: 'Petugas B',
    wilayah: 'Pancoran Mas',
    lat: -6.398,
    lng: 106.819,
    telepon: '0812-0001-0102',
  },
  {
    id: 'PTG-C',
    nama: 'Petugas C',
    wilayah: 'Cimanggis & Sukmajaya',
    lat: -6.391,
    lng: 106.863,
    telepon: '0812-0001-0103',
  },
  {
    id: 'PTG-D',
    nama: 'Petugas D',
    wilayah: 'Cinere & Limo',
    lat: -6.349,
    lng: 106.789,
    telepon: '0812-0001-0104',
  },
  {
    id: 'PTG-E',
    nama: 'Petugas E',
    wilayah: 'Sawangan & Cilodong',
    lat: -6.425,
    lng: 106.807,
    telepon: '0812-0001-0105',
  },
];

export const SEED_DEMO_USERS: DemoUser[] = [
  {
    id: 'USR-01',
    nama: 'Wali Kota Depok (Simulasi)',
    jabatan: 'Pimpinan Daerah',
    peran: 'pimpinan',
    wilayah: 'Kota Depok',
  },
  {
    id: 'USR-02',
    nama: 'Operator Ruang Kendali PUPR',
    jabatan: 'Operator Dinas PUPR',
    peran: 'operator',
    wilayah: 'Seluruh Kecamatan',
  },
  {
    id: 'USR-03',
    nama: 'Koordinator Pusdalops BPBD',
    jabatan: 'Analis Kebencanaan BPBD',
    peran: 'bpbd',
    wilayah: 'Kota Depok',
  },
  {
    id: 'USR-04',
    nama: 'Tim Reaksi Cepat Lapangan',
    jabatan: 'Petugas Lapangan (A–E)',
    peran: 'petugas',
    wilayah: 'Kecamatan Masing-masing',
  },
  {
    id: 'USR-05',
    nama: 'Warga Kota Depok (Simulasi)',
    jabatan: 'Pelapor Masyarakat',
    peran: 'warga',
    wilayah: 'Kota Depok',
  },
];

export const DEFAULT_NOTIFICATION_TEMPLATES: NotificationTemplates = {
  waspada:
    '[PRAKIRAAN WASPADA] {titik} ({kecamatan}): potensi hujan lebat dalam 3 jam ke depan. Tinggi air saat ini {tinggi} cm.',
  siaga:
    '[PERINGATAN SIAGA] {titik} mencapai {tinggi} cm (ambang siaga {ambang} cm) pada {waktu}. Petugas wilayah harap bersiap.',
  bahaya:
    '[DARURAT BAHAYA] {titik} naik ke {tinggi} cm (ambang bahaya {ambang} cm) pada {waktu}! Segera cek pompa/pintu air dan lokasi.',
  selesai:
    '[SELESAI] {titik} telah kembali normal ({tinggi} cm) selama 30 menit. Peringatan ditutup pada {waktu}.',
};
