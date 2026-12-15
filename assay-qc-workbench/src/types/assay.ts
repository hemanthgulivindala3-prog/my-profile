export type AssayMethod = 'ELISA' | 'qPCR' | 'LC-MS/MS' | 'Cell Viability';

export type RunStatus = 'pending_review' | 'approved' | 'rerun_flagged';

export type WestgardSeverity = 'pass' | 'warning' | 'reject';

export type WellRole = 'unknown' | 'pos_ctrl' | 'neg_ctrl' | 'blank' | 'calibrator';

export type RerunReason =
  | 'Control Out of Range'
  | 'Edge Effect'
  | 'Pipetting Drift'
  | 'Calibration Curve Failure'
  | 'Contamination Suspected';

export interface PlateWell {
  id: string; // e.g., "A1"
  row: string; // "A".."H"
  col: number; // 1..12
  role: WellRole;
  sampleId: string;
  rawSignal: number;
  replicateCvPct: number;
  zScore: number;
  excluded: boolean;
  exclusionNote?: string;
}

export interface ControlPoint {
  runLabel: string;
  runId: string;
  zScore: number;
  qcLevel: 'High' | 'Low';
  ruleViolation?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
}

export interface AssayRun {
  id: string;
  plateBarcode: string;
  assayName: string;
  studyCode: string;
  method: AssayMethod;
  instrument: string;
  operator: string;
  completedAt: string; // ISO timestamp
  status: RunStatus;
  targetR2: number;
  measuredR2: number;
  signalUnit: string;
  wells: PlateWell[];
  leveyJennings: ControlPoint[];
  auditLog: AuditEntry[];
  scientistNotes?: string;
  rerunReason?: RerunReason;
}

export interface WestgardViolation {
  rule: '1-3s' | '2-2s' | 'R-4s' | '1-2s' | 'Z-Prime' | 'Std-Curve' | 'High-CV';
  severity: Exclude<WestgardSeverity, 'pass'>;
  description: string;
}

export interface ComputedRunMetrics {
  zPrime: number;
  meanCvPct: number;
  maxCvPct: number;
  sbRatio: number;
  activeWellCount: number;
  excludedWellCount: number;
  westgardViolations: WestgardViolation[];
  westgardSeverity: WestgardSeverity;
  priorityScore: number;
}

export type SortField = 'completedAt' | 'priority' | 'zPrime' | 'maxCvPct' | 'plateBarcode';
export type SortDirection = 'asc' | 'desc';
export type GroupByOption = 'none' | 'method' | 'status' | 'severity';

export interface RunFilterState {
  search: string;
  status: RunStatus | 'all';
  method: AssayMethod | 'all';
  severity: WestgardSeverity | 'all';
  sortField: SortField;
  sortDirection: SortDirection;
  groupBy: GroupByOption;
}

export type NetworkSimMode = 'healthy' | 'slow' | 'error';
