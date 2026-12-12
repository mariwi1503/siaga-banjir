export type StationType = 'sungai' | 'situ' | 'saluran' | 'kolam_retensi';
export type Status = 'normal' | 'waspada' | 'siaga' | 'bahaya' | 'offline';
export type Role = 'pimpinan' | 'operator' | 'bpbd' | 'petugas' | 'warga';

export interface Station {
  id: string;
  nama: string;
  jenis: StationType;
  kecamatan: string;
  lat: number;
  lng: number;
  punyaAwlr: boolean;
  punyaArr: boolean;
  punyaCctv: boolean;
  tinggiDasarCm: number;
  ambangSiagaCm: number;
  ambangBahayaCm: number;
  hilirKe?: string;
  panoramaUrl?: string;
  cctvUrl?: string;
  offline?: boolean;
  inspeksiTerakhir?: string; // YYYY-MM-DD
  inspeksiBerikutnya?: string; // YYYY-MM-DD
}

export interface Reading {
  stationId: string;
  t: string; // ISO 8601 +07:00
  waterLevelCm: number | null; // null = pembacaan hilang
  rainfallMm: number; // per langkah simulasi (5 menit)
  batteryV: number;
  signalDbm: number;
}

export interface HourlyAggregate {
  stationId: string;
  hourIso: string; // YYYY-MM-DDTHH:00:00+07:00
  avgWaterLevelCm: number;
  maxWaterLevelCm: number;
  totalRainfallMm: number;
}

export interface Pump {
  id: string;
  nama: string;
  stationId: string;
  kapasitasM3s: number;
  status: 'menyala' | 'mati' | 'gangguan';
  mode: 'otomatis' | 'manual';
  jamOperasi: number;
}

export interface Gate {
  id: string;
  nama: string;
  stationId: string;
  posisiPersen: number;
  mode: 'otomatis' | 'manual';
}

export interface Alert {
  id: string;
  stationId: string;
  level: 'waspada' | 'siaga' | 'bahaya';
  sumber: 'sensor' | 'prakiraan' | 'warga';
  mulai: string;
  selesai?: string;
  puncakCm?: number;
  status: 'aktif' | 'ditangani' | 'selesai';
  ditanganiPada?: string;
  normalSejak?: string; // dipakai simulasi untuk auto-close 30 menit normal
}

export interface Task {
  id: string;
  alertId?: string;
  reportId?: string;
  stationId?: string;
  petugasId: string;
  judul: string;
  lokasiText?: string;
  lat?: number;
  lng?: number;
  status: 'dikirim' | 'diterima' | 'di_lokasi' | 'selesai';
  catatan?: string;
  fotoIds: string[];
  riwayat: { status: string; t: string }[];
}

export interface CitizenReport {
  id: string;
  jenis: 'genangan' | 'sumbatan' | 'lainnya';
  lat: number;
  lng: number;
  kecamatan?: string;
  keterangan: string;
  fotoIds: string[];
  t: string;
  status: 'baru' | 'terverifikasi' | 'ditolak' | 'ditugaskan' | 'selesai';
}

export interface DrainageAsset {
  id: string;
  nama: string;
  jenis: 'saluran_primer' | 'saluran_sekunder' | 'gorong_gorong' | 'situ' | 'kolam_retensi';
  kecamatan: string;
  geometri: [number, number][];
  kondisi: 'baik' | 'sedimentasi' | 'tersumbat';
  pengerukanTerakhir?: string;
  pengerukanBerikutnya?: string;
  panjangMeter?: number;
  lebarMeter?: number;
  kedalamanMeter?: number;
  kapasitasM3?: number;
  catatanTeknis?: string;
}

export type DrainageMaintenanceType =
  | 'pengerukan_sedimen'
  | 'pembersihan_sampah'
  | 'inspeksi_saluran'
  | 'perbaikan_dinding';

export interface DrainageMaintenanceLog {
  id: string;
  assetId: string;
  jenis: DrainageMaintenanceType;
  kondisiSetelah: DrainageAsset['kondisi'];
  pelaksana: string;
  catatan: string;
  t: string; // ISO 8601 +07:00
}

export interface CommandLog {
  id: string;
  perangkatId: string;
  aksi: string;
  oleh: Role | 'sistem';
  t: string;
  alasan?: string;
}

export interface Notification {
  id: string;
  kanal: 'whatsapp' | 'aplikasi';
  penerima: string;
  isi: string;
  t: string;
  alertId?: string;
}

export interface Incident {
  id: string;
  alertIds: string[];
  stationIds: string[];
  mulai: string;
  selesai?: string;
  puncakCm: number;
  tindakan: string[];
}

export interface Officer {
  id: string;
  nama: string;
  wilayah: string;
  lat: number;
  lng: number;
  telepon: string;
}

export type WeatherCondition = 'cerah' | 'berawan' | 'hujan_ringan' | 'hujan_lebat';

export interface KecamatanForecast {
  kecamatan: string;
  kondisiSaatIni: WeatherCondition;
  prakiraan3Jam: WeatherCondition;
  peringatanDiniBmkg: boolean;
  jamPeringatanMulai?: string;
  slots24Jam: { jam: string; kondisi: WeatherCondition; curahMmJam: number }[];
}

export interface CalibrationLog {
  id: string;
  stationId: string;
  petugasId: string;
  nilaiSensorCm: number | null;
  nilaiManualCm: number;
  catatan: string;
  t: string;
}

export type StationInspectionType =
  | 'inspeksi_kondisi'
  | 'pembersihan_sensor'
  | 'kalibrasi_papan_duga'
  | 'perawatan_aki_panel';

export interface StationInspectionLog {
  id: string;
  stationId: string;
  jenis: StationInspectionType;
  kondisi: 'baik' | 'perlu_perhatian' | 'rusak';
  catatan: string;
  petugas: string;
  t: string; // ISO 8601 +07:00
}

export interface RainEvent {
  id: string;
  targetType: 'station' | 'kecamatan' | 'all';
  targetValue: string;
  mulai: string;
  durasiMenit: number;
  puncakMmPerLangkah: number;
}

export interface InflowQueueItem {
  deliverAtMs: number;
  deltaCm: number;
}

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  level: Status | 'info';
  createdAt: number;
}

export interface NotificationTemplates {
  siaga: string;
  bahaya: string;
  waspada: string;
  selesai: string;
}

export interface DemoUser {
  id: string;
  nama: string;
  jabatan: string;
  peran: Role;
  wilayah: string;
}

export type ThemePreference = 'system' | 'light' | 'dark';
