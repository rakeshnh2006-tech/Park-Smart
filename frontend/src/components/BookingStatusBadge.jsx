export const BOOKING_STATUS_STYLES = {
  pending_payment: {
    label: 'Pending Payment',
    classes: 'bg-amber-50 text-amber-800 ring-amber-200',
  },
  confirmed: {
    label: 'Confirmed',
    classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  checked_in: {
    label: 'Checked In',
    classes: 'bg-blue-50 text-blue-700 ring-blue-200',
  },
  completed: {
    label: 'Completed',
    classes: 'bg-slate-100 text-slate-700 ring-slate-200',
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
};

export function BookingStatusBadge({ status }) {
  const style = BOOKING_STATUS_STYLES[status] || BOOKING_STATUS_STYLES.cancelled;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style.classes}`}
    >
      {style.label}
    </span>
  );
}
