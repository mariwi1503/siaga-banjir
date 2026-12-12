import { toJakartaIso } from '../../lib/time';
import type { KecamatanForecast, WeatherCondition } from '../../store/types';
import { KECAMATAN_LIST } from './stations';

export function buildInitialForecasts(simNowMs: number): KecamatanForecast[] {
  const basePattern: WeatherCondition[] = [
    'berawan',
    'berawan',
    'cerah',
    'cerah',
    'berawan',
    'hujan_ringan',
    'berawan',
    'cerah',
  ];

  return KECAMATAN_LIST.map((kecamatan, idx) => {
    const slots24Jam = Array.from({ length: 8 }, (_, slotIdx) => {
      const slotMs = simNowMs + slotIdx * 3 * 3600000;
      const cond = basePattern[(idx + slotIdx) % basePattern.length];
      const curahMmJam =
        cond === 'hujan_lebat' ? 28 : cond === 'hujan_ringan' ? 6 : 0;
      return {
        jam: toJakartaIso(slotMs),
        kondisi: cond,
        curahMmJam,
      };
    });

    return {
      kecamatan,
      kondisiSaatIni: 'berawan',
      prakiraan3Jam: idx % 3 === 0 ? 'berawan' : 'cerah',
      peringatanDiniBmkg: false,
      slots24Jam,
    };
  });
}

export const WEATHER_LABEL: Record<WeatherCondition, string> = {
  cerah: 'Cerah',
  berawan: 'Berawan',
  hujan_ringan: 'Hujan Ringan',
  hujan_lebat: 'Hujan Lebat',
};
