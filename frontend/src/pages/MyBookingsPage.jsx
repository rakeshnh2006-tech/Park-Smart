import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, Car, MapPin } from 'lucide-react';
import { getMyBookings } from '../services/bookingService';
import { BookingStatusBadge } from '../components/BookingStatusBadge';

const formatDateTime = (value) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getMyBookings();
      setBookings(data);
    } catch (err) {
      setError(err?.message || 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            View reservations, complete test payments, and open your QR parking pass.
          </p>
        </div>

        <Link
          to="/locations"
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700"
        >
          Book a Slot
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading your bookings...
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-900">No bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Pick an available parking slot to create your first reservation.
          </p>
          <Link
            to="/locations"
            className="mt-4 inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Browse Locations
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <article
              key={booking.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-sm font-bold text-slate-900">
                    {booking.bookingCode}
                  </span>
                  <BookingStatusBadge status={booking.status} />
                </div>

                <p className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {booking.location?.name} — Slot{' '}
                  <span className="font-mono">{booking.slot?.slotNumber}</span> (
                  {booking.slot?.floor})
                </p>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <Car className="h-3.5 w-3.5" />
                    {booking.vehicleNumber}
                  </span>
                  <span className="flex items-center gap-1">
                    <CalendarClock className="h-3.5 w-3.5" />
                    {formatDateTime(booking.startTime)} →{' '}
                    {formatDateTime(booking.endTime)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-xs text-slate-500">Amount</p>
                  <p className="text-base font-bold text-slate-900">
                    ₹{Number(booking.totalAmount).toFixed(0)}
                  </p>
                </div>

                <Link
                  to={`/bookings/${booking.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {booking.status === 'pending_payment' ? 'Pay Now' : 'View Pass'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default MyBookingsPage;
