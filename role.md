# Siaga Banjir Depok: Mockup Frontend

Panduan teknis untuk AI agent yang membangun mockup. Baca `brief.md` dulu untuk konteks proyek, pengguna, dan alur yang wajib bisa didemokan. File ini menjelaskan **cara** membangunnya.

> Prinsip utama: **tanpa backend**. Semua data dummy, simulasi sensor berjalan di browser, penyimpanan di `localStorage`. Meski begitu, setiap alur di `brief.md` bagian 6 harus bisa dicoba dari awal sampai akhir.

---

## 1. Stack

| Bagian | Pilihan |
| --- | --- |
| Framework | React 18 + Vite + TypeScript |
| Styling | Tailwind CSS |
| Routing | React Router |
| State | Zustand dengan middleware `persist` ke `localStorage` |
| Peta | Leaflet + react-leaflet, tile OpenStreetMap |
| Grafik | Recharts |
| Panorama 360° | Photo Sphere Viewer (atau Pannellum) |
| Foto | IndexedDB lewat `idb-keyval` (foto terlalu besar untuk `localStorage`) |
| Ikon | lucide-react |
| Font | Plus Jakarta Sans (judul), Public Sans (teks) dari Google Fonts |

Perintah yang harus berjalan:

```bash
npm install
npm run dev      # mode pengembangan
npm run build    # hasil statis di dist/, bisa dibuka dari hosting statis mana pun
```

## 2. Struktur folder

```
src/
  app/              # router, layout, pemilih peran, label "Data simulasi"
  data/seed/        # stations.ts, devices.ts, drainage.ts, officers.ts, weather.ts
  sim/              # mesin simulasi (engine.ts, scenarios.ts, scriptedDemo.ts)
  store/            # zustand store + persist + sinkron antar-tab
  features/
    command-center/
    leader-summary/
    stations/
    devices/        # pompa dan pintu air
    drainage/
    incidents/      # kejadian, tugas, log notifikasi
    officer/        # tampilan petugas (HP)
    citizen/        # laporan warga
    virtual-tour/
    analytics/
    settings/
    demo-control/   # panel kontrol demo
  components/       # komponen UI bersama (StatusBadge, KpiCard, Chart, MapView, ConfirmDialog, dll.)
  lib/              # util waktu, format angka, perhitungan status
public/panoramas/   # gambar panorama equirectangular (lisensi bebas, misalnya CC0 dari Poly Haven)
public/cctv/        # gambar statis tiruan CCTV
```

## 3. Model data (TypeScript)

Taruh di `src/store/types.ts`. Waktu dalam ISO 8601 zona Asia/Jakarta. Tinggi air dalam cm, hujan dalam mm.

```ts
type StationType = 'sungai' | 'situ' | 'saluran' | 'kolam_retensi';
type Status = 'normal' | 'waspada' | 'siaga' | 'bahaya' | 'offline';
type Role = 'pimpinan' | 'operator' | 'bpbd' | 'petugas' | 'warga';

interface Station {
  id: string; nama: string; jenis: StationType; kecamatan: string;
  lat: number; lng: number;
  punyaAwlr: boolean; punyaArr: boolean; punyaCctv: boolean;
  tinggiDasarCm: number; ambangSiagaCm: number; ambangBahayaCm: number;
  hilirKe?: string;           // id stasiun di hilirnya
  panoramaUrl?: string;
  offline?: boolean;          // diset dari panel demo
}

interface Reading {
  stationId: string; t: string;
  waterLevelCm: number | null; // null = pembacaan hilang
  rainfallMm: number;          // per langkah simulasi
  batteryV: number; signalDbm: number;
}

interface Pump { id: string; nama: string; stationId: string; kapasitasM3s: number;
  status: 'menyala' | 'mati' | 'gangguan'; mode: 'otomatis' | 'manual'; jamOperasi: number; }

interface Gate { id: string; nama: string; stationId: string; posisiPersen: number; mode: 'otomatis' | 'manual'; }

interface Alert { id: string; stationId: string; level: 'waspada' | 'siaga' | 'bahaya';
  sumber: 'sensor' | 'prakiraan' | 'warga'; mulai: string; selesai?: string;
  puncakCm?: number; status: 'aktif' | 'ditangani' | 'selesai'; }

interface Task { id: string; alertId?: string; reportId?: string; stationId?: string;
  petugasId: string; judul: string; status: 'dikirim' | 'diterima' | 'di_lokasi' | 'selesai';
  catatan?: string; fotoIds: string[]; riwayat: { status: string; t: string }[]; }

interface CitizenReport { id: string; jenis: 'genangan' | 'sumbatan' | 'lainnya';
  lat: number; lng: number; keterangan: string; fotoIds: string[]; t: string;
  status: 'baru' | 'terverifikasi' | 'ditolak' | 'ditugaskan' | 'selesai'; }

interface DrainageAsset { id: string; nama: string; jenis: 'saluran_primer' | 'saluran_sekunder' | 'gorong_gorong' | 'situ' | 'kolam_retensi';
  geometri: [number, number][]; kondisi: 'baik' | 'sedimentasi' | 'tersumbat';
  pengerukanTerakhir?: string; pengerukanBerikutnya?: string; }

interface CommandLog { id: string; perangkatId: string; aksi: string; oleh: Role | 'sistem'; t: string; alasan?: string; }
interface Notification { id: string; kanal: 'whatsapp' | 'aplikasi'; penerima: string; isi: string; t: string; alertId?: string; }
interface Incident { id: string; alertIds: string[]; stationIds: string[]; mulai: string; selesai?: string;
  puncakCm: number; tindakan: string[]; }   // rekap kejadian untuk analitik
```

