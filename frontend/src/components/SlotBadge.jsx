export const STATUS_STYLES = {
  available: {
    label: 'Available',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    tile: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
    dot: 'bg-emerald-500',
  },
  occupied: {
    label: 'Occupied',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
    tile: 'border-rose-200 bg-rose-50/70 text-rose-900',
    dot: 'bg-rose-500',
  },
  reserved: {
    label: 'Reserved',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    tile: 'border-amber-200 bg-amber-50/70 text-amber-900',
    dot: 'bg-amber-500',
  },
  maintenance: {
    label: 'Maintenance',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
    tile: 'border-slate-200 bg-slate-100 text-slate-700',
    dot: 'bg-slate-500',
  },
};

export const TYPE_LABELS = {
  standard: 'Standard',
  ev: 'EV',
  disabled: 'Accessible',
  compact: 'Compact',
};

export function SlotStatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.maintenance;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}
