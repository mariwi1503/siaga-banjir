import {
  BarChart3,
  BellRing,
  Camera,
  ChevronsLeft,
  ChevronsRight,
  Compass,
  Droplets,
  Gauge,
  LayoutDashboard,
  MapPin,
  Megaphone,
  Settings,
  ShieldCheck,
  Smartphone,
  Waves,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { Role } from '../store/types';
import { ROLE_LABEL, type NavItem } from './navigation';

export function NavIcon({
  iconName,
  className = 'h-[18px] w-[18px] shrink-0',
}: {
  iconName: NavItem['iconName'];
  className?: string;
}) {
  switch (iconName) {
    case 'command':
      return <LayoutDashboard className={className} aria-hidden="true" />;
    case 'pimpinan':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'titik':
      return <MapPin className={className} aria-hidden="true" />;
    case 'cctv':
      return <Camera className={className} aria-hidden="true" />;
    case 'perangkat':
      return <Gauge className={className} aria-hidden="true" />;
    case 'drainase':
      return <Waves className={className} aria-hidden="true" />;
    case 'kejadian':
      return <BellRing className={className} aria-hidden="true" />;
    case 'laporan':
      return <Megaphone className={className} aria-hidden="true" />;
    case 'petugas':
      return <Smartphone className={className} aria-hidden="true" />;
    case 'warga':
      return <Droplets className={className} aria-hidden="true" />;
    case 'tur':
      return <Compass className={className} aria-hidden="true" />;
    case 'analitik':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'pengaturan':
      return <Settings className={className} aria-hidden="true" />;
  }
}

const UTILITY_ROUTES = new Set(['/tur', '/analitik', '/pengaturan']);

interface SidebarProps {
  activeRole: Role;
  items: NavItem[];
  expanded: boolean;
  onToggle: () => void;
  activeAlertsCount: number;
  newReportsCount: number;
}

export function DesktopSidebar({
  activeRole,
  items,
  expanded,
  onToggle,
  activeAlertsCount,
  newReportsCount,
}: SidebarProps) {
  const primaryItems = items.filter((item) => !UTILITY_ROUTES.has(item.to));
  const utilityItems = items.filter((item) => UTILITY_ROUTES.has(item.to));

  const renderLink = (item: NavItem) => {
    const badgeCount =
      item.to === '/kejadian'
        ? activeAlertsCount
        : item.to === '/laporan'
          ? newReportsCount
          : 0;
    const badgeBg =
      item.to === '/kejadian'
        ? 'bg-rose-600 text-white'
        : 'bg-amber-500 text-slate-950';

    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/'}
        aria-label={item.label}
        className={({ isActive }) =>
          `group/item relative flex h-9 items-center rounded-lg border px-3 text-[13px] font-medium transition-colors ${
            isActive
              ? 'border-cyan-600/30 bg-cyan-50 text-cyan-800 dark:border-cyan-400/40 dark:bg-cyan-500/20 dark:text-cyan-200'
              : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <span className="relative flex shrink-0 items-center justify-center">
              <NavIcon iconName={item.iconName} />
              {!expanded && badgeCount > 0 && (
                <span
                  className={`absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[9px] font-bold tabular-nums ring-2 ring-white dark:ring-slate-950 ${badgeBg}`}
                >
                  {badgeCount}
                </span>
              )}
            </span>

            <span
              className={`ml-3 flex-1 truncate whitespace-nowrap transition-opacity duration-150 ${
                expanded ? 'opacity-100' : 'pointer-events-none w-0 opacity-0'
              }`}
            >
              {item.label}
            </span>

            {expanded && badgeCount > 0 && (
              <span
                className={`ml-2 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                  isActive ? 'bg-cyan-600/20 text-cyan-800 dark:bg-cyan-400/20 dark:text-cyan-100' : badgeBg
                }`}
              >
                {badgeCount}
              </span>
            )}

            {/* Instant floating tooltip when sidebar is in icon-only mode */}
            {!expanded && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950/95 px-2.5 py-1.5 text-xs font-medium text-slate-100 opacity-0 shadow-xl backdrop-blur-md transition-opacity duration-150 group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
              >
                {item.label}
              </span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  return (
    <div className="no-print relative hidden shrink-0 lg:flex">
      <aside
        className={`flex flex-col border-r border-slate-200 bg-white transition-[width] duration-200 ease-out dark:border-slate-800 dark:bg-slate-950/80 dark:backdrop-blur-md ${
          expanded ? 'w-[236px]' : 'w-[68px]'
        }`}
      >
        <div className="sticky top-14 flex h-[calc(100vh-3.5rem)] flex-col justify-between p-2.5">
          <nav aria-label="Navigasi utama" className="space-y-4">
            {/* Primary group */}
            <div className="space-y-1">
              <div className="flex h-6 items-center px-3">
                <p
                  className={`truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400 transition-opacity dark:text-slate-500 duration-150 ${
                    expanded ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  Operasional
                </p>
              </div>
              {primaryItems.map(renderLink)}
            </div>

            {/* Utility / Analytics / Settings group */}
            {utilityItems.length > 0 && (
              <div className="space-y-1 border-t border-slate-200/80 pt-3 dark:border-slate-800">
                {expanded && (
                  <p className="px-3 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Analisis &amp; Sistem
                  </p>
                )}
                {utilityItems.map(renderLink)}
              </div>
            )}
          </nav>

          {/* Active Role Footer Pill */}
          <div className="border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
            <div
              title={!expanded ? `Peran aktif: ${ROLE_LABEL[activeRole]}` : undefined}
              className="flex h-10 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-800 dark:bg-slate-900/70"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-cyan-600/40 bg-cyan-50 text-[10px] font-bold text-cyan-800 dark:border-cyan-400/40 dark:bg-cyan-500/20 dark:text-cyan-200">
                {ROLE_LABEL[activeRole].slice(0, 1)}
              </span>
              <div
                className={`ml-2.5 min-w-0 transition-opacity duration-150 ${
                  expanded ? 'opacity-100' : 'pointer-events-none w-0 overflow-hidden opacity-0'
                }`}
              >
                <p className="truncate text-[9px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Peran Aktif
                </p>
                <p className="truncate font-bold text-slate-800 dark:text-slate-100">
                  {ROLE_LABEL[activeRole]}
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Interactive divider rail + crisp floating grip button right on the border */}
      <div className="group/rail relative w-0 shrink-0">
        <button
          type="button"
          onClick={onToggle}
          tabIndex={-1}
          aria-hidden="true"
          title={
            expanded
              ? 'Ringkaskan sidebar ke ikon saja (Ctrl+B)'
              : 'Tampilkan label sidebar (Ctrl+B)'
          }
          className="absolute inset-y-0 -left-1.5 z-10 w-3 cursor-pointer bg-transparent after:absolute after:inset-y-0 after:left-1/2 after:w-[2px] after:-translate-x-1/2 after:bg-transparent after:transition-colors hover:after:bg-cyan-400/50"
        />
        <div className="sticky top-[70px] z-20">
          <button
            type="button"
            onClick={onToggle}
            aria-label={
              expanded
                ? 'Ringkaskan sidebar menjadi ikon saja'
                : 'Tampilkan label sidebar'
            }
            aria-expanded={expanded}
            title={
              expanded
                ? 'Ringkaskan ke ikon saja (Ctrl+B)'
                : 'Tampilkan label menu (Ctrl+B)'
            }
            className="flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-600 shadow-sm transition hover:scale-105 hover:border-cyan-600 hover:text-cyan-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-cyan-400/60 dark:hover:bg-slate-900 dark:hover:text-cyan-300"
          >
            {expanded ? (
              <ChevronsLeft className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronsRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
