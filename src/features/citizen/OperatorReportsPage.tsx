import { useMemo, useState } from 'react';
import { Check, Search, UserPlus, X } from 'lucide-react';
import { PhotoThumb } from '../../components/PhotoThumb';
import { KECAMATAN_LIST } from '../../data/seed/stations';
import { formatJakartaDateTime } from '../../lib/time';
import type { CitizenReport } from '../../store/types';
import { useAppStore } from '../../store/useAppStore';

const REPORT_STATUS_BADGE: Record<CitizenReport['status'], string> = {
  baru: 'bg-sky-100 text-sky-900 dark:bg-sky-900/60 dark:text-sky-200',
  terverifikasi: 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200',
  ditugaskan: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-900/60 dark:text-indigo-200',
  selesai: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200',
  ditolak: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const JENIS_LABEL: Record<CitizenReport['jenis'], string> = {
  genangan: 'Genangan',
  sumbatan: 'Sumbatan',
  lainnya: 'Lainnya',
};

export function OperatorReportsPage() {
  const citizenReports = useAppStore((s) => s.citizenReports);
  const officers = useAppStore((s) => s.officers);
  const verifyCitizenReport = useAppStore((s) => s.verifyCitizenReport);
  const convertReportToTask = useAppStore((s) => s.convertReportToTask);

  const [statusFilter, setStatusFilter] = useState<'semua' | CitizenReport['status']>('semua');
  const [kecFilter, setKecFilter] = useState<string>('semua');
  const [query, setQuery] = useState('');
  const [selectedOfficerByReport, setSelectedOfficerByReport] = useState<
    Record<string, string>
  >({});

  const visibleReports = useMemo(() => {
    return citizenReports.filter((r) => {
      if (statusFilter !== 'semua' && r.status !== statusFilter) return false;
      if (
        kecFilter !== 'semua' &&
        (r.kecamatan ?? '').toLowerCase() !== kecFilter.toLowerCase()
      ) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          r.id.toLowerCase().includes(q) ||
          r.keterangan.toLowerCase().includes(q) ||
          (r.kecamatan ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [citizenReports, statusFilter, kecFilter, query]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight dark:text-white">Antrean Laporan Warga</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Verifikasi laporan genangan atau sumbatan dari warga dan teruskan menjadi tugas petugas lapangan.
        </p>
      </div>

      {/* Filters (mengikuti pola Titik Pantau) */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Cari ID, keterangan, atau kecamatan laporan"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kode (LAP-101), keterangan, atau kecamatan..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-600 dark:bg-slate-900"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold">
          <span>Status:</span>
          <select
            aria-label="Filter status laporan warga"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'semua' | CitizenReport['status'])
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
          >
            <option value="semua">Semua Status ({citizenReports.length})</option>
            <option value="baru">Baru</option>
            <option value="terverifikasi">Terverifikasi</option>
            <option value="ditugaskan">Ditugaskan</option>
            <option value="selesai">Selesai</option>
            <option value="ditolak">Ditolak</option>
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

      {/* Full-width Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <table className="w-full text-left text-sm">
          <caption className="visually-hidden">
            Tabel antrean laporan warga Kota Depok
          </caption>
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <tr>
              <th scope="col" className="px-4 py-3">
                Kode &amp; Waktu
              </th>
              <th scope="col" className="px-4 py-3">
                Jenis
              </th>
              <th scope="col" className="px-4 py-3">
                Kecamatan &amp; Koordinat
              </th>
              <th scope="col" className="px-4 py-3">
                Keterangan &amp; Foto
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleReports.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  Tidak ada laporan warga yang sesuai dengan filter.
                </td>
              </tr>
            ) : (
              visibleReports.map((r) => {
                const chosenOfficer =
                  selectedOfficerByReport[r.id] ??
                  officers.find((o) =>
                    r.kecamatan
                      ? o.wilayah.toLowerCase().includes(r.kecamatan.toLowerCase())
                      : false,
                  )?.id ??
                  officers[0].id;
                const canAct = r.status === 'baru' || r.status === 'terverifikasi';

                return (
                  <tr
                    key={r.id}
                    className="align-top hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-bold text-brand-fg">
                        {r.id}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatJakartaDateTime(r.t)} WIB
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold whitespace-nowrap">
                      {JENIS_LABEL[r.jenis]}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-medium">{r.kecamatan ?? 'Depok'}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {r.lat}, {r.lng}
                      </p>
                    </td>
                    <td className="min-w-[240px] max-w-md px-4 py-3">
                      <p className="text-xs leading-relaxed sm:text-sm">
                        {r.keterangan}
                      </p>
                      {r.fotoIds.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {r.fotoIds.map((fid) => (
                            <PhotoThumb
                              key={fid}
                              photoId={fid}
                              alt={`Foto laporan ${r.id}`}
                              className="h-14 w-20 rounded-md object-cover"
                            />
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          REPORT_STATUS_BADGE[r.status]
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {canAct ? (
                        <div className="inline-flex flex-col items-end gap-1.5">
                          {r.status === 'baru' && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  verifyCitizenReport(r.id, 'terverifikasi')
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Verifikasi</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => verifyCitizenReport(r.id, 'ditolak')}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Tolak</span>
                              </button>
                            </div>
                          )}

                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Pilih petugas untuk ${r.id}`}
                              value={chosenOfficer}
                              onChange={(e) =>
                                setSelectedOfficerByReport((prev) => ({
                                  ...prev,
                                  [r.id]: e.target.value,
                                }))
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                            >
                              {officers.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.nama}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                convertReportToTask(r.id, chosenOfficer)
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-xs font-bold text-white hover:bg-brand-hover"
                            >
                              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Jadikan tugas</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
