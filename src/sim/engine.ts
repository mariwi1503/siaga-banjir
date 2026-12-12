import {
  computeStationStatus,
  getLatestReading,
  getLatestValidReading,
  STATUS_ORDER,
} from '../lib/status';
import { getJakartaHour, toJakartaHourIso, toJakartaIso } from '../lib/time';
import type {
  Alert,
  CommandLog,
  Gate,
  HourlyAggregate,
  Incident,
  InflowQueueItem,
  KecamatanForecast,
  Notification,
  NotificationTemplates,
  Officer,
  Pump,
  RainEvent,
  Reading,
  Station,
  Task,
  ToastItem,
} from '../store/types';
import { SIM_STEP_MS } from './historySeed';
import { matchRainTarget } from './scenarios';

export interface SimTickInput {
  simTimeMs: number;
  simStepCount: number;
  simRngState: number;
  stations: Station[];
  readingsByStation: Record<string, Reading[]>;
  hourlyByStation: Record<string, HourlyAggregate[]>;
  pumps: Pump[];
  gates: Gate[];
  alerts: Alert[];
  incidents: Incident[];
  tasks: Task[];
  commandLogs: CommandLog[];
  notifications: Notification[];
  forecasts: KecamatanForecast[];
  rainEvents: RainEvent[];
  inflowQueues: Record<string, InflowQueueItem[]>;
  notificationTemplates: NotificationTemplates;
  officers: Officer[];
}

export interface SimTickOutput {
  simTimeMs: number;
  simStepCount: number;
  simRngState: number;
  readingsByStation: Record<string, Reading[]>;
  hourlyByStation: Record<string, HourlyAggregate[]>;
  pumps: Pump[];
  gates: Gate[];
  alerts: Alert[];
  incidents: Incident[];
  commandLogs: CommandLog[];
  notifications: Notification[];
  rainEvents: RainEvent[];
  inflowQueues: Record<string, InflowQueueItem[]>;
  newToasts: Omit<ToastItem, 'id' | 'createdAt'>[];
}

function nextRand(state: number): [number, number] {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const val = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [val, s];
}

function formatTemplate(
  template: string,
  params: { titik: string; kecamatan: string; tinggi: number; ambang: number; waktu: string },
): string {
  return template
    .replaceAll('{titik}', params.titik)
    .replaceAll('{kecamatan}', params.kecamatan)
    .replaceAll('{tinggi}', String(params.tinggi))
    .replaceAll('{ambang}', String(params.ambang))
    .replaceAll('{waktu}', params.waktu);
}

