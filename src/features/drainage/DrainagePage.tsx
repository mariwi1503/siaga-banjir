import { CheckCircle2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { DepokMap } from '../../components/DepokMap';
import { formatJakartaDate, toJakartaIso } from '../../lib/time';
import { useAppStore } from '../../store/useAppStore';
import { DRAINAGE_KONDISI_LABEL, DRAINAGE_KONDISI_STYLE } from './drainageMeta';

export function DrainagePage() {
  const navigate = useNavigate();
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const drainageAssets = useAppStore((s) => s.drainageAssets);
  const citizenReports = useAppStore((s) => s.citizenReports);
  const markDrainageDredged = useAppStore((s) => s.markDrainageDredged);

  const clogReports = citizenReports.filter((r) => r.jenis === 'sumbatan');
  const simTodayDate = toJakartaIso(simTimeMs).slice(0, 10);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight dark:text-white">Aset Drainase &amp; Jadwal Pengerukan</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Peta jaringan saluran primer/sekunder, gorong-gorong, situ, kolam retensi, serta laporan sumbatan warga.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Peta Kondisi Drainase &amp; Laporan Sumbatan
          </h2>
          <div className="flex flex-wrap gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Baik
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> Sedimentasi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> Tersumbat
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-600" /> Sumbatan Warga ({clogReports.length})
            </span>
          </div>
        </div>
        <DepokMap
          stations={stations}
          readingsByStation={readingsByStation}
          simTimeMs={simTimeMs}
          forecasts={forecasts}
          drainageAssets={drainageAssets}
          citizenReports={clogReports}
          layers={{ showDrainage: true, showReports: true }}
          heightClass="h-[380px]"
        />
      </section>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <table className="w-full text-left text-sm">
          <caption className="visually-hidden">
            Daftar aset drainase dan jadwal pengerukan
          </caption>
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <tr>
              <th scope="col" className="px-4 py-3">
                Nama Aset
              </th>
              <th scope="col" className="px-4 py-3">
                Jenis
              </th>
              <th scope="col" className="px-4 py-3">
                Kecamatan
              </th>
              <th scope="col" className="px-4 py-3">
                Kondisi
              </th>
              <th scope="col" className="px-4 py-3">
                Pengerukan Terakhir
              </th>
              <th scope="col" className="px-4 py-3">
                Jadwal Berikutnya
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Tindakan
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {drainageAssets.map((asset) => (
              <tr
                key={asset.id}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('a, button')) return;
                  navigate(`/drainase/${asset.id}`);
                }}
                className="cursor-pointer transition-colors hover:bg-sky-50/70 dark:hover:bg-slate-800/70"
              >
                <td className="px-4 py-3">
                  <Link
                    to={`/drainase/${asset.id}`}
                    className="font-bold text-brand-fg hover:underline dark:text-sky-300"
                  >
                    {asset.id} — {asset.nama}
                  </Link>
                </td>
                <td className="px-4 py-3 capitalize">
                  {asset.jenis.replace('_', ' ')}
                </td>
                <td className="px-4 py-3">{asset.kecamatan}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                      DRAINAGE_KONDISI_STYLE[asset.kondisi]
                    }`}
                  >
                    {DRAINAGE_KONDISI_LABEL[asset.kondisi]}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600 dark:text-slate-300">
                  {asset.pengerukanTerakhir
                    ? formatJakartaDate(asset.pengerukanTerakhir)
                    : '-'}
                </td>
                <td className="px-4 py-3 text-xs whitespace-nowrap">
                  {asset.pengerukanBerikutnya ? (
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${
                        asset.pengerukanBerikutnya <= simTodayDate
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {formatJakartaDate(asset.pengerukanBerikutnya)}
                    </span>
                  ) : (
                    '-'
                  )}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => markDrainageDredged(asset.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-hover"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tandai pengerukan selesai</span>
                    </button>
                    <Link
                      to={`/drainase/${asset.id}`}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
                    >
                      Detail
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
