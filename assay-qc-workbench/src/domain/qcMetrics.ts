import type {
  AssayRun,
  ComputedRunMetrics,
  ControlPoint,
  PlateWell,
  RunFilterState,
  WestgardSeverity,
  WestgardViolation,
} from '../types/assay';

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const variance =
    values.reduce((acc, v) => acc + (v - avg) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

/**
 * Computes Zhang et al. (1999) Z'-factor for assay quality:
 * Z' = 1 - (3 * (sd_pos + sd_neg)) / |mean_pos - mean_neg|
 * Values >= 0.5 indicate an excellent assay window; < 0.5 signals marginal/unacceptable separation.
 */
export function calculateZPrime(wells: PlateWell[]): {
  zPrime: number;
  sbRatio: number;
} {
  const posSignals = wells
    .filter((w) => !w.excluded && w.role === 'pos_ctrl')
    .map((w) => w.rawSignal);
  const negSignals = wells
    .filter((w) => !w.excluded && (w.role === 'neg_ctrl' || w.role === 'blank'))
    .map((w) => w.rawSignal);

  if (posSignals.length < 2 || negSignals.length < 2) {
    return { zPrime: 0, sbRatio: 0 };
  }

  const muPos = mean(posSignals);
  const muNeg = mean(negSignals);
  const sdPos = standardDeviation(posSignals);
  const sdNeg = standardDeviation(negSignals);

  const separation = Math.abs(muPos - muNeg);
  if (separation === 0) {
    return { zPrime: -1, sbRatio: 1 };
  }

  const zPrime = 1 - (3 * (sdPos + sdNeg)) / separation;
  const sbRatio = muNeg > 0 ? muPos / muNeg : muPos;

  return {
    zPrime: Number(zPrime.toFixed(3)),
    sbRatio: Number(sbRatio.toFixed(1)),
  };
}

/**
 * Evaluates classic Westgard multi-rule QC on a Levey-Jennings control series
 * alongside plate-level analytical QC criteria (Z'-factor, Standard Curve R², Replicate CV%).
 */
export function evaluateWestgardRules(
  series: ControlPoint[],
  zPrime: number,
  measuredR2: number,
  targetR2: number,
  maxCvPct: number
): WestgardViolation[] {
  const violations: WestgardViolation[] = [];
  const latest = series[series.length - 1];
  const prev = series.length >= 2 ? series[series.length - 2] : undefined;

  if (latest) {
    if (Math.abs(latest.zScore) > 3) {
      violations.push({
        rule: '1-3s',
        severity: 'reject',
        description: `Latest QC (${latest.qcLevel}) exceeded ±3 SD (${latest.zScore.toFixed(2)} SD). Random error / gross shift.`,
      });
    } else if (Math.abs(latest.zScore) > 2) {
      if (
        prev &&
        Math.abs(prev.zScore) > 2 &&
        Math.sign(latest.zScore) === Math.sign(prev.zScore)
      ) {
        violations.push({
          rule: '2-2s',
          severity: 'reject',
          description: `Two consecutive QC runs exceeded ±2 SD on the same side (${prev.zScore.toFixed(2)}, ${latest.zScore.toFixed(2)} SD). Systematic bias.`,
        });
      } else {
        violations.push({
          rule: '1-2s',
          severity: 'warning',
          description: `Latest QC (${latest.qcLevel}) exceeded ±2 SD warning threshold (${latest.zScore.toFixed(2)} SD).`,
        });
      }
    }

    if (
      prev &&
      Math.sign(latest.zScore) !== Math.sign(prev.zScore) &&
      Math.abs(latest.zScore - prev.zScore) > 4
    ) {
      violations.push({
        rule: 'R-4s',
        severity: 'reject',
        description: `Within-series range exceeded 4 SD between consecutive runs (${prev.zScore.toFixed(2)} to ${latest.zScore.toFixed(2)} SD).`,
      });
    }
  }

  if (zPrime < 0.5) {
    violations.push({
      rule: 'Z-Prime',
      severity: zPrime < 0.35 ? 'reject' : 'warning',
      description: `Plate Z'-factor (${zPrime.toFixed(2)}) is below the 0.50 acceptance threshold.`,
    });
  }

  if (measuredR2 < targetR2) {
    violations.push({
      rule: 'Std-Curve',
      severity: measuredR2 < targetR2 - 0.015 ? 'reject' : 'warning',
      description: `Standard curve R² (${measuredR2.toFixed(4)}) fell below target (${targetR2.toFixed(3)}).`,
    });
  }

  if (maxCvPct > 15) {
    violations.push({
      rule: 'High-CV',
      severity: maxCvPct > 22 ? 'reject' : 'warning',
      description: `Peak replicate %CV reached ${maxCvPct.toFixed(1)}% (limit ≤ 15.0%).`,
    });
  }

  return violations;
}

export function computeRunMetrics(run: AssayRun): ComputedRunMetrics {
  const activeWells = run.wells.filter((w) => !w.excluded);
  const excludedWellCount = run.wells.length - activeWells.length;
  const { zPrime, sbRatio } = calculateZPrime(run.wells);

  const cvValues = activeWells
    .filter((w) => w.role !== 'blank')
    .map((w) => w.replicateCvPct);

  const meanCvPct = Number(mean(cvValues).toFixed(1));
  const maxCvPct = cvValues.length > 0 ? Number(Math.max(...cvValues).toFixed(1)) : 0;

  const westgardViolations = evaluateWestgardRules(
    run.leveyJennings,
    zPrime,
    run.measuredR2,
    run.targetR2,
    maxCvPct
  );

  let westgardSeverity: WestgardSeverity = 'pass';
  if (westgardViolations.some((v) => v.severity === 'reject')) {
    westgardSeverity = 'reject';
  } else if (westgardViolations.some((v) => v.severity === 'warning')) {
    westgardSeverity = 'warning';
  }

  // Priority score prioritizes pending review items with QC rejections/warnings
  const statusWeight = run.status === 'pending_review' ? 50 : run.status === 'rerun_flagged' ? 20 : 0;
  const severityWeight = westgardSeverity === 'reject' ? 40 : westgardSeverity === 'warning' ? 20 : 0;
  const zPrimePenalty = zPrime < 0.5 ? Math.round((0.5 - zPrime) * 20) : 0;

  return {
    zPrime,
    meanCvPct,
    maxCvPct,
    sbRatio,
    activeWellCount: activeWells.length,
    excludedWellCount,
    westgardViolations,
    westgardSeverity,
    priorityScore: statusWeight + severityWeight + zPrimePenalty,
  };
}

export interface RunWithMetrics {
  run: AssayRun;
  metrics: ComputedRunMetrics;
}

export function enrichRunsWithMetrics(runs: AssayRun[]): RunWithMetrics[] {
  return runs.map((run) => ({
    run,
    metrics: computeRunMetrics(run),
  }));
}

export function filterAndSortRuns(
  enriched: RunWithMetrics[],
  filters: RunFilterState
): RunWithMetrics[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = enriched.filter(({ run, metrics }) => {
    if (filters.status !== 'all' && run.status !== filters.status) return false;
    if (filters.method !== 'all' && run.method !== filters.method) return false;
    if (filters.severity !== 'all' && metrics.westgardSeverity !== filters.severity) {
      return false;
    }

    if (query.length > 0) {
      const matchesMetadata =
        run.plateBarcode.toLowerCase().includes(query) ||
        run.assayName.toLowerCase().includes(query) ||
        run.studyCode.toLowerCase().includes(query) ||
        run.operator.toLowerCase().includes(query) ||
        run.instrument.toLowerCase().includes(query);

      const matchesSample = run.wells.some(
        (w) =>
          w.sampleId.toLowerCase().includes(query) ||
          w.id.toLowerCase() === query
      );

      if (!matchesMetadata && !matchesSample) return false;
    }

    return true;
  });

  const dir = filters.sortDirection === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    switch (filters.sortField) {
      case 'priority':
        return (a.metrics.priorityScore - b.metrics.priorityScore) * dir;
      case 'zPrime':
        return (a.metrics.zPrime - b.metrics.zPrime) * dir;
      case 'maxCvPct':
        return (a.metrics.maxCvPct - b.metrics.maxCvPct) * dir;
      case 'plateBarcode':
        return a.run.plateBarcode.localeCompare(b.run.plateBarcode) * dir;
      case 'completedAt':
      default:
        return (
          (new Date(a.run.completedAt).getTime() -
            new Date(b.run.completedAt).getTime()) *
          dir
        );
    }
  });
}

