import type {
  AssayMethod,
  AssayRun,
  ControlPoint,
  PlateWell,
  WellRole,
} from '../types/assay';

const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;

function mulberry32(seed: number) {
  let a = seed;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface PlateGenerationConfig {
  seed: number;
  studyPrefix: string;
  basePosSignal: number;
  baseNegSignal: number;
  posJitter: number;
  negJitter: number;
  baseCv: number;
  edgeEffect?: boolean;
  outlierWell?: { id: string; signal: number; cv: number; zScore: number };
  pipettingDriftCol?: number;
}

function generate96WellPlate(cfg: PlateGenerationConfig): PlateWell[] {
  const rand = mulberry32(cfg.seed);
  const wells: PlateWell[] = [];
  let unknownCounter = 1;
  let calCounter = 1;

  for (let rIdx = 0; rIdx < ROWS.length; rIdx++) {
    const row = ROWS[rIdx];
    const isEdgeRow = rIdx === 0 || rIdx === ROWS.length - 1;

    for (let col = 1; col <= 12; col++) {
      const id = `${row}${col}`;
      let role: WellRole = 'unknown';
      let sampleId = '';

      // Realistic bioanalytical 96-well layout:
      // Col 1: Blanks (A1-D1) & Neg Controls (E1-H1)
      // Col 2: Positive Controls (A2-D2) & Calibrators (E2-H2)
      // Col 3: Calibrators (A3-H3)
      // Col 4-12: Unknown study samples
      if (col === 1 && rIdx < 4) {
        role = 'blank';
        sampleId = `BLK-${rIdx + 1}`;
      } else if (col === 1 && rIdx >= 4) {
        role = 'neg_ctrl';
        sampleId = `NC-0${rIdx - 3}`;
      } else if (col === 2 && rIdx < 4) {
        role = 'pos_ctrl';
        sampleId = `PC-0${rIdx + 1}`;
      } else if (col === 2 || col === 3) {
        role = 'calibrator';
        sampleId = `CAL-S${calCounter++}`;
      } else {
        role = 'unknown';
        sampleId = `${cfg.studyPrefix}-${String(unknownCounter++).padStart(3, '0')}`;
      }

      const noise = (rand() - 0.5) * 2;
      let rawSignal = 0;
      let replicateCvPct = cfg.baseCv + rand() * 3.5;
      let zScore = (rand() - 0.5) * 1.4;

      if (role === 'blank') {
        rawSignal = Math.max(0.01, cfg.baseNegSignal * 0.45 + noise * cfg.negJitter * 0.4);
        replicateCvPct = 1.8 + rand() * 2.1;
      } else if (role === 'neg_ctrl') {
        rawSignal = Math.max(0.02, cfg.baseNegSignal + noise * cfg.negJitter);
      } else if (role === 'pos_ctrl') {
        rawSignal = Math.max(0.1, cfg.basePosSignal + noise * cfg.posJitter);
      } else if (role === 'calibrator') {
        const step = 1 - (calCounter % 6) * 0.14;
        rawSignal = Math.max(
          cfg.baseNegSignal * 1.2,
          cfg.basePosSignal * step + noise * cfg.posJitter * 0.5
        );
      } else {
        const ratio = 0.22 + rand() * 0.72;
        rawSignal =
          cfg.baseNegSignal +
          (cfg.basePosSignal - cfg.baseNegSignal) * ratio +
          noise * cfg.posJitter * 0.4;
      }

      if (cfg.edgeEffect && (isEdgeRow || col === 12)) {
        rawSignal *= 1.18 + rand() * 0.12;
        replicateCvPct += 8.5 + rand() * 6.5;
        zScore = 1.8 + rand() * 1.4;
      }

      if (cfg.pipettingDriftCol && col >= cfg.pipettingDriftCol) {
        const driftFactor = 1 - (col - cfg.pipettingDriftCol + 1) * 0.11;
        rawSignal *= driftFactor;
        replicateCvPct += 5.2 + rand() * 4.8;
        zScore = -1.7 - rand() * 1.2;
      }

      if (cfg.outlierWell && cfg.outlierWell.id === id) {
        rawSignal = cfg.outlierWell.signal;
        replicateCvPct = cfg.outlierWell.cv;
        zScore = cfg.outlierWell.zScore;
      }

      wells.push({
        id,
        row,
        col,
        role,
        sampleId,
        rawSignal: Number(rawSignal.toFixed(3)),
        replicateCvPct: Number(replicateCvPct.toFixed(1)),
        zScore: Number(zScore.toFixed(2)),
        excluded: false,
      });
    }
  }

  return wells;
}

function makeLeveySeries(
  runId: string,
  scores: number[],
  qcLevel: 'High' | 'Low' = 'High'
): ControlPoint[] {
  return scores.map((zScore, index) => ({
    runId: `${runId}-pt-${index + 1}`,
    runLabel: `R-${scores.length - index}`,
    zScore: Number(zScore.toFixed(2)),
    qcLevel,
  }));
}

export const INITIAL_ASSAY_RUNS: AssayRun[] = [
  {
    id: 'run-2026-0418',
    plateBarcode: 'PLT-2026-0418',
    assayName: 'IL-6 Cytokine Sandwich ELISA (Serum)',
    studyCode: 'ONC-402',
    method: 'ELISA',
    instrument: 'BioTek Synergy H1 #2',
    operator: 'Dr. Maya Patel',
    completedAt: '2026-12-11T17:42:00Z',
    status: 'pending_review',
    targetR2: 0.99,
    measuredR2: 0.9942,
    signalUnit: 'OD450',
    wells: generate96WellPlate({
      seed: 418,
      studyPrefix: 'ONC402',
      basePosSignal: 2.84,
      baseNegSignal: 0.11,
      posJitter: 0.08,
      negJitter: 0.015,
      baseCv: 3.1,
      // Single outlier positive control well A2 dragging Z' down; excluding A2 rescues Z'!
      outlierWell: {
        id: 'A2',
        signal: 1.05,
        cv: 26.4,
        zScore: -3.25,
      },
    }),
    leveyJennings: makeLeveySeries('run-2026-0418', [
      0.35, -0.42, 0.18, 0.81, -0.25, 0.64, -0.19, 1.15, 0.44, -2.35,
    ]),
    auditLog: [
      {
        id: 'aud-418-1',
        timestamp: '2026-12-11T17:42:00Z',
        actor: 'BioTek Synergy H1 #2',
        action: 'Plate acquisition completed & uploaded to LIMS queue',
      },
      {
        id: 'aud-418-2',
        timestamp: '2026-12-11T17:42:12Z',
        actor: 'AssayQC Rule Engine',
        action: 'Auto-flagged: Well A2 Positive Control outlier + Westgard 1-2s warning',
      },
    ],
    scientistNotes:
      'Well A2 shows suspected aspiration bubble during substrate dispense; inspect replicate CV before batch release.',
  },
  {
    id: 'run-2026-0417',
    plateBarcode: 'PLT-2026-0417',
    assayName: 'GLP-1 Agonist PK LC-MS/MS Bioanalysis',
    studyCode: 'MET-119',
    method: 'LC-MS/MS',
    instrument: 'Sciex Triple Quad 6500+',
    operator: 'Jordan Kim',
    completedAt: '2026-12-11T16:15:00Z',
    status: 'pending_review',
    targetR2: 0.992,
    measuredR2: 0.9961,
    signalUnit: 'Peak Ratio',
    wells: generate96WellPlate({
      seed: 417,
      studyPrefix: 'MET119',
      basePosSignal: 18.4,
      baseNegSignal: 0.24,
      posJitter: 0.55,
      negJitter: 0.04,
      baseCv: 4.2,
    }),
    // Classic Westgard 2-2s systematic positive bias across last two runs
    leveyJennings: makeLeveySeries('run-2026-0417', [
      0.2, 0.55, 0.92, 1.1, 1.38, 1.62, 1.85, 1.94, 2.24, 2.48,
    ]),
    auditLog: [
      {
        id: 'aud-417-1',
        timestamp: '2026-12-11T16:15:00Z',
        actor: 'Sciex Triple Quad 6500+',
        action: 'Batch integration completed (96/96 injections)',
      },
      {
        id: 'aud-417-2',
        timestamp: '2026-12-11T16:15:08Z',
        actor: 'AssayQC Rule Engine',
        action: 'Westgard 2-2s REJECT triggered on High QC series (+2.24 SD, +2.48 SD)',
      },
    ],
  },
  {
    id: 'run-2026-0416',
    plateBarcode: 'PLT-2026-0416',
    assayName: 'BRCA1/2 Expression TaqMan qPCR',
    studyCode: 'GEN-805',
    method: 'qPCR',
    instrument: 'QuantStudio 7 Pro',
    operator: 'Elena Rostova',
    completedAt: '2026-12-11T14:50:00Z',
    status: 'pending_review',
    targetR2: 0.995,
    measuredR2: 0.9784,
    signalUnit: 'Norm RFU',
    wells: generate96WellPlate({
      seed: 416,
      studyPrefix: 'GEN805',
      basePosSignal: 14200,
      baseNegSignal: 340,
      posJitter: 820,
      negJitter: 65,
      baseCv: 5.5,
      edgeEffect: true,
    }),
    leveyJennings: makeLeveySeries('run-2026-0416', [
      -0.31, 0.12, -0.45, 0.28, 0.55, -0.14, 0.72, -0.88, 1.45, -3.38,
    ]),
    auditLog: [
      {
        id: 'aud-416-1',
        timestamp: '2026-12-11T14:50:00Z',
        actor: 'QuantStudio 7 Pro',
        action: 'Thermal cycling complete (40 cycles)',
      },
      {
        id: 'aud-416-2',
        timestamp: '2026-12-11T14:50:05Z',
        actor: 'AssayQC Rule Engine',
        action: 'Multiple rejections: Perimeter edge evaporation + Westgard 1-3s + R² < 0.995',
      },
    ],
  },
  {
    id: 'run-2026-0415',
    plateBarcode: 'PLT-2026-0415',
    assayName: 'HER2 ADC CellTiter-Glo Viability',
    studyCode: 'ONC-402',
    method: 'Cell Viability',
    instrument: 'EnVision XCite #1',
    operator: 'Dr. Maya Patel',
    completedAt: '2026-12-11T13:20:00Z',
    status: 'approved',
    targetR2: 0.985,
    measuredR2: 0.9956,
    signalUnit: 'RLU (x10^4)',
    wells: generate96WellPlate({
      seed: 415,
      studyPrefix: 'ONC402',
      basePosSignal: 94.5,
      baseNegSignal: 3.2,
      posJitter: 1.9,
      negJitter: 0.25,
      baseCv: 2.8,
    }),
    leveyJennings: makeLeveySeries('run-2026-0415', [
      0.15, -0.22, 0.41, -0.1, 0.08, 0.33, -0.45, 0.29, -0.12, 0.19,
    ]),
    auditLog: [
      {
        id: 'aud-415-1',
        timestamp: '2026-12-11T13:20:00Z',
        actor: 'EnVision XCite #1',
        action: 'Luminescence read completed',
      },
      {
        id: 'aud-415-2',
        timestamp: '2026-12-11T13:45:00Z',
        actor: 'H. Mothukuri (QC Lead)',
        action: 'Approved & Released to LIMS',
        note: 'All controls within ±1 SD; Z-prime 0.92.',
      },
    ],
    scientistNotes: 'Clean dose-response separation across all 9 sample columns.',
  },
  {
    id: 'run-2026-0414',
    plateBarcode: 'PLT-2026-0414',
    assayName: 'Anti-Drug Antibody (ADA) Bridging ELISA',
    studyCode: 'IMM-210',
    method: 'ELISA',
    instrument: 'BioTek Synergy H1 #1',
    operator: 'Marcus Vance',
    completedAt: '2026-12-11T11:10:00Z',
    status: 'pending_review',
    targetR2: 0.985,
    measuredR2: 0.9912,
    signalUnit: 'OD450',
    wells: generate96WellPlate({
      seed: 414,
      studyPrefix: 'IMM210',
      basePosSignal: 2.35,
      baseNegSignal: 0.09,
      posJitter: 0.07,
      negJitter: 0.012,
      baseCv: 3.6,
      pipettingDriftCol: 10,
    }),
    leveyJennings: makeLeveySeries('run-2026-0414', [
      -0.4, -0.15, 0.22, 0.51, -0.33, 0.44, -0.18, 0.61, -0.27, 1.42,
    ]),
    auditLog: [
      {
        id: 'aud-414-1',
        timestamp: '2026-12-11T11:10:00Z',
        actor: 'BioTek Synergy H1 #1',
        action: 'Plate read completed',
      },
    ],
  },
  {
    id: 'run-2026-0413',
    plateBarcode: 'PLT-2026-0413',
    assayName: 'mRNA LNP Encapsulation Potency qPCR',
    studyCode: 'VAC-308',
    method: 'qPCR',
    instrument: 'QuantStudio 7 Pro',
    operator: 'Elena Rostova',
    completedAt: '2026-12-11T09:40:00Z',
    status: 'rerun_flagged',
    targetR2: 0.99,
    measuredR2: 0.9685,
    signalUnit: 'Norm RFU',
    wells: generate96WellPlate({
      seed: 413,
      studyPrefix: 'VAC308',
      basePosSignal: 12800,
      baseNegSignal: 890,
      posJitter: 980,
      negJitter: 140,
      baseCv: 6.2,
    }),
    leveyJennings: makeLeveySeries('run-2026-0413', [
      0.12, -0.3, 0.45, -1.82, 2.35, -0.6, 0.9, -1.9, 2.41, -2.05,
    ]),
    rerunReason: 'Calibration Curve Failure',
    scientistNotes:
      'Calibrator S4/S5 failed dilution linearity and R-4s range exceeded 4.4 SD. Schedule fresh master mix.',
    auditLog: [
      {
        id: 'aud-413-1',
        timestamp: '2026-12-11T09:40:00Z',
        actor: 'QuantStudio 7 Pro',
        action: 'Run uploaded',
      },
      {
        id: 'aud-413-2',
        timestamp: '2026-12-11T10:05:00Z',
        actor: 'H. Mothukuri (QC Lead)',
        action: 'Flagged for Rerun (Calibration Curve Failure)',
        note: 'R² 0.9685 below 0.990 spec; R-4s rule violation.',
      },
    ],
  },
  {
    id: 'run-2026-0412',
    plateBarcode: 'PLT-2026-0412',
    assayName: 'Tacrolimus Whole Blood LC-MS/MS',
    studyCode: 'IMM-210',
    method: 'LC-MS/MS',
    instrument: 'Sciex Triple Quad 6500+',
    operator: 'Jordan Kim',
    completedAt: '2026-12-10T22:18:00Z',
    status: 'approved',
    targetR2: 0.992,
    measuredR2: 0.9981,
    signalUnit: 'Peak Ratio',
    wells: generate96WellPlate({
      seed: 412,
      studyPrefix: 'IMM210',
      basePosSignal: 21.2,
      baseNegSignal: 0.18,
      posJitter: 0.42,
      negJitter: 0.03,
      baseCv: 2.9,
    }),
    leveyJennings: makeLeveySeries('run-2026-0412', [
      -0.25, 0.18, -0.11, 0.32, 0.05, -0.41, 0.27, 0.14, -0.09, 0.21,
    ]),
    auditLog: [
      {
        id: 'aud-412-1',
        timestamp: '2026-12-10T22:18:00Z',
        actor: 'Sciex Triple Quad 6500+',
        action: 'Batch integration completed',
      },
      {
        id: 'aud-412-2',
        timestamp: '2026-12-10T23:02:00Z',
        actor: 'H. Mothukuri (QC Lead)',
        action: 'Approved & Released to LIMS',
      },
    ],
  },
  {
    id: 'run-2026-0411',
    plateBarcode: 'PLT-2026-0411',
    assayName: 'T-Cell Exhaustion Caspase-3/7 Viability',
    studyCode: 'ONC-402',
    method: 'Cell Viability',
    instrument: 'EnVision XCite #2',
    operator: 'Marcus Vance',
    completedAt: '2026-12-10T19:05:00Z',
    status: 'pending_review',
    targetR2: 0.985,
    measuredR2: 0.9929,
    signalUnit: 'RLU (x10^4)',
    wells: generate96WellPlate({
      seed: 411,
      studyPrefix: 'ONC402',
      basePosSignal: 82.0,
      baseNegSignal: 2.9,
      posJitter: 2.1,
      negJitter: 0.3,
      baseCv: 4.1,
    }),
    leveyJennings: makeLeveySeries('run-2026-0411', [
      0.42, -0.19, 0.77, 0.25, -0.63, 0.11, -0.48, 0.54, 0.89, -0.22,
    ]),
    auditLog: [
      {
        id: 'aud-411-1',
        timestamp: '2026-12-10T19:05:00Z',
        actor: 'EnVision XCite #2',
        action: 'Plate read completed',
      },
    ],
  },
  {
    id: 'run-2026-0410',
    plateBarcode: 'PLT-2026-0410',
    assayName: 'TNF-alpha Multiplex ELISA Panel',
    studyCode: 'IMM-210',
    method: 'ELISA',
    instrument: 'BioTek Synergy H1 #2',
    operator: 'Dr. Maya Patel',
    completedAt: '2026-12-10T15:30:00Z',
    status: 'approved',
    targetR2: 0.99,
    measuredR2: 0.9968,
    signalUnit: 'OD450',
    wells: generate96WellPlate({
      seed: 410,
      studyPrefix: 'IMM210',
      basePosSignal: 3.05,
      baseNegSignal: 0.08,
      posJitter: 0.06,
      negJitter: 0.01,
      baseCv: 2.4,
    }),
    leveyJennings: makeLeveySeries('run-2026-0410', [
      -0.12, 0.09, -0.34, 0.28, 0.19, -0.05, 0.44, -0.21, 0.16, 0.07,
    ]),
    auditLog: [
      {
        id: 'aud-410-1',
        timestamp: '2026-12-10T15:30:00Z',
        actor: 'BioTek Synergy H1 #2',
        action: 'Plate read completed',
      },
      {
        id: 'aud-410-2',
        timestamp: '2026-12-10T16:10:00Z',
        actor: 'H. Mothukuri (QC Lead)',
        action: 'Approved & Released to LIMS',
      },
    ],
  },
  {
    id: 'run-2026-0409',
    plateBarcode: 'PLT-2026-0409',
    assayName: 'Oligonucleotide Metabolite LC-MS/MS',
    studyCode: 'MET-119',
    method: 'LC-MS/MS',
    instrument: 'Sciex Triple Quad 6500+',
    operator: 'Jordan Kim',
    completedAt: '2026-12-10T11:45:00Z',
    status: 'pending_review',
    targetR2: 0.992,
    measuredR2: 0.9894,
    signalUnit: 'Peak Ratio',
    wells: generate96WellPlate({
      seed: 409,
      studyPrefix: 'MET119',
      basePosSignal: 16.5,
      baseNegSignal: 0.35,
      posJitter: 0.68,
      negJitter: 0.06,
      baseCv: 5.1,
      outlierWell: {
        id: 'B1',
        signal: 6.4,
        cv: 19.2,
        zScore: 2.75,
      },
    }),
    leveyJennings: makeLeveySeries('run-2026-0409', [
      0.51, 0.14, -0.62, 0.33, 0.87, -0.21, 0.49, -0.58, 1.02, 2.09,
    ]),
    auditLog: [
      {
        id: 'aud-409-1',
        timestamp: '2026-12-10T11:45:00Z',
        actor: 'Sciex Triple Quad 6500+',
        action: 'Acquisition completed',
      },
      {
        id: 'aud-409-2',
        timestamp: '2026-12-10T11:45:10Z',
        actor: 'AssayQC Rule Engine',
        action: 'Warning: Blank well B1 carryover signal detected; R² marginally below 0.992',
      },
    ],
  },
];

export const ASSAY_METHODS: AssayMethod[] = [
  'ELISA',
  'qPCR',
  'LC-MS/MS',
  'Cell Viability',
];
