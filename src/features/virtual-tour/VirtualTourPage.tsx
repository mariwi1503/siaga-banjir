import { Viewer } from '@photo-sphere-viewer/core';
import { MarkersPlugin } from '@photo-sphere-viewer/markers-plugin';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Camera, Compass, Droplets, Loader2, X } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ROLE_DEFAULT_ROUTE } from '../../app/navigation';
import { CctvFeed } from '../../components/CctvFeed';
import { DepokMap } from '../../components/DepokMap';
import { StatusBadge } from '../../components/StatusBadge';
import { preloadAllPanoramas, preloadPanorama } from '../../lib/panoramaPreload';
import {
  computeStationStatus,
  getLatestValidReading,
  STATUS_COLOR_HEX,
  STATUS_LABEL,
} from '../../lib/status';
import { formatJakartaTime } from '../../lib/time';
import { useAppStore } from '../../store/useAppStore';

export function VirtualTourPage() {
  const { stationId } = useParams<{ stationId: string }>();
  const navigate = useNavigate();

  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const pumps = useAppStore((s) => s.pumps);
  const gates = useAppStore((s) => s.gates);
  const activeRole = useAppStore((s) => s.activeRole);

  const panoStations = useMemo(
    () => stations.filter((s) => Boolean(s.panoramaUrl)),
    [stations],
  );
  const currentStation =
    panoStations.find((s) => s.id === stationId) ?? panoStations[0];

  const [floodView, setFloodView] = useState(false);
  const [cctvOpen, setCctvOpen] = useState(false);
  const [isLoadingPano, setIsLoadingPano] = useState(true);
  const [loadProgress, setLoadProgress] = useState<number | null>(null);
  const cctvDialogRef = useRef<HTMLDialogElement>(null);
  const cctvTitleId = useId();

  const viewerContainerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const markersRef = useRef<MarkersPlugin | null>(null);
  const loadedPanoKeyRef = useRef<string | null>(null);
  const pendingUrlRef = useRef<string | undefined>(undefined);

  const stReadings = readingsByStation[currentStation.id] ?? [];
  const status = computeStationStatus(
    currentStation,
    stReadings,
    simTimeMs,
    forecasts,
  );
  const latestValid = getLatestValidReading(stReadings);
  const levelCm = latestValid?.waterLevelCm ?? currentStation.tinggiDasarCm;

  const nearbyPump = pumps.find((p) => p.stationId === currentStation.id);
  const nearbyGate = gates.find((g) => g.stationId === currentStation.id);

  // Initialize Photo Sphere Viewer once and reuse WebGL context on station switch
  useEffect(() => {
    const container = viewerContainerRef.current;
    const targetUrl = currentStation.panoramaUrl;
    if (!container || !targetUrl) return;

    const caption = `${currentStation.id} — ${currentStation.nama} (Data simulasi)`;
    const otherUrls = panoStations
      .filter((s) => s.id !== currentStation.id)
      .map((s) => s.panoramaUrl);

    pendingUrlRef.current = targetUrl;

    if (!viewerRef.current) {
      setIsLoadingPano(true);
      setLoadProgress(null);

      const viewer = new Viewer({
        container,
        panorama: targetUrl,
        caption,
        loadingImg: undefined,
        navbar: ['zoom', 'move', 'caption', 'fullscreen'],
        plugins: [[MarkersPlugin, {}]],
      });

      viewer.addEventListener('load-progress', (ev) => {
        setLoadProgress(Math.round(ev.progress));
      });

      viewer.addEventListener('ready', () => {
        setIsLoadingPano(false);
        setLoadProgress(null);
        preloadAllPanoramas(otherUrls);
      });

      const markers = viewer.getPlugin(MarkersPlugin) as MarkersPlugin;
      viewerRef.current = viewer;
      markersRef.current = markers;
      loadedPanoKeyRef.current = `${currentStation.id}:${targetUrl}`;
      return;
    }

    const nextKey = `${currentStation.id}:${targetUrl}`;
    if (loadedPanoKeyRef.current === nextKey) return;
    loadedPanoKeyRef.current = nextKey;

    setIsLoadingPano(true);
    setLoadProgress(null);
    void viewerRef.current
      .setPanorama(targetUrl, {
        caption,
        transition: true,
        showLoader: false,
      })
      .finally(() => {
        if (pendingUrlRef.current === targetUrl) {
          setIsLoadingPano(false);
          setLoadProgress(null);
          preloadAllPanoramas(otherUrls);
        }
      });
  }, [currentStation.id, currentStation.nama, currentStation.panoramaUrl, panoStations]);

  useEffect(() => {
    return () => {
      markersRef.current = null;
      loadedPanoKeyRef.current = null;
      viewerRef.current?.destroy();
      viewerRef.current = null;
    };
  }, []);

  // Sync live hotspots inside 360° panorama whenever level, status, or flood toggle updates
  useEffect(() => {
    const markers = markersRef.current;
    if (!markers) return;

    const displayedLevel = floodView
      ? Math.max(levelCm, currentStation.ambangBahayaCm + 18)
      : levelCm;
    const displayedStatus = floodView ? 'bahaya' : status;
    const badgeColor = STATUS_COLOR_HEX[displayedStatus];

    const deviceText = nearbyPump
      ? `${nearbyPump.nama}: ${nearbyPump.status.toUpperCase()} (${nearbyPump.mode})`
      : nearbyGate
        ? `${nearbyGate.nama}: Bukaan ${nearbyGate.posisiPersen}%`
        : 'Pemantauan pasif (AWLR)';

    try {
      markers.setMarkers([
        {
          id: 'hotspot-water',
          position: { yaw: 0.12, pitch: -0.05 },
          html: `
            <div style="background:${badgeColor};color:#fff;padding:8px 12px;border-radius:10px;border:2px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.45);font-family:sans-serif;min-width:170px;">
              <div style="font-size:10px;font-weight:700;opacity:0.9;text-transform:uppercase;">
                Tinggi Air (${STATUS_LABEL[displayedStatus]})
              </div>
              <div style="font-size:20px;font-weight:800;line-height:1.2;">
                ${displayedLevel} cm
              </div>
              <div style="font-size:10px;opacity:0.9;">
                Ambang Siaga ${currentStation.ambangSiagaCm} cm • Bahaya ${currentStation.ambangBahayaCm} cm
              </div>
            </div>
          `,
          anchor: 'bottom center',
        },
        {
          id: 'hotspot-device',
          position: { yaw: 0.72, pitch: 0.04 },
          html: `
            <div style="background:#0E2233;color:#f8fafc;padding:7px 11px;border-radius:10px;border:2px solid #38bdf8;box-shadow:0 4px 12px rgba(0,0,0,0.45);font-family:sans-serif;">
              <div style="font-size:10px;color:#7dd3fc;font-weight:700;text-transform:uppercase;">
                Perangkat Terdekat
              </div>
              <div style="font-size:12px;font-weight:700;margin-top:2px;">
                ${deviceText}
              </div>
            </div>
          `,
          anchor: 'bottom center',
        },
      ]);
    } catch {
      // Viewer may still be initializing on first frame
    }
  }, [
    levelCm,
    status,
    floodView,
    currentStation.ambangSiagaCm,
    currentStation.ambangBahayaCm,
    nearbyPump,
    nearbyGate,
  ]);

  useEffect(() => {
    const dialog = cctvDialogRef.current;
    if (!dialog) return;
    if (cctvOpen && !dialog.open) dialog.showModal();
    if (!cctvOpen && dialog.open) dialog.close();
  }, [cctvOpen]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight dark:text-white">
            <Compass className="h-5 w-5 text-brand-fg" aria-hidden="true" />
            <span>Tur Virtual 360° Titik Pantau</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Panorama interaktif 360° dengan data tinggi muka air dan status perangkat terkini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFloodView((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition ${
              floodView
                ? 'border-red-600 bg-red-600 text-white'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'
            }`}
          >
            <Droplets className="h-4 w-4" aria-hidden="true" />
            <span>{floodView ? 'Tampilan: Saat Banjir' : 'Normal / Saat Banjir'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCctvOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Lihat CCTV</span>
          </button>

          <Link
            to={ROLE_DEFAULT_ROUTE[activeRole]}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-brand dark:bg-brand dark:hover:bg-brand-hover"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke pusat kendali</span>
          </Link>
        </div>
      </div>

      {/* Station selector pills */}
      <div className="flex flex-wrap gap-2">
        {panoStations.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => navigate(`/tur/${st.id}`)}
            onMouseEnter={() => preloadPanorama(st.panoramaUrl)}
            onFocus={() => preloadPanorama(st.panoramaUrl)}
            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
              st.id === currentStation.id
                ? 'border-brand-line bg-brand text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-surface dark:text-slate-200'
            }`}
          >
            {st.id} — {st.nama}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Panorama Viewer */}
        <section className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 shadow-sm lg:col-span-8 dark:border-slate-800">
          <div ref={viewerContainerRef} className="h-[460px] w-full" />

          {isLoadingPano && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/75 text-white backdrop-blur-xs">
              <Loader2 className="h-7 w-7 animate-spin text-cyan-300" aria-hidden="true" />
              <p className="mt-2 text-xs font-semibold">
                Memuat panorama 360°{loadProgress !== null ? ` (${loadProgress}%)` : '...'}
              </p>
            </div>
          )}

          {/* Translucent flood water comparison overlay */}
          {floodView && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-10 top-[44%] bg-gradient-to-b from-amber-800/45 via-amber-900/65 to-stone-900/80 backdrop-blur-[1px] transition-opacity"
            >
              <div className="border-t-2 border-dashed border-amber-300 px-4 py-1.5 text-xs font-bold text-amber-100">
                Simulasi elevasi saat banjir (+{currentStation.ambangBahayaCm + 18} cm)
              </div>
            </div>
          )}

          {/* Top live status chip */}
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap items-center gap-2 rounded-lg bg-black/65 px-3 py-1.5 text-xs text-white backdrop-blur">
            <span className="font-bold">
              {currentStation.id} • {currentStation.nama}
            </span>
            <StatusBadge status={floodView ? 'bahaya' : status} size="sm" />
            <span className="font-bold">
              {floodView ? currentStation.ambangBahayaCm + 18 : levelCm} cm
            </span>
          </div>
        </section>

        {/* Map of Panorama Stations */}
        <section className="flex flex-col space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:shadow-none lg:col-span-4 dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Titik dengan Tur Panorama ({panoStations.length})
          </h2>
          <DepokMap
            stations={stations}
            readingsByStation={readingsByStation}
            simTimeMs={simTimeMs}
            forecasts={forecasts}
            selectedStationId={currentStation.id}
            onSelectStation={(sid) => navigate(`/tur/${sid}`)}
            layers={{ showPanoramasOnly: true }}
            heightClass="h-[340px]"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Klik penanda pada peta atau tombol titik di atas untuk berpindah lokasi panorama 360°.
          </p>
        </section>
      </div>

      {/* Native CCTV modal */}
      <dialog
        ref={cctvDialogRef}
        aria-labelledby={cctvTitleId}
        onCancel={(e) => {
          e.preventDefault();
          setCctvOpen(false);
        }}
        className="m-auto w-[min(94vw,640px)] rounded-xl border border-slate-700/80 bg-slate-950/95 p-0 text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
          <h1 id={cctvTitleId} className="text-sm font-bold">
            CCTV Simulasi — {currentStation.id} {currentStation.nama} (
            {formatJakartaTime(simTimeMs)} WIB)
          </h1>
          <button
            type="button"
            onClick={() => setCctvOpen(false)}
            aria-label="Tutup tampilan CCTV"
            className="rounded p-1 text-slate-300 hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-4">
          {cctvOpen && (
            <CctvFeed
              src={currentStation.cctvUrl ?? '/cctv/cam1.mp4'}
              alt={`CCTV simulasi ${currentStation.nama}`}
              className="max-h-[65vh] w-full rounded-lg object-cover"
            />
          )}
          <p className="mt-2 text-xs text-slate-300">
            {currentStation.cctvUrl
              ? 'Kamera titik pantau aktif (video simulasi berulang).'
              : 'Titik ini belum memiliki kamera langsung; menampilkan kamera pantau terdekat (DPK-01).'}
          </p>
        </div>
      </dialog>
    </div>
  );
}
