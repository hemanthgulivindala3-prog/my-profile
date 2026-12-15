import { AlertOctagon, FilterX, RefreshCw } from 'lucide-react';

export function WorkbenchLoadingSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading assay runs"
      className="space-y-4 animate-pulse"
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-3 h-6 w-14 rounded bg-slate-200" />
            <div className="mt-2 h-2.5 w-32 rounded bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-5">
          <div className="h-9 w-full rounded-lg bg-slate-100" />
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-20 rounded-lg border border-slate-100 bg-slate-50"
            />
          ))}
        </div>
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="h-6 w-64 rounded bg-slate-200" />
          <div className="h-40 w-full rounded-lg bg-slate-100" />
          <div className="h-56 w-full rounded-lg bg-slate-100" />
        </div>
      </div>
      <span className="sr-only">Synchronizing assay plate runs from LIMS...</span>
    </div>
  );
}

interface WorkbenchErrorStateProps {
  code: string;
  message: string;
  onRetry: () => void;
}

export function WorkbenchErrorState({
  code,
  message,
  onRetry,
}: WorkbenchErrorStateProps) {
  return (
    <div
      role="alert"
      className="mx-auto my-8 max-w-xl rounded-2xl border border-rose-200 bg-white p-6 shadow-sm"
    >
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700">
          <AlertOctagon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              LIMS Telemetry Synchronization Failed
            </h2>
            <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-xs font-medium text-rose-800">
              {code}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-600">{message}</p>
          <p className="mt-2 text-xs text-slate-500">
            Local triage decisions remain preserved. Retry connection or switch
            the Data Source simulator back to Healthy.
          </p>
          <div className="mt-4">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry Synchronization
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface QueueEmptyStateProps {
  search: string;
  onResetFilters: () => void;
}

export function QueueEmptyState({
  search,
  onResetFilters,
}: QueueEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs">
        <FilterX className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900">
        No matching assay plate runs
      </h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500">
        {search
          ? `No plate barcodes, assays, operators, or sample IDs matched "${search}" under the active filters.`
          : 'No assay runs match the current status, method, or QC severity filters.'}
      </p>
      <button
        type="button"
        onClick={onResetFilters}
        className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
      >
        Clear all filters
      </button>
    </div>
  );
}
