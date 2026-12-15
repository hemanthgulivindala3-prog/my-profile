import { useEffect, useState } from 'react';
import { FlaskConical, RefreshCw, RotateCcw } from 'lucide-react';
import { KpiSummaryStrip } from './components/KpiSummaryStrip';
import { RunDetailPanel } from './components/RunDetailPanel';
import { RunQueuePanel } from './components/RunQueuePanel';
import {
  WorkbenchErrorState,
  WorkbenchLoadingSkeleton,
} from './components/WorkbenchStates';
import { useAssayWorkbench } from './state/useAssayWorkbench';
import type { NetworkSimMode } from './types/assay';

export function App() {
  const {
    state,
    processedRuns,
    groupedRuns,
    selectedRunWithMetrics,
    summary,
    actions,
  } = useAssayWorkbench();

  // On mobile/tablet (<1024px), toggle between queue and detail view cleanly
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && mobileDetailOpen) {
        setMobileDetailOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileDetailOpen]);

  const handleSelectRun = (runId: string) => {
    actions.selectRun(runId);
    setMobileDetailOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-workbench"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to AssayQC workbench
      </a>

      {/* Live region for screen readers announcing triage state updates */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {state.liveAnnouncement}
      </div>

      {/* Top Navigation & Simulation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900">
                  AssayQC Workbench
                </h1>
                <span className="hidden rounded-md border border-teal-200 bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-800 sm:inline-block">
                  Bioanalytical QC
                </span>
              </div>
              <p className="text-xs text-slate-500">
                96-well plate triage, Westgard control rules &amp; LIMS batch release
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              <label
                htmlFor="network-sim-mode"
                className="text-[11px] font-medium text-slate-600"
              >
                LIMS Feed:
              </label>
              <select
                id="network-sim-mode"
                value={state.networkMode}
                onChange={(e) =>
                  actions.setNetworkMode(e.target.value as NetworkSimMode)
                }
                className="bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
              >
                <option value="healthy">Healthy (260ms)</option>
                <option value="slow">Slow (1.2s)</option>
                <option value="error">Simulate Error (503)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => void actions.loadRuns()}
              disabled={state.loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${state.loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Sync
            </button>

            <button
              type="button"
              onClick={() => {
                actions.resetDemoData();
                setMobileDetailOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Demo
            </button>
          </div>
        </div>
      </header>

      <main
        id="main-workbench"
        className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6"
      >
        {state.loading ? (
          <WorkbenchLoadingSkeleton />
        ) : state.error ? (
          <WorkbenchErrorState
            code={state.error.code}
            message={state.error.message}
            onRetry={actions.retryLoad}
          />
        ) : (
          <>
            <KpiSummaryStrip
              summary={summary}
              filters={state.filters}
              onQuickFilter={actions.updateFilters}
            />

            <div className="grid items-start gap-4 lg:grid-cols-12">
              <div
                className={`lg:col-span-5 ${
                  mobileDetailOpen ? 'hidden lg:block' : 'block'
                }`}
              >
                <RunQueuePanel
                  groupedRuns={groupedRuns}
                  totalFilteredCount={processedRuns.length}
                  selectedRunId={state.selectedRunId}
                  filters={state.filters}
                  onUpdateFilters={actions.updateFilters}
                  onResetFilters={actions.resetFilters}
                  onSelectRun={handleSelectRun}
                />
              </div>

              <div
                className={`lg:col-span-7 ${
                  mobileDetailOpen ? 'block' : 'hidden lg:block'
                }`}
              >
                <RunDetailPanel
                  item={selectedRunWithMetrics}
                  selectedWellId={state.selectedWellId}
                  onSelectWell={actions.selectWell}
                  onToggleWellExclusion={actions.toggleWellExclusion}
                  onApproveRun={actions.approveRun}
                  onFlagRerun={actions.flagRunForRerun}
                  onReopenRun={actions.reopenRun}
                  onBackToQueue={() => setMobileDetailOpen(false)}
                />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