export function selectProcessedRuns(
  runs: AssayRun[],
  filters: RunFilterState
): RunWithMetrics[] {
  return filterAndSortRuns(enrichRunsWithMetrics(runs), filters);
}

export function groupProcessedRuns(
  items: RunWithMetrics[],
  groupBy: RunFilterState['groupBy']
): Array<{ key: string; label: string; items: RunWithMetrics[] }> {
  if (groupBy === 'none') {
    return [{ key: 'all', label: 'All Assay Runs', items }];
  }

  const groups = new Map<string, RunWithMetrics[]>();

  for (const item of items) {
    let key = 'Other';
    if (groupBy === 'method') {
      key = item.run.method;
    } else if (groupBy === 'status') {
      key =
        item.run.status === 'pending_review'
          ? 'Pending Review'
          : item.run.status === 'approved'
            ? 'Approved & Released'
            : 'Flagged for Rerun';
    } else if (groupBy === 'severity') {
      key =
        item.metrics.westgardSeverity === 'reject'
          ? 'QC Rejection (Westgard / Threshold)'
          : item.metrics.westgardSeverity === 'warning'
            ? 'QC Warning'
            : 'QC Passing';
    }

    const bucket = groups.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      groups.set(key, [item]);
    }
  }

  return Array.from(groups.entries()).map(([label, groupItems]) => ({
    key: label,
    label,
    items: groupItems,
  }));
}
