import type { MilestoneSource, ShipmentDataSource, ShipmentStatus } from '../lib/types';

const STATUS_META: Record<
  ShipmentStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  ON_TIME: {
    label: 'On time',
    bg: 'bg-[#ECFDF5]',
    text: 'text-[#065F46]',
    dot: 'bg-[#10B981]',
  },
  AT_RISK: {
    label: 'At risk',
    bg: 'bg-[#FFFBEB]',
    text: 'text-[#92400E]',
    dot: 'bg-[#F59E0B]',
  },
  DELAYED: {
    label: 'Delayed',
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#991B1B]',
    dot: 'bg-[#EF4444]',
  },
  DELIVERED: {
    label: 'Delivered',
    bg: 'bg-[#EFF6FF]',
    text: 'text-[#1E40AF]',
    dot: 'bg-[#3B82F6]',
  },
};

export function StatusChip({ status }: { status: ShipmentStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.bg} ${meta.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function StalledBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-slate-700 uppercase">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
      Stalled
    </span>
  );
}

export function SimulatedBadge({
  dataSource,
  fullLabel = false,
}: {
  dataSource: ShipmentDataSource;
  fullLabel?: boolean;
}) {
  if (dataSource === 'manual') return null;
  return (
    <span className="inline-flex items-center rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-[#4B5563] uppercase ring-1 ring-slate-200">
      {fullLabel ? 'SIMULATED DATA' : 'SIMULATED'}
    </span>
  );
}

const SOURCE_STYLE: Record<MilestoneSource, { label: string; classes: string }> = {
  manual: {
    label: 'Manual',
    classes: 'bg-indigo-50 text-[#3525CD] ring-1 ring-indigo-200/70',
  },
  simulated: {
    label: 'Simulated',
    classes: 'bg-[#F3F4F6] text-[#4B5563] ring-1 ring-slate-200',
  },
  parsed: {
    label: 'Parsed',
    classes: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200/70',
  },
};

export function SourceChip({ source }: { source: MilestoneSource }) {
  const meta = SOURCE_STYLE[source];
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${meta.classes}`}
    >
      {meta.label}
    </span>
  );
}
