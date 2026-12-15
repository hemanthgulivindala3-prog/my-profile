import { useRef, useState, type KeyboardEvent } from 'react';
import { Ban, Check, Info } from 'lucide-react';
import type { PlateWell, WellRole } from '../types/assay';

type HeatmapMetric = 'cv' | 'zscore' | 'role';

interface PlateHeatmapProps {
  wells: PlateWell[];
  signalUnit: string;
  selectedWellId: string | null;
  onSelectWell: (wellId: string | null) => void;
  onToggleWellExclusion: (wellId: string) => void;
}

const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
const COLS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

const ROLE_LABELS: Record<WellRole, string> = {
  unknown: 'Sample',
  pos_ctrl: 'Pos Ctrl',
  neg_ctrl: 'Neg Ctrl',
  blank: 'Blank',
  calibrator: 'Calibrator',
};

function getWellColorClasses(well: PlateWell, mode: HeatmapMetric): string {
  if (well.excluded) {
    return 'bg-slate-200 text-slate-400 border-slate-300 line-through opacity-75';
  }

  if (mode === 'role') {
    switch (well.role) {
      case 'pos_ctrl':
        return 'bg-teal-600 text-white border-teal-700';
      case 'neg_ctrl':
        return 'bg-slate-600 text-white border-slate-700';
      case 'blank':
        return 'bg-slate-100 text-slate-600 border-slate-300';
      case 'calibrator':
        return 'bg-indigo-500 text-white border-indigo-600';
      default:
        return 'bg-sky-100 text-sky-900 border-sky-200';
    }
  }

  if (mode === 'zscore') {
    const absZ = Math.abs(well.zScore);
    if (absZ >= 3) return 'bg-rose-600 text-white border-rose-700';
    if (absZ >= 2) return 'bg-amber-400 text-slate-950 border-amber-500';
    if (absZ >= 1.2) return 'bg-amber-100 text-amber-900 border-amber-200';
    return 'bg-teal-50 text-teal-900 border-teal-200';
  }

  // Default: Replicate %CV
  if (well.replicateCvPct > 20) return 'bg-rose-600 text-white border-rose-700';
  if (well.replicateCvPct > 15) return 'bg-amber-400 text-slate-950 border-amber-500';
  if (well.replicateCvPct > 10) return 'bg-amber-100 text-amber-900 border-amber-200';
  return 'bg-emerald-50 text-emerald-900 border-emerald-200';
}

