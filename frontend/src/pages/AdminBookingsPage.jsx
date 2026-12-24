import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QrCode, LogIn, LogOut, Search } from 'lucide-react';
import { getAllBookings, verifyQrCode } from '../services/bookingService';
import { BookingStatusBadge } from '../components/BookingStatusBadge';

const formatDateTime = (value) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: 'short',
    timeStyle: 'short',
  });

function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // QR Verification Console
  const [qrInput, setQrInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAllBookings(
        statusFilter ? { status: statusFilter } : {}
      );
      setBookings(data);
    } catch (err) {
      setError(err?.message || 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleVerify = async (action) => {
    if (!qrInput.trim()) {
      setVerifyError('Enter a booking code (e.g. PS-A1B2C3) or QR token.');
      return;
    }

    setVerifying(true);
    setVerifyError('');
    try {
      const result = await verifyQrCode({ code: qrInput.trim(), action });
      setVerifyResult(result);
      if (action !== 'inspect') {
        await loadBookings();
      }
    } catch (err) {
      setVerifyResult(null);
      setVerifyError(err?.message || 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin — Bookings &amp; QR Verification
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect driver booking passes and perform entry check-in or exit check-out.
          </p>
        </div>

        <Link
          to="/admin/locations"
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Manage Locations
        </Link>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <QrCode className="h-5 w-5 text-brand-600" />
          QR Pass Verification Console
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Paste a raw QR JSON payload, QR token, or booking code to verify and update slot status.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="e.g. PS-A1B2C3 or qrt_..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 font-mono text-sm focus:border-brand-500 focus:outline-hidden"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={verifying}
              onClick={() => handleVerify('inspect')}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Inspect
            </button>
            <button
              type="button"
              disabled={verifying}
              onClick={() => handleVerify('check_in')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              Check In
            </button>
            <button
              type="button"
              disabled={verifying}
              onClick={() => handleVerify('check_out')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              Check Out
            </button>
          </div>
        </div>

        {verifyError && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {verifyError}
          </div>
        )}

        {verifyResult?.booking && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-base font-bold text-slate-900">
                  {verifyResult.booking.bookingCode}
                </span>
                <BookingStatusBadge status={verifyResult.booking.status} />
              </div>
              <span className="text-xs font-medium text-slate-500">
                Action: {verifyResult.action.replace('_', ' ')}
              </span>
            </div>

            <div className="mt-3 grid gap-2 text-xs text-slate-700 sm:grid-cols-4">
              <div>
                <span className="text-slate-500">Driver:</span>{' '}
                {verifyResult.booking.user?.name}
              </div>
              <div>
                <span className="text-slate-500">Vehicle:</span>{' '}
                <span className="font-mono font-semibold">
                  {verifyResult.booking.vehicleNumber}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Location:</span>{' '}
                {verifyResult.booking.location?.name}
              </div>
              <div>
                <span className="text-slate-500">Slot:</span>{' '}
                <span className="font-mono font-semibold">
                  {verifyResult.booking.slot?.slotNumber}
                </span>{' '}
                ({verifyResult.booking.slot?.status})
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            All Bookings ({bookings.length})
          </h2>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All statuses</option>
            <option value="pending_payment">Pending Payment</option>
            <option value="confirmed">Confirmed</option>
            <option value="checked_in">Checked In</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading bookings...
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No bookings found.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Driver</th>
                  <th className="px-4 py-3 font-medium">Location / Slot</th>
                  <th className="px-4 py-3 font-medium">Vehicle</th>
                  <th className="px-4 py-3 font-medium">Window</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Quick Fill</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      <Link
                        to={`/bookings/${b.id}`}
                        className="hover:text-brand-600"
                      >
                        {b.bookingCode}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {b.user?.name}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {b.location?.name} ·{' '}
                      <span className="font-mono">{b.slot?.slotNumber}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {b.vehicleNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {formatDateTime(b.startTime)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      ₹{Number(b.totalAmount).toFixed(0)}
                    </td>
                    <td className="px-4 py-3">
                      <BookingStatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setQrInput(b.bookingCode)}
                        className="font-medium text-brand-600 hover:text-brand-700"
                      >
                        Load in QR
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default AdminBookingsPage;
