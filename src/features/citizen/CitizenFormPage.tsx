import { useState } from 'react';
import { Camera, CheckCircle2, CloudRain, LocateFixed, Send } from 'lucide-react';
import { DepokMap } from '../../components/DepokMap';
import { PhotoThumb } from '../../components/PhotoThumb';
import { SimulationBanner } from '../../components/SimulationBanner';
import { KECAMATAN_LIST } from '../../data/seed/stations';
import {
  compressImageFile,
  generateSampleFieldPhoto,
  savePhotoDataUrl,
} from '../../lib/photoDb';
import { formatJakartaDateTime } from '../../lib/time';
import type { CitizenReport } from '../../store/types';
import { useAppStore } from '../../store/useAppStore';

export function CitizenFormPage() {
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const citizenReports = useAppStore((s) => s.citizenReports);
  const submitCitizenReport = useAppStore((s) => s.submitCitizenReport);

  const [jenis, setJenis] = useState<CitizenReport['jenis']>('genangan');
  const [kecamatan, setKecamatan] = useState('Beji');
  const [lat, setLat] = useState(-6.375);
  const [lng, setLng] = useState(106.832);
  const [keterangan, setKeterangan] = useState('');
  const [fotoIds, setFotoIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const activeWarnings = forecasts.filter((f) => f.peringatanDiniBmkg);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImageFile(file, 1024);
      const id = `foto-wrg-${Date.now()}`;
      await savePhotoDataUrl(id, compressed);
      setFotoIds((prev) => [...prev, id]);
    } finally {
      setUploading(false);
    }
  };

  const handleSamplePhoto = async () => {
    setUploading(true);
    try {
      const id = `foto-wrg-${Date.now()}`;
      const url = generateSampleFieldPhoto(
        `Laporan Warga • Kec. ${kecamatan}`,
        `Jenis: ${jenis}`,
      );
      if (url) {
        await savePhotoDataUrl(id, url);
        setFotoIds((prev) => [...prev, id]);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleUseCurrentLocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLat(Number(pos.coords.latitude.toFixed(5)));
          setLng(Number(pos.coords.longitude.toFixed(5)));
        },
        () => {
          // Fallback near Depok center if geolocation blocked
          setLat(-6.388);
          setLng(106.826);
        },
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keterangan.trim()) return;
    const report = submitCitizenReport({
      jenis,
      lat,
      lng,
      kecamatan,
      keterangan: keterangan.trim(),
      fotoIds,
    });
    setSubmittedId(report.id);
    setKeterangan('');
    setFotoIds([]);
  };

  const submittedReport = submittedId
    ? citizenReports.find((r) => r.id === submittedId)
    : null;

  return (
    <div className="mx-auto max-w-[430px] space-y-4 pb-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-bold">Lapor Banjir &amp; Sumbatan</h1>
          <SimulationBanner compact />
        </div>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          Kanal pelaporan warga Kota Depok ke Dinas PUPR dan BPBD.
        </p>

        {activeWarnings.length > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-sky-300 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200">
            <CloudRain className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">Peringatan Cuaca Wilayah (Tiruan BMKG)</p>
              <p>
                Potensi hujan lebat di:{' '}
                {activeWarnings.map((w) => w.kecamatan).join(', ')}. Harap waspada.
              </p>
            </div>
          </div>
        )}
      </div>

      {submittedReport && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 shadow-sm dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
            <span>Laporan Terkirim! Nomor: {submittedReport.id}</span>
          </div>
          <p className="mt-1 text-xs">
            Status saat ini: <strong className="uppercase">{submittedReport.status}</strong> •{' '}
            {formatJakartaDateTime(submittedReport.t)} WIB
          </p>
          <button
            type="button"
            onClick={() => setSubmittedId(null)}
            className="mt-2 text-xs font-bold underline"
          >
            Kirim laporan lainnya
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60"
      >
        <div>
          <span className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            Jenis Laporan
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {(
              [
                { id: 'genangan', label: 'Genangan' },
                { id: 'sumbatan', label: 'Sumbatan' },
                { id: 'lainnya', label: 'Lainnya' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setJenis(opt.id)}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  jenis === opt.id
                    ? 'border-brand-line bg-brand text-white'
                    : 'border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
          Kecamatan
          <select
            value={kecamatan}
            onChange={(e) => setKecamatan(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          >
            {KECAMATAN_LIST.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Lokasi (ketuk peta untuk memindahkan pin)
            </span>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-fg hover:underline dark:text-sky-300"
            >
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lokasi saat ini</span>
            </button>
          </div>
          <DepokMap
            stations={stations}
            readingsByStation={readingsByStation}
            simTimeMs={simTimeMs}
            forecasts={forecasts}
            center={[lat, lng]}
            zoom={13}
            pickLocation={{ lat, lng }}
            onPickLocation={(newLat, newLng) => {
              setLat(newLat);
              setLng(newLng);
            }}
            heightClass="h-44"
          />
          <p className="text-[11px] text-slate-500">
            Koordinat terpilih: {lat}, {lng}
          </p>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-bold text-slate-600 dark:text-slate-300">
            Foto Kondisi
          </span>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold dark:border-slate-600 dark:bg-slate-800">
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>{uploading ? 'Memproses...' : 'Ambil / Pilih Foto'}</span>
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
              onClick={() => void handleSamplePhoto()}
              className="rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200"
            >
              + Foto Contoh
            </button>
          </div>
          {fotoIds.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {fotoIds.map((fid) => (
                <PhotoThumb
                  key={fid}
                  photoId={fid}
                  alt="Lampiran foto warga"
                  className="h-20 w-28 rounded-lg object-cover"
                />
              ))}
            </div>
          )}
        </div>

        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
          Keterangan Lokasi &amp; Kondisi
          <textarea
            rows={3}
            required
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            placeholder="Contoh: Air meluap setinggi mata kaki di Jl. Margonda depan gang..."
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-600 dark:bg-slate-900"
          />
        </label>

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-hover"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>Kirim Laporan</span>
        </button>
      </form>
    </div>
  );
}
