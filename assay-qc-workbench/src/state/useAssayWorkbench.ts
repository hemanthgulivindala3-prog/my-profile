import { useCallback, useEffect, useMemo, useReducer } from 'react';
import {
  enrichRunsWithMetrics,
  filterAndSortRuns,
  groupProcessedRuns,
  type RunWithMetrics,
} from '../domain/qcMetrics';
import {
  clearPersistedRuns,
  fetchAssayRuns,
  savePersistedRuns,
} from '../services/assayApi';
import type {
  AssayRun,
  NetworkSimMode,
  RerunReason,
  RunFilterState,
} from '../types/assay';

export const DEFAULT_FILTERS: RunFilterState = {
  search: '',
  status: 'all',
  method: 'all',
  severity: 'all',
  sortField: 'priority',
  sortDirection: 'desc',
  groupBy: 'none',
};

interface WorkbenchState {
  runs: AssayRun[];
  loading: boolean;
  error: { message: string; code: string } | null;
  selectedRunId: string | null;
  selectedWellId: string | null;
  filters: RunFilterState;
  networkMode: NetworkSimMode;
  liveAnnouncement: string;
}

type WorkbenchAction =
  | { type: 'FETCH_START' }
  | { type: 'FETCH_SUCCESS'; runs: AssayRun[] }
  | { type: 'FETCH_ERROR'; message: string; code: string }
  | { type: 'SELECT_RUN'; runId: string | null }
  | { type: 'SELECT_WELL'; wellId: string | null }
  | { type: 'UPDATE_FILTERS'; patch: Partial<RunFilterState> }
  | { type: 'RESET_FILTERS' }
  | { type: 'SET_NETWORK_MODE'; mode: NetworkSimMode }
  | { type: 'APPROVE_RUN'; runId: string; note: string }
  | { type: 'FLAG_RERUN'; runId: string; reason: RerunReason; note: string }
  | { type: 'REOPEN_RUN'; runId: string }
  | { type: 'TOGGLE_WELL_EXCLUSION'; runId: string; wellId: string; note?: string }
  | { type: 'RESET_DEMO'; runs: AssayRun[] }
  | { type: 'ANNOUNCE'; message: string };

const initialState: WorkbenchState = {
  runs: [],
  loading: true,
  error: null,
  selectedRunId: null,
  selectedWellId: null,
  filters: DEFAULT_FILTERS,
  networkMode: 'healthy',
  liveAnnouncement: '',
};

function nowIso(): string {
  return new Date().toISOString();
}

