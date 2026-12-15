import { Activity, AlertOctagon, CheckCircle2, Clock } from 'lucide-react';
import type { RunFilterState } from '../types/assay';

interface KpiSummaryStripProps {
  summary: {
    total: number;
    pending: number;
    approved: number;
    flagged: number;
    westgardAlerts: number;
    criticalRejects: number;
    releaseRatePct: number;
  };
  filters: RunFilterState;
  onQuickFilter: (patch: Partial<RunFilterState>) => void;
}

export function KpiSummaryStrip({
  summary,
  filters,
  onQuickFilter,
}: KpiSummaryStripProps) {
  const cards = [
    {
      id: 'pending',
      label: 'Pending Triage',
      value: summary.pending,
      sublabel: `of ${summary.total} plates in queue`,
      icon: Clock,
      active: filters.status === 'pending_review',
      accent: 'text-amber-700 bg-amber-50 border-amber-200',
      onClick: () =>
        onQuickFilter({
          status: filters.status === 'pending_review' ? 'all' : 'pending_review',
          severity: 'all',
        }),
    },
    {
      id: 'alerts',
      label: 'Westgard / QC Alerts',
      value: summary.westgardAlerts,
      sublabel: `${summary.criticalRejects} critical rejections`,
      icon: AlertOctagon,
      active: filters.severity === 'reject',
      accent: 'text-rose-700 bg-rose-50 border-rose-200',
      onClick: () =>
        onQuickFilter({
          severity: filters.severity === 'reject' ? 'all' : 'reject',
          status: 'all',
        }),
    },
    {
      id: 'released',
      label: 'Released Batches',
      value: `${summary.releaseRatePct}%`,
      sublabel: `${summary.approved} approved · ${summary.flagged} rerun`,
      icon: CheckCircle2,
      active: filters.status === 'approved',
      accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
      onClick: () =>
        onQuickFilter({
          status: filters.status === 'approved' ? 'all' : 'approved',
          severity: 'all',
        }),
    },
    {
      id: 'all',
      label: 'Active Plate Runs',
      value: summary.total,
      sublabel: '96-well bioanalytical assays',
      icon: Activity,
      active:
        filters.status === 'all' &&
        filters.severity === 'all' &&
        filters.method === 'all',
      accent: 'text-teal-700 bg-teal-50 border-teal-200',
      onClick: () =>
        onQuickFilter({
          status: 'all',
          severity: 'all',
          method: 'all',
        }),
    },
  ];

  return (
    <section aria-label="QC Queue Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <button
            key={card.id}
            type="button"
            onClick={card.onClick}
            aria-pressed={card.active}
            className={`group flex items-start justify-between rounded-xl border bg-white p-3.5 text-left shadow-xs transition hover:border-slate-300 hover:shadow-sm ${
              card.active
                ? 'border-teal-500 ring-2 ring-teal-500/20'
                : 'border-slate-200'
            }`}
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">{card.label}</p>
              <p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {card.sublabel}
              </p>
            </div>
            <span
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${card.accent}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        );
      })}
    </section>
  );
}
