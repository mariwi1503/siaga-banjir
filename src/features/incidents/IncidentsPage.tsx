import { useState } from 'react';
import { Bell, ClipboardCheck, FileText, MessageSquare } from 'lucide-react';
import { PhotoThumb } from '../../components/PhotoThumb';
import { StatusBadge } from '../../components/StatusBadge';
import { diffMinutes, formatDurationMinutes, formatJakartaDateTime } from '../../lib/time';
import { useAppStore } from '../../store/useAppStore';

type TabId = 'peringatan' | 'tugas' | 'notifikasi' | 'rekap';

export function IncidentsPage() {
  const [tab, setTab] = useState<TabId>('peringatan');

  const alerts = useAppStore((s) => s.alerts);
  const tasks = useAppStore((s) => s.tasks);
  const notifications = useAppStore((s) => s.notifications);
  const incidents = useAppStore((s) => s.incidents);
  const stations = useAppStore((s) => s.stations);
  const officers = useAppStore((s) => s.officers);
  const simTimeMs = useAppStore((s) => s.simTimeMs);

  const getStationName = (id?: string) =>
    stations.find((s) => s.id === id)?.nama ?? id ?? '-';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight dark:text-white">Kejadian, Tugas &amp; Log Notifikasi</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Linimasa peringatan dini, progres penugasan lapangan, gelembung pesan tiruan, dan rekap kejadian selesai.
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Kategori kejadian dan tugas"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800"
      >
        {(
          [
            { id: 'peringatan', label: `Peringatan (${alerts.length})`, icon: Bell },
            { id: 'tugas', label: `Tugas (${tasks.length})`, icon: ClipboardCheck },
            {
              id: 'notifikasi',
              label: `Notifikasi (${notifications.length})`,
              icon: MessageSquare,
            },
            { id: 'rekap', label: `Rekap Kejadian (${incidents.length})`, icon: FileText },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-brand text-white'
                  : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-surface dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Alerts */}
      {tab === 'peringatan' && (
        <div className="space-y-3">
          {alerts.map((a) => (
            <article
              key={a.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-brand-fg">
                    {a.id} • Sumber: {a.sumber}
                  </p>
                  <h2 className="text-base font-semibold dark:text-white">
                    {a.stationId} — {getStationName(a.stationId)}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={a.level} />
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {a.status}
                  </span>
                </div>
              </div>

              {/* Timeline */}
              <ol className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-4 dark:border-slate-800">
                <li>
                  <span className="text-slate-500">Mulai:</span>{' '}
                  <strong>{formatJakartaDateTime(a.mulai)} WIB</strong>
                </li>
                <li>
                  <span className="text-slate-500">Puncak tercatat:</span>{' '}
                  <strong>{a.puncakCm ? `${a.puncakCm} cm` : '-'}</strong>
                </li>
                <li>
                  <span className="text-slate-500">Ditangani:</span>{' '}
                  <strong>
                    {a.ditanganiPada ? `${formatJakartaDateTime(a.ditanganiPada)} WIB` : '-'}
                  </strong>
                </li>
                <li>
                  <span className="text-slate-500">Selesai:</span>{' '}
                  <strong>
                    {a.selesai ? `${formatJakartaDateTime(a.selesai)} WIB` : 'Masih aktif'}
                  </strong>
                </li>
              </ol>
            </article>
          ))}
        </div>
      )}

      {/* Tab 2: Tasks */}
      {tab === 'tugas' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {tasks.map((t) => {
            const officer = officers.find((o) => o.id === t.petugasId);
            return (
              <article
                key={t.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-brand-fg">
                      {t.id} • {officer?.nama ?? t.petugasId}
                    </p>
                    <h2 className="text-base font-semibold dark:text-white">{t.judul}</h2>
                    <p className="text-xs text-slate-500">{t.lokasiText}</p>
                  </div>
                  <span className="rounded-full bg-sky-100 px-2.5 py-1 text-xs font-bold uppercase text-sky-900 dark:bg-sky-900/60 dark:text-sky-200">
                    {t.status.replace('_', ' ')}
                  </span>
                </div>

                {t.catatan && (
                  <p className="mt-2.5 rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-900/50">
                    <strong>Catatan petugas:</strong> {t.catatan}
                  </p>
                )}

                {t.fotoIds.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {t.fotoIds.map((fid) => (
                      <PhotoThumb
                        key={fid}
                        photoId={fid}
                        alt={`Foto tugas ${t.judul}`}
                        className="h-24 w-36 rounded-lg object-cover"
                      />
                    ))}
                  </div>
                )}

                <div className="mt-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  Riwayat:{' '}
                  {t.riwayat
                    .map((r) => `${r.status.replace('_', ' ')} (${formatJakartaDateTime(r.t)})`)
                    .join(' → ')}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Tab 3: Mock WhatsApp / App Notification Bubbles */}
      {tab === 'notifikasi' && (
        <div className="mx-auto max-w-2xl space-y-3 rounded-xl border border-slate-200 bg-[#ECE5DD] p-4 dark:border-slate-800 dark:bg-[#0B141A]">
          <p className="text-center text-xs font-bold text-slate-700 dark:text-slate-300">
            Log Notifikasi Tiruan (Simulasi WhatsApp &amp; Aplikasi Petugas)
          </p>
          {notifications.map((n) => (
            <div
              key={n.id}
              className="ml-auto max-w-lg rounded-xl rounded-tr-none bg-[#DCF8C6] p-3 text-slate-900 shadow-sm dark:bg-[#005C4B] dark:text-slate-100"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span>
                  {n.kanal === 'whatsapp' ? 'WhatsApp (tiruan)' : 'Aplikasi (tiruan)'} •{' '}
                  {n.penerima}
                </span>
                <span className="rounded bg-black/10 px-1.5 py-0.5 text-[10px]">
                  tiruan
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed">{n.isi}</p>
              <p className="mt-1 text-right text-[10px] opacity-75">
                {formatJakartaDateTime(n.t)} WIB
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Incidents Recap */}
      {tab === 'rekap' && (
        <div className="space-y-3">
          {incidents.map((inc) => {
            const durMin = diffMinutes(inc.mulai, inc.selesai ?? simTimeMs);
            return (
              <article
                key={inc.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-brand-fg">
                      {inc.id} • Titik: {inc.stationIds.join(', ')}
                    </p>
                    <h2 className="text-base font-semibold dark:text-white">
                      {inc.stationIds.map(getStationName).join(' & ')}
                    </h2>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-bold text-red-600 dark:text-red-400">
                      Puncak: {inc.puncakCm} cm
                    </p>
                    <p className="text-slate-500">
                      Durasi: {formatDurationMinutes(durMin)}
                    </p>
                  </div>
                </div>

                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Periode: {formatJakartaDateTime(inc.mulai)} WIB —{' '}
                  {inc.selesai ? `${formatJakartaDateTime(inc.selesai)} WIB` : 'Berlangsung'}
                </p>

                <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <p className="text-xs font-bold">Tindakan Tercatat:</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                    {inc.tindakan.map((act, idx) => (
                      <li key={idx}>{act}</li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
