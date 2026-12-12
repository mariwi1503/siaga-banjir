import { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  requireReason?: boolean;
  reasonPlaceholder?: string;
  defaultReason?: string;
  danger?: boolean;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
}

function ConfirmDialogBody({
  titleId,
  title,
  description,
  confirmLabel,
  cancelLabel,
  requireReason,
  reasonPlaceholder,
  defaultReason,
  danger,
  onConfirm,
  onCancel,
}: Omit<ConfirmDialogProps, 'open'> & { titleId: string }) {
  const reasonId = useId();
  const [reason, setReason] = useState(defaultReason ?? '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (requireReason && !trimmed) {
      setError('Alasan singkat wajib diisi sebelum melanjutkan.');
      return;
    }
    onConfirm(trimmed || undefined);
  };

  return (
    <form onSubmit={handleSubmit} className="p-6">
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            danger
              ? 'border border-red-200 bg-red-100 text-red-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
              : 'border border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
          }`}
        >
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 id={titleId} className="text-base font-semibold leading-snug dark:text-white">
            {title}
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {description}
          </p>
        </div>
      </div>

      {requireReason && (
        <div className="mt-4">
          <label
            htmlFor={reasonId}
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
          >
            Alasan tindakan
          </label>
          <input
            id={reasonId}
            type="text"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder={reasonPlaceholder}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-line focus:outline-none focus:ring-2 focus:ring-brand-line/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {error && (
            <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </div>
      )}

      <div className="mt-6 flex justify-end gap-2.5">
        <button
          type="button"
          autoFocus={danger}
          onClick={onCancel}
          className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          autoFocus={!danger}
          className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm ${
            danger
              ? 'bg-red-600 hover:bg-red-700'
              : 'bg-brand hover:bg-brand-hover'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </form>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Ya, lanjutkan',
  cancelLabel = 'Batal',
  requireReason = false,
  reasonPlaceholder = 'Tuliskan alasan singkat tindakan ini...',
  defaultReason = '',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    onCancel();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      className="m-auto w-[min(92vw,440px)] rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl dark:border-slate-700/80 dark:bg-slate-950/95 dark:text-slate-100"
    >
      {open && (
        <ConfirmDialogBody
          titleId={titleId}
          title={title}
          description={description}
          confirmLabel={confirmLabel}
          cancelLabel={cancelLabel}
          requireReason={requireReason}
          reasonPlaceholder={reasonPlaceholder}
          defaultReason={defaultReason}
          danger={danger}
          onConfirm={onConfirm}
          onCancel={handleClose}
        />
      )}
    </dialog>
  );
}
