import { INITIAL_ASSAY_RUNS } from '../data/mockAssayRuns';
import type { AssayRun, NetworkSimMode } from '../types/assay';

const STORAGE_KEY = 'assayqc_workbench_runs_v1';

export class AssayApiError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(message: string, code = 'LIMS_503', retryable = true) {
    super(message);
    this.name = 'AssayApiError';
    this.code = code;
    this.retryable = retryable;
  }
}

function cloneRuns(runs: AssayRun[]): AssayRun[] {
  return JSON.parse(JSON.stringify(runs)) as AssayRun[];
}

export function loadPersistedRuns(): AssayRun[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return cloneRuns(INITIAL_ASSAY_RUNS);
    }
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as AssayRun[];
    }
  } catch {
    // Fallback to initial seed data if storage is unavailable or corrupted
  }
  return cloneRuns(INITIAL_ASSAY_RUNS);
}

export function savePersistedRuns(runs: AssayRun[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function clearPersistedRuns(): AssayRun[] {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return cloneRuns(INITIAL_ASSAY_RUNS);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export async function fetchAssayRuns(
  mode: NetworkSimMode = 'healthy'
): Promise<AssayRun[]> {
  const waitMs = mode === 'slow' ? 1200 : mode === 'error' ? 350 : 260;
  await delay(waitMs);

  if (mode === 'error') {
    throw new AssayApiError(
      'Unable to synchronize plate telemetry from LIMS Instrument Gateway (HTTP 503 Service Unavailable).',
      'LIMS_503',
      true
    );
  }

  return loadPersistedRuns();
}
