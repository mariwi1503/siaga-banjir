const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

const BULAN_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const HARI_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/**
 * Format timestamp (ms or ISO) as ISO 8601 in Asia/Jakarta (+07:00).
 */
export function toJakartaIso(msOrDate: number | Date): string {
  const ms = typeof msOrDate === 'number' ? msOrDate : msOrDate.getTime();
  const d = new Date(ms + JAKARTA_OFFSET_MS);
  const Y = d.getUTCFullYear();
  const M = String(d.getUTCMonth() + 1).padStart(2, '0');
  const D = String(d.getUTCDate()).padStart(2, '0');
  const h = String(d.getUTCHours()).padStart(2, '0');
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  const s = String(d.getUTCSeconds()).padStart(2, '0');
  return `${Y}-${M}-${D}T${h}:${m}:${s}+07:00`;
}

export function toJakartaHourIso(ms: number): string {
  const d = new Date(ms + JAKARTA_OFFSET_MS);
  const Y = d.getUTCFullYear();
  const M = String(d.getUTCMonth() + 1).padStart(2, '0');
  const D = String(d.getUTCDate()).padStart(2, '0');
  const h = String(d.getUTCHours()).padStart(2, '0');
  return `${Y}-${M}-${D}T${h}:00:00+07:00`;
}

export function getJakartaHour(isoOrMs: string | number): number {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  const d = new Date(ms + JAKARTA_OFFSET_MS);
  return d.getUTCHours();
}

export function formatJakartaDateTime(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (Number.isNaN(ms)) return '-';
  const d = new Date(ms + JAKARTA_OFFSET_MS);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const mon = BULAN_ID[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${day} ${mon} ${year}, ${hh}:${mm}`;
}

export function formatJakartaDate(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (Number.isNaN(ms)) return '-';
  const d = new Date(ms + JAKARTA_OFFSET_MS);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const mon = BULAN_ID[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return `${day} ${mon} ${year}`;
}

export function formatJakartaShortDay(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (Number.isNaN(ms)) return '-';
  const d = new Date(ms + JAKARTA_OFFSET_MS);
  return `${HARI_ID[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2, '0')}/${String(
    d.getUTCMonth() + 1,
  ).padStart(2, '0')}`;
}

export function formatJakartaTime(isoOrMs: string | number): string {
  const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
  if (Number.isNaN(ms)) return '--:--';
  const d = new Date(ms + JAKARTA_OFFSET_MS);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDurationMinutes(totalMinutes: number): string {
  if (totalMinutes < 1) return '< 1 menit';
  const m = Math.round(totalMinutes);
  if (m < 60) return `${m} menit`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h} jam` : `${h} jam ${rem} mnt`;
}

export function diffMinutes(startIso: string, endIsoOrMs: string | number): number {
  const start = Date.parse(startIso);
  const end = typeof endIsoOrMs === 'number' ? endIsoOrMs : Date.parse(endIsoOrMs);
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.round((end - start) / 60000));
}

export function formatNumberId(val: number, decimals = 0): string {
  return val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
