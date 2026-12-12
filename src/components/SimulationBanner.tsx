import { Radio } from 'lucide-react';

export function SimulationBanner({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border border-amber-500/50 bg-amber-100 font-bold uppercase tracking-wider text-amber-900 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200 ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
      }`}
    >
      <Radio className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      <span>Data simulasi</span>
    </span>
  );
}
