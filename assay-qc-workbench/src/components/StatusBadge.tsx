import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RotateCcw,
} from 'lucide-react';
import type { AssayMethod, RunStatus, WestgardSeverity } from '../types/assay';

export function RunStatusBadge({ status }: { status: RunStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Approved
      </span>
    );
  }

  if (status === 'rerun_flagged') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800">
        <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Rerun Flagged
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Pending Review
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: WestgardSeverity }) {
  if (severity === 'reject') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-800">
        <AlertOctagon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        QC Reject
      </span>
    );
  }

  if (severity === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        QC Warning
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      QC Pass
    </span>
  );
}

const METHOD_STYLES: Record<AssayMethod, string> = {
  ELISA: 'border-sky-200 bg-sky-50 text-sky-800',
  qPCR: 'border-violet-200 bg-violet-50 text-violet-800',
  'LC-MS/MS': 'border-indigo-200 bg-indigo-50 text-indigo-800',
  'Cell Viability': 'border-cyan-200 bg-cyan-50 text-cyan-800',
};

export function MethodBadge({ method }: { method: AssayMethod }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${METHOD_STYLES[method]}`}
    >
      {method}
    </span>
  );
}
