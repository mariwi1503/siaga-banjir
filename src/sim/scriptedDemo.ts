import { generateSampleFieldPhoto, savePhotoDataUrl } from '../lib/photoDb';
import { useAppStore } from '../store/useAppStore';

export interface ScriptStepMeta {
  atSec: number;
  title: string;
  caption: string;
}

export const SCRIPTED_DEMO_STEPS: ScriptStepMeta[] = [
  {
    atSec: 0,
    title: 'Kondisi Normal',
    caption: '00:00 — Seluruh 10 titik pantau dalam kondisi normal (hijau), sensor mengirim data berkala.',
  },
  {
    atSec: 30,
    title: 'Prakiraan Hujan Lebat (BMKG Tiruan)',
    caption: '00:30 — Prakiraan hujan lebat di Kec. Pancoran Mas 2 jam lagi: DPK-01 & DPK-05 naik ke Waspada.',
  },
  {
    atSec: 60,
    title: 'Hujan Mulai di Hulu & Kali Cabang',
    caption: '01:00 — Curah hujan intensitas tinggi mulai tercatat di DPK-05 dan hulu DPK-10.',
  },
  {
    atSec: 105,
    title: 'DPK-05 Status Siaga',
    caption: '01:45 — Kali Cabang Timur (DPK-05) melewati ambang Siaga; notifikasi tiruan dikirim ke petugas.',
  },
  {
    atSec: 135,
    title: 'DPK-05 Status Bahaya & Penugasan',
    caption: '02:15 — DPK-05 mencapai status Bahaya; kartu peringatan merah muncul dan Petugas B ditugaskan.',
  },
  {
    atSec: 150,
    title: 'Konfirmasi Menyalakan Pompa P-02',
    caption: '02:30 — Dialog konfirmasi menyalakan Pompa Kali Cabang (P-02) dibuka. Tekan "Ya" untuk menjalankan pompa.',
  },
  {
    atSec: 180,
    title: 'Petugas B Tiba di Lokasi',
    caption: '03:00 — Petugas B melapor "Di Lokasi" dari aplikasi lapangan dan mengunggah foto kondisi saluran.',
  },
  {
    atSec: 210,
    title: 'Rambatan Hulu-Hilir ke DPK-02',
    caption: '03:30 — Dampak hujan hulu (DPK-10) tiba di hilir: Kali Pesanggrahan Jl. Bandung (DPK-02) naik ke Siaga.',
  },
  {
    atSec: 240,
    title: 'Air Surut di DPK-05',
    caption: '04:00 — Berkat pompa P-02 dan redanya hujan, tinggi air DPK-05 turun melewati Siaga menuju Normal.',
  },
  {
    atSec: 285,
    title: 'Kejadian Ditutup & Rekap Tersedia',
    caption: '04:45 — Status normal bertahan 30 menit simulasi; peringatan ditutup otomatis dan rekap kejadian tercatat.',
  },
];

export async function startScriptedDemo(): Promise<void> {
  const store = useAppStore.getState();
  await store.resetDemoData();
  useAppStore.setState({
    simSpeed: 1,
    stepIntervalMs: 2000,
    simRngState: 20260505,
    selectedStationId: 'DPK-05',
    scriptedDemo: {
      active: true,
      stepIndex: 0,
      elapsedSec: 0,
      caption: SCRIPTED_DEMO_STEPS[0].caption,
      showCaption: true,
      pendingPumpConfirm: false,
      finished: false,
    },
  });
}

export function stopScriptedDemo(): void {
  useAppStore.getState().setScriptedDemoState({
    active: false,
    pendingPumpConfirm: false,
  });
}

/**
 * Called every 1 second by the leader tab while scriptedDemo.active is true.
 */
