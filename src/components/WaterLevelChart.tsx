import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatJakartaDate, formatJakartaTime } from '../lib/time';
import type { HourlyAggregate, Reading, Station } from '../store/types';

export type ChartRange = '24j' | '7h' | '30h';

interface WaterLevelChartProps {
  station: Station;
  readings: Reading[];
  hourly: HourlyAggregate[];
  range?: ChartRange;
  height?: number | string;
}

export function WaterLevelChart({
  station,
  readings,
  hourly,
  range = '24j',
  height = 240,
}: WaterLevelChartProps) {
  const data = useMemo(() => {
    if (range === '24j') {
      // Downsample slightly if too dense, keeping every 3rd step (~15 min) + last 12 steps (last 1h)
      const tailStart = Math.max(0, readings.length - 12);
      return readings
        .filter((_, idx) => idx >= tailStart || idx % 3 === 0)
        .map((r) => ({
          label: formatJakartaTime(r.t),
          fullTime: `${formatJakartaDate(r.t)} ${formatJakartaTime(r.t)}`,
          tinggiCm: r.waterLevelCm,
          hujanMm: r.rainfallMm,
        }));
    }

    const hours = range === '7h' ? 168 : 720;
    const sliced = hourly.slice(-hours);
    const step = range === '7h' ? 3 : 12;
    return sliced
      .filter((_, idx) => idx % step === 0 || idx === sliced.length - 1)
      .map((h) => ({
        label:
          range === '7h'
            ? `${formatJakartaDate(h.hourIso).slice(0, 6)} ${formatJakartaTime(h.hourIso)}`
            : formatJakartaDate(h.hourIso).slice(0, 6),
        fullTime: `${formatJakartaDate(h.hourIso)} ${formatJakartaTime(h.hourIso)}`,
        tinggiCm: h.maxWaterLevelCm,
        hujanMm: h.totalRainfallMm,
      }));
  }, [readings, hourly, range]);

  const maxY = useMemo(() => {
    let peak = station.ambangBahayaCm + 30;
    for (const d of data) {
      if (typeof d.tinggiCm === 'number' && d.tinggiCm + 25 > peak) {
        peak = d.tinggiCm + 25;
      }
    }
    return Math.ceil(peak / 20) * 20;
  }, [data, station.ambangBahayaCm]);

  return (
    <div className="h-full w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" minHeight={240}>
        <ComposedChart
          data={data}
          margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: 'currentColor' }}
            minTickGap={24}
          />
          <YAxis
            yAxisId="left"
            domain={[0, maxY]}
            tick={{ fontSize: 11, fill: 'currentColor' }}
            unit=" cm"
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[0, 'auto']}
            tick={{ fontSize: 11, fill: '#0284c7' }}
            unit=" mm"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(2,6,23,0.95)',
              borderColor: '#334155',
              color: '#f8fafc',
              borderRadius: '0.5rem',
              fontSize: '12px',
            }}
            labelFormatter={(_, payload) =>
              (payload?.[0]?.payload as { fullTime?: string } | undefined)?.fullTime ?? ''
            }
          />
          <Legend wrapperStyle={{ fontSize: '11px' }} />
          <ReferenceLine
            yAxisId="left"
            y={station.ambangSiagaCm}
            stroke="#d97706"
            strokeDasharray="4 4"
            label={{
              value: `Siaga ${station.ambangSiagaCm} cm`,
              position: 'insideTopLeft',
              fill: '#d97706',
              fontSize: 10,
            }}
          />
          <ReferenceLine
            yAxisId="left"
            y={station.ambangBahayaCm}
            stroke="#dc2626"
            strokeDasharray="4 4"
            label={{
              value: `Bahaya ${station.ambangBahayaCm} cm`,
              position: 'insideTopLeft',
              fill: '#dc2626',
              fontSize: 10,
            }}
          />
          <Bar
            yAxisId="right"
            dataKey="hujanMm"
            name="Curah hujan (mm)"
            fill="#38bdf8"
            opacity={0.55}
            barSize={range === '24j' ? 6 : 8}
            radius={[2, 2, 0, 0]}
          />
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="tinggiCm"
            name="Tinggi air (cm)"
            stroke="#06b6d4"
            strokeWidth={2.4}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
