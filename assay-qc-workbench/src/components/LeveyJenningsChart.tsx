import { useState } from 'react';
import type { ControlPoint } from '../types/assay';

interface LeveyJenningsChartProps {
  series: ControlPoint[];
  plateBarcode: string;
}

export function LeveyJenningsChart({
  series,
  plateBarcode,
}: LeveyJenningsChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (series.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
        No Levey-Jennings control history available for this assay.
      </div>
    );
  }

  const width = 520;
  const height = 180;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  // Map zScore in [-4, 4] to y coordinate
  const minZ = -4;
  const maxZ = 4;
  const yForZ = (z: number) => {
    const clamped = Math.max(minZ, Math.min(maxZ, z));
    return padTop + ((maxZ - clamped) / (maxZ - minZ)) * plotH;
  };
  const xForIdx = (i: number) =>
    series.length === 1
      ? padLeft + plotW / 2
      : padLeft + (i / (series.length - 1)) * plotW;

  const polylinePoints = series
    .map((pt, i) => `${xForIdx(i).toFixed(1)},${yForZ(pt.zScore).toFixed(1)}`)
    .join(' ');

  const latest = series[series.length - 1];
  const activeIdx = hoveredIdx ?? series.length - 1;
  const activePoint = series[activeIdx];

  const refLines = [
    { z: 3, label: '+3 SD', stroke: '#e11d48', dash: '3 3' },
    { z: 2, label: '+2 SD', stroke: '#d97706', dash: '4 4' },
    { z: 0, label: 'Mean', stroke: '#64748b', dash: '' },
    { z: -2, label: '-2 SD', stroke: '#d97706', dash: '4 4' },
    { z: -3, label: '-3 SD', stroke: '#e11d48', dash: '3 3' },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Levey-Jennings Control Chart
          </h4>
          <p className="text-[11px] text-slate-500">
            Last {series.length} {latest.qcLevel} QC runs · SD deviation from target mean
          </p>
        </div>

        {activePoint && (
          <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-700 tabular-nums">
            <span className="font-semibold text-slate-900">
              {activePoint.runLabel === 'R-1' ? plateBarcode : activePoint.runLabel}
            </span>
            {': '}
            <span
              className={
                Math.abs(activePoint.zScore) > 3
                  ? 'font-semibold text-rose-700'
                  : Math.abs(activePoint.zScore) > 2
                    ? 'font-semibold text-amber-700'
                    : 'text-teal-700'
              }
            >
              {activePoint.zScore >= 0 ? '+' : ''}
              {activePoint.zScore.toFixed(2)} SD
            </span>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-44 w-full overflow-visible"
        role="img"
        aria-label={`Levey-Jennings control chart for ${plateBarcode}. Latest QC Z-score is ${latest.zScore.toFixed(2)} standard deviations.`}
      >
        {/* +/- 2 SD acceptable band */}
        <rect
          x={padLeft}
          y={yForZ(2)}
          width={plotW}
          height={yForZ(-2) - yForZ(2)}
          fill="#f0fdfa"
          opacity={0.65}
        />

        {refLines.map((line) => (
          <g key={line.z}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={yForZ(line.z)}
              y2={yForZ(line.z)}
              stroke={line.stroke}
              strokeWidth={line.z === 0 ? 1.25 : 1}
              strokeDasharray={line.dash || undefined}
              opacity={0.75}
            />
            <text
              x={padLeft - 6}
              y={yForZ(line.z) + 3.5}
              textAnchor="end"
              className="fill-slate-500 font-mono text-[9px]"
            >
              {line.label}
            </text>
          </g>
        ))}

        <polyline
          fill="none"
          stroke="#0f766e"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polylinePoints}
        />

        {series.map((pt, idx) => {
          const cx = xForIdx(idx);
          const cy = yForZ(pt.zScore);
          const absZ = Math.abs(pt.zScore);
          const isLatest = idx === series.length - 1;
          const isActive = idx === activeIdx;
          const fill =
            absZ > 3 ? '#e11d48' : absZ > 2 ? '#d97706' : '#0d9488';

          return (
            <g key={pt.runId}>
              {isActive && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={9}
                  fill="none"
                  stroke="#0d9488"
                  strokeWidth={2}
                  opacity={0.45}
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isActive ? 6 : isLatest ? 5 : 3.75}
                fill={fill}
                stroke="#ffffff"
                strokeWidth={1.75}
                tabIndex={0}
                role="button"
                aria-label={`${pt.runLabel}: ${pt.zScore.toFixed(2)} SD`}
                className="cursor-pointer focus:outline-2 focus:outline-teal-700"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
              />
              <text
                x={cx}
                y={height - 6}
                textAnchor="middle"
                className={`font-mono text-[9px] ${
                  isLatest ? 'fill-slate-900 font-semibold' : 'fill-slate-400'
                }`}
              >
                {isLatest ? 'Current' : pt.runLabel}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