### Aturan status

- `bahaya` jika tinggi air ≥ `ambangBahayaCm`.
- `siaga` jika tinggi air ≥ `ambangSiagaCm`.
- `waspada` jika prakiraan hujan lebat untuk kecamatan stasiun itu dalam 3 jam ke depan, sementara air masih normal.
- `offline` jika tidak ada pembacaan selama lebih dari 15 menit waktu simulasi.
- Selain itu `normal`.
- Peringatan dibuat saat status naik, dan ditutup otomatis setelah status kembali normal selama 30 menit simulasi. Saat ditutup, buat atau perbarui `Incident`.

## 4. Mesin simulasi (pengganti backend)

Letakkan di `src/sim/engine.ts`. Mesin berjalan di browser dengan `setInterval` dan menulis ke store.

### Jam simulasi

- Satu **langkah** = 5 menit waktu simulasi.
- Interval nyata bawaan 2 detik per langkah. Kecepatan bisa diatur dari panel demo: 1×, 5×, 20×, dan jeda.
- Jam simulasi tampil di bilah atas ("Waktu simulasi: 09 Des 2026, 14:35").

### Perilaku per langkah, untuk setiap stasiun

1. **Hujan:** 0 saat cuaca normal. Saat ada kejadian hujan di stasiun atau kecamatannya, intensitas mengikuti kurva naik lalu turun selama 1 sampai 3 jam simulasi.
2. **Tinggi air:**
   - Kondisi normal: bergerak di sekitar `tinggiDasarCm` dengan noise ±2 cm.
   - Hujan menambah "air masuk" yang tiba dengan jeda 30 sampai 60 menit (simpan antrean per stasiun).
   - Setelah hujan berhenti, air turun perlahan menuju dasar.
   - Stasiun hulu yang naik akan menambah air ke stasiun `hilirKe` dengan jeda tambahan.
   - Pompa yang menyala menambah laju turun sesuai `kapasitasM3s`. Pintu air yang dibuka menurunkan air di stasiunnya.
3. **Mode otomatis:** pompa bermode otomatis menyala sendiri saat status bahaya dan mati saat kembali normal. Catat di `CommandLog` dengan `oleh: 'sistem'`.
4. **Gangguan realistis:** peluang kecil satu pembacaan `null`; aki turun pelan malam hari dan naik siang hari; stasiun `offline` tidak menghasilkan pembacaan.
5. **Status, peringatan, notifikasi:** hitung status, buat atau tutup `Alert`, tambahkan `Notification` tiruan (WhatsApp ke petugas jaga dan pimpinan), dan tampilkan toast di layar.

### Riwayat awal