export function stepSimulation(input: SimTickInput): SimTickOutput {
  const nextTimeMs = input.simTimeMs + SIM_STEP_MS;
  const nextTimeIso = toJakartaIso(nextTimeMs);
  const hourIso = toJakartaHourIso(nextTimeMs);
  const hourJkt = getJakartaHour(nextTimeMs);

  let rng = input.simRngState;
  const rand = (): number => {
    const [v, nextS] = nextRand(rng);
    rng = nextS;
    return v;
  };

  // Prune expired rain events
  const activeRainEvents = input.rainEvents.filter((ev) => {
    const start = Date.parse(ev.mulai);
    return nextTimeMs <= start + ev.durasiMenit * 60000;
  });

  const nextReadingsByStation: Record<string, Reading[]> = { ...input.readingsByStation };
  const nextHourlyByStation: Record<string, HourlyAggregate[]> = { ...input.hourlyByStation };
  const nextInflowQueues: Record<string, InflowQueueItem[]> = {};
  for (const st of input.stations) {
    nextInflowQueues[st.id] = [...(input.inflowQueues[st.id] ?? [])];
  }

  const nextPumps: Pump[] = input.pumps.map((p) => ({ ...p }));
  const nextGates: Gate[] = input.gates.map((g) => ({ ...g }));
  const nextAlerts: Alert[] = input.alerts.map((a) => ({ ...a }));
  const nextIncidents: Incident[] = input.incidents.map((i) => ({ ...i }));
  const newCommandLogs: CommandLog[] = [];
  const newNotifications: Notification[] = [];
  const newToasts: Omit<ToastItem, 'id' | 'createdAt'>[] = [];

  // 1. Update water levels, rain, battery, signal per station
  for (const st of input.stations) {
    const prevReadings = input.readingsByStation[st.id] ?? [];
    const lastValid = getLatestValidReading(prevReadings);
    const lastAny = getLatestReading(prevReadings);
    const prevLevel = lastValid?.waterLevelCm ?? st.tinggiDasarCm;

    // Rainfall for this station in this 5-min step
    let stepRain = 0;
    for (const ev of activeRainEvents) {
      if (matchRainTarget(st, ev.targetType, ev.targetValue)) {
        const start = Date.parse(ev.mulai);
        const progress = Math.max(0, Math.min(1, (nextTimeMs - start) / (ev.durasiMenit * 60000)));
        // Fast ramp up so heavy rain triggers rise rapidly, then tapers off
        const curve = Math.sin(Math.PI * Math.pow(progress, 0.7));
        stepRain += ev.puncakMmPerLangkah * Math.max(0.22, curve);
      }
    }
    stepRain = Number(stepRain.toFixed(1));

    // Queue delayed inflow (25 to 55 minutes simulated lag)
    if (stepRain > 0.2) {
      const span = st.ambangBahayaCm - st.tinggiDasarCm;
      // Normalize inflow so ~6 mm/step rain pushes station comfortably above ambangBahaya
      const totalGainCm = (stepRain / 5.6) * (span * 0.145);
      const chunks = [
        { lagMin: 25, share: 0.35 },
        { lagMin: 40, share: 0.4 },
        { lagMin: 55, share: 0.25 },
      ];
      for (const c of chunks) {
        nextInflowQueues[st.id].push({
          deliverAtMs: nextTimeMs + c.lagMin * 60000,
          deltaCm: totalGainCm * c.share,
        });
      }
    }

    // Upstream -> downstream propagation (hilirKe)
    if (st.hilirKe) {
      const excess = prevLevel - (st.tinggiDasarCm + 12);
      if (excess > 0) {
        const downstreamRatio = st.hilirKe === 'DPK-02' ? 0.065 : 0.055;
        nextInflowQueues[st.hilirKe].push({
          deliverAtMs: nextTimeMs + 35 * 60000,
          deltaCm: excess * downstreamRatio,
        });
      }
    }

    // Consume inflow items due now
    let arrivedInflowCm = 0;
    const remainingQueue: InflowQueueItem[] = [];
    for (const item of nextInflowQueues[st.id]) {
      if (item.deliverAtMs <= nextTimeMs) {
        arrivedInflowCm += item.deltaCm;
      } else {
        remainingQueue.push(item);
      }
    }
    nextInflowQueues[st.id] = remainingQueue;

    // Natural recession toward baseline
    const aboveBase = prevLevel - st.tinggiDasarCm;
    const naturalDrainCm = aboveBase > 0 ? Math.max(1.2, aboveBase * 0.055) : aboveBase * 0.25;

    // Pump & gate mitigation at this station
    let deviceDrainCm = 0;
    for (const pump of nextPumps) {
      if (pump.stationId === st.id && pump.status === 'menyala') {
        deviceDrainCm += pump.kapasitasM3s * 6.5;
        pump.jamOperasi = Number((pump.jamOperasi + 5 / 60).toFixed(2));
      }
    }
    for (const gate of nextGates) {
      if (gate.stationId === st.id && gate.posisiPersen > 0) {
        deviceDrainCm += (gate.posisiPersen / 100) * 4.2;
      }
    }

    // Noise ±2 cm
    const noise = (rand() - 0.5) * 4.0;
    let nextLevel = prevLevel + arrivedInflowCm - naturalDrainCm - deviceDrainCm + noise;
    nextLevel = Math.max(st.tinggiDasarCm - 5, Math.round(nextLevel));

    // Battery diurnal cycle
    let bat = lastAny?.batteryV ?? 12.7;
    if (hourJkt >= 6 && hourJkt <= 17) {
      bat = Math.min(13.4, bat + 0.015);
    } else {
      bat = Math.max(11.7, bat - 0.01);
    }

    // Offline stations emit NO reading
    if (!st.offline) {
      const dropPacket = rand() < 0.012;
      const reading: Reading = {
        stationId: st.id,
        t: nextTimeIso,
        waterLevelCm: dropPacket ? null : nextLevel,
        rainfallMm: stepRain,
        batteryV: Number(bat.toFixed(2)),
        signalDbm: Math.round(-67 - rand() * 14),
      };

      // Keep last 24h (289 steps)
      const cutoff24h = nextTimeMs - 24 * 3600000;
      const updated = [...prevReadings, reading].filter((r) => Date.parse(r.t) >= cutoff24h);
      nextReadingsByStation[st.id] = updated;

      // Update hourly aggregate for current hour (keep 30 days = 720 hours)
      const prevHourly = [...(nextHourlyByStation[st.id] ?? [])];
      const lastH = prevHourly[prevHourly.length - 1];
      const levelForAgg = dropPacket ? prevLevel : nextLevel;
      if (lastH && lastH.hourIso === hourIso) {
        prevHourly[prevHourly.length - 1] = {
          ...lastH,
          avgWaterLevelCm: Math.round((lastH.avgWaterLevelCm + levelForAgg) / 2),
          maxWaterLevelCm: Math.max(lastH.maxWaterLevelCm, levelForAgg),
          totalRainfallMm: Number((lastH.totalRainfallMm + stepRain).toFixed(1)),
        };
      } else {
        prevHourly.push({
          stationId: st.id,
          hourIso,
          avgWaterLevelCm: levelForAgg,
          maxWaterLevelCm: levelForAgg,
          totalRainfallMm: stepRain,
        });
      }
      if (prevHourly.length > 720) {
        prevHourly.splice(0, prevHourly.length - 720);
      }
      nextHourlyByStation[st.id] = prevHourly;
    }
  }

  // 2. Evaluate statuses, auto-mode devices, alerts, notifications, and incidents
  for (const st of input.stations) {
    const prevStatus = computeStationStatus(
      st,
      input.readingsByStation[st.id] ?? [],
      input.simTimeMs,
      input.forecasts,
    );
    const currReadings = nextReadingsByStation[st.id] ?? [];
    const currStatus = computeStationStatus(st, currReadings, nextTimeMs, input.forecasts);
    const latestValid = getLatestValidReading(currReadings);
    const currLevel = latestValid?.waterLevelCm ?? st.tinggiDasarCm;

    // Auto mode pumps
    for (const pump of nextPumps) {
      if (pump.stationId === st.id && pump.mode === 'otomatis' && pump.status !== 'gangguan') {
        if (currStatus === 'bahaya' && pump.status === 'mati') {
          pump.status = 'menyala';
          newCommandLogs.push({
            id: `CMD-${nextTimeMs}-${pump.id}`,
            perangkatId: pump.id,
            aksi: `Mode otomatis: menyalakan pompa (${pump.kapasitasM3s} m³/s)`,
            oleh: 'sistem',
            t: nextTimeIso,
            alasan: `${st.nama} mencapai status bahaya (${currLevel} cm)`,
          });
          newToasts.push({
            title: `${pump.nama} Menyala Otomatis`,
            message: `Sistem menyalakan ${pump.id} karena ${st.nama} berstatus Bahaya (${currLevel} cm).`,
            level: 'bahaya',
          });
        } else if (currStatus === 'normal' && pump.status === 'menyala') {
          pump.status = 'mati';
          newCommandLogs.push({
            id: `CMD-${nextTimeMs}-${pump.id}`,
            perangkatId: pump.id,
            aksi: 'Mode otomatis: mematikan pompa',
            oleh: 'sistem',
            t: nextTimeIso,
            alasan: `${st.nama} kembali normal (${currLevel} cm)`,
          });
        }
      }
    }

    // Auto mode gates
    for (const gate of nextGates) {
      if (gate.stationId === st.id && gate.mode === 'otomatis') {
        if ((currStatus === 'bahaya' || currStatus === 'siaga') && gate.posisiPersen < 80) {
          gate.posisiPersen = 80;
          newCommandLogs.push({
            id: `CMD-${nextTimeMs}-${gate.id}`,
            perangkatId: gate.id,
            aksi: 'Mode otomatis: membuka pintu air ke 80%',
            oleh: 'sistem',
            t: nextTimeIso,
            alasan: `${st.nama} berstatus ${currStatus} (${currLevel} cm)`,
          });
        } else if (currStatus === 'normal' && gate.posisiPersen > 20) {
          gate.posisiPersen = 20;
          newCommandLogs.push({
            id: `CMD-${nextTimeMs}-${gate.id}`,
            perangkatId: gate.id,
            aksi: 'Mode otomatis: mengembalikan bukaan pintu air ke 20%',
            oleh: 'sistem',
            t: nextTimeIso,
            alasan: `${st.nama} kembali normal`,
          });
        }
      }
    }

    // Alert lifecycle
    const activeAlert = nextAlerts.find(
      (a) => a.stationId === st.id && a.status !== 'selesai',
    );

    if (currStatus === 'waspada' || currStatus === 'siaga' || currStatus === 'bahaya') {
      const sumber: Alert['sumber'] = currStatus === 'waspada' ? 'prakiraan' : 'sensor';
      const ambang =
        currStatus === 'bahaya'
          ? st.ambangBahayaCm
          : currStatus === 'siaga'
            ? st.ambangSiagaCm
            : st.tinggiDasarCm;

      if (!activeAlert) {
        const alertId = `ALT-${nextTimeMs}-${st.id}`;
        nextAlerts.unshift({
          id: alertId,
          stationId: st.id,
          level: currStatus,
          sumber,
          mulai: nextTimeIso,
          puncakCm: currLevel,
          status: 'aktif',
        });

        const msg = formatTemplate(input.notificationTemplates[currStatus], {
          titik: st.nama,
          kecamatan: st.kecamatan,
          tinggi: currLevel,
          ambang,
          waktu: nextTimeIso.slice(11, 16),
        });

        const officer =
          input.officers.find((o) =>
            o.wilayah.toLowerCase().includes(st.kecamatan.toLowerCase()),
          ) ?? input.officers[0];

        newNotifications.push({
          id: `NOTIF-${nextTimeMs}-${st.id}`,
          kanal: 'whatsapp',
          penerima: `${officer.nama}, Operator PUPR & Pimpinan`,
          isi: msg,
          t: nextTimeIso,
          alertId,
        });

        newToasts.push({
          title: `Status ${currStatus.toUpperCase()}: ${st.nama}`,
          message: `Tinggi air ${currLevel} cm di ${st.kecamatan}. Notifikasi simulasi dikirim.`,
          level: currStatus,
        });
      } else {
        // Update peak and clear normal timer
        activeAlert.puncakCm = Math.max(activeAlert.puncakCm ?? 0, currLevel);
        activeAlert.normalSejak = undefined;

        if (STATUS_ORDER[currStatus] > STATUS_ORDER[activeAlert.level]) {
          activeAlert.level = currStatus;
          activeAlert.sumber = sumber;

          const msg = formatTemplate(input.notificationTemplates[currStatus], {
            titik: st.nama,
            kecamatan: st.kecamatan,
            tinggi: currLevel,
            ambang,
            waktu: nextTimeIso.slice(11, 16),
          });
          newNotifications.push({
            id: `NOTIF-${nextTimeMs}-${st.id}-ESC`,
            kanal: 'whatsapp',
            penerima: 'Petugas Jaga, BPBD & Wali Kota',
            isi: msg,
            t: nextTimeIso,
            alertId: activeAlert.id,
          });
          newToasts.push({
            title: `Naik ke ${currStatus.toUpperCase()}: ${st.nama}`,
            message: `Tinggi air mencapai ${currLevel} cm (ambang ${ambang} cm).`,
            level: currStatus,
          });
        }
      }
    } else if (currStatus === 'normal' && activeAlert) {
      if (!activeAlert.normalSejak) {
        activeAlert.normalSejak = nextTimeIso;
      } else {
        const normalElapsedMin = (nextTimeMs - Date.parse(activeAlert.normalSejak)) / 60000;
        if (normalElapsedMin >= 30) {
          activeAlert.status = 'selesai';
          activeAlert.selesai = nextTimeIso;

          // Build or update Incident
          const relatedLogs = [...input.commandLogs, ...newCommandLogs].filter(
            (c) => Date.parse(c.t) >= Date.parse(activeAlert.mulai),
          );
          const relatedTasks = input.tasks.filter((t) => t.alertId === activeAlert.id);
          const actions: string[] = [];
          for (const cl of relatedLogs) {
            actions.push(`${cl.perangkatId}: ${cl.aksi}`);
          }
          for (const tk of relatedTasks) {
            actions.push(`Penugasan ${tk.petugasId}: ${tk.judul} (${tk.status})`);
          }
          if (actions.length === 0) {
            actions.push('Pemantauan intensif hingga elevasi air surut normal');
          }

          nextIncidents.unshift({
            id: `INC-${nextTimeMs}-${st.id}`,
            alertIds: [activeAlert.id],
            stationIds: [st.id],
            mulai: activeAlert.mulai,
            selesai: nextTimeIso,
            puncakCm: activeAlert.puncakCm ?? currLevel,
            tindakan: actions.slice(0, 6),
          });

          const msg = formatTemplate(input.notificationTemplates.selesai, {
            titik: st.nama,
            kecamatan: st.kecamatan,
            tinggi: currLevel,
            ambang: st.ambangSiagaCm,
            waktu: nextTimeIso.slice(11, 16),
          });
          newNotifications.push({
            id: `NOTIF-${nextTimeMs}-${st.id}-DONE`,
            kanal: 'aplikasi',
            penerima: 'Ruang Kendali PUPR & BPBD',
            isi: msg,
            t: nextTimeIso,
            alertId: activeAlert.id,
          });
          newToasts.push({
            title: `Kejadian Ditutup: ${st.nama}`,
            message: `Tinggi air normal selama 30 menit. Rekap kejadian tersimpan.`,
            level: 'normal',
          });
        }
      }
    }

    if (prevStatus !== 'offline' && currStatus === 'offline') {
      newToasts.push({
        title: `Sensor Offline: ${st.nama}`,
        message: `Tidak ada data masuk > 15 menit waktu simulasi.`,
        level: 'offline',
      });
    }
  }

  return {
    simTimeMs: nextTimeMs,
    simStepCount: input.simStepCount + 1,
    simRngState: rng,
    readingsByStation: nextReadingsByStation,
    hourlyByStation: nextHourlyByStation,
    pumps: nextPumps,
    gates: nextGates,
    alerts: nextAlerts.slice(0, 120),
    incidents: nextIncidents.slice(0, 80),
    commandLogs: [...newCommandLogs, ...input.commandLogs].slice(0, 200),
    notifications: [...newNotifications, ...input.notifications].slice(0, 200),
    rainEvents: activeRainEvents,
    inflowQueues: nextInflowQueues,
    newToasts,
  };
}
