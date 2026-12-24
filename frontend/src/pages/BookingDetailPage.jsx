import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  Car,
  CheckCircle2,
  Copy,
  CreditCard,
  MapPin,
  QrCode,
} from 'lucide-react';
import {
  cancelBooking,
  createPaymentOrder,
  getBookingById,
  sandboxPay,
} from '../services/bookingService';
import { BookingStatusBadge } from '../components/BookingStatusBadge';

const formatDateTime = (value) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

function BookingDetailPage() {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState('');

  const loadBooking = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getBookingById(id);
      setBooking(data);
    } catch (err) {
      setError(err?.message || 'Unable to load booking.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  const handleTestPayment = async () => {
    setPaying(true);
    setError('');
    setMessage('');
    try {
      const orderData = await createPaymentOrder(booking.id);

      if (orderData.order.provider === 'sandbox_test') {
        const result = await sandboxPay(orderData.order.id, 'paid');
        setBooking(result.booking);
        setMessage('Test payment confirmed! Your QR parking pass is ready below.');
      } else {
        setMessage(
          `Razorpay test order created (${orderData.order.id}). Complete checkout with Razorpay key ${orderData.order.keyId}.`
        );
      }
    } catch (err) {
      setError(err?.message || 'Payment processing failed.');
    } finally {
      setPaying(false);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Cancel this booking and release the slot?')) return;
    setCancelling(true);
    setError('');
    setMessage('');
    try {
      const updated = await cancelBooking(booking.id);
      setBooking(updated);
      setMessage('Booking cancelled and slot released.');
    } catch (err) {
      setError(err?.message || 'Unable to cancel booking.');
    } finally {
      setCancelling(false);
    }
  };

  const handleCopy = async (label, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (loading && !booking) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading booking details...
      </div>
    );
  }

  if (error && !booking) {
    return (
      <div className="space-y-4">
        <Link
          to="/bookings"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Bookings
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          {error}
        </div>
      </div>
    );
  }

  const latestPayment = booking.payments?.[booking.payments.length - 1];
  const canCancel = ['pending_payment', 'confirmed'].includes(booking.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/bookings"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Bookings
        </Link>

        {canCancel && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={cancelling}
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-sm font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
          >
            {cancelling ? 'Cancelling...' : 'Cancel Booking'}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {message}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Booking Reference
              </p>
              <h1 className="mt-0.5 font-mono text-2xl font-bold text-slate-900">
                {booking.bookingCode}
              </h1>
            </div>
            <BookingStatusBadge status={booking.status} />
          </div>

          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg bg-slate-50 p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <MapPin className="h-3.5 w-3.5" />
                Location &amp; Slot
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {booking.location?.name}
              </dd>
              <dd className="mt-0.5 text-xs text-slate-600">
                Slot {booking.slot?.slotNumber} ({booking.slot?.floor}) &middot;{' '}
                {booking.location?.city}
              </dd>
            </div>

            <div className="rounded-lg bg-slate-50 p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Car className="h-3.5 w-3.5" />
                Vehicle
              </dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-slate-900">
                {booking.vehicleNumber}
              </dd>
            </div>

            <div className="rounded-lg bg-slate-50 p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <CalendarClock className="h-3.5 w-3.5" />
                Parking Window
              </dt>
              <dd className="mt-1 text-xs font-medium text-slate-900">
                From: {formatDateTime(booking.startTime)}
              </dd>
              <dd className="mt-0.5 text-xs font-medium text-slate-900">
                Until: {formatDateTime(booking.endTime)}
              </dd>
            </div>

            <div className="rounded-lg bg-slate-50 p-3.5">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <CreditCard className="h-3.5 w-3.5" />
                Payment Summary
              </dt>
              <dd className="mt-1 text-lg font-bold text-slate-900">
                ₹{Number(booking.totalAmount).toFixed(2)}
              </dd>
              <dd className="mt-0.5 text-xs text-slate-600">
                {latestPayment
                  ? `${latestPayment.status.toUpperCase()} (${latestPayment.provider})`
                  : 'Unpaid'}
              </dd>
            </div>
          </dl>

          {booking.status === 'pending_payment' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
              <p className="text-sm font-semibold text-amber-900">
                Complete Test Payment to Confirm Booking
              </p>
              <p className="mt-1 text-xs text-amber-800">
                Test mode only — no real money is charged. Once paid, your unique QR
                verification pass is generated immediately.
              </p>
              <button
                type="button"
                onClick={handleTestPayment}
                disabled={paying}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-60"
              >
                <CreditCard className="h-4 w-4" />
                {paying
                  ? 'Processing test payment...'
                  : `Pay ₹${Number(booking.totalAmount).toFixed(0)} (Test Mode)`}
              </button>
            </div>
          )}
        </section>

        <section className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          {booking.qrCodeDataUrl ? (
            <>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <QrCode className="h-4 w-4 text-brand-600" />
                QR Booking Pass
              </div>
              <img
                src={booking.qrCodeDataUrl}
                alt={`QR code for booking ${booking.bookingCode}`}
                className="mt-4 h-52 w-52 rounded-lg border border-slate-200 bg-white p-2"
              />
              <p className="mt-3 text-xs text-slate-500">
                Present this QR code or booking code to an admin at entry/exit.
              </p>

              <div className="mt-4 flex w-full flex-col gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('code', booking.bookingCode)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied === 'code'
                    ? 'Copied booking code!'
                    : `Copy code: ${booking.bookingCode}`}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('token', booking.qrToken)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied === 'token' ? 'Copied QR token!' : 'Copy QR token'}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2 py-8">
              <QrCode className="mx-auto h-12 w-12 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">
                QR Pass Unavailable
              </p>
              <p className="text-xs text-slate-500">
                {booking.status === 'pending_payment'
                  ? 'Complete test payment to unlock your QR entry pass.'
                  : 'QR pass is inactive for cancelled bookings.'}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default BookingDetailPage;