Saat pertama kali dibuka (atau setelah reset), bangkitkan riwayat 7 hari secara deterministik (pakai seed acak tetap), termasuk 2 sampai 3 kejadian hujan kecil dan satu kejadian banjir yang sudah selesai. Dengan begitu grafik dan analitik langsung berisi.

### Batas penyimpanan

`localStorage` terbatas sekitar 5 MB:

- Simpan pembacaan rinci (per 5 menit) hanya untuk 24 jam terakhir per stasiun.
- Simpan agregat per jam untuk 30 hari.
- Foto disimpan di IndexedDB, dikompres ke lebar maksimal 1024 px JPEG.
- Kunci penyimpanan: `sbd:v1:*`. Naikkan versi bila skema berubah.

### Sinkron antar-tab

Demo akan sering memakai dua jendela: command center di layar besar dan tampilan petugas atau warga di jendela HP. Gunakan `BroadcastChannel('sbd')` atau event `storage` supaya perubahan di satu tab langsung terlihat di tab lain. Hanya **satu tab** yang menjalankan mesin simulasi: pakai penguncian sederhana (misalnya penanda "pemimpin" di `localStorage` dengan heartbeat), sementara tab lain hanya membaca.

## 5. Panel kontrol demo

Tombol mengambang "Kontrol demo" yang membuka panel samping (bisa disembunyikan saat presentasi dengan pintasan `Shift+D`):

- **Skenario:** "Hujan lebat di [pilih titik/kecamatan]" dengan durasi, "Hujan merata se-Depok", "Kembali normal".
- **Prakiraan:** "Kirim peringatan dini cuaca (tiruan BMKG)" untuk kecamatan tertentu.
- **Gangguan:** jadikan stasiun offline atau online kembali; pompa "gangguan".
- **Kecepatan:** jeda, 1×, 5×, 20×.
- **Naskah demo terskrip:** tombol "Putar demo 5 menit" yang menjalankan urutan tetap (lihat bagian 8). Hasilnya selalu sama sehingga aman untuk presentasi.
- **Reset data demo:** kembali ke kondisi awal (dengan konfirmasi).

## 6. Halaman dan kebutuhan fungsional

Layout: navigasi samping, bilah atas (nama aplikasi, jam simulasi, label **"Data simulasi"**, pemilih peran). Menu dan tombol yang tampil bergantung pada peran.

| Halaman | Rute | Peran |
| --- | --- | --- |
| Command center | `/` | operator, bpbd |
| Ringkasan pimpinan | `/pimpinan` | pimpinan |
| Titik pantau | `/titik`, `/titik/:id` | operator, bpbd |
| Pompa dan pintu air | `/perangkat` | operator |
| Drainase | `/drainase` | operator |
| Kejadian dan tugas | `/kejadian` | operator, bpbd |
| Laporan warga (sisi operator) | `/laporan` | operator, bpbd |
| Tampilan petugas | `/petugas` | petugas |
| Formulir warga | `/warga` | warga |
| Tur virtual | `/tur`, `/tur/:stationId` | semua |
| Analitik | `/analitik` | operator, pimpinan |
| Pengaturan | `/pengaturan` | operator |

### 6.1 Command center (`/`)

Tata letak untuk layar 1920×1080:

- **Bilah ringkasan:** jumlah titik per status (normal, waspada, siaga, bahaya, offline); cuaca dan prakiraan 3 jam; waktu data terakhir.
- **Kolom kiri, peringatan aktif:** kartu urut dari level tertinggi. Isi: nama titik, tinggi air, tren (naik atau turun dengan panah), lama di atas ambang, status penanganan, tombol "Tugaskan".
- **Tengah, peta:** penanda per stasiun berwarna sesuai status, selalu dengan ikon dan teks status. Lapisan yang bisa dinyalakan: pompa dan pintu air, aset drainase, laporan warga, posisi petugas, area hujan (lingkaran tiruan).
- **Kolom kanan, detail titik terpilih:** grafik 24 jam tinggi air dengan garis ambang, ditumpuk batang curah hujan; gambar CCTV tiruan dengan label "CCTV simulasi" dan jam; aki dan sinyal; tombol "Tugaskan petugas", "Tur virtual", "Buka detail".
- **Panel bawah:** pompa dan pintu air (status, mode, tombol kontrol dengan dialog konfirmasi), akumulasi hujan 1, 3, dan 24 jam per kecamatan, daftar tugas petugas yang berjalan.
- Mode **layar penuh ruang kendali**: rotasi otomatis antara peta, CCTV, dan grafik setiap 20 detik.

