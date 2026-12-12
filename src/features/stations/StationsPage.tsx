import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { StatusBadge } from '../../components/StatusBadge';
import { KECAMATAN_LIST } from '../../data/seed/stations';
import {
  computeStationStatus,
  getLatestValidReading,
  STATUS_LABEL,
  sumRainfallMinutes,
} from '../../lib/status';
import {
  formatJakartaDate,
  formatJakartaDateTime,
  formatNumberId,
  toJakartaIso,
} from '../../lib/time';
import type { Status } from '../../store/types';
import { useAppStore } from '../../store/useAppStore';

export function StationsPage() {
  const navigate = useNavigate();
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);

  const [statusFilter, setStatusFilter] = useState<'semua' | Status>('semua');
  const simTodayDate = toJakartaIso(simTimeMs).slice(0, 10);
  const [kecFilter, setKecFilter] = useState<string>('semua');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    return stations
      .map((st) => {
        const list = readingsByStation[st.id] ?? [];
        const status = computeStationStatus(st, list, simTimeMs, forecasts);
        const latest = getLatestValidReading(list);
        const rain1h = sumRainfallMinutes(list, simTimeMs, 60);
        return { station: st, status, latest, rain1h };
      })
      .filter((r) => {
        if (statusFilter !== 'semua' && r.status !== statusFilter) return false;
        if (kecFilter !== 'semua' && r.station.kecamatan !== kecFilter) return false;
        if (query.trim()) {
          const q = query.trim().toLowerCase();
          return (
            r.station.nama.toLowerCase().includes(q) ||
            r.station.id.toLowerCase().includes(q) ||
            r.station.kecamatan.toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [stations, readingsByStation, simTimeMs, forecasts, statusFilter, kecFilter, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight dark:text-white">Titik Pantau Hidrologi Depok</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Daftar 10 stasiun AWLR, ARR, dan CCTV beserta status dan pembacaan terbaru.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Cari nama atau kode titik pantau"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama titik, kode (DPK-01), atau kecamatan..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-600 dark:bg-slate-900"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold">
          <span>Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'semua' | Status)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
          >
            <option value="semua">Semua Status</option>
            {(['normal', 'waspada', 'siaga', 'bahaya', 'offline'] as Status[]).map((st) => (
              <option key={st} value={st}>
                {STATUS_LABEL[st]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-xs font-semibold">
          <span>Kecamatan:</span>
          <select
            value={kecFilter}
            onChange={(e) => setKecFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
          >
            <option value="semua">Semua Kecamatan</option>
            {KECAMATAN_LIST.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <table className="w-full text-left text-sm">
          <caption className="visually-hidden">
            Tabel daftar titik pantau banjir Kota Depok
          </caption>
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <tr>
              <th scope="col" className="px-4 py-3">
                Nama Titik
              </th>
              <th scope="col" className="px-4 py-3">
                Jenis
              </th>
              <th scope="col" className="px-4 py-3">
                Kecamatan
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Tinggi Terakhir
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Hujan 1 Jam
              </th>
              <th scope="col" className="px-4 py-3">
                Waktu Update
              </th>
              <th scope="col" className="px-4 py-3">
                Inspeksi Terakhir
              </th>
              <th scope="col" className="px-4 py-3">
                Jadwal Berikutnya
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map(({ station, status, latest, rain1h }) => (
              <tr
                key={station.id}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('a, button')) return;
                  navigate(`/titik/${station.id}`);
                }}
                className="cursor-pointer transition-colors hover:bg-sky-50/70 dark:hover:bg-slate-800/70"
              >
                <td className="px-4 py-3">
                  <Link
                    to={`/titik/${station.id}`}
                    className="font-bold text-brand-fg hover:underline dark:text-sky-300"
                  >
                    {station.id} — {station.nama}
                  </Link>
                </td>
                <td className="px-4 py-3 capitalize">
                  {station.jenis.replace('_', ' ')}
                </td>
                <td className="px-4 py-3">{station.kecamatan}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={status} size="sm" />
                </td>
                <td className="px-4 py-3 text-right font-bold tabular-nums">
                  {latest?.waterLevelCm !== null && latest?.waterLevelCm !== undefined
                    ? `${latest.waterLevelCm} cm`
                    : '--'}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatNumberId(rain1h, 1)} mm
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                  {latest ? `${formatJakartaDateTime(latest.t)} WIB` : '-'}
                </td>
                <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600 dark:text-slate-300">
                  {station.inspeksiTerakhir
                    ? formatJakartaDate(station.inspeksiTerakhir)
                    : '-'}
                </td>
                <td className="px-4 py-3 text-xs whitespace-nowrap">
                  {station.inspeksiBerikutnya ? (
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${
                        station.inspeksiBerikutnya <= simTodayDate
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {formatJakartaDate(station.inspeksiBerikutnya)}
                    </span>
                  ) : (
                    '-'
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to={`/titik/${station.id}`}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
                  >
                    Detail
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