export async function advanceScriptedDemoSecond(): Promise<void> {
  const s = useAppStore.getState();
  if (!s.scriptedDemo.active) return;

  const nextElapsed = s.scriptedDemo.elapsedSec + 1;
  let nextIndex = s.scriptedDemo.stepIndex;

  // Trigger milestones when crossing exact second thresholds
  if (nextElapsed >= 30 && s.scriptedDemo.stepIndex < 1) {
    nextIndex = 1;
    s.triggerBmkgWarning('Pancoran Mas', true);
  } else if (nextElapsed >= 60 && s.scriptedDemo.stepIndex < 2) {
    nextIndex = 2;
    s.triggerRainEvent('station', 'DPK-05', 95, 6.6);
    s.triggerRainEvent('station', 'DPK-10', 135, 6.8);
  } else if (nextElapsed >= 105 && s.scriptedDemo.stepIndex < 3) {
    nextIndex = 3;
    // Keep rain pushing cleanly if needed; simulation naturally enters Siaga around this mark
  } else if (nextElapsed >= 135 && s.scriptedDemo.stepIndex < 4) {
    nextIndex = 4;
    const activeAlert = useAppStore
      .getState()
      .alerts.find((a) => a.stationId === 'DPK-05' && a.status !== 'selesai');
    const existingTask = useAppStore
      .getState()
      .tasks.find((t) => t.stationId === 'DPK-05' && t.status !== 'selesai');
    if (!existingTask) {
      useAppStore.getState().createTask({
        alertId: activeAlert?.id,
        stationId: 'DPK-05',
        petugasId: 'PTG-B',
        judul: 'Penanganan darurat luapan Kali Cabang Timur (DPK-05)',
      });
    }
  } else if (nextElapsed >= 150 && s.scriptedDemo.stepIndex < 5) {
    nextIndex = 5;
    useAppStore.getState().setScriptedDemoState({ pendingPumpConfirm: true });
  } else if (nextElapsed >= 180 && s.scriptedDemo.stepIndex < 6) {
    nextIndex = 6;
    const task = useAppStore
      .getState()
      .tasks.find((t) => t.stationId === 'DPK-05' && t.status !== 'selesai');
    if (task) {
      const photoId = `foto-demo-${Date.now()}`;
      const dataUrl = generateSampleFieldPhoto(
        'Kali Cabang Timur (DPK-05)',
        'Petugas B di lokasi • Pemantauan debit & saringan pompa',
      );
      if (dataUrl) {
        await savePhotoDataUrl(photoId, dataUrl);
      }
      if (task.status === 'dikirim') {
        useAppStore.getState().advanceTaskStatus(task.id, 'diterima');
      }
      useAppStore.getState().advanceTaskStatus(task.id, 'di_lokasi', {
        catatan: 'Debit Kali Cabang Timur tinggi, pompa P-02 dipastikan berjalan lancar.',
        fotoIds: dataUrl ? [photoId] : [],
      });
    }
  } else if (nextElapsed >= 210 && s.scriptedDemo.stepIndex < 7) {
    nextIndex = 7;
    // Stop DPK-05 rain & forecast so water begins receding after peak
    useAppStore.setState((prev) => ({
      rainEvents: prev.rainEvents.filter((r) => r.targetValue !== 'DPK-05'),
      inflowQueues: { ...prev.inflowQueues, 'DPK-05': [] },
      forecasts: prev.forecasts.map((f) =>
        f.kecamatan === 'Pancoran Mas'
          ? { ...f, peringatanDiniBmkg: false, prakiraan3Jam: 'berawan' as const }
          : f,
      ),
    }));
  } else if (nextElapsed >= 240 && s.scriptedDemo.stepIndex < 8) {
    nextIndex = 8;
    // Also conclude remaining rain so DPK-05 and DPK-02 normalize smoothly
    useAppStore.setState((prev) => ({
      rainEvents: [],
      inflowQueues: { ...prev.inflowQueues, 'DPK-05': [], 'DPK-10': [] },
    }));
  } else if (nextElapsed >= 285 && s.scriptedDemo.stepIndex < 9) {
    nextIndex = 9;
    const task = useAppStore
      .getState()
      .tasks.find((t) => t.stationId === 'DPK-05' && t.status !== 'selesai');
    if (task) {
      useAppStore.getState().advanceTaskStatus(task.id, 'selesai', {
        catatan: 'Situasi terkendali, elevasi air kembali normal.',
      });
    }
    // Ensure P-02 can be turned off once normal and DPK-05 alert closes if still finishing cooldown
    const st5 = useAppStore.getState().stations.find((x) => x.id === 'DPK-05');
    const pump2 = useAppStore.getState().pumps.find((p) => p.id === 'P-02');
    if (pump2 && pump2.status === 'menyala') {
      useAppStore
        .getState()
        .togglePumpStatus('P-02', 'mati', 'operator', 'Elevasi air sudah surut normal');
    }
    if (st5) {
      const stState = useAppStore.getState();
      const openAlert = stState.alerts.find(
        (a) => a.stationId === 'DPK-05' && a.status !== 'selesai',
      );
      if (openAlert) {
        // Accelerate final 30-min normal closure if still within last few seconds
        useAppStore.setState({ simSpeed: 5 });
      }
    }
  }

  const reachedEnd = nextElapsed >= 300;
  useAppStore.getState().setScriptedDemoState({
    elapsedSec: nextElapsed,
    stepIndex: nextIndex,
    caption: SCRIPTED_DEMO_STEPS[nextIndex].caption,
    active: !reachedEnd,
    finished: reachedEnd,
  });
}