### 6.2 Ringkasan pimpinan (`/pimpinan`)

Untuk lebar HP 390 px: status kota dalam satu kalimat besar ("2 titik bahaya, 3 siaga"), daftar peringatan besar, peta kecil, ringkasan hari ini (peringatan, pompa menyala, tugas selesai, laporan warga). Tanpa tombol kontrol. Tombol "Unduh laporan harian" membuat ringkasan yang bisa dicetak (cukup `window.print()` dengan gaya cetak).

### 6.3 Titik pantau (`/titik`, `/titik/:id`)

- Tabel: nama, jenis, kecamatan, status, tinggi terakhir, hujan 1 jam, aki, waktu update. Filter status dan kecamatan, pencarian.
- Detail: grafik dengan rentang 24 jam, 7 hari, 30 hari; formulir ubah ambang siaga dan bahaya (langsung mengubah status); info perangkat; riwayat peringatan titik ini; unduh CSV dari data di store.

### 6.4 Pompa dan pintu air (`/perangkat`)

Kartu per perangkat: status, mode, jam operasi hari ini, stasiun terkait beserta tinggi airnya. Kontrol nyala atau mati, ubah mode, atur posisi pintu air (slider 0 sampai 100%). Setiap aksi meminta konfirmasi dan alasan singkat, lalu tercatat di log perintah yang tampil di bawah.

### 6.5 Drainase (`/drainase`)

Peta aset drainase (garis untuk saluran, ikon untuk gorong-gorong, situ, kolam retensi) berwarna sesuai kondisi. Tabel aset dengan jadwal pengerukan berikutnya; tombol "Tandai pengerukan selesai" (memperbarui tanggal dan kondisi). Laporan sumbatan dari warga tampil di peta yang sama.

### 6.6 Kejadian dan tugas (`/kejadian`)

- Tab **Peringatan:** aktif dan riwayat, dengan linimasa (mulai, puncak, ditangani, selesai).
- Tab **Tugas:** semua tugas beserta status dan foto.
- Tab **Notifikasi:** log notifikasi tiruan, ditampilkan seperti gelembung pesan WhatsApp dengan label "tiruan".
- Tab **Rekap kejadian:** daftar `Incident` dengan durasi, puncak, titik, tindakan.

### 6.7 Tampilan petugas (`/petugas`)

Untuk lebar HP 390 px. Pilih nama petugas (Petugas A sampai E). Daftar tugas dengan lencana baru. Detail tugas: peta lokasi, tombol berurutan "Terima" → "Saya di lokasi" → "Selesai", unggah foto (dari kamera atau file), catatan. Menu "Kalibrasi perangkat" berisi formulir sederhana (stasiun, nilai terukur manual, catatan) yang dicatat di riwayat perangkat.

### 6.8 Formulir warga (`/warga`) dan laporan warga (`/laporan`)

- Warga (HP): jenis laporan, foto, lokasi (ketuk di peta atau pakai lokasi saat ini), keterangan. Setelah kirim tampil nomor laporan dan status.
- Operator: daftar laporan baru, tombol "Verifikasi", "Tolak", "Jadikan tugas" (membuat `Task` untuk petugas).

### 6.9 Tur virtual (`/tur`, `/tur/:stationId`)

Peta berisi titik yang punya panorama (minimal 3). Penampil panorama 360° dengan hotspot:

- label tinggi air terkini dan statusnya (berubah warna mengikuti simulasi);
- label status pompa atau pintu air terdekat;
- tombol "Lihat CCTV" dan "Kembali ke command center";
- tombol **"Normal / Saat banjir"** untuk membandingkan dua gambar (gambar saat banjir boleh berupa gambar yang sama dengan lapisan air semi-transparan).

### 6.10 Analitik (`/analitik`)

