import {
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  OctagonAlert,
  WifiOff,
} from 'lucide-react';
import { STATUS_BADGE_CLASSES, STATUS_LABEL } from '../lib/status';
import type { Status } from '../store/types';

interface StatusBadgeProps {
  status: Status;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function StatusIcon({
  status,
  className = 'h-3.5 w-3.5',
}: {
  status: Status;
  className?: string;
}) {
  switch (status) {
    case 'normal':
      return <CheckCircle2 className={className} aria-hidden="true" />;
    case 'waspada':
      return <CloudRain className={className} aria-hidden="true" />;
    case 'siaga':
      return <AlertTriangle className={className} aria-hidden="true" />;
    case 'bahaya':
      return <OctagonAlert className={className} aria-hidden="true" />;
    case 'offline':
      return <WifiOff className={className} aria-hidden="true" />;
  }
}

export function StatusBadge({
  status,
  size = 'md',
  className = '',
}: StatusBadgeProps) {
  const sizeCls =
    size === 'sm'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : size === 'lg'
        ? 'px-3 py-1 text-sm font-bold gap-2'
        : 'px-2 py-0.5 text-xs gap-1.5';

  const iconCls = size === 'lg' ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold tracking-wide whitespace-nowrap ${STATUS_BADGE_CLASSES[status]} ${sizeCls} ${className}`}
    >
      <StatusIcon status={status} className={iconCls} />
      <span>{STATUS_LABEL[status]}</span>
    </span>
  );
}
