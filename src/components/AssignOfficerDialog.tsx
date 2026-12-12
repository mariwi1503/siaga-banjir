import { useEffect, useId, useRef, useState } from 'react';
import { UserCheck } from 'lucide-react';
import type { Officer, Station } from '../store/types';
import { useAppStore } from '../store/useAppStore';

interface AssignOfficerDialogProps {
  open: boolean;
  stationId?: string;
  alertId?: string;
  defaultTitle?: string;
  onClose: () => void;
}

function AssignOfficerForm({
  titleId,
  station,
  alertId,
  defaultTitle,
  officers,
  recommendedOfficerId,
  onSubmitTask,
  onClose,
}: {
  titleId: string;
  station?: Station;
  alertId?: string;
  defaultTitle: string;
  officers: Officer[];
  recommendedOfficerId: string;
  onSubmitTask: (petugasId: string, judul: string, alertId?: string, stationId?: string) => void;
  onClose: () => void;
}) {
  const officerInputId = useId();
  const taskTitleId = useId();
  const [petugasId, setPetugasId] = useState(recommendedOfficerId);
  const [judul, setJudul] = useState(
    defaultTitle ||
      (station ? `Pengecekan titik pantau ${station.nama}` : 'Pemeriksaan lapangan'),
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim()) return;
    onSubmitTask(petugasId, judul.trim(), alertId, station?.id);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
          <UserCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h1 id={titleId} className="text-lg font-bold">
            Tugaskan Petugas Lapangan
          </h1>
          {station && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {station.id} • {station.nama} ({station.kecamatan})
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <label
            htmlFor={officerInputId}
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
          >
            Pilih Petugas
          </label>
          <select
            id={officerInputId}
            value={petugasId}
            onChange={(e) => setPetugasId(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          >
            {officers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nama} — Wilayah {o.wilayah}
                {recommendedOfficerId === o.id ? ' (Disarankan)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={taskTitleId}
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
          >
            Instruksi Tugas
          </label>
          <input
            id={taskTitleId}
            type="text"
            required
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          Batal
        </button>
        <button
          type="submit"
          className="min-h-10 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Kirim Penugasan
        </button>
      </div>
    </form>
  );
}

export function AssignOfficerDialog({
  open,
  stationId,
  alertId,
  defaultTitle = '',
  onClose,
}: AssignOfficerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const officers = useAppStore((s) => s.officers);
  const stations = useAppStore((s) => s.stations);
  const createTask = useAppStore((s) => s.createTask);

  const station = stations.find((st) => st.id === stationId);
  const recommendedOfficer =
    officers.find((o) =>
      station
        ? o.wilayah.toLowerCase().includes(station.kecamatan.toLowerCase())
        : false,
    ) ?? officers[0];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(92vw,460px)] rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-surface dark:text-slate-100"
    >
      {open && (
        <AssignOfficerForm
          titleId={titleId}
          station={station}
          alertId={alertId}
          defaultTitle={defaultTitle}
          officers={officers}
          recommendedOfficerId={recommendedOfficer?.id ?? 'PTG-A'}
          onSubmitTask={(petugasId, judul, aId, sId) =>
            createTask({ alertId: aId, stationId: sId, petugasId, judul })
          }
          onClose={onClose}
        />
      )}
    </dialog>
  );
}
