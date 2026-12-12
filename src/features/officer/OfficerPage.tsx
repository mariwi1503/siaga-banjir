import { useState } from 'react';
import { Camera, Check, MapPin, Navigation, Wrench } from 'lucide-react';
import { DepokMap } from '../../components/DepokMap';
import { PhotoThumb } from '../../components/PhotoThumb';
import { SimulationBanner } from '../../components/SimulationBanner';
import {
  compressImageFile,
  generateSampleFieldPhoto,
  savePhotoDataUrl,
} from '../../lib/photoDb';
import { getLatestValidReading } from '../../lib/status';
import { formatJakartaDateTime } from '../../lib/time';
import { useAppStore } from '../../store/useAppStore';

export function OfficerPage() {
  const officers = useAppStore((s) => s.officers);
  const selectedOfficerId = useAppStore((s) => s.selectedOfficerId);
  const setSelectedOfficerId = useAppStore((s) => s.setSelectedOfficerId);
  const tasks = useAppStore((s) => s.tasks);
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const calibrationLogs = useAppStore((s) => s.calibrationLogs);
  const advanceTaskStatus = useAppStore((s) => s.advanceTaskStatus);
  const addCalibrationLog = useAppStore((s) => s.addCalibrationLog);

  const [tab, setTab] = useState<'tugas' | 'kalibrasi'>('tugas');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [uploadedPhotoIds, setUploadedPhotoIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  // Calibration form
  const [calStationId, setCalStationId] = useState('DPK-05');
  const [calManualCm, setCalManualCm] = useState(110);
  const [calNote, setCalNote] = useState('Pembacaan papan duga manual sesuai');

  const officerTasks = tasks.filter((t) => t.petugasId === selectedOfficerId);
  const activeTask = officerTasks.find((t) => t.id === selectedTaskId) ?? null;

  const calStation = stations.find((s) => s.id === calStationId) ?? stations[0];
  const calLatest = getLatestValidReading(readingsByStation[calStation.id] ?? []);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImageFile(file, 1024);
      const id = `foto-ptg-${Date.now()}`;
      await savePhotoDataUrl(id, compressed);
      setUploadedPhotoIds((prev) => [...prev, id]);
    } finally {
      setUploading(false);
    }
  };

  const handleUseSamplePhoto = async () => {
    setUploading(true);
    try {
      const officer = officers.find((o) => o.id === selectedOfficerId);
      const id = `foto-ptg-${Date.now()}`;
      const url = generateSampleFieldPhoto(
        activeTask?.lokasiText ?? 'Lokasi Pemantauan Depok',
        `Diunggah oleh ${officer?.nama ?? selectedOfficerId}`,
      );
      if (url) {
        await savePhotoDataUrl(id, url);
        setUploadedPhotoIds((prev) => [...prev, id]);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleAdvance = (
    taskId: string,
    nextStatus: 'diterima' | 'di_lokasi' | 'selesai',
  ) => {
    advanceTaskStatus(taskId, nextStatus, {
      catatan: notesDraft.trim() || undefined,
      fotoIds: uploadedPhotoIds.length > 0 ? uploadedPhotoIds : undefined,
    });
    setUploadedPhotoIds([]);
  };

  const handleCalibrationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addCalibrationLog({
      stationId: calStation.id,
      petugasId: selectedOfficerId,
      nilaiSensorCm: calLatest?.waterLevelCm ?? null,
      nilaiManualCm: calManualCm,
      catatan: calNote,
    });
  };

  return (
    <div className="mx-auto max-w-[430px] space-y-4 pb-10">
      {/* Mobile Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-bold">Aplikasi Petugas Lapangan</h1>
          <SimulationBanner compact />
        </div>
        <label className="mt-3 block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Identitas Petugas Aktif
          <select
            value={selectedOfficerId}
            onChange={(e) => {
              setSelectedOfficerId(e.target.value);
              setSelectedTaskId(null);
            }}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold dark:border-slate-600 dark:bg-slate-900"
          >
            {officers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nama} — {o.wilayah}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab('tugas')}
            className={`rounded-xl py-2 text-xs font-bold ${
              tab === 'tugas'
                ? 'bg-brand text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            Daftar Tugas ({officerTasks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('kalibrasi')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold ${
              tab === 'kalibrasi'
                ? 'bg-brand text-white'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kalibrasi Perangkat</span>
          </button>
        </div>
      </div>

      {/* Tab: Task List or Detail */}
      {tab === 'tugas' && !activeTask && (
        <div className="space-y-3">
          {officerTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-surface">
              Belum ada tugas masuk untuk petugas ini. Tugas baru dari pusat kendali akan muncul otomatis di sini.
            </div>
          ) : (
            officerTasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSelectedTaskId(t.id);
                  setNotesDraft(t.catatan ?? '');
                  setUploadedPhotoIds([]);
                }}
                className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm dark:shadow-none transition hover:border-brand-line dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-brand-fg">
                    {t.id}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {t.status === 'dikirim' && (
                      <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        Baru
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-sm font-bold leading-snug">{t.judul}</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.lokasiText}</span>
                </p>
              </button>
            ))
          )}
        </div>
      )}

      {tab === 'tugas' && activeTask && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={() => setSelectedTaskId(null)}
            className="text-xs font-bold text-brand-fg hover:underline dark:text-sky-300"
          >
            ← Kembali ke daftar tugas
          </button>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">{activeTask.id}</span>
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold uppercase text-sky-900 dark:bg-sky-900/60 dark:text-sky-200">
                {activeTask.status.replace('_', ' ')}
              </span>
            </div>
            <h2 className="mt-1 text-base font-bold">{activeTask.judul}</h2>
            <p className="text-xs text-slate-500">{activeTask.lokasiText}</p>
          </div>

          {activeTask.lat && activeTask.lng && (
            <DepokMap
              stations={stations}
              readingsByStation={readingsByStation}
              simTimeMs={simTimeMs}
              forecasts={forecasts}
              center={[activeTask.lat, activeTask.lng]}
              zoom={14}
              pickLocation={{ lat: activeTask.lat, lng: activeTask.lng }}
              heightClass="h-44"
            />
          )}

          {/* Photo upload & preview */}
          <div className="space-y-2">
            <label className="block text-xs font-bold">
              Catatan Laporan Lapangan
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Catat kondisi tinggi air, sumbatan, atau tindakan..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-600 dark:bg-slate-900"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800">
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>{uploading ? 'Mengompres...' : 'Unggah Foto / Kamera'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={() => void handleUseSamplePhoto()}
                className="rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200"
              >
                + Foto Contoh Simulasi
              </button>
            </div>

            {(activeTask.fotoIds.length > 0 || uploadedPhotoIds.length > 0) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {[...activeTask.fotoIds, ...uploadedPhotoIds].map((fid) => (
                  <PhotoThumb
                    key={fid}
                    photoId={fid}
                    alt="Foto laporan petugas"
                    className="h-20 w-28 rounded-lg object-cover"
                  />
                ))}
              </div>
            )}
          </div>

          {/* Sequential Status Buttons */}
          <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            {activeTask.status === 'dikirim' && (
              <button
                type="button"
                onClick={() => handleAdvance(activeTask.id, 'diterima')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-hover"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Terima Tugas</span>
              </button>
            )}
            {activeTask.status === 'diterima' && (
              <button
                type="button"
                onClick={() => handleAdvance(activeTask.id, 'di_lokasi')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-3 text-sm font-bold text-white hover:bg-amber-700"
              >
                <Navigation className="h-4 w-4" aria-hidden="true" />
                <span>Saya di Lokasi</span>
              </button>
            )}
            {activeTask.status === 'di_lokasi' && (
              <button
                type="button"
                onClick={() => handleAdvance(activeTask.id, 'selesai')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white hover:bg-emerald-800"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Tandai Selesai</span>
              </button>
            )}
            {activeTask.status === 'selesai' && (
              <p className="rounded-xl bg-emerald-50 p-3 text-center text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                Tugas telah selesai dilaporkan.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Tab: Calibration Form */}
      {tab === 'kalibrasi' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-base font-semibold dark:text-white">Kalibrasi Manual Papan Duga</h2>
          <form onSubmit={handleCalibrationSubmit} className="space-y-3">
            <label className="block text-xs font-semibold">
              Stasiun Pantau
              <select
                value={calStationId}
                onChange={(e) => setCalStationId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.nama}
                  </option>
                ))}
              </select>
            </label>

            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/50">
              Nilai terbaca sensor saat ini:{' '}
              <strong>{calLatest?.waterLevelCm ?? '--'} cm</strong>
            </p>

            <label className="block text-xs font-semibold">
              Nilai Terukur Manual (cm)
              <input
                type="number"
                required
                value={calManualCm}
                onChange={(e) => setCalManualCm(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              />
            </label>

            <label className="block text-xs font-semibold">
              Catatan Kalibrasi
              <input
                type="text"
                required
                value={calNote}
                onChange={(e) => setCalNote(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              />
            </label>

            <button
              type="submit"
              className="w-full rounded-xl bg-brand py-2.5 text-sm font-bold text-white hover:bg-brand-hover"
            >
              Simpan Catatan Kalibrasi
            </button>
          </form>

          {calibrationLogs.length > 0 && (
            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase text-slate-500">
                Riwayat Kalibrasi Terbaru
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs">
                {calibrationLogs.slice(0, 5).map((c) => (
                  <li
                    key={c.id}
                    className="rounded-lg bg-slate-50 p-2 dark:bg-slate-900/50"
                  >
                    <strong>{c.stationId}</strong>: Manual {c.nilaiManualCm} cm (Sensor{' '}
                    {c.nilaiSensorCm ?? '--'} cm) • {formatJakartaDateTime(c.t)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
