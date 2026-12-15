import { describe, expect, it } from 'vitest';
import { INITIAL_ASSAY_RUNS } from '../data/mockAssayRuns';
import {
  calculateZPrime,
  computeRunMetrics,
  evaluateWestgardRules,
  groupProcessedRuns,
  selectProcessedRuns,
} from './qcMetrics';
import type { ControlPoint, RunFilterState } from '../types/assay';

const BASE_FILTERS: RunFilterState = {
  search: '',
  status: 'all',
  method: 'all',
  severity: 'all',
  sortField: 'priority',
  sortDirection: 'desc',
  groupBy: 'none',
};

describe('qcMetrics domain logic', () => {
  it('computes Z-prime and improves when outlier positive control well A2 is excluded', () => {
    const il6Run = INITIAL_ASSAY_RUNS.find((r) => r.id === 'run-2026-0418')!;
    const before = calculateZPrime(il6Run.wells);
    expect(before.zPrime).toBeLessThan(0.5);

    const wellsWithA2Excluded = il6Run.wells.map((w) =>
      w.id === 'A2' ? { ...w, excluded: true } : w
    );
    const after = calculateZPrime(wellsWithA2Excluded);
    expect(after.zPrime).toBeGreaterThan(0.8);
  });

  it('flags Westgard 2-2s systematic bias when two consecutive points exceed +2 SD', () => {
    const series: ControlPoint[] = [
      { runId: '1', runLabel: 'R-3', zScore: 0.4, qcLevel: 'High' },
      { runId: '2', runLabel: 'R-2', zScore: 2.15, qcLevel: 'High' },
      { runId: '3', runLabel: 'R-1', zScore: 2.42, qcLevel: 'High' },
    ];
    const violations = evaluateWestgardRules(series, 0.88, 0.996, 0.99, 4.0);
    expect(violations.some((v) => v.rule === '2-2s' && v.severity === 'reject')).toBe(
      true
    );
  });

  it('flags Westgard 1-3s and R-4s violations appropriately', () => {
    const series: ControlPoint[] = [
      { runId: '1', runLabel: 'R-2', zScore: -1.9, qcLevel: 'High' },
      { runId: '2', runLabel: 'R-1', zScore: 3.15, qcLevel: 'High' },
    ];
    const violations = evaluateWestgardRules(series, 0.82, 0.995, 0.99, 5.0);
    const rules = violations.map((v) => v.rule);
    expect(rules).toContain('1-3s');
    expect(rules).toContain('R-4s');
  });

  it('searches across metadata and nested plate sample IDs', () => {
    const byBarcode = selectProcessedRuns(INITIAL_ASSAY_RUNS, {
      ...BASE_FILTERS,
      search: 'PLT-2026-0417',
    });
    expect(byBarcode).toHaveLength(1);
    expect(byBarcode[0].run.id).toBe('run-2026-0417');

    // Sample ID inside PLT-2026-0415 / PLT-2026-0418
    const bySample = selectProcessedRuns(INITIAL_ASSAY_RUNS, {
      ...BASE_FILTERS,
      search: 'VAC308-001',
    });
    expect(bySample).toHaveLength(1);
    expect(bySample[0].run.plateBarcode).toBe('PLT-2026-0413');
  });

  it('groups runs cleanly by assay method', () => {
    const items = selectProcessedRuns(INITIAL_ASSAY_RUNS, BASE_FILTERS);
    const grouped = groupProcessedRuns(items, 'method');
    expect(grouped.length).toBeGreaterThanOrEqual(4);
    const totalGrouped = grouped.reduce((acc, g) => acc + g.items.length, 0);
    expect(totalGrouped).toBe(items.length);
  });

  it('assigns higher priority score to pending reject runs than approved passing runs', () => {
    const rejectRun = computeRunMetrics(
      INITIAL_ASSAY_RUNS.find((r) => r.id === 'run-2026-0416')!
    );
    const approvedRun = computeRunMetrics(
      INITIAL_ASSAY_RUNS.find((r) => r.id === 'run-2026-0415')!
    );
    expect(rejectRun.priorityScore).toBeGreaterThan(approvedRun.priorityScore);
  });
});
