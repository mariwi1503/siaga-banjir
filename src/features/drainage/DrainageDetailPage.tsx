import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  Ruler,
  Wrench,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { DepokMap } from '../../components/DepokMap';
import { StatusBadge } from '../../components/StatusBadge';
import { computeStationStatus, getLatestValidReading } from '../../lib/status';
import {
  formatJakartaDate,
  formatJakartaDateTime,
  formatNumberId,
  toJakartaIso,
} from '../../lib/time';
import type {
  DrainageAsset,
  DrainageMaintenanceLog,
  DrainageMaintenanceType,
} from '../../store/types';
import { useAppStore } from '../../store/useAppStore';
import {
  DRAINAGE_JENIS_LABEL,
  DRAINAGE_KONDISI_LABEL,
  DRAINAGE_KONDISI_STYLE,
  DRAINAGE_MAINTENANCE_LABEL,
} from './drainageMeta';

function getAssetCenter(geometri: [number, number][]): [number, number] {
  if (geometri.length === 0) return [-6.4, 106.82];
  let latSum = 0;
  let lngSum = 0;
  for (const [lat, lng] of geometri) {
    latSum += lat;
    lngSum += lng;
  }
  return [latSum / geometri.length, lngSum / geometri.length];
}

function formatSpecSummary(asset: DrainageAsset): { main: string; detail: string } {
  if (asset.kapasitasM3) {
    return {
      main: `${formatNumberId(asset.kapasitasM3, 0)} m³`,
      detail: asset.kedalamanMeter
        ? `Kedalaman rata-rata ${formatNumberId(asset.kedalamanMeter, 1)} m`
        : 'Kapasitas tampung tampungan air',
    };
  }
  const parts: string[] = [];
  if (asset.panjangMeter) parts.push(`P ${formatNumberId(asset.panjangMeter, 0)} m`);
  if (asset.lebarMeter) parts.push(`L ${formatNumberId(asset.lebarMeter, 1)} m`);
  if (asset.kedalamanMeter) parts.push(`T ${formatNumberId(asset.kedalamanMeter, 1)} m`);

  return {
    main: asset.panjangMeter ? `${formatNumberId(asset.panjangMeter, 0)} m` : 'Titik Aset',
    detail: parts.length > 0 ? parts.join(' • ') : 'Dimensi belum tercatat',
  };
}

