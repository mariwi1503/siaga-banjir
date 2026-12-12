import { useCallback, useEffect, useState } from 'react';
import { Menu, Monitor, Moon, Sun, UserRound, Volume2, VolumeX, Waves, X } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { SimulationBanner } from '../components/SimulationBanner';
import { ToastStack } from '../components/ToastStack';
import { DemoControlPanel } from '../features/demo-control/DemoControlPanel';
import { ScriptedDemoOverlay } from '../features/demo-control/ScriptedDemoOverlay';
import { stopAlertSound, unlockAlertAudio } from '../lib/alertSound';
import { formatJakartaDateTime } from '../lib/time';
import { useSimulationRunner } from '../sim/useSimulationRunner';
import type { Role, ThemePreference } from '../store/types';
import { useAppStore } from '../store/useAppStore';
import { NAV_ITEMS, ROLE_DEFAULT_ROUTE, ROLE_LABEL } from './navigation';
import { DesktopSidebar, NavIcon } from './Sidebar';

export function Layout() {
  useSimulationRunner();

  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('sbd:v1:sidebar');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const toggleDesktopSidebar = useCallback(() => {
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sbd:v1:sidebar', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Standard Ctrl+B / Cmd+B shortcut for toggling desktop sidebar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'b' || e.key === 'B')) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        toggleDesktopSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleDesktopSidebar]);

  const activeRole = useAppStore((s) => s.activeRole);
  const setActiveRole = useAppStore((s) => s.setActiveRole);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const simSpeed = useAppStore((s) => s.simSpeed);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const setSoundEnabled = useAppStore((s) => s.setSoundEnabled);
  const alerts = useAppStore((s) => s.alerts);
  const citizenReports = useAppStore((s) => s.citizenReports);

  const activeAlertsCount = alerts.filter((a) => a.status !== 'selesai').length;
  const newReportsCount = citizenReports.filter((r) => r.status === 'baru').length;
  const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(activeRole));

  const handleRoleChange = (nextRole: Role) => {
    setActiveRole(nextRole);
    navigate(ROLE_DEFAULT_ROUTE[nextRole]);
    setMobileMenuOpen(false);
  };

  const cycleTheme = () => {
    const order: ThemePreference[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  const themeLabel =
    theme === 'dark' ? 'Gelap' : theme === 'light' ? 'Terang' : 'Sistem';

  // Unlock Web Audio API on first user gesture so background alerts can chime
  useEffect(() => {
    const unlock = () => unlockAlertAudio();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-app text-slate-900 dark:text-slate-100">
      <a href="#konten-utama" className="skip-link visually-hidden">
        Lewati ke konten utama
      </a>

      {/* Top HUD Bar */}
      <header className="no-print sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800 bg-slate-950/95 px-3 py-2.5 text-slate-100 backdrop-blur-md lg:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Buka atau tutup menu navigasi"
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/20 text-cyan-300">
              <Waves className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-white">
                  Siaga Banjir Depok
                </span>
                <SimulationBanner compact />
              </div>
              <p className="hidden text-[10px] text-slate-400 sm:block">
                Pemantauan &amp; Peringatan Dini • Dinas PUPR – BPBD
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Simulation clock */}
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-1 text-xs">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                simSpeed === 0 ? 'bg-slate-500' : 'bg-emerald-400 shadow-[0_0_6px] shadow-emerald-400'
              }`}
              aria-hidden="true"
            />
            <span className="hidden text-[11px] text-slate-400 md:inline">Waktu simulasi</span>
            <span className="font-mono text-[11px] text-slate-200 tabular-nums">
              {formatJakartaDateTime(simTimeMs)}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                simSpeed === 0
                  ? 'bg-slate-800 text-slate-300'
                  : 'bg-cyan-500/25 text-cyan-200'
              }`}
            >
              {simSpeed === 0 ? 'JEDA' : `${simSpeed}×`}
            </span>
          </div>

          {/* Sound mute/unmute toggle */}
          <button
            type="button"
            onClick={() => {
              unlockAlertAudio();
              if (soundEnabled) stopAlertSound();
              setSoundEnabled(!soundEnabled);
            }}
            aria-pressed={soundEnabled}
            title={
              soundEnabled
                ? 'Suara peringatan aktif (klik untuk bisukan)'
                : 'Suara peringatan dibisukan (klik untuk aktifkan)'
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs transition ${
              soundEnabled
                ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                : 'border-slate-700/80 bg-slate-900/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden md:inline">
              {soundEnabled ? 'Suara' : 'Bisu'}
            </span>
          </button>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={cycleTheme}
            title={`Tema tampilan: ${themeLabel} (klik untuk ganti)`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            {theme === 'dark' ? (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            ) : theme === 'light' ? (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{themeLabel}</span>
          </button>

          {/* Role selector */}
          <label className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-1 text-xs">
            <UserRound className="h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
            <span className="hidden text-slate-400 sm:inline">Peran:</span>
            <select
              aria-label="Pilih peran pengguna"
              value={activeRole}
              onChange={(e) => handleRoleChange(e.target.value as Role)}
              className="cursor-pointer bg-transparent text-xs font-medium text-slate-200 focus:outline-none"
            >
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                <option key={r} value={r} className="bg-slate-900 text-slate-100">
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <div className="flex flex-1">
        <DesktopSidebar
          activeRole={activeRole}
          items={visibleNavItems}
          expanded={desktopSidebarOpen}
          onToggle={toggleDesktopSidebar}
          activeAlertsCount={activeAlertsCount}
          newReportsCount={newReportsCount}
        />

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="no-print fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <nav
              aria-label="Navigasi seluler"
              className="relative z-10 w-64 space-y-1 border-r border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-800 dark:bg-slate-950/95 dark:backdrop-blur-md"
            >
              <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {ROLE_LABEL[activeRole]}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {visibleNavItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-lg border px-3 py-2 text-sm font-medium ${
                      isActive
                        ? 'border-cyan-600/30 bg-cyan-50 text-cyan-800 dark:border-cyan-400/40 dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'border-transparent text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <NavIcon iconName={item.iconName} />
                    <span>{item.label}</span>
                  </span>
                </NavLink>
              ))}
            </nav>
          </div>
        )}

        {/* Main Workspace */}
        <main id="konten-utama" tabIndex={-1} className="min-w-0 flex-1 p-3 sm:p-4 lg:p-5">
          <Outlet />
        </main>
      </div>

      <ToastStack />
      <DemoControlPanel />
      <ScriptedDemoOverlay />
    </div>
  );
}
