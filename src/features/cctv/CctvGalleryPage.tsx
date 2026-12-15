import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Maximize2,
  Minimize2,
  Search,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CctvFeed } from '../../components/CctvFeed';
import { StatusBadge } from '../../components/StatusBadge';
import {
  computeStationStatus,
  computeWaterTrend,
  getLatestValidReading,
  STATUS_LABEL,
  sumRainfallMinutes,
} from '../../lib/status';
import { formatJakartaTime, formatNumberId } from '../../lib/time';
import { preloadPanorama } from '../../lib/panoramaPreload';
import type { Status } from '../../store/types';
import { useAppStore } from '../../store/useAppStore';

export function CctvGalleryPage() {
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const pumps = useAppStore((s) => s.pumps);
  const gates = useAppStore((s) => s.gates);

  const [cameraScope, setCameraScope] = useState<'active' | 'all'>('active');
  const [statusFilter, setStatusFilter] = useState<'semua' | Status>('semua');
  const [query, setQuery] = useState('');

  const [modalStationId, setModalStationId] = useState<string | null>(null);
  const [wallOpen, setWallOpen] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const modalPreviewRef = useRef<HTMLDivElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const dialogTitleId = useId();

  const enrichedStations = useMemo(() => {
    return stations.map((station) => {
      const readings = readingsByStation[station.id] ?? [];
      const status = computeStationStatus(station, readings, simTimeMs, forecasts);
      const latest = getLatestValidReading(readings);
      const trend = computeWaterTrend(readings);
      const rain1h = sumRainfallMinutes(readings, simTimeMs, 60);
      const stationPumps = pumps.filter((p) => p.stationId === station.id);
      const stationGates = gates.filter((g) => g.stationId === station.id);
      const hasCamera = Boolean(station.punyaCctv && station.cctvUrl);
      return {
        station,
        status,
        latest,
        trend,
        rain1h,
        stationPumps,
        stationGates,
        hasCamera,
      };
    });
  }, [stations, readingsByStation, simTimeMs, forecasts, pumps, gates]);

  const activeCameraItems = useMemo(
    () => enrichedStations.filter((item) => item.hasCamera),
    [enrichedStations],
  );

  const filteredItems = useMemo(() => {
    return enrichedStations.filter((item) => {
      if (cameraScope === 'active' && !item.hasCamera) return false;
      if (statusFilter !== 'semua' && item.status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          item.station.id.toLowerCase().includes(q) ||
          item.station.nama.toLowerCase().includes(q) ||
          item.station.kecamatan.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [enrichedStations, cameraScope, statusFilter, query]);

  const selectedItem = useMemo(
    () =>
      modalStationId
        ? enrichedStations.find((item) => item.station.id === modalStationId) ?? null
        : null,
    [enrichedStations, modalStationId],
  );

  const selectedCameraIdx = useMemo(
    () =>
      modalStationId
        ? activeCameraItems.findIndex((item) => item.station.id === modalStationId)
        : -1,
    [activeCameraItems, modalStationId],
  );

  const stepModalCamera = useCallback(
    (delta: number) => {
      if (activeCameraItems.length === 0) return;
      const baseIdx = selectedCameraIdx >= 0 ? selectedCameraIdx : 0;
      const nextIdx =
        (baseIdx + delta + activeCameraItems.length) % activeCameraItems.length;
      setModalStationId(activeCameraItems[nextIdx].station.id);
    },
    [activeCameraItems, selectedCameraIdx],
  );

  // Sync <dialog> open/close state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selectedItem && !dialog.open) {
      dialog.showModal();
    } else if (!selectedItem && dialog.open) {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      dialog.close();
    }
  }, [selectedItem]);

  // Track native browser fullscreen changes
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Keyboard navigation in lightbox modal and multi-cam wall
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedItem) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepModalCamera(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepModalCamera(1);
        }
      } else if (wallOpen && e.key === 'Escape') {
        setWallOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem, wallOpen, stepModalCamera]);

  const toggleElementFullscreen = async (el: HTMLElement | null) => {
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Ignore if fullscreen is disallowed by the browser context
    }
  };

  const openCardFullscreen = (stationId: string) => {
    setModalStationId(stationId);
    window.setTimeout(() => {
      if (modalPreviewRef.current && !document.fullscreenElement) {
        void modalPreviewRef.current.requestFullscreen?.().catch(() => {});
      }
    }, 60);
  };

  const openWallFullscreen = () => {
    setWallOpen(true);
    window.setTimeout(() => {
      if (wallRef.current && !document.fullscreenElement) {
        void wallRef.current.requestFullscreen?.().catch(() => {});
      }
    }, 60);
  };

  const closeWallFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    setWallOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight dark:text-white">
            Galeri CCTV Pemantauan
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Menampilkan {activeCameraItems.length} kamera CCTV aktif dari {stations.length} titik pantau. Klik salah satu kamera untuk preview modal atau layar penuh.
          </p>
        </div>

        <button
          type="button"
          onClick={openWallFullscreen}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-hover"
        >
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
          <span>Dinding CCTV Layar Penuh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none">
        <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setCameraScope('active')}
            className={`rounded-md px-3 py-1.5 transition ${
              cameraScope === 'active'
                ? 'bg-brand text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Kamera Aktif ({activeCameraItems.length})
          </button>
          <button
            type="button"
            onClick={() => setCameraScope('all')}
            className={`rounded-md px-3 py-1.5 transition ${
              cameraScope === 'all'
                ? 'bg-brand text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Semua Titik ({stations.length})
          </button>
        </div>

        <div className="relative min-w-[210px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Cari lokasi kamera CCTV"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kode (DPK-01), nama titik, atau kecamatan..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-600 dark:bg-slate-900"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold">
          <span>Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'semua' | Status)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-600 dark:bg-slate-900"
          >
            <option value="semua">Semua Status</option>
            {(['normal', 'waspada', 'siaga', 'bahaya', 'offline'] as Status[]).map(
              (st) => (
                <option key={st} value={st}>
                  {STATUS_LABEL[st]}
                </option>
              ),
            )}
          </select>
        </label>
      </div>

      {/* Gallery Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400 dark:shadow-none">
          Tidak ada kamera atau titik pantau yang cocok dengan filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredItems.map(
            ({
              station,
              status,
              latest,
              trend,
              rain1h,
              stationPumps,
              stationGates,
              hasCamera,
            }) => (
              <article
                key={station.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-sky-400/70 dark:border-slate-800 dark:bg-slate-900/60 dark:shadow-none dark:hover:border-sky-500/50"
              >
                {/* Clickable Gallery Preview */}
                <button
                  type="button"
                  onClick={() => hasCamera && setModalStationId(station.id)}
                  disabled={!hasCamera}
                  aria-label={
                    hasCamera
                      ? `Buka preview CCTV ${station.id} ${station.nama}`
                      : `${station.id} belum memiliki CCTV`
                  }
                  className={`group relative block aspect-video w-full overflow-hidden bg-black text-left ${
                    hasCamera ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  {hasCamera && station.cctvUrl ? (
                    <CctvFeed
                      src={station.cctvUrl}
                      alt={`CCTV ${station.id} ${station.nama}`}
                      className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900 text-slate-200">
                      <CameraOff className="h-7 w-7" aria-hidden="true" />
                      <span className="mt-1.5 text-xs font-medium">
                        Titik ini belum dilengkapi CCTV
                      </span>
                    </div>
                  )}

                  {/* Top HUD */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/80 via-black/40 to-transparent px-3 py-2 text-xs text-white">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      {hasCamera && (
                        <span className="h-2 w-2 rounded-full bg-red-500 shadow-[0_0_6px_#ef4444]" />
                      )}
                      {station.id} • {station.kecamatan}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] tabular-nums opacity-90">
                        {formatJakartaTime(simTimeMs)} WIB
                      </span>
                      <StatusBadge status={status} size="sm" />
                    </div>
                  </div>

                  {/* Hover Preview Prompt */}
                  {hasCamera && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-slate-950/85 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg backdrop-blur-sm">
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Klik untuk Preview Detail
                      </span>
                    </div>
                  )}
                </button>

                {/* Card Footer Metadata & Actions */}
                <div className="space-y-2.5 p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold dark:text-white">
                        {station.nama}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        Tinggi air:{' '}
                        <strong className="tabular-nums">
                          {latest?.waterLevelCm !== null &&
                          latest?.waterLevelCm !== undefined
                            ? `${latest.waterLevelCm} cm`
                            : '--'}
                        </strong>{' '}
                        ({trend}) • Hujan 1j: {formatNumberId(rain1h, 1)} mm
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {hasCamera && (
                        <>
                          <button
                            type="button"
                            onClick={() => setModalStationId(station.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-xs font-bold text-white hover:bg-brand-hover"
                          >
                            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Modal</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openCardFullscreen(station.id)}
                            title="Tampilkan kamera ini layar penuh"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
                          >
                            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Layar Penuh</span>
                          </button>
                        </>
                      )}
                      <Link
                        to={`/titik/${station.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Detail</span>
                      </Link>
                    </div>
                  </div>

                  {(stationPumps.length > 0 || stationGates.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
                      {stationPumps.map((p) => (
                        <span
                          key={p.id}
                          className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {p.id} ({p.nama}):{' '}
                          <span className="uppercase">{p.status}</span>
                        </span>
                      ))}
                      {stationGates.map((g) => (
                        <span
                          key={g.id}
                          className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {g.id} ({g.nama}): {g.posisiPersen}%
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            ),
          )}
        </div>
      )}

      {/* Lightbox Modal Preview */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        onCancel={(e) => {
          e.preventDefault();
          setModalStationId(null);
        }}
        className="m-auto w-[min(96vw,960px)] rounded-2xl border border-slate-700/80 bg-slate-950 p-0 text-slate-100 shadow-2xl backdrop:bg-black/75"
      >
        {selectedItem && (
          <div>
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]" />
                <h2 id={dialogTitleId} className="text-sm font-bold sm:text-base">
                  {selectedItem.station.id} — {selectedItem.station.nama}
                </h2>
                <StatusBadge status={selectedItem.status} size="sm" />
              </div>

              <div className="flex items-center gap-1.5">
                {activeCameraItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => stepModalCamera(-1)}
                      aria-label="Kamera sebelumnya"
                      title="Kamera sebelumnya (Panah Kiri)"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="px-1 text-xs tabular-nums text-slate-200">
                      {selectedCameraIdx + 1} / {activeCameraItems.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => stepModalCamera(1)}
                      aria-label="Kamera berikutnya"
                      title="Kamera berikutnya (Panah Kanan)"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => void toggleElementFullscreen(modalPreviewRef.current)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800"
                >
                  {isNativeFullscreen ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Keluar Penuh</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Layar Penuh</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setModalStationId(null)}
                  aria-label="Tutup preview CCTV"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Video Preview Container (also target for Fullscreen API) */}
            <div
              ref={modalPreviewRef}
              className="relative aspect-video w-full bg-black"
            >
              {selectedItem.station.cctvUrl && (
                <CctvFeed
                  src={selectedItem.station.cctvUrl}
                  alt={`Preview CCTV ${selectedItem.station.nama}`}
                  className="h-full w-full object-contain"
                />
              )}

              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent px-4 py-2.5 text-xs text-white">
                <span className="font-bold">
                  CCTV Simulasi • {selectedItem.station.id} ({selectedItem.station.kecamatan})
                </span>
                <span className="font-mono tabular-nums">
                  {formatJakartaTime(simTimeMs)} WIB
                </span>
              </div>

              {isNativeFullscreen && (
                <button
                  type="button"
                  onClick={() => void toggleElementFullscreen(modalPreviewRef.current)}
                  className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-black/75 px-3 py-1.5 text-xs font-bold text-white hover:bg-black"
                >
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Keluar Layar Penuh</span>
                </button>
              )}
            </div>

            {/* Telemetry & Action Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <span className="text-slate-300">Tinggi Muka Air:</span>{' '}
                  <strong className="text-sm tabular-nums text-white">
                    {selectedItem.latest?.waterLevelCm !== null &&
                    selectedItem.latest?.waterLevelCm !== undefined
                      ? `${selectedItem.latest.waterLevelCm} cm`
                      : '--'}
                  </strong>{' '}
                  <span className="text-slate-300">
                    (Siaga {selectedItem.station.ambangSiagaCm} / Bahaya{' '}
                    {selectedItem.station.ambangBahayaCm} cm)
                  </span>
                </div>
                <div>
                  <span className="text-slate-300">Hujan 1 Jam:</span>{' '}
                  <strong className="tabular-nums text-white">
                    {formatNumberId(selectedItem.rain1h, 1)} mm
                  </strong>
                </div>
                {selectedItem.stationPumps.map((p) => (
                  <div key={p.id}>
                    <span className="text-slate-300">{p.nama}:</span>{' '}
                    <strong className="uppercase text-sky-200">{p.status}</strong>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedItem.station.panoramaUrl && (
                  <Link
                    to={`/tur/${selectedItem.station.id}`}
                    onClick={() => setModalStationId(null)}
                    onMouseEnter={() => preloadPanorama(selectedItem.station.panoramaUrl)}
                    onFocus={() => preloadPanorama(selectedItem.station.panoramaUrl)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-semibold text-slate-100 hover:bg-slate-800"
                  >
                    <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tur Virtual 360°</span>
                  </Link>
                )}
                <Link
                  to={`/titik/${selectedItem.station.id}`}
                  onClick={() => setModalStationId(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 font-bold text-white hover:bg-brand-hover"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Buka Detail Titik</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </dialog>

      {/* Multi-Camera Fullscreen Wall */}
      {wallOpen && (
        <div
          ref={wallRef}
          className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100"
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]" />
              <h2 className="text-sm font-bold sm:text-base">
                Dinding CCTV Pemantauan — Kota Depok ({activeCameraItems.length} Kamera Aktif)
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs tabular-nums text-slate-100">
                {formatJakartaTime(simTimeMs)} WIB
              </span>
              <button
                type="button"
                onClick={closeWallFullscreen}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold hover:bg-slate-800"
              >
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Keluar Layar Penuh</span>
              </button>
            </div>
          </div>

          <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 md:grid-cols-2">
            {activeCameraItems.map(({ station, status, latest }) => (
              <button
                key={station.id}
                type="button"
                onClick={() => {
                  closeWallFullscreen();
                  setModalStationId(station.id);
                }}
                className="group relative overflow-hidden rounded-xl border border-slate-800 bg-black text-left hover:border-cyan-400/70"
              >
                <CctvFeed
                  src={station.cctvUrl ?? ''}
                  alt={`CCTV ${station.nama}`}
                  className="h-full max-h-[42vh] w-full object-contain"
                />
                <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent px-3 py-2 text-xs">
                  <span className="font-bold">
                    {station.id} — {station.nama}
                  </span>
                  <StatusBadge status={status} size="sm" />
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-3 py-2 text-xs">
                  <span>Kec. {station.kecamatan}</span>
                  <strong className="tabular-nums">
                    {latest?.waterLevelCm !== null &&
                    latest?.waterLevelCm !== undefined
                      ? `${latest.waterLevelCm} cm`
                      : '--'}
                  </strong>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
