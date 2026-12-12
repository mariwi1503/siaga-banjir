import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import {
  AttributionControl,
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  ZoomControl,
  useMapEvents,
} from 'react-leaflet';
import {
  computeStationStatus,
  getLatestValidReading,
  STATUS_COLOR_HEX,
  STATUS_LABEL,
} from '../lib/status';
import { formatJakartaTime } from '../lib/time';
import { matchRainTarget } from '../sim/scenarios';
import type {
  CitizenReport,
  DrainageAsset,
  Gate,
  KecamatanForecast,
  Officer,
  Pump,
  RainEvent,
  Reading,
  Station,
  Status,
  Task,
} from '../store/types';

export interface MapLayerOptions {
  hideStations?: boolean;
  showDevices?: boolean;
  showDrainage?: boolean;
  showReports?: boolean;
  showOfficers?: boolean;
  showRainAreas?: boolean;
  showPanoramasOnly?: boolean;
}

interface DepokMapProps {
  stations: Station[];
  readingsByStation?: Record<string, Reading[]>;
  simTimeMs?: number;
  forecasts?: KecamatanForecast[];
  pumps?: Pump[];
  gates?: Gate[];
  drainageAssets?: DrainageAsset[];
  citizenReports?: CitizenReport[];
  officers?: Officer[];
  tasks?: Task[];
  rainEvents?: RainEvent[];
  selectedStationId?: string;
  onSelectStation?: (stationId: string) => void;
  layers?: MapLayerOptions;
  heightClass?: string;
  center?: [number, number];
  zoom?: number;
  pickLocation?: { lat: number; lng: number } | null;
  onPickLocation?: (lat: number, lng: number) => void;
  /** 'bare' = tanpa bingkai, untuk peta latar layar penuh. */
  variant?: 'card' | 'bare';
  zoomControlPosition?: L.ControlPosition;
}

