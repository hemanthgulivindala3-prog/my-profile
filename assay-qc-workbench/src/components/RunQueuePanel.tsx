import { ArrowDownUp, Search, X } from 'lucide-react';
import { ASSAY_METHODS } from '../data/mockAssayRuns';
import type { RunWithMetrics } from '../domain/qcMetrics';
import type {
  AssayMethod,
  GroupByOption,
  RunFilterState,
  RunStatus,
  SortField,
  WestgardSeverity,
} from '../types/assay';
import { MethodBadge, RunStatusBadge, SeverityBadge } from './StatusBadge';
import { QueueEmptyState } from './WorkbenchStates';

interface RunQueuePanelProps {
  groupedRuns: Array<{ key: string; label: string; items: RunWithMetrics[] }>;
  totalFilteredCount: number;
  selectedRunId: string | null;
  filters: RunFilterState;
  onUpdateFilters: (patch: Partial<RunFilterState>) => void;
  onResetFilters: () => void;
  onSelectRun: (runId: string) => void;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function RunQueuePanel({
  groupedRuns,
  totalFilteredCount,
  selectedRunId,
  filters,
  onUpdateFilters,
  onResetFilters,
  onSelectRun,
}: RunQueuePanelProps) {
  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.status !== 'all' ||
    filters.method !== 'all' ||
    filters.severity !== 'all';

  return (
    <section
      aria-label="Assay Plate Runs Queue"
      className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs"
    >
      {/* Search + Filter Controls */}
      <div className="space-y-3 border-b border-slate-200 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Plate Triage Queue{' '}
            <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600 tabular-nums">
              {totalFilteredCount}
            </span>
          </h2>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="run-search" className="sr-only">
            Search plate barcode, assay, operator, or sample ID
          </label>
          <input
            id="run-search"
            type="search"
            value={filters.search}
            onChange={(e) => onUpdateFilters({ search: e.target.value })}
            placeholder="Search barcode, assay, operator, or sample ID (e.g. ONC402-014)..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50/50 py-2 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
          {filters.search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onUpdateFilters({ search: '' })}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filter & Sort Controls */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div>
            <label
              htmlFor="filter-status"
              className="mb-1 block text-[11px] font-medium text-slate-500"
            >
              Review Status
            </label>
            <select
              id="filter-status"
              value={filters.status}
              onChange={(e) =>
                onUpdateFilters({ status: e.target.value as RunStatus | 'all' })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
            >
              <option value="all">All Statuses</option>
              <option value="pending_review">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="rerun_flagged">Rerun Flagged</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-method"
              className="mb-1 block text-[11px] font-medium text-slate-500"
            >
              Assay Method
            </label>
            <select
              id="filter-method"
              value={filters.method}
              onChange={(e) =>
                onUpdateFilters({ method: e.target.value as AssayMethod | 'all' })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
            >
              <option value="all">All Methods</option>
              {ASSAY_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-severity"
              className="mb-1 block text-[11px] font-medium text-slate-500"
            >
              QC Rule State
            </label>
            <select
              id="filter-severity"
              value={filters.severity}
              onChange={(e) =>
                onUpdateFilters({
                  severity: e.target.value as WestgardSeverity | 'all',
                })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
            >
              <option value="all">All QC States</option>
              <option value="reject">QC Reject</option>
              <option value="warning">QC Warning</option>
              <option value="pass">QC Pass</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="group-by"
              className="mb-1 block text-[11px] font-medium text-slate-500"
            >
              Group By
            </label>
            <select
              id="group-by"
              value={filters.groupBy}
              onChange={(e) =>
                onUpdateFilters({ groupBy: e.target.value as GroupByOption })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
            >
              <option value="none">No Grouping</option>
              <option value="status">Review Status</option>
              <option value="method">Assay Method</option>
              <option value="severity">QC Rule Severity</option>
            </select>
          </div>
        </div>

        {/* Sort Bar */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2">
            <label
              htmlFor="sort-field"
              className="text-[11px] font-medium text-slate-500"
            >
              Sort by
            </label>
            <select
              id="sort-field"
              value={filters.sortField}
              onChange={(e) =>
                onUpdateFilters({ sortField: e.target.value as SortField })
              }
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
            >
              <option value="priority">Triage Priority</option>
              <option value="completedAt">Completion Time</option>
              <option value="zPrime">Z&apos;-Factor</option>
              <option value="maxCvPct">Peak %CV</option>
              <option value="plateBarcode">Plate Barcode</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdateFilters({
                sortDirection: filters.sortDirection === 'desc' ? 'asc' : 'desc',
              })
            }
            aria-label={`Toggle sort direction, currently ${filters.sortDirection === 'desc' ? 'descending' : 'ascending'}`}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
            {filters.sortDirection === 'desc' ? 'Desc' : 'Asc'}
          </button>
        </div>
      </div>

      {/* Queue List */}
      <div className="max-h-[calc(100vh-300px)] min-h-[340px] overflow-y-auto p-3">
        {totalFilteredCount === 0 ? (
          <QueueEmptyState
            search={filters.search}
            onResetFilters={onResetFilters}
          />
        ) : (
          <div className="space-y-4">
            {groupedRuns.map((group) => (
              <div key={group.key} className="space-y-2">
                {filters.groupBy !== 'none' && (
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {group.label}
                    </h3>
                    <span className="font-mono text-[11px] text-slate-400">
                      {group.items.length}
                    </span>
                  </div>
                )}

                <ul className="space-y-2" role="list">
                  {group.items.map(({ run, metrics }) => {
                    const isSelected = run.id === selectedRunId;
                    return (
                      <li key={run.id}>
                        <button
                          type="button"
                          onClick={() => onSelectRun(run.id)}
                          aria-current={isSelected ? 'true' : undefined}
                          className={`w-full rounded-xl border p-3 text-left transition ${
                            isSelected
                              ? 'border-teal-600 bg-teal-50/40 ring-2 ring-teal-600/15'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-slate-900">
                                {run.plateBarcode}
                              </span>
                              <MethodBadge method={run.method} />
                            </div>
                            <RunStatusBadge status={run.status} />
                          </div>

                          <p className="mt-1.5 line-clamp-1 text-sm font-medium text-slate-900">
                            {run.assayName}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="truncate">
                              {run.studyCode} · {run.operator}
                            </span>
                            <span className="font-mono text-[11px]">
                              {formatTimestamp(run.completedAt)}
                            </span>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                            <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                              <span
                                className={
                                  metrics.zPrime < 0.5
                                    ? 'font-semibold text-rose-700'
                                    : 'text-slate-700'
                                }
                              >
                                Z&apos; {metrics.zPrime.toFixed(2)}
                              </span>
                              <span
                                className={
                                  metrics.maxCvPct > 15
                                    ? 'font-semibold text-amber-700'
                                    : 'text-slate-700'
                                }
                              >
                                Max CV {metrics.maxCvPct.toFixed(1)}%
                              </span>
                              <span className="text-slate-500">
                                R² {run.measuredR2.toFixed(3)}
                              </span>
                            </div>
                            <SeverityBadge severity={metrics.westgardSeverity} />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