export function DrainageDetailPage() {
  const { id } = useParams<{ id: string }>();
  const drainageAssets = useAppStore((s) => s.drainageAssets);
  const drainageLogs = useAppStore((s) => s.drainageLogs);
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const citizenReports = useAppStore((s) => s.citizenReports);
  const officers = useAppStore((s) => s.officers);
  const markDrainageDredged = useAppStore((s) => s.markDrainageDredged);
  const recordDrainageMaintenance = useAppStore((s) => s.recordDrainageMaintenance);

  const asset = drainageAssets.find((d) => d.id === id);

  const defaultNextDate = toJakartaIso(simTimeMs + 90 * 24 * 3600000).slice(0, 10);
  const [maintJenis, setMaintJenis] =
    useState<DrainageMaintenanceType>('pengerukan_sedimen');
  const [maintKondisi, setMaintKondisi] =
    useState<DrainageAsset['kondisi']>('baik');
  const [maintPelaksana, setMaintPelaksana] = useState(
    officers[0]?.nama ?? 'Tim Pemeliharaan PUPR',
  );
  const [maintNextDate, setMaintNextDate] = useState(defaultNextDate);
  const [maintNote, setMaintNote] = useState('');

  const focusCenter = useMemo(
    () => getAssetCenter(asset?.geometri ?? []),
    [asset],
  );

  const relatedReports = useMemo(() => {
    if (!asset) return [];
    return citizenReports.filter(
      (r) =>
        r.jenis === 'sumbatan' &&
        r.status !== 'ditolak' &&
        (r.kecamatan === asset.kecamatan ||
          Math.hypot(r.lat - focusCenter[0], r.lng - focusCenter[1]) < 0.025),
    );
  }, [asset, citizenReports, focusCenter]);

  const nearbyStations = useMemo(() => {
    if (!asset) return [];
    const scored = stations.map((st) => ({
      station: st,
      sameKecamatan: st.kecamatan === asset.kecamatan,
      dist: Math.hypot(st.lat - focusCenter[0], st.lng - focusCenter[1]),
    }));
    scored.sort((a, b) => {
      if (a.sameKecamatan !== b.sameKecamatan) return a.sameKecamatan ? -1 : 1;
      return a.dist - b.dist;
    });
    return scored.slice(0, 3).map((item) => {
      const readings = readingsByStation[item.station.id] ?? [];
      return {
        station: item.station,
        sameKecamatan: item.sameKecamatan,
        status: computeStationStatus(item.station, readings, simTimeMs, forecasts),
        latest: getLatestValidReading(readings),
      };
    });
  }, [asset, stations, focusCenter, readingsByStation, simTimeMs, forecasts]);

  if (!asset) {
    return (
      <div className="space-y-4">
        <Link
          to="/drainase"
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-fg hover:underline dark:text-sky-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Kembali ke Daftar Drainase
        </Link>
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none">
          <h1 className="text-lg font-bold dark:text-white">Aset Drainase Tidak Ditemukan</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Kode aset <span className="font-semibold">{id}</span> tidak tersedia di daftar.
          </p>
        </div>
      </div>
    );
  }

  const simTodayDate = toJakartaIso(simTimeMs).slice(0, 10);
  const isScheduleDue =
    Boolean(asset.pengerukanBerikutnya) &&
    (asset.pengerukanBerikutnya ?? '') <= simTodayDate;
  const spec = formatSpecSummary(asset);
  const assetLogs: DrainageMaintenanceLog[] = drainageLogs.filter(
    (log) => log.assetId === asset.id,
  );
  const allClogReports = citizenReports.filter((r) => r.jenis === 'sumbatan');

  const handleRecordMaintenance = (e: React.FormEvent) => {
    e.preventDefault();
    recordDrainageMaintenance({
      assetId: asset.id,
      jenis: maintJenis,
      kondisiSetelah: maintKondisi,
      pelaksana: maintPelaksana,
      catatan:
        maintNote.trim() ||
        `${DRAINAGE_MAINTENANCE_LABEL[maintJenis]} selesai dilaksanakan.`,
      jadwalBerikutnya: maintNextDate || defaultNextDate,
    });
    setMaintNote('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to="/drainase"
            className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-brand-fg hover:underline dark:text-sky-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Kembali ke Daftar Drainase
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight dark:text-white">
              {asset.id} — {asset.nama}
            </h1>
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                DRAINAGE_KONDISI_STYLE[asset.kondisi]
              }`}
            >
              {DRAINAGE_KONDISI_LABEL[asset.kondisi]}
            </span>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {DRAINAGE_JENIS_LABEL[asset.jenis]} • Kecamatan {asset.kecamatan}
          </p>
        </div>

        <button
          type="button"
          onClick={() => markDrainageDredged(asset.id)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-hover"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Tandai pengerukan selesai</span>
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{asset.kapasitasM3 ? 'Kapasitas Tampung' : 'Dimensi Saluran'}</span>
            <Ruler className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums dark:text-white">{spec.main}</p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{spec.detail}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Kondisi &amp; Catatan Lapangan</span>
            <Wrench className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-1 text-lg font-bold dark:text-white">
            {DRAINAGE_KONDISI_LABEL[asset.kondisi]}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {asset.catatanTeknis ?? 'Belum ada catatan teknis tambahan.'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Pengerukan Terakhir</span>
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-1 text-xl font-bold dark:text-white">
            {asset.pengerukanTerakhir
              ? formatJakartaDate(asset.pengerukanTerakhir)
              : '-'}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {assetLogs.length} riwayat pemeliharaan tercatat
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Jadwal Berikutnya</span>
            <CalendarClock className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-1 text-xl font-bold dark:text-white">
            {asset.pengerukanBerikutnya
              ? formatJakartaDate(asset.pengerukanBerikutnya)
              : '-'}
          </p>
          <p className="mt-1 text-xs">
            {isScheduleDue ? (
              <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                Memasuki jadwal pengerukan
              </span>
            ) : (
              <span className="text-slate-600 dark:text-slate-300">
                Siklus rutin per 90 hari
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Focused Map + Nearby Context */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Peta Fokus Lokasi Aset
            </h2>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {focusCenter[0].toFixed(4)}, {focusCenter[1].toFixed(4)}
            </span>
          </div>
          <DepokMap
            stations={stations}
            readingsByStation={readingsByStation}
            simTimeMs={simTimeMs}
            forecasts={forecasts}
            drainageAssets={drainageAssets}
            citizenReports={allClogReports}
            layers={{ showDrainage: true, showReports: true }}
            center={focusCenter}
            zoom={15}
            heightClass="h-[340px]"
          />
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Menampilkan posisi aset, laporan sumbatan warga, serta titik pantau terdekat di sekitar{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {asset.kecamatan}
            </span>
            .
          </p>
        </section>

        <div className="space-y-4 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Laporan Sumbatan Terkait ({relatedReports.length})
              </h2>
              <Link
                to="/laporan"
                className="text-xs font-semibold text-brand-fg hover:underline dark:text-sky-400"
              >
                Semua laporan
              </Link>
            </div>
            {relatedReports.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tidak ada laporan sumbatan warga yang aktif di sekitar aset ini.
              </p>
            ) : (
              <ul className="space-y-2">
                {relatedReports.map((rep) => (
                  <li
                    key={rep.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        {rep.id} • {rep.kecamatan ?? 'Depok'}
                      </span>
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-orange-900 dark:bg-orange-950/60 dark:text-orange-200">
                        {rep.status}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">
                      {rep.keterangan}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatJakartaDateTime(rep.t)} WIB
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none">
            <h2 className="mb-2.5 text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Titik Pantau Terdekat
            </h2>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {nearbyStations.map(({ station, sameKecamatan, status, latest }) => (
                <li key={station.id} className="py-2 first:pt-0 last:pb-0">
                  <Link
                    to={`/titik/${station.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg p-1.5 transition-colors hover:bg-sky-50/70 dark:hover:bg-slate-800/70"
                  >
                    <div>
                      <p className="text-xs font-bold text-brand-fg dark:text-sky-300">
                        {station.id} — {station.nama}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Kec. {station.kecamatan}
                        {sameKecamatan ? ' (Kecamatan sama)' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold tabular-nums dark:text-slate-200">
                        {latest?.waterLevelCm !== null && latest?.waterLevelCm !== undefined
                          ? `${latest.waterLevelCm} cm`
                          : '--'}
                      </span>
                      <StatusBadge status={status} size="sm" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* Maintenance Action Form & History */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none lg:col-span-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-base font-semibold dark:text-white">
            <ClipboardCheck className="h-4 w-4 text-brand-fg" aria-hidden="true" />
            <span>Catat Pemeliharaan &amp; Jadwal</span>
          </h2>
          <form onSubmit={handleRecordMaintenance} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block font-semibold">
                Jenis Tindakan
                <select
                  value={maintJenis}
                  onChange={(e) =>
                    setMaintJenis(e.target.value as DrainageMaintenanceType)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                >
                  {(
                    Object.keys(DRAINAGE_MAINTENANCE_LABEL) as DrainageMaintenanceType[]
                  ).map((k) => (
                    <option key={k} value={k}>
                      {DRAINAGE_MAINTENANCE_LABEL[k]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block font-semibold">
                Kondisi Setelah Penanganan
                <select
                  value={maintKondisi}
                  onChange={(e) =>
                    setMaintKondisi(e.target.value as DrainageAsset['kondisi'])
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                >
                  <option value="baik">Baik</option>
                  <option value="sedimentasi">Sedimentasi</option>
                  <option value="tersumbat">Tersumbat</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block font-semibold">
                Pelaksana
                <select
                  value={maintPelaksana}
                  onChange={(e) => setMaintPelaksana(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                >
                  <option value="Tim Pemeliharaan PUPR">Tim Pemeliharaan PUPR</option>
                  {officers.map((off) => (
                    <option key={off.id} value={off.nama}>
                      {off.nama} ({off.wilayah})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block font-semibold">
                Jadwal Pengerukan Berikutnya
                <input
                  type="date"
                  value={maintNextDate}
                  onChange={(e) => setMaintNextDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
                />
              </label>
            </div>

            <label className="block font-semibold">
              Catatan Lapangan
              <input
                type="text"
                value={maintNote}
                onChange={(e) => setMaintNote(e.target.value)}
                placeholder="Contoh: Lumpur dan sampah diangkut 2 truk, aliran lancar"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
              />
            </label>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-hover"
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              <span>Simpan Catatan &amp; Perbarui Kondisi</span>
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none lg:col-span-7">
          <h2 className="mb-3 text-base font-semibold dark:text-white">
            Histori Pemeliharaan &amp; Pengerukan ({assetLogs.length})
          </h2>
          {assetLogs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Belum ada catatan pemeliharaan untuk aset drainase ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <caption className="visually-hidden">
                  Histori pemeliharaan dan pengerukan aset drainase
                </caption>
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th scope="col" className="pb-2 pr-3">
                      Waktu
                    </th>
                    <th scope="col" className="pb-2 pr-3">
                      Tindakan
                    </th>
                    <th scope="col" className="pb-2 pr-3">
                      Kondisi
                    </th>
                    <th scope="col" className="pb-2 pr-3">
                      Pelaksana
                    </th>
                    <th scope="col" className="pb-2">
                      Catatan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {assetLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {formatJakartaDateTime(log.t)} WIB
                      </td>
                      <td className="py-2 pr-3 font-semibold">
                        {DRAINAGE_MAINTENANCE_LABEL[log.jenis]}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                            DRAINAGE_KONDISI_STYLE[log.kondisiSetelah]
                          }`}
                        >
                          {DRAINAGE_KONDISI_LABEL[log.kondisiSetelah]}
                        </span>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">{log.pelaksana}</td>
                      <td className="py-2 text-slate-600 dark:text-slate-300">
                        {log.catatan}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