function buildCircleIcon({
  bg,
  innerHtml,
  title = '',
  ringStyle = '',
  extraHtml = '',
}: {
  bg: string;
  innerHtml: string;
  title?: string;
  ringStyle?: string;
  extraHtml?: string;
}): L.DivIcon {
  const html = `
    <div title="${title}" style="position:relative;display:inline-flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);cursor:pointer;">
      ${extraHtml}
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;width:38px;height:38px;border-radius:9999px;background:${bg};color:#ffffff;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);${ringStyle}">
        ${innerHtml}
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: '',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function buildStationIcon(
  status: Status,
  levelCm: number | null,
  selected: boolean,
): L.DivIcon {
  const bg = STATUS_COLOR_HEX[status];
  const ringStyle = selected ? 'outline: 3px solid #22d3ee; outline-offset: 2px; box-shadow: 0 0 14px rgba(34,211,238,0.6);' : '';
  const extraHtml =
    status === 'bahaya'
      ? `<span style="position:absolute;inset:-5px;border-radius:9999px;border:3px solid ${bg};" class="status-pulse-bahaya"></span>`
      : '';

  const innerHtml =
    levelCm !== null && status !== 'offline'
      ? `<span style="font-size:11px;font-weight:800;line-height:1;">${levelCm}</span><span style="font-size:8px;font-weight:600;line-height:1;opacity:0.9;">cm</span>`
      : `<span style="font-size:11px;font-weight:800;line-height:1;">--</span>`;

  return buildCircleIcon({ bg, innerHtml, ringStyle, extraHtml });
}

function buildPumpIcon(pump: Pump): L.DivIcon {
  const isRunning = pump.status === 'menyala';
  const isFault = pump.status === 'gangguan';
  const bg = isRunning ? '#0284c7' : isFault ? '#dc2626' : '#475569';
  const spinClass = isRunning ? 'pump-fan-spinning' : '';
  const statusText = isRunning ? 'Menyala' : isFault ? 'Gangguan' : 'Mati';

  const innerHtml = `
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" class="${spinClass}" aria-hidden="true">
      <g>
        <path d="M12 12c0-2.9 1.6-5.2 3.2-6.2 1.2-.8 2.8.1 2.5 1.6-.4 2-1.8 3.6-3.7 4.4.8 1.9 2.4 3.3 4.4 3.7 1.5.3 2.4-1.3 1.6-2.5-1-1.6-3.3-3.2-6.2-3.2 0 0 0 0 0 0z" opacity="0.95" />
        <path d="M12 12c2.9 0 5.2 1.6 6.2 3.2.8 1.2-.1 2.8-1.6 2.5-2-.4-3.6-1.8-4.4-3.7-1.9.8-3.3 2.4-3.7 4.4-.3 1.5 1.3 2.4 2.5 1.6 1.6-1 3.2-3.3 3.2-6.2" opacity="0.95" />
        <path d="M12 12c0 2.9-1.6 5.2-3.2 6.2-1.2.8-2.8-.1-2.5-1.6.4-2 1.8-3.6 3.7-4.4-.8-1.9-2.4-3.3-4.4-3.7-1.5-.3-2.4 1.3-1.6 2.5 1 1.6 3.3 3.2 6.2 3.2" opacity="0.95" />
        <path d="M12 12c-2.9 0-5.2-1.6-6.2-3.2-.8-1.2.1-2.8 1.6-2.5 2 .4 3.6 1.8 4.4 3.7 1.9-.8 3.3-2.4 3.7-4.4.3-1.5-1.3-2.4-2.5-1.6-1.6 1-3.2 3.3-3.2 6.2" opacity="0.95" />
        <circle cx="12" cy="12" r="2.3" fill="#ffffff" />
      </g>
    </svg>
  `;

  return buildCircleIcon({
    bg,
    innerHtml,
    title: `${pump.id} — ${pump.nama} (${statusText})`,
  });
}

function buildGateIcon(gate: Gate): L.DivIcon {
  const innerHtml = `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
      <path d="M4 5v14M20 5v14M4 9h16M4 14h16" />
    </svg>
    <span style="font-size:9px;font-weight:800;line-height:1;margin-top:1px;">${gate.posisiPersen}%</span>
  `;
  return buildCircleIcon({
    bg: '#0f766e',
    innerHtml,
    title: `${gate.id} — ${gate.nama} (${gate.posisiPersen}%)`,
  });
}

function buildDrainagePointIcon(asset: DrainageAsset, bg: string): L.DivIcon {
  const shortNum = asset.id.replace('DRN-', '');
  const innerHtml = `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true">
      <path d="M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 16c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
    </svg>
    <span style="font-size:9px;font-weight:800;line-height:1;margin-top:1px;">${shortNum}</span>
  `;
  return buildCircleIcon({
    bg,
    innerHtml,
    title: `${asset.id} — ${asset.nama} (${asset.kondisi})`,
  });
}

function buildReportIcon(report: CitizenReport): L.DivIcon {
  const bg = report.status === 'selesai' ? '#15803d' : '#ea580c';
  const path =
    report.jenis === 'sumbatan'
      ? '<path d="M12 4L3 19h18L12 4z"/><path d="M12 10v4M12 17h.01"/>'
      : '<path d="M12 3.5C12 3.5 6 10.5 6 14.5a6 6 0 0012 0c0-4-6-11-6-11z"/>';
  const innerHtml = `
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      ${path}
    </svg>
  `;
  return buildCircleIcon({
    bg,
    innerHtml,
    title: `${report.id} (${report.jenis}) — ${report.status}`,
  });
}

function buildOfficerIcon(officer: Officer): L.DivIcon {
  const code = officer.id.replace('PTG-', '');
  const innerHtml = `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 19c1.5-3.5 4-5 7-5s5.5 1.5 7 5" />
    </svg>
    <span style="font-size:9px;font-weight:800;line-height:1;">${code}</span>
  `;
  return buildCircleIcon({
    bg: '#4f46e5',
    innerHtml,
    title: `${officer.nama} — ${officer.wilayah}`,
  });
}

function buildTaskIcon(task: Task): L.DivIcon {
  const code = task.petugasId.replace('PTG-', '');
  const innerHtml = `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="6" y="4" width="12" height="16" rx="2" />
      <path d="M9 4h6M9 11h6M9 15h4" />
    </svg>
    <span style="font-size:9px;font-weight:800;line-height:1;">${code}</span>
  `;
  return buildCircleIcon({
    bg: '#b45309',
    innerHtml,
    title: `${task.judul} (${task.petugasId})`,
  });
}

function buildPickLocationIcon(): L.DivIcon {
  const innerHtml = `
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 21s-6-5.5-6-11a6 6 0 1112 0c0 5.5-6 11-6 11z" />
      <circle cx="12" cy="10" r="2.2" fill="currentColor" />
    </svg>
  `;
  return buildCircleIcon({
    bg: '#dc2626',
    innerHtml,
    title: 'Lokasi terpilih',
  });
}

function MapAutoCenter({ center }: { center?: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.panTo(center, { animate: true });
    }
  }, [center, map]);
  return null;
}

function MapResizeObserver() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function MapClickPicker({
  onPick,
}: {
  onPick?: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      if (onPick) {
        onPick(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
      }
    },
  });
  return null;
}

const DRAINAGE_COLOR: Record<DrainageAsset['kondisi'], string> = {
  baik: '#16a34a',
  sedimentasi: '#d97706',
  tersumbat: '#dc2626',
};

export function DepokMap({
  stations,
  readingsByStation = {},
  simTimeMs = 0,
  forecasts = [],
  pumps = [],
  gates = [],
  drainageAssets = [],
  citizenReports = [],
  officers = [],
  tasks = [],
  rainEvents = [],
  selectedStationId,
  onSelectStation,
  layers = {},
  heightClass = 'h-[420px]',
  center,
  zoom = 12,
  pickLocation,
  onPickLocation,
  variant = 'card',
  zoomControlPosition = 'topleft',
}: DepokMapProps) {
  const defaultCenter: [number, number] = center ?? [-6.385, 106.825];

  const visibleStations = useMemo(() => {
    if (layers.hideStations) return [];
    return layers.showPanoramasOnly
      ? stations.filter((s) => Boolean(s.panoramaUrl))
      : stations;
  }, [stations, layers.hideStations, layers.showPanoramasOnly]);

  const rainZones = useMemo(() => {
    if (!layers.showRainAreas || rainEvents.length === 0) return [];
    const out: { key: string; lat: number; lng: number; radius: number }[] = [];
    for (const st of stations) {
      const hasRain = rainEvents.some((ev) =>
        matchRainTarget(st, ev.targetType, ev.targetValue),
      );
      if (hasRain) {
        out.push({
          key: `rain-${st.id}`,
          lat: st.lat,
          lng: st.lng,
          radius: 1700,
        });
      }
    }
    return out;
  }, [layers.showRainAreas, rainEvents, stations]);

  return (
    <div
      className={`relative w-full overflow-hidden dark:bg-[#050a14] ${
        variant === 'bare'
          ? ''
          : 'rounded-xl border border-slate-200 dark:border-slate-800'
      } ${heightClass}`}
    >
      <MapContainer
        center={defaultCenter}
        zoom={zoom}
        scrollWheelZoom
        zoomControl={false}
        attributionControl={false}
        className="h-full w-full"
      >
        <ZoomControl position={zoomControlPosition} />
        <AttributionControl
          position={variant === 'bare' ? zoomControlPosition : 'bottomright'}
        />
        <TileLayer
          attribution="&copy; Kontributor OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {center && <MapAutoCenter center={center} />}
        <MapResizeObserver />
        {onPickLocation && <MapClickPicker onPick={onPickLocation} />}

        {/* Active rain area circles */}
        {rainZones.map((z) => (
          <Circle
            key={z.key}
            center={[z.lat, z.lng]}
            radius={z.radius}
            pathOptions={{
              color: '#0284c7',
              fillColor: '#38bdf8',
              fillOpacity: 0.24,
              weight: 1.5,
              dashArray: '4 4',
            }}
          />
        ))}

        {/* Drainage assets */}
        {layers.showDrainage &&
          drainageAssets.map((asset) => {
            const col = DRAINAGE_COLOR[asset.kondisi];
            if (asset.geometri.length > 1) {
              return (
                <Polyline
                  key={asset.id}
                  positions={asset.geometri}
                  pathOptions={{ color: col, weight: 5, opacity: 0.85 }}
                >
                  <Popup>
                    <div className="text-xs">
                      <p className="font-bold">{asset.nama}</p>
                      <p>Kondisi: {asset.kondisi.toUpperCase()}</p>
                      <p>Jadwal pengerukan: {asset.pengerukanBerikutnya ?? '-'}</p>
                    </div>
                  </Popup>
                </Polyline>
              );
            }
            const pt = asset.geometri[0];
            if (!pt) return null;
            return (
              <Marker
                key={asset.id}
                position={pt}
                icon={buildDrainagePointIcon(asset, col)}
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold">{asset.nama}</p>
                    <p>Jenis: {asset.jenis.replace('_', ' ')}</p>
                    <p>Kondisi: {asset.kondisi.toUpperCase()}</p>
                  </div>
                </Popup>
              </Marker>
            );
          })}

        {/* Pumps & Gates */}
        {layers.showDevices &&
          pumps.map((p) => {
            const st = stations.find((s) => s.id === p.stationId);
            if (!st) return null;
            return (
              <Marker
                key={p.id}
                position={[st.lat + 0.0022, st.lng + 0.0022]}
                icon={buildPumpIcon(p)}
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold">
                      {p.id} — {p.nama}
                    </p>
                    <p>
                      Status: <strong>{p.status.toUpperCase()}</strong> ({p.mode})
                    </p>
                    <p>Kapasitas: {p.kapasitasM3s} m³/detik</p>
                  </div>
                </Popup>
              </Marker>
            );
          })}

        {layers.showDevices &&
          gates.map((g) => {
            const st = stations.find((s) => s.id === g.stationId);
            if (!st) return null;
            return (
              <Marker
                key={g.id}
                position={[st.lat - 0.0022, st.lng + 0.0022]}
                icon={buildGateIcon(g)}
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold">{g.nama}</p>
                    <p>Bukaan: {g.posisiPersen}% ({g.mode})</p>
                  </div>
                </Popup>
              </Marker>
            );
          })}

        {/* Citizen reports */}
        {layers.showReports &&
          citizenReports
            .filter((r) => r.status !== 'ditolak')
            .map((r) => (
              <Marker
                key={r.id}
                position={[r.lat, r.lng]}
                icon={buildReportIcon(r)}
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold">{r.id} ({r.jenis})</p>
                    <p>{r.keterangan}</p>
                    <p className="mt-1 font-semibold">Status: {r.status}</p>
                  </div>
                </Popup>
              </Marker>
            ))}

        {/* Officers & Active Tasks */}
        {layers.showOfficers &&
          officers.map((o) => (
            <Marker
              key={o.id}
              position={[o.lat, o.lng]}
              icon={buildOfficerIcon(o)}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-bold">{o.nama}</p>
                  <p>Wilayah: {o.wilayah}</p>
                </div>
              </Popup>
            </Marker>
          ))}

        {layers.showOfficers &&
          tasks
            .filter((t) => t.status !== 'selesai' && t.lat && t.lng)
            .map((t) => (
              <Marker
                key={t.id}
                position={[t.lat as number, t.lng as number]}
                icon={buildTaskIcon(t)}
              >
                <Popup>
                  <div className="text-xs">
                    <p className="font-bold">{t.judul}</p>
                    <p>Petugas: {t.petugasId}</p>
                    <p>Status: {t.status.replace('_', ' ')}</p>
                  </div>
                </Popup>
              </Marker>
            ))}

        {/* Stations */}
        {visibleStations.map((st) => {
          const stReadings = readingsByStation[st.id] ?? [];
          const status = computeStationStatus(st, stReadings, simTimeMs, forecasts);
          const latest = getLatestValidReading(stReadings);
          const levelCm = latest?.waterLevelCm ?? null;
          const isSelected = st.id === selectedStationId;

          return (
            <Marker
              key={st.id}
              position={[st.lat, st.lng]}
              icon={buildStationIcon(status, levelCm, isSelected)}
              eventHandlers={{
                click: () => onSelectStation?.(st.id),
              }}
            >
              <Popup>
                <div className="min-w-[180px] text-xs">
                  <p className="font-bold text-slate-900">
                    {st.id} — {st.nama}
                  </p>
                  <p className="text-slate-600">Kecamatan {st.kecamatan}</p>
                  <p className="mt-1">
                    Status: <strong>{STATUS_LABEL[status]}</strong>
                  </p>
                  <p>
                    Tinggi air: <strong>{levelCm !== null ? `${levelCm} cm` : '-'}</strong>
                  </p>
                  <p className="text-slate-500">
                    Data terakhir: {latest ? formatJakartaTime(latest.t) : '-'} WIB
                  </p>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Picked location pin for /warga */}
        {pickLocation && (
          <Marker
            position={[pickLocation.lat, pickLocation.lng]}
            icon={buildPickLocationIcon()}
          />
        )}
      </MapContainer>
    </div>
  );
}