Dari riwayat di store: jumlah peringatan per titik, rata-rata lama status bahaya, waktu respons tugas (dikirim sampai di lokasi), jam operasi pompa, laporan warga per kecamatan, curah hujan harian 30 hari. Setiap grafik punya judul yang menyatakan temuannya.

### 6.11 Pengaturan (`/pengaturan`)

Daftar pengguna tiruan dan perannya, ambang per titik, template pesan notifikasi, interval simulasi, dan tombol reset data.

## 7. Data awal (seed)

Koordinat dan ambang batas hanya perkiraan untuk demo. Agent boleh menggeser penanda agar tepat di aliran air pada peta.

| ID | Nama | Jenis | Kecamatan | Lat, Lng | Dasar / Siaga / Bahaya (cm) | Hilir ke | Sensor |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DPK-01 | Kali Ciliwung, Jembatan Panus | sungai | Pancoran Mas | -6.392, 106.833 | 150 / 300 / 400 | – | AWLR, ARR, CCTV |
| DPK-02 | Kali Pesanggrahan, Jl. Bandung | sungai | Cinere | -6.333, 106.783 | 120 / 250 / 330 | – | AWLR, CCTV |
| DPK-03 | Situ Pengarengan | situ | Cimanggis | -6.383, 106.880 | 200 / 260 / 300 | – | AWLR, ARR |
| DPK-04 | Saluran Margonda, belakang Detos | saluran | Beji | -6.375, 106.832 | 40 / 90 / 120 | – | AWLR, CCTV |
| DPK-05 | Kali Cabang Timur | sungai | Pancoran Mas | -6.405, 106.808 | 80 / 160 / 220 | – | AWLR, CCTV |
| DPK-06 | Kali Krukut | sungai | Limo | -6.365, 106.795 | 90 / 180 / 240 | – | AWLR, ARR |
| DPK-07 | Saluran Jl. H. Terin | saluran | Beji | -6.372, 106.815 | 30 / 70 / 100 | DPK-04 | AWLR |
| DPK-08 | Saluran tersier Cilodong | saluran | Cilodong | -6.430, 106.845 | 30 / 70 / 100 | – | AWLR, ARR |
| DPK-09 | Kolam retensi [nama] | kolam_retensi | Sukmajaya | -6.400, 106.850 | 100 / 220 / 280 | – | AWLR |
| DPK-10 | Kali Pesanggrahan, Pasir Putih | sungai | Sawangan | -6.420, 106.770 | 120 / 250 / 330 | DPK-02 | AWLR, ARR |

| ID | Perangkat | Stasiun | Keterangan |
| --- | --- | --- | --- |
| P-01 | Pompa Margonda | DPK-04 | 0,5 m³/detik, manual |
| P-02 | Pompa Kali Cabang | DPK-05 | 1,0 m³/detik, manual |
| P-03 | Pompa kolam retensi | DPK-09 | 1,5 m³/detik, otomatis |
| G-01 | Pintu air Situ Pengarengan | DPK-03 | posisi awal 20% |
| G-02 | Pintu air kolam retensi | DPK-09 | posisi awal 0% |

- **Petugas:** "Petugas A" sampai "Petugas E", masing-masing dengan wilayah kecamatan. Jangan memakai nama orang sungguhan.
- **Aset drainase:** 8 sampai 12 aset tiruan di sekitar titik di atas, dengan kondisi campuran (baik, sedimentasi, tersumbat) dan jadwal pengerukan.
- **Cuaca tiruan:** prakiraan per kecamatan untuk 24 jam (cerah, berawan, hujan ringan, hujan lebat), dengan label "Prakiraan tiruan (format BMKG)".
- **Panorama:** minimal untuk DPK-01, DPK-04, dan DPK-05.

## 8. Naskah demo terskrip ("Putar demo 5 menit")

Urutan tetap, dijalankan otomatis dari panel demo dengan keterangan singkat di pojok layar (bisa dimatikan):