function workbenchReducer(
  state: WorkbenchState,
  action: WorkbenchAction
): WorkbenchState {
  switch (action.type) {
    case 'FETCH_START':
      return {
        ...state,
        loading: true,
        error: null,
      };

    case 'FETCH_SUCCESS': {
      const hasCurrent =
        state.selectedRunId &&
        action.runs.some((r) => r.id === state.selectedRunId);
      return {
        ...state,
        loading: false,
        error: null,
        runs: action.runs,
        selectedRunId: hasCurrent
          ? state.selectedRunId
          : (action.runs[0]?.id ?? null),
        liveAnnouncement: `Loaded ${action.runs.length} assay plate runs.`,
      };
    }

    case 'FETCH_ERROR':
      return {
        ...state,
        loading: false,
        error: { message: action.message, code: action.code },
        liveAnnouncement: `Error loading assay runs: ${action.message}`,
      };

    case 'SELECT_RUN':
      return {
        ...state,
        selectedRunId: action.runId,
        selectedWellId: null,
      };

    case 'SELECT_WELL':
      return {
        ...state,
        selectedWellId: action.wellId,
      };

    case 'UPDATE_FILTERS':
      return {
        ...state,
        filters: { ...state.filters, ...action.patch },
      };

    case 'RESET_FILTERS':
      return {
        ...state,
        filters: DEFAULT_FILTERS,
        liveAnnouncement: 'All search and filter criteria cleared.',
      };

    case 'SET_NETWORK_MODE':
      return {
        ...state,
        networkMode: action.mode,
      };

    case 'APPROVE_RUN': {
      const updated = state.runs.map((run) => {
        if (run.id !== action.runId) return run;
        const trimmedNote = action.note.trim();
        return {
          ...run,
          status: 'approved' as const,
          rerunReason: undefined,
          scientistNotes: trimmedNote || run.scientistNotes,
          auditLog: [
            ...run.auditLog,
            {
              id: `aud-${Date.now()}`,
              timestamp: nowIso(),
              actor: 'H. Mothukuri (QC Lead)',
              action: 'Approved & Released to LIMS',
              note: trimmedNote || undefined,
            },
          ],
        };
      });
      savePersistedRuns(updated);
      const target = updated.find((r) => r.id === action.runId);
      return {
        ...state,
        runs: updated,
        liveAnnouncement: `Plate ${target?.plateBarcode ?? action.runId} approved and released.`,
      };
    }

    case 'FLAG_RERUN': {
      const updated = state.runs.map((run) => {
        if (run.id !== action.runId) return run;
        const trimmedNote = action.note.trim();
        return {
          ...run,
          status: 'rerun_flagged' as const,
          rerunReason: action.reason,
          scientistNotes: trimmedNote || run.scientistNotes,
          auditLog: [
            ...run.auditLog,
            {
              id: `aud-${Date.now()}`,
              timestamp: nowIso(),
              actor: 'H. Mothukuri (QC Lead)',
              action: `Flagged for Rerun (${action.reason})`,
              note: trimmedNote || undefined,
            },
          ],
        };
      });
      savePersistedRuns(updated);
      const target = updated.find((r) => r.id === action.runId);
      return {
        ...state,
        runs: updated,
        liveAnnouncement: `Plate ${target?.plateBarcode ?? action.runId} flagged for rerun: ${action.reason}.`,
      };
    }

    case 'REOPEN_RUN': {
      const updated = state.runs.map((run) => {
        if (run.id !== action.runId) return run;
        return {
          ...run,
          status: 'pending_review' as const,
          rerunReason: undefined,
          auditLog: [
            ...run.auditLog,
            {
              id: `aud-${Date.now()}`,
              timestamp: nowIso(),
              actor: 'H. Mothukuri (QC Lead)',
              action: 'Returned to Pending QC Review',
            },
          ],
        };
      });
      savePersistedRuns(updated);
      return {
        ...state,
        runs: updated,
        liveAnnouncement: 'Run returned to pending review.',
      };
    }

    case 'TOGGLE_WELL_EXCLUSION': {
      let toggledExcluded = false;
      const updated = state.runs.map((run) => {
        if (run.id !== action.runId) return run;
        const nextWells = run.wells.map((w) => {
          if (w.id !== action.wellId) return w;
          toggledExcluded = !w.excluded;
          return {
            ...w,
            excluded: !w.excluded,
            exclusionNote: !w.excluded
              ? action.note || 'Excluded during QC review'
              : undefined,
          };
        });
        return {
          ...run,
          wells: nextWells,
          auditLog: [
            ...run.auditLog,
            {
              id: `aud-${Date.now()}`,
              timestamp: nowIso(),
              actor: 'H. Mothukuri (QC Lead)',
              action: toggledExcluded
                ? `Excluded well ${action.wellId} from plate QC metrics`
                : `Restored well ${action.wellId} to active plate QC metrics`,
              note: action.note,
            },
          ],
        };
      });
      savePersistedRuns(updated);
      return {
        ...state,
        runs: updated,
        liveAnnouncement: `Well ${action.wellId} ${toggledExcluded ? 'excluded from' : 'restored to'} QC calculations.`,
      };
    }

    case 'RESET_DEMO':
      return {
        ...state,
        runs: action.runs,
        filters: DEFAULT_FILTERS,
        selectedRunId: action.runs[0]?.id ?? null,
        selectedWellId: null,
        liveAnnouncement: 'Demo dataset restored to initial baseline.',
      };

    case 'ANNOUNCE':
      return { ...state, liveAnnouncement: action.message };

    default:
      return state;
  }
}