export function PlateHeatmap({
  wells,
  signalUnit,
  selectedWellId,
  onSelectWell,
  onToggleWellExclusion,
}: PlateHeatmapProps) {
  const [metric, setMetric] = useState<HeatmapMetric>('cv');
  const gridRef = useRef<HTMLDivElement>(null);

  const handleWellKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    let nextRow = rowIdx;
    let nextCol = colIdx;

    if (event.key === 'ArrowRight') nextCol = Math.min(COLS.length - 1, colIdx + 1);
    else if (event.key === 'ArrowLeft') nextCol = Math.max(0, colIdx - 1);
    else if (event.key === 'ArrowDown') nextRow = Math.min(ROWS.length - 1, rowIdx + 1);
    else if (event.key === 'ArrowUp') nextRow = Math.max(0, rowIdx - 1);
    else return;

    event.preventDefault();
    const targetId = `${ROWS[nextRow]}${COLS[nextCol]}`;
    onSelectWell(targetId);
    const btn = gridRef.current?.querySelector<HTMLButtonElement>(
      `[data-well-id="${targetId}"]`
    );
    btn?.focus();
  };

  const wellMap = new Map<string, PlateWell>();
  for (const w of wells) {
    wellMap.set(w.id, w);
  }

  const activeWell =
    (selectedWellId ? wellMap.get(selectedWellId) : undefined) ??
    wells.find((w) => w.replicateCvPct > 15 || Math.abs(w.zScore) >= 2.5) ??
    wells[0];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            96-Well Microplate Map
          </h4>
          <p className="text-[11px] text-slate-500">
            Click any well to inspect signal or exclude an analytical outlier
          </p>
        </div>

        <div
          role="group"
          aria-label="Plate heatmap color mode"
          className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]"
        >
          {(
            [
              { key: 'cv', label: '%CV' },
              { key: 'zscore', label: 'Z-Score' },
              { key: 'role', label: 'Well Role' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setMetric(tab.key)}
              aria-pressed={metric === tab.key}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                metric === tab.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable grid on narrow viewports so touch targets stay usable */}
      <div className="overflow-x-auto pb-1">
        <div
          ref={gridRef}
          className="min-w-[440px]"
          role="grid"
          aria-label="96-well microplate grid"
        >
          {/* Column headers */}
          <div className="mb-1 grid grid-cols-[20px_repeat(12,minmax(0,1fr))] gap-1">
            <span />
            {COLS.map((col) => (
              <span
                key={col}
                className="text-center font-mono text-[10px] font-medium text-slate-400"
              >
                {col}
              </span>
            ))}
          </div>

          {ROWS.map((row, rowIdx) => (
            <div
              key={row}
              role="row"
              className="mb-1 grid grid-cols-[20px_repeat(12,minmax(0,1fr))] items-center gap-1"
            >
              <span className="font-mono text-[10px] font-semibold text-slate-500">
                {row}
              </span>
              {COLS.map((col, colIdx) => {
                const wellId = `${row}${col}`;
                const well = wellMap.get(wellId);
                if (!well) return null;
                const isSelected = activeWell?.id === well.id;

                return (
                  <button
                    key={wellId}
                    type="button"
                    role="gridcell"
                    data-well-id={wellId}
                    aria-label={`Well ${well.id}, ${ROLE_LABELS[well.role]} ${well.sampleId}, CV ${well.replicateCvPct}%, Z-score ${well.zScore}${well.excluded ? ', Excluded' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectWell(well.id)}
                    onKeyDown={(e) => handleWellKeyDown(e, rowIdx, colIdx)}
                    className={`relative flex h-7 items-center justify-center rounded border font-mono text-[10px] font-medium transition ${getWellColorClasses(
                      well,
                      metric
                    )} ${
                      isSelected
                        ? 'ring-2 ring-slate-900 ring-offset-1'
                        : 'hover:brightness-95'
                    }`}
                  >
                    {well.excluded ? '×' : well.role === 'pos_ctrl' ? 'P' : well.role === 'neg_ctrl' ? 'N' : well.role === 'blank' ? 'B' : well.role === 'calibrator' ? 'C' : ''}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
        {metric === 'role' ? (
          <>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-teal-600" /> P = Pos Ctrl
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-slate-600" /> N = Neg Ctrl
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs border border-slate-300 bg-slate-100" /> B = Blank
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" /> C = Calibrator
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-sky-100 border border-sky-200" /> Sample
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs border border-emerald-200 bg-emerald-50" /> Within Spec
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs border border-amber-500 bg-amber-400" /> Warning (&gt;15% CV / 2 SD)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" /> Outlier (&gt;20% CV / 3 SD)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs bg-slate-200" /> × Excluded
            </span>
          </>
        )}
      </div>

      {/* Selected Well Inspector */}
      {activeWell && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <div className="flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span className="font-mono font-semibold text-slate-900">
                Well {activeWell.id}
              </span>
              <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-medium text-slate-600 border border-slate-200">
                {ROLE_LABELS[activeWell.role]}
              </span>
            </div>
            <span className="font-mono text-slate-700">
              ID: <strong>{activeWell.sampleId}</strong>
            </span>
            <span className="font-mono text-slate-700 tabular-nums">
              Signal: <strong>{activeWell.rawSignal}</strong> {signalUnit}
            </span>
            <span className="font-mono text-slate-700 tabular-nums">
              %CV: <strong>{activeWell.replicateCvPct}%</strong>
            </span>
            <span className="font-mono text-slate-700 tabular-nums">
              Z: <strong>{activeWell.zScore}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => onToggleWellExclusion(activeWell.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              activeWell.excluded
                ? 'border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {activeWell.excluded ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Restore Well {activeWell.id}
              </>
            ) : (
              <>
                <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                Exclude Well {activeWell.id}
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
