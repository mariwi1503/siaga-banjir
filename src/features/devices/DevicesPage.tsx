import { useState } from 'react';
import { Gauge, Power, SlidersHorizontal, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { StatusBadge } from '../../components/StatusBadge';
import { computeStationStatus, getLatestValidReading } from '../../lib/status';
import { formatJakartaDateTime, formatNumberId } from '../../lib/time';
import type { Gate, Pump } from '../../store/types';
import { useAppStore } from '../../store/useAppStore';

type DeviceTab = 'pompa' | 'pintu';

function ModeToggle({
  mode,
  onSelect,
}: {
  mode: 'manual' | 'otomatis';
  onSelect: (next: 'manual' | 'otomatis') => void;
}) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-800 dark:bg-slate-900">
      {(['manual', 'otomatis'] as const).map((m) => (
        <button
          key={m}
          type="button"
          disabled={mode === m}
          onClick={() => onSelect(m)}
          className={`rounded-md px-2.5 py-1 font-semibold capitalize transition ${
            mode === m
              ? 'bg-slate-900 text-white dark:bg-cyan-500/20 dark:text-cyan-200 dark:ring-1 dark:ring-inset dark:ring-cyan-400/40'
              : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

export function DevicesPage() {
  const [activeTab, setActiveTab] = useState<DeviceTab>('pompa');

  const pumps = useAppStore((s) => s.pumps);
  const gates = useAppStore((s) => s.gates);
  const stations = useAppStore((s) => s.stations);
  const readingsByStation = useAppStore((s) => s.readingsByStation);
  const simTimeMs = useAppStore((s) => s.simTimeMs);
  const forecasts = useAppStore((s) => s.forecasts);
  const commandLogs = useAppStore((s) => s.commandLogs);
  const activeRole = useAppStore((s) => s.activeRole);

  const togglePumpStatus = useAppStore((s) => s.togglePumpStatus);
  const setPumpMode = useAppStore((s) => s.setPumpMode);
  const setGatePosition = useAppStore((s) => s.setGatePosition);
  const setGateMode = useAppStore((s) => s.setGateMode);

  const [gateDrafts, setGateDrafts] = useState<Record<string, number>>({});
  const [pendingAction, setPendingAction] = useState<
    | { kind: 'pump-toggle'; pump: Pump }
    | { kind: 'pump-mode'; pump: Pump; mode: 'otomatis' | 'manual' }
    | { kind: 'gate-pos'; gate: Gate; pos: number }
    | { kind: 'gate-mode'; gate: Gate; mode: 'otomatis' | 'manual' }
    | null
  >(null);

  const getDialogProps = () => {
    if (!pendingAction) return null;
    if (pendingAction.kind === 'pump-toggle') {
      const turningOn = pendingAction.pump.status !== 'menyala';
      return {
        title: `${turningOn ? 'Nyalakan' : 'Matikan'} ${pendingAction.pump.nama}?`,
        description: turningOn
          ? `Pompa berkapasitas ${pendingAction.pump.kapasitasM3s} m³/detik akan menyala dan mempercepat penurunan air.`
          : 'Pompa akan dimatikan.',
        confirmLabel: turningOn ? 'Ya, nyalakan' : 'Ya, matikan',
      };
    }
    if (pendingAction.kind === 'pump-mode') {
      return {
        title: `Ubah mode ${pendingAction.pump.nama} ke ${pendingAction.mode}?`,
        description:
          pendingAction.mode === 'otomatis'
            ? 'Pada mode otomatis, pompa menyala sendiri saat titik mencapai status Bahaya dan mati saat Normal.'
            : 'Pada mode manual, operator memegang kendali penuh nyala/mati pompa.',
        confirmLabel: `Ubah ke ${pendingAction.mode}`,
      };
    }
    if (pendingAction.kind === 'gate-pos') {
      return {
        title: `Atur bukaan ${pendingAction.gate.nama} menjadi ${pendingAction.pos}%?`,
        description:
          'Perubahan bukaan pintu air langsung memengaruhi debit aliran keluar stasiun terkait.',
        confirmLabel: `Terapkan ${pendingAction.pos}%`,
      };
    }
    return {
      title: `Ubah mode ${pendingAction.gate.nama} ke ${pendingAction.mode}?`,
      description: 'Mode otomatis membuka pintu air ke 80% saat status Siaga atau Bahaya.',
      confirmLabel: `Ubah ke ${pendingAction.mode}`,
    };
  };

  const dialogProps = getDialogProps();

  const activeDeviceIds = new Set(
    (activeTab === 'pompa' ? pumps : gates).map((d) => d.id),
  );
  const filteredCommandLogs = commandLogs.filter((log) =>
    activeDeviceIds.has(log.perangkatId),
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight dark:text-white">Pompa &amp; Pintu Air</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Daftar dan pengendalian unit pompa maupun pintu air dengan konfirmasi alasan pada log perintah.
        </p>
      </div>

      {/* Tab selector */}
      <div
        role="tablist"
        aria-label="Pilih tabel perangkat"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pompa'}
          onClick={() => setActiveTab('pompa')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
            activeTab === 'pompa'
              ? 'bg-brand text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-surface dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Gauge className="h-4 w-4" aria-hidden="true" />
          <span>Daftar Pompa Air ({pumps.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pintu'}
          onClick={() => setActiveTab('pintu')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
            activeTab === 'pintu'
              ? 'bg-brand text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-surface dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>Daftar Pintu Air ({gates.length})</span>
        </button>
      </div>

      {/* Full-width Table: Pumps */}
      {activeTab === 'pompa' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <table className="w-full text-left text-sm">
            <caption className="visually-hidden">
              Tabel daftar pompa air pengendali banjir
            </caption>
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Nama Pompa
                </th>
                <th scope="col" className="px-4 py-3">
                  Titik Terkait
                </th>
                <th scope="col" className="px-4 py-3">
                  Status Titik
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Tinggi Air
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Kapasitas
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Jam Operasi
                </th>
                <th scope="col" className="px-4 py-3">
                  Status Pompa
                </th>
                <th scope="col" className="px-4 py-3">
                  Mode
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pumps.map((pump) => {
                const st = stations.find((s) => s.id === pump.stationId);
                const stReadings = st ? readingsByStation[st.id] ?? [] : [];
                const stStatus = st
                  ? computeStationStatus(st, stReadings, simTimeMs, forecasts)
                  : 'normal';
                const latest = getLatestValidReading(stReadings);

                return (
                  <tr
                    key={pump.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 font-bold whitespace-nowrap">
                      {pump.id} — {pump.nama}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/titik/${pump.stationId}`}
                        className="font-semibold text-brand-fg hover:underline dark:text-sky-300"
                      >
                        {st ? `${st.id} — ${st.nama}` : pump.stationId}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={stStatus} size="sm" />
                    </td>
                    <td className="px-4 py-3 text-right font-bold whitespace-nowrap tabular-nums">
                      {latest?.waterLevelCm !== null && latest?.waterLevelCm !== undefined
                        ? `${latest.waterLevelCm} cm`
                        : '--'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                      {formatNumberId(pump.kapasitasM3s, 1)} m³/dtk
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                      {formatNumberId(pump.jamOperasi, 1)} jam
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          pump.status === 'menyala'
                            ? 'bg-sky-100 text-sky-900 dark:bg-sky-900/60 dark:text-sky-200'
                            : pump.status === 'gangguan'
                              ? 'bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-200'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {pump.status === 'menyala'
                          ? 'Menyala'
                          : pump.status === 'gangguan'
                            ? 'Gangguan'
                            : 'Mati'}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <ModeToggle
                        mode={pump.mode}
                        onSelect={(mode) =>
                          setPendingAction({ kind: 'pump-mode', pump, mode })
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={pump.status === 'gangguan'}
                        onClick={() =>
                          setPendingAction({ kind: 'pump-toggle', pump })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40 ${
                          pump.status === 'menyala'
                            ? 'bg-slate-700 hover:bg-slate-800'
                            : 'bg-brand hover:bg-brand-hover'
                        }`}
                      >
                        {pump.status === 'gangguan' ? (
                          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {pump.status === 'menyala'
                            ? 'Matikan'
                            : pump.status === 'gangguan'
                              ? 'Gangguan'
                              : 'Nyalakan'}
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Full-width Table: Gates */}
      {activeTab === 'pintu' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <table className="w-full text-left text-sm">
            <caption className="visually-hidden">
              Tabel daftar pintu air dan pengaturan bukaan
            </caption>
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Nama Pintu Air
                </th>
                <th scope="col" className="px-4 py-3">
                  Titik Terkait
                </th>
                <th scope="col" className="px-4 py-3">
                  Status Titik
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Tinggi Air
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Bukaan Aktif
                </th>
                <th scope="col" className="px-4 py-3">
                  Atur Bukaan (0–100%)
                </th>
                <th scope="col" className="px-4 py-3">
                  Mode
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {gates.map((gate) => {
                const st = stations.find((s) => s.id === gate.stationId);
                const stReadings = st ? readingsByStation[st.id] ?? [] : [];
                const stStatus = st
                  ? computeStationStatus(st, stReadings, simTimeMs, forecasts)
                  : 'normal';
                const latest = getLatestValidReading(stReadings);
                const draft = gateDrafts[gate.id] ?? gate.posisiPersen;

                return (
                  <tr
                    key={gate.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 font-bold whitespace-nowrap">
                      {gate.id} — {gate.nama}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/titik/${gate.stationId}`}
                        className="font-semibold text-brand-fg hover:underline dark:text-sky-300"
                      >
                        {st ? `${st.id} — ${st.nama}` : gate.stationId}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={stStatus} size="sm" />
                    </td>
                    <td className="px-4 py-3 text-right font-bold whitespace-nowrap tabular-nums">
                      {latest?.waterLevelCm !== null && latest?.waterLevelCm !== undefined
                        ? `${latest.waterLevelCm} cm`
                        : '--'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-brand-fg whitespace-nowrap tabular-nums dark:text-sky-300">
                      {gate.posisiPersen}%
                    </td>
                    <td className="min-w-[200px] px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          aria-label={`Atur bukaan ${gate.nama}`}
                          value={draft}
                          onChange={(e) =>
                            setGateDrafts((prev) => ({
                              ...prev,
                              [gate.id]: Number(e.target.value),
                            }))
                          }
                          className="flex-1"
                        />
                        <span className="w-10 text-right text-xs font-bold tabular-nums">
                          {draft}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <ModeToggle
                        mode={gate.mode}
                        onSelect={(mode) =>
                          setPendingAction({ kind: 'gate-mode', gate, mode })
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={draft === gate.posisiPersen}
                        onClick={() =>
                          setPendingAction({ kind: 'gate-pos', gate, pos: draft })
                        }
                        className="rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-hover disabled:opacity-40"
                      >
                        Terapkan {draft}%
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Command Log Table (filtered by activeTab) */}
      <div className="space-y-2 pt-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          {activeTab === 'pompa'
            ? `Log Perintah Pompa Air (${filteredCommandLogs.length})`
            : `Log Perintah Pintu Air (${filteredCommandLogs.length})`}
        </h2>
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:shadow-none dark:border-slate-800 dark:bg-slate-900/60">
          <table className="w-full text-left text-sm">
            <caption className="visually-hidden">
              {activeTab === 'pompa'
                ? 'Riwayat perintah pengoperasian pompa air'
                : 'Riwayat perintah pengoperasian pintu air'}
            </caption>
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Waktu
                </th>
                <th scope="col" className="px-4 py-3">
                  Perangkat
                </th>
                <th scope="col" className="px-4 py-3">
                  Aksi
                </th>
                <th scope="col" className="px-4 py-3">
                  Oleh
                </th>
                <th scope="col" className="px-4 py-3">
                  Alasan
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {filteredCommandLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-6 text-center text-slate-500 dark:text-slate-400"
                  >
                    Belum ada log perintah untuk{' '}
                    {activeTab === 'pompa' ? 'pompa air' : 'pintu air'}.
                  </td>
                </tr>
              ) : (
                filteredCommandLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {formatJakartaDateTime(log.t)} WIB
                    </td>
                    <td className="px-4 py-3 font-bold text-brand-fg">
                      {log.perangkatId}
                    </td>
                    <td className="px-4 py-3 font-medium">{log.aksi}</td>
                    <td className="px-4 py-3 capitalize">{log.oleh}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {log.alasan ?? '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {dialogProps && (
        <ConfirmDialog
          open={Boolean(pendingAction)}
          title={dialogProps.title}
          description={dialogProps.description}
          confirmLabel={dialogProps.confirmLabel}
          requireReason
          onConfirm={(reason) => {
            if (!pendingAction) return;
            if (pendingAction.kind === 'pump-toggle') {
              togglePumpStatus(
                pendingAction.pump.id,
                pendingAction.pump.status === 'menyala' ? 'mati' : 'menyala',
                activeRole,
                reason,
              );
            } else if (pendingAction.kind === 'pump-mode') {
              setPumpMode(
                pendingAction.pump.id,
                pendingAction.mode,
                activeRole,
                reason,
              );
            } else if (pendingAction.kind === 'gate-pos') {
              setGatePosition(
                pendingAction.gate.id,
                pendingAction.pos,
                activeRole,
                reason,
              );
            } else if (pendingAction.kind === 'gate-mode') {
              setGateMode(
                pendingAction.gate.id,
                pendingAction.mode,
                activeRole,
                reason,
              );
            }
            setPendingAction(null);
          }}
          onCancel={() => setPendingAction(null)}
        />
      )}
    </div>
  );
}
