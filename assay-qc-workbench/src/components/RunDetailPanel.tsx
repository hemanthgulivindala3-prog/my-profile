import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  History,
  Microscope,
  RotateCcw,
} from 'lucide-react';
import type { RunWithMetrics } from '../domain/qcMetrics';
import type { RerunReason } from '../types/assay';
import { LeveyJenningsChart } from './LeveyJenningsChart';
import { PlateHeatmap } from './PlateHeatmap';
import { MethodBadge, RunStatusBadge, SeverityBadge } from './StatusBadge';

interface RunDetailPanelProps {
  item: RunWithMetrics | null;
  selectedWellId: string | null;
  onSelectWell: (wellId: string | null) => void;
  onToggleWellExclusion: (runId: string, wellId: string) => void;
  onApproveRun: (runId: string, note: string) => void;
  onFlagRerun: (runId: string, reason: RerunReason, note: string) => void;
  onReopenRun: (runId: string) => void;
  onBackToQueue?: () => void;
}

const RERUN_REASONS: RerunReason[] = [
  'Control Out of Range',
  'Edge Effect',
  'Pipetting Drift',
  'Calibration Curve Failure',
  'Contamination Suspected',
];

export function RunDetailPanel({
  item,
  selectedWellId,
  onSelectWell,
  onToggleWellExclusion,
  onApproveRun,
  onFlagRerun,
  onReopenRun,
  onBackToQueue,
}: RunDetailPanelProps) {
  const [note, setNote] = useState('');
  const [rerunReason, setRerunReason] = useState<RerunReason>('Control Out of Range');
  const [showRerunForm, setShowRerunForm] = useState(false);

  useEffect(() => {
    if (item) {
      setNote(item.run.scientistNotes ?? '');
      setRerunReason(item.run.rerunReason ?? 'Control Out of Range');
      setShowRerunForm(false);
    }
  }, [item?.run.id]);

  if (!item) {
    return (
      <section
        aria-label="Plate Detail Inspector"
        className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center"
      >
        <Microscope className="h-9 w-9 text-slate-400" aria-hidden="true" />
        <h2 className="mt-3 text-base font-semibold text-slate-900">
          Select an assay plate run to inspect
        </h2>
        <p className="mt-1 max-w-sm text-sm text-slate-500">
          Choose a plate from the triage queue to inspect well-level telemetry,
          Levey-Jennings control trends, and release or flag the batch.
        </p>
      </section>
    );
  }

  const { run, metrics } = item;

  return (
    <section
      aria-label={`Assay detail for ${run.plateBarcode}`}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="min-w-0 flex-1">
          {onBackToQueue && (
            <button
              type="button"
              onClick={onBackToQueue}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 lg:hidden"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Plate Queue
            </button>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-mono text-lg font-semibold text-slate-900">
              {run.plateBarcode}
            </h2>
            <MethodBadge method={run.method} />
            <RunStatusBadge status={run.status} />
            <SeverityBadge severity={metrics.westgardSeverity} />
          </div>
          <p className="mt-1 text-base font-medium text-slate-900">
            {run.assayName}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Study <span className="font-mono font-medium text-slate-700">{run.studyCode}</span> ·
            Instrument <span className="font-medium text-slate-700">{run.instrument}</span> ·
            Operator <span className="font-medium text-slate-700">{run.operator}</span>
          </p>
        </div>
      </div>

      {/* Analytical QC KPIs (recomputed live when wells are excluded) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
          <span className="text-[11px] font-medium text-slate-500">
            Z&apos;-Factor
          </span>
          <p
            className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
              metrics.zPrime < 0.5 ? 'text-rose-700' : 'text-teal-700'
            }`}
          >
            {metrics.zPrime.toFixed(3)}
          </p>
          <span className="text-[10px] text-slate-400">Spec ≥ 0.500</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
          <span className="text-[11px] font-medium text-slate-500">
            S/B Ratio
          </span>
          <p className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
            {metrics.sbRatio.toFixed(1)}×
          </p>
          <span className="text-[10px] text-slate-400">Pos / Neg Window</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
          <span className="text-[11px] font-medium text-slate-500">
            Std Curve R²
          </span>
          <p
            className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
              run.measuredR2 < run.targetR2 ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {run.measuredR2.toFixed(4)}
          </p>
          <span className="text-[10px] text-slate-400">
            Target ≥ {run.targetR2.toFixed(3)}
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
          <span className="text-[11px] font-medium text-slate-500">
            Mean / Max %CV
          </span>
          <p
            className={`mt-0.5 font-mono text-base font-semibold tabular-nums ${
              metrics.maxCvPct > 15 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {metrics.meanCvPct}% / {metrics.maxCvPct}%
          </p>
          <span className="text-[10px] text-slate-400">Limit ≤ 15.0%</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
          <span className="text-[11px] font-medium text-slate-500">
            Active Wells
          </span>
          <p className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
            {metrics.activeWellCount}/96
          </p>
          <span className="text-[10px] text-slate-400">
            {metrics.excludedWellCount} excluded
          </span>
        </div>
      </div>

      {/* Westgard & QC Violations Banner */}
      {metrics.westgardViolations.length > 0 && (
        <div
          role="region"
          aria-label="Westgard and QC rule alerts"
          className={`rounded-xl border p-3 ${
            metrics.westgardSeverity === 'reject'
              ? 'border-rose-200 bg-rose-50/70'
              : 'border-amber-200 bg-amber-50/70'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <AlertTriangle
              className={`h-4 w-4 ${
                metrics.westgardSeverity === 'reject'
                  ? 'text-rose-700'
                  : 'text-amber-700'
              }`}
              aria-hidden="true"
            />
            Analytical QC Rule Findings ({metrics.westgardViolations.length})
          </div>
          <ul className="mt-2 space-y-1 text-xs text-slate-700">
            {metrics.westgardViolations.map((v) => (
              <li key={v.rule} className="flex items-start gap-2">
                <span
                  className={`mt-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    v.severity === 'reject'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {v.rule}
                </span>
                <span>{v.description}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Interactive 96-Well Plate Map */}
      <PlateHeatmap
        wells={run.wells}
        signalUnit={run.signalUnit}
        selectedWellId={selectedWellId}
        onSelectWell={onSelectWell}
        onToggleWellExclusion={(wellId) => onToggleWellExclusion(run.id, wellId)}
      />

      {/* Levey-Jennings Chart */}
      <LeveyJenningsChart
        series={run.leveyJennings}
        plateBarcode={run.plateBarcode}
      />

      {/* Scientist Triage Action Bar */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-800">
            <ClipboardCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
            QC Scientist Disposition
          </h3>
          {run.status !== 'pending_review' && (
            <button
              type="button"
              onClick={() => onReopenRun(run.id)}
              className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
            >
              Reopen to Pending Review
            </button>
          )}
        </div>

        <div className="mt-3">
          <label
            htmlFor="scientist-notes"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Review Rationale / Bench Notes
          </label>
          <textarea
            id="scientist-notes"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Document outlier justification, plate observations, or rerun instructions..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>

        {showRerunForm && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-white p-3">
            <label
              htmlFor="rerun-reason"
              className="mb-1 block text-xs font-medium text-rose-900"
            >
              Select Rerun Root Cause
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="rerun-reason"
                value={rerunReason}
                onChange={(e) => setRerunReason(e.target.value as RerunReason)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                {RERUN_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  onFlagRerun(run.id, rerunReason, note);
                  setShowRerunForm(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
              >
                Confirm Rerun Flag
              </button>
              <button
                type="button"
                onClick={() => setShowRerunForm(false)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onApproveRun(run.id, note)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Approve &amp; Release Batch
          </button>

          {!showRerunForm && (
            <button
              type="button"
              onClick={() => setShowRerunForm(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Flag for Rerun
            </button>
          )}

          {run.rerunReason && (
            <span className="rounded-md bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-800">
              Current Rerun Reason: {run.rerunReason}
            </span>
          )}
        </div>
      </div>

      {/* Audit Trail */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
          <History className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          Plate Audit Trail
        </h3>
        <ol className="mt-2.5 space-y-2 border-l-2 border-slate-200 pl-3">
          {[...run.auditLog].reverse().map((entry) => (
            <li key={entry.id} className="text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-slate-900">{entry.action}</span>
                <span className="font-mono text-[11px] text-slate-400">
                  {new Date(entry.timestamp).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">Actor: {entry.actor}</p>
              {entry.note && (
                <p className="mt-0.5 rounded bg-slate-50 px-2 py-1 text-[11px] text-slate-700">
                  {entry.note}
                </p>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
