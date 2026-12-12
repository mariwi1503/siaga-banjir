import { useState } from 'react';
import { BellOff, RotateCcw, Save, Volume2, VolumeX } from 'lucide-react';
import { ROLE_LABEL } from '../../app/navigation';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  playAlertSound,
  stopAlertSound,
  type SoundLevel,
  useActiveAlarm,
} from '../../lib/alertSound';
import type { NotificationTemplates, ThemePreference } from '../../store/types';
import { useAppStore } from '../../store/useAppStore';

export function SettingsPage() {
  const demoUsers = useAppStore((s) => s.demoUsers);
  const stations = useAppStore((s) => s.stations);
  const notificationTemplates = useAppStore((s) => s.notificationTemplates);
  const stepIntervalMs = useAppStore((s) => s.stepIntervalMs);
  const theme = useAppStore((s) => s.theme);
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const stopAllAlarms = useAppStore((s) => s.stopAllAlarms);
  const activeAlarm = useActiveAlarm();

  const updateStationThresholds = useAppStore((s) => s.updateStationThresholds);
  const updateNotificationTemplates = useAppStore((s) => s.updateNotificationTemplates);
  const setStepIntervalMs = useAppStore((s) => s.setStepIntervalMs);
  const setTheme = useAppStore((s) => s.setTheme);
  const setSoundEnabled = useAppStore((s) => s.setSoundEnabled);
  const resetDemoData = useAppStore((s) => s.resetDemoData);
  const pushToast = useAppStore((s) => s.pushToast);

  const [templatesDraft, setTemplatesDraft] = useState<NotificationTemplates>(
    notificationTemplates,
  );
  const [thresholdDrafts, setThresholdDrafts] = useState<
    Record<string, { siaga: number; bahaya: number }>
  >(() =>
    Object.fromEntries(
      stations.map((s) => [s.id, { siaga: s.ambangSiagaCm, bahaya: s.ambangBahayaCm }]),
    ),
  );
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSaveTemplates = (e: React.FormEvent) => {
    e.preventDefault();
    updateNotificationTemplates(templatesDraft);
    pushToast({
      title: 'Template Notifikasi Disimpan',
      message: 'Format pesan WhatsApp & aplikasi tiruan telah diperbarui.',
      level: 'info',
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight dark:text-white">Pengaturan Sistem Simulasi</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Konfigurasi pengguna tiruan, ambang batas stasiun, template notifikasi, interval simulasi, dan reset data.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset Data Demo</span>
        </button>
      </div>

      {/* Simulation Interval & Theme */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-base font-semibold dark:text-white">Interval Langkah Simulasi (1×)</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Menentukan jeda waktu nyata per 5 menit waktu simulasi pada kecepatan 1×.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { ms: 1000, label: '1 detik / langkah' },
              { ms: 2000, label: '2 detik / langkah (Bawaan)' },
              { ms: 4000, label: '4 detik / langkah' },
            ].map((opt) => (
              <button
                key={opt.ms}
                type="button"
                onClick={() => setStepIntervalMs(opt.ms)}
                className={`rounded-lg border px-3 py-2 text-xs font-bold ${
                  stepIntervalMs === opt.ms
                    ? 'border-brand-line bg-brand text-white'
                    : 'border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-base font-semibold dark:text-white">Tema Tampilan Ruang Kendali</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pilih tema terang, mode gelap ruang kendali, atau ikuti pengaturan sistem operasi.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(
              [
                { id: 'system', label: 'Ikuti Sistem' },
                { id: 'light', label: 'Mode Terang' },
                { id: 'dark', label: 'Mode Gelap' },
              ] as { id: ThemePreference; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={`rounded-lg border px-3 py-2 text-xs font-bold ${
                  theme === opt.id
                    ? 'border-brand-line bg-brand text-white'
                    : 'border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Sound Alert Settings & Test */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold dark:text-white">
              Notifikasi Suara &amp; Alarm Peringatan
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Level Waspada, Siaga, dan Bahaya berbunyi berulang (alarm maks. 30 detik). Menekan Hentikan Alarm mematikan suara sekaligus efek layar merah darurat.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeAlarm && (
              <button
                type="button"
                onClick={stopAllAlarms}
                className="inline-flex animate-pulse items-center gap-1.5 rounded-lg border border-rose-400 bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                <BellOff className="h-4 w-4" aria-hidden="true" />
                <span>Hentikan Alarm ({activeAlarm.level.toUpperCase()})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (soundEnabled) stopAlertSound();
                setSoundEnabled(!soundEnabled);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold ${
                soundEnabled
                  ? 'border-brand-line bg-brand text-white'
                  : 'border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>Suara Aktif</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                  <span>Suara Dibisukan</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Uji suara per level:
          </span>
          {(
            [
              {
                level: 'waspada',
                label: 'Waspada (notif.mp3)',
                cls: 'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200',
              },
              {
                level: 'siaga',
                label: 'Siaga (siaga.mp3)',
                cls: 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200',
              },
              {
                level: 'bahaya',
                label: 'Bahaya (darurat.mp3)',
                cls: 'border-red-300 bg-red-50 text-red-900 hover:bg-red-100 dark:border-red-700 dark:bg-red-950/60 dark:text-red-200',
              },
              {
                level: 'offline',
                label: 'Offline (Nada sensor)',
                cls: 'border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
              },
            ] as { level: SoundLevel; label: string; cls: string }[]
          ).map((item) => (
            <button
              key={item.level}
              type="button"
              onClick={() => playAlertSound(item.level, { force: true })}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${item.cls}`}
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Mock Users Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <h2 className="mb-3 text-base font-semibold dark:text-white">Daftar Pengguna Tiruan &amp; Peran</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="visually-hidden">
              Daftar akun pengguna simulasi beserta perannya
            </caption>
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <tr>
                <th scope="col" className="pb-2">
                  ID
                </th>
                <th scope="col" className="pb-2">
                  Nama
                </th>
                <th scope="col" className="pb-2">
                  Jabatan
                </th>
                <th scope="col" className="pb-2">
                  Peran Aplikasi
                </th>
                <th scope="col" className="pb-2">
                  Wilayah
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {demoUsers.map((u) => (
                <tr key={u.id}>
                  <td className="py-2 font-bold">{u.id}</td>
                  <td className="py-2 font-semibold">{u.nama}</td>
                  <td className="py-2">{u.jabatan}</td>
                  <td className="py-2">{ROLE_LABEL[u.peran]}</td>
                  <td className="py-2">{u.wilayah}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Station Thresholds */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <h2 className="mb-3 text-base font-semibold dark:text-white">Ambang Batas per Titik Pantau</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="visually-hidden">
              Pengaturan ambang siaga dan bahaya setiap titik pantau
            </caption>
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
              <tr>
                <th scope="col" className="pb-2">
                  Titik
                </th>
                <th scope="col" className="pb-2">
                  Dasar (cm)
                </th>
                <th scope="col" className="pb-2">
                  Ambang Siaga (cm)
                </th>
                <th scope="col" className="pb-2">
                  Ambang Bahaya (cm)
                </th>
                <th scope="col" className="pb-2 text-right">
                  Simpan
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {stations.map((st) => {
                const draft = thresholdDrafts[st.id] ?? {
                  siaga: st.ambangSiagaCm,
                  bahaya: st.ambangBahayaCm,
                };
                return (
                  <tr key={st.id}>
                    <td className="py-2 font-bold">
                      {st.id} — {st.nama}
                    </td>
                    <td className="py-2">{st.tinggiDasarCm}</td>
                    <td className="py-2">
                      <input
                        type="number"
                        aria-label={`Ambang siaga ${st.id}`}
                        value={draft.siaga}
                        onChange={(e) =>
                          setThresholdDrafts((prev) => ({
                            ...prev,
                            [st.id]: { ...draft, siaga: Number(e.target.value) },
                          }))
                        }
                        className="w-20 rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-600 dark:bg-slate-900"
                      />
                    </td>
                    <td className="py-2">
                      <input
                        type="number"
                        aria-label={`Ambang bahaya ${st.id}`}
                        value={draft.bahaya}
                        onChange={(e) =>
                          setThresholdDrafts((prev) => ({
                            ...prev,
                            [st.id]: { ...draft, bahaya: Number(e.target.value) },
                          }))
                        }
                        className="w-20 rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-600 dark:bg-slate-900"
                      />
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          updateStationThresholds(st.id, draft.siaga, draft.bahaya)
                        }
                        className="rounded-lg bg-brand px-3 py-1 font-bold text-white hover:bg-brand-hover"
                      >
                        Simpan
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Notification Templates */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <h2 className="text-base font-semibold dark:text-white">Template Pesan Notifikasi Tiruan</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Variabel tersedia: {'{titik}'}, {'{kecamatan}'}, {'{tinggi}'}, {'{ambang}'}, {'{waktu}'}.
        </p>
        <form onSubmit={handleSaveTemplates} className="mt-3 space-y-3">
          {(
            [
              { key: 'waspada', label: 'Pesan Status Waspada' },
              { key: 'siaga', label: 'Pesan Status Siaga' },
              { key: 'bahaya', label: 'Pesan Status Bahaya' },
              { key: 'selesai', label: 'Pesan Kejadian Selesai' },
            ] as const
          ).map((item) => (
            <label key={item.key} className="block text-xs font-semibold">
              {item.label}
              <input
                type="text"
                value={templatesDraft[item.key]}
                onChange={(e) =>
                  setTemplatesDraft((prev) => ({
                    ...prev,
                    [item.key]: e.target.value,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
              />
            </label>
          ))}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-bold text-white hover:bg-brand-hover"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simpan Template Notifikasi</span>
          </button>
        </form>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Reset seluruh data demo?"
        description="Seluruh riwayat tugas, laporan warga, foto, log perintah, dan pengaturan akan dikembalikan ke data awal."
        confirmLabel="Ya, reset sekarang"
        danger
        onConfirm={() => {
          setConfirmReset(false);
          void resetDemoData();
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