export function useAssayWorkbench() {
  const [state, dispatch] = useReducer(workbenchReducer, initialState);

  const loadRuns = useCallback(async (modeOverride?: NetworkSimMode) => {
    const mode = modeOverride ?? state.networkMode;
    dispatch({ type: 'FETCH_START' });
    try {
      const runs = await fetchAssayRuns(mode);
      dispatch({ type: 'FETCH_SUCCESS', runs });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unexpected LIMS synchronization failure.';
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : 'ERR_UNKNOWN';
      dispatch({ type: 'FETCH_ERROR', message, code });
    }
  }, [state.networkMode]);

  useEffect(() => {
    void loadRuns('healthy');
    // Intentionally run initial load once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allRunsWithMetrics: RunWithMetrics[] = useMemo(
    () => enrichRunsWithMetrics(state.runs),
    [state.runs]
  );

  const processedRuns: RunWithMetrics[] = useMemo(
    () => filterAndSortRuns(allRunsWithMetrics, state.filters),
    [allRunsWithMetrics, state.filters]
  );

  const groupedRuns = useMemo(
    () => groupProcessedRuns(processedRuns, state.filters.groupBy),
    [processedRuns, state.filters.groupBy]
  );

  const selectedRunWithMetrics: RunWithMetrics | null = useMemo(() => {
    if (!state.selectedRunId) return null;
    return (
      allRunsWithMetrics.find((item) => item.run.id === state.selectedRunId) ??
      null
    );
  }, [allRunsWithMetrics, state.selectedRunId]);

  const summary = useMemo(() => {
    const total = allRunsWithMetrics.length;
    const pending = allRunsWithMetrics.filter(
      (r) => r.run.status === 'pending_review'
    ).length;
    const approved = allRunsWithMetrics.filter(
      (r) => r.run.status === 'approved'
    ).length;
    const flagged = allRunsWithMetrics.filter(
      (r) => r.run.status === 'rerun_flagged'
    ).length;
    const westgardAlerts = allRunsWithMetrics.filter(
      (r) => r.metrics.westgardSeverity !== 'pass'
    ).length;
    const criticalRejects = allRunsWithMetrics.filter(
      (r) => r.metrics.westgardSeverity === 'reject'
    ).length;

    return {
      total,
      pending,
      approved,
      flagged,
      westgardAlerts,
      criticalRejects,
      releaseRatePct: total > 0 ? Math.round((approved / total) * 100) : 0,
    };
  }, [allRunsWithMetrics]);

  const setNetworkMode = useCallback(
    (mode: NetworkSimMode) => {
      dispatch({ type: 'SET_NETWORK_MODE', mode });
      void loadRuns(mode);
    },
    [loadRuns]
  );

  const retryLoad = useCallback(() => {
    const recoveryMode = state.networkMode === 'error' ? 'healthy' : state.networkMode;
    if (state.networkMode === 'error') {
      dispatch({ type: 'SET_NETWORK_MODE', mode: 'healthy' });
    }
    void loadRuns(recoveryMode);
  }, [loadRuns, state.networkMode]);

  const resetDemoData = useCallback(() => {
    const fresh = clearPersistedRuns();
    dispatch({ type: 'RESET_DEMO', runs: fresh });
  }, []);

  return {
    state,
    processedRuns,
    groupedRuns,
    selectedRunWithMetrics,
    summary,
    actions: {
      loadRuns,
      retryLoad,
      setNetworkMode,
      selectRun: (runId: string | null) => dispatch({ type: 'SELECT_RUN', runId }),
      selectWell: (wellId: string | null) => dispatch({ type: 'SELECT_WELL', wellId }),
      updateFilters: (patch: Partial<RunFilterState>) =>
        dispatch({ type: 'UPDATE_FILTERS', patch }),
      resetFilters: () => dispatch({ type: 'RESET_FILTERS' }),
      approveRun: (runId: string, note: string) =>
        dispatch({ type: 'APPROVE_RUN', runId, note }),
      flagRunForRerun: (runId: string, reason: RerunReason, note: string) =>
        dispatch({ type: 'FLAG_RERUN', runId, reason, note }),
      reopenRun: (runId: string) => dispatch({ type: 'REOPEN_RUN', runId }),
      toggleWellExclusion: (runId: string, wellId: string, note?: string) =>
        dispatch({ type: 'TOGGLE_WELL_EXCLUSION', runId, wellId, note }),
      resetDemoData,
    },
  };
}