1. 00:00. Kondisi normal, semua titik hijau.
2. 00:30. Prakiraan tiruan: hujan lebat di Pancoran Mas 2 jam lagi → DPK-01 dan DPK-05 berstatus waspada.
3. 01:00. Hujan mulai di DPK-05 dan DPK-10.
4. 01:45. DPK-05 siaga → notifikasi ke petugas.
5. 02:15. DPK-05 bahaya → kartu peringatan merah; Petugas B ditugaskan otomatis (atau operator menekan "Tugaskan").
6. 02:30. Operator menyalakan P-02 (naskah membuka dialog konfirmasi; penyaji menekan "Ya").
7. 03:00. Petugas B "di lokasi" dan mengunggah foto contoh.
8. 03:30. DPK-02 di hilir DPK-10 mulai naik ke siaga.
9. 04:00. Air di DPK-05 turun ke siaga lalu normal.
10. 04:45. Kejadian ditutup → rekap kejadian tampil.

Naskah harus memakai mesin simulasi yang sama (bukan animasi terpisah), hanya dengan pemicu dan seed yang tetap.

## 9. Gaya visual

- Kesan tenang dan institusional, mudah dibaca dari jarak 3 meter di layar ruang kendali.
- Warna dasar: navy `#0E2233`, latar terang `#F3F5F2`, aksen biru air `#1A6E9C`. Sediakan mode gelap untuk ruang kendali.
- Warna status: normal hijau, waspada biru muda, siaga kuning atau oranye, bahaya merah, offline abu-abu. **Selalu disertai teks dan ikon**, tidak hanya warna.
- Angka penting (tinggi air, jumlah titik per status) berukuran besar.
- Kontras teks minimal 4.5:1.
- Responsif: command center untuk 1920×1080 ke atas (tetap layak di 1366×768); ringkasan pimpinan, petugas, dan warga untuk lebar 390 px.

## 10. Urutan pengerjaan

1. Kerangka proyek, layout, router, pemilih peran, label "Data simulasi".
2. Tipe data, seed, store dengan `persist`, riwayat awal 7 hari.
3. Mesin simulasi, jam simulasi, perhitungan status dan peringatan.
4. Command center lengkap.
5. Pompa dan pintu air beserta efeknya ke simulasi; mode otomatis.
6. Panel kontrol demo dan skenario.
7. Tampilan petugas, formulir warga, laporan warga, sinkron antar-tab.
8. Titik pantau, kejadian dan tugas, drainase.
9. Tur virtual.
10. Ringkasan pimpinan, analitik, pengaturan.
11. Naskah demo terskrip.
12. Pemeriksaan akhir terhadap kriteria di bawah.

## 11. Kriteria penerimaan

- [ ] `npm install` lalu `npm run dev` berjalan tanpa langkah lain dan tanpa backend.
- [ ] `npm run build` menghasilkan situs statis yang berjalan dari folder `dist/`.
- [ ] Peta menampilkan 10 titik dengan status yang benar, dan angka berubah sendiri setiap beberapa detik.
- [ ] Skenario hujan lebat di DPK-05 membawa titik itu dari normal ke siaga lalu bahaya dalam kurang dari 2 menit pada kecepatan 1×, memunculkan kartu peringatan, toast, dan log notifikasi.
- [ ] Menyalakan P-02 (dengan konfirmasi) membuat air di DPK-05 turun lebih cepat, dan perintahnya tercatat.
- [ ] Hujan di DPK-10 membuat DPK-02 ikut naik dengan jeda.
- [ ] Tugas yang dibuat di command center muncul di `/petugas` di tab lain tanpa memuat ulang; perubahan status dan foto dari petugas muncul kembali di command center.
- [ ] Laporan dari `/warga` muncul di `/laporan` dan bisa dijadikan tugas.
- [ ] Stasiun yang dijadikan offline tampil abu-abu dengan waktu data terakhir.
- [ ] Mengubah ambang di detail titik langsung mengubah statusnya.
- [ ] Tur virtual menampilkan tinggi air terkini di dalam panorama.
- [ ] Muat ulang halaman tidak menghilangkan data (tugas, laporan, log, pengaturan tetap ada); "Reset data demo" mengembalikan kondisi awal.
- [ ] "Putar demo 5 menit" selalu menghasilkan urutan yang sama.
- [ ] Label "Data simulasi" terlihat di semua halaman, dan tidak ada teks antarmuka berbahasa Inggris.
- [ ] Tidak ada error di konsol, dan aplikasi tetap lancar setelah dibiarkan berjalan 30 menit.
