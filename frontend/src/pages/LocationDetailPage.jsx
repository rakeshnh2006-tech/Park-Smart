import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  MapPin,
  RefreshCw,
  Zap,
  Accessibility,
  X,
} from 'lucide-react';
import { getLocationById } from '../services/locationService';
import { createBooking } from '../services/bookingService';
import { getSocket } from '../services/socketService';
import { useAuth } from '../context/AuthContext';
import {
  STATUS_STYLES,
  SlotStatusBadge,
  TYPE_LABELS,
} from '../components/SlotBadge';
import ParkingMap from '../components/ParkingMap';

const toLocalInputValue = (date) => {
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

function LocationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [location, setLocation] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Reservation panel state
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [startTime, setStartTime] = useState(() => toLocalInputValue(new Date()));
  const [endTime, setEndTime] = useState(() =>
    toLocalInputValue(new Date(Date.now() + 2 * 60 * 60 * 1000))
  );
  const [bookingError, setBookingError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadLocation = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getLocationById(id, {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(typeFilter ? { type: typeFilter } : {}),
      });
      setLocation(data);
    } catch (err) {
      setError(err?.message || 'Unable to load parking location.');
    } finally {
      setLoading(false);
    }
  }, [id, statusFilter, typeFilter]);

  useEffect(() => {
    loadLocation();
  }, [loadLocation]);

  useEffect(() => {
    const socket = getSocket();
    const refreshQuietly = () => {
      getLocationById(id, {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(typeFilter ? { type: typeFilter } : {}),
      })
        .then((data) => setLocation(data))
        .catch(() => {});
    };

    if (!socket) {
      const poll = setInterval(refreshQuietly, 6000);
      return () => clearInterval(poll);
    }

    socket.emit('join:location', id);
    socket.on('location:slot_updated', refreshQuietly);
    return () => {
      socket.emit('leave:location', id);
      socket.off('location:slot_updated', refreshQuietly);
    };
  }, [id, statusFilter, typeFilter]);

  const slotsByFloor = useMemo(() => {
    const groups = {};
    for (const slot of location?.slots || []) {
      if (!groups[slot.floor]) groups[slot.floor] = [];
      groups[slot.floor].push(slot);
    }
    return Object.entries(groups);
  }, [location]);

  const estimate = useMemo(() => {
    if (!location || !startTime || !endTime) return null;
    const ms = new Date(endTime).getTime() - new Date(startTime).getTime();
    if (Number.isNaN(ms) || ms <= 0) return null;
    const hours = Math.max(1, Math.ceil(ms / (1000 * 60 * 60)));
    return {
      hours,
      total: hours * Number(location.hourlyRate),
    };
  }, [location, startTime, endTime]);

  const openReservation = (slot) => {
    if (slot.status !== 'available') return;
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: `/locations/${id}` } } });
      return;
    }
    setBookingError('');
    setSelectedSlot(slot);
    const now = new Date();
    setStartTime(toLocalInputValue(now));
    setEndTime(toLocalInputValue(new Date(now.getTime() + 2 * 60 * 60 * 1000)));
  };

  const handleReserve = async (event) => {
    event.preventDefault();
    if (!selectedSlot) return;
    setBookingError('');
    setSubmitting(true);

    try {
      const booking = await createBooking({
        slotId: selectedSlot.id,
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
      });
      navigate(`/bookings/${booking.id}`);
    } catch (err) {
      setBookingError(err?.message || 'Unable to create booking.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !location) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading slot availability...
      </div>
    );
  }

  if (error && !location) {
    return (
      <div className="space-y-4">
        <Link
          to="/locations"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Locations
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
          {error}
        </div>
      </div>
    );
  }

  const summary = location.slotSummary || {
    total: 0,
    available: 0,
    occupied: 0,
    reserved: 0,
    maintenance: 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/locations"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Locations
        </Link>

        <button
          type="button"
          onClick={loadLocation}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Slots
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {location.name}
            </h1>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="h-4 w-4 text-slate-400" />
              {location.address}, {location.city}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
              <Clock className="h-4 w-4 text-slate-400" />
              {location.operatingHours}
            </p>
            {location.description && (
              <p className="mt-3 max-w-2xl text-sm text-slate-600">
                {location.description}
              </p>
            )}
          </div>

          <div className="rounded-xl bg-brand-50 px-4 py-3 text-right">
            <p className="text-xs font-medium uppercase tracking-wide text-brand-600">
              Hourly Rate
            </p>
            <p className="mt-0.5 text-2xl font-bold text-brand-700">
              ₹{Number(location.hourlyRate).toFixed(0)}
              <span className="text-sm font-normal">/hr</span>
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'Total', value: summary.total, tone: 'text-slate-900' },
            { label: 'Available', value: summary.available, tone: 'text-emerald-700' },
            { label: 'Occupied', value: summary.occupied, tone: 'text-rose-700' },
            { label: 'Reserved', value: summary.reserved, tone: 'text-amber-700' },
            { label: 'Maintenance', value: summary.maintenance, tone: 'text-slate-600' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg bg-slate-50 p-3 text-center">
              <p className="text-xs font-medium text-slate-500">{stat.label}</p>
              <p className={`mt-1 text-xl font-bold ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {typeof location.latitude === 'number' && typeof location.longitude === 'number' && (
          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Live Location Map
              </p>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${location.latitude},${location.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-brand-600 hover:text-brand-700"
              >
                Get Directions &rarr;
              </a>
            </div>
            <ParkingMap
              locations={[location]}
              selectedId={location.id}
              heightClass="h-56"
              singleLocationZoom={15}
            />
          </div>
        )}
      </section>

      {selectedSlot && (
        <section className="rounded-xl border-2 border-brand-500 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Reserve Slot {selectedSlot.slotNumber}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {selectedSlot.floor} &middot; {TYPE_LABELS[selectedSlot.slotType] || selectedSlot.slotType} &middot; ₹{Number(location.hourlyRate).toFixed(0)}/hr
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedSlot(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close reservation form"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {bookingError && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {bookingError}
            </div>
          )}

          <form onSubmit={handleReserve} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Vehicle Number
              </label>
              <input
                type="text"
                required
                placeholder="KA01AB1234"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-brand-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Start Time
              </label>
              <input
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                End Time
              </label>
              <input
                type="datetime-local"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden"
              />
            </div>

            <div className="flex flex-col justify-end gap-2">
              {estimate && (
                <p className="text-xs text-slate-600">
                  Est. total:{' '}
                  <strong className="text-slate-900">
                    ₹{estimate.total.toFixed(0)}
                  </strong>{' '}
                  ({estimate.hours} hr billed)
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-60"
              >
                {submitting ? 'Reserving...' : 'Continue to Payment'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-hidden"
          >
            <option value="">All statuses</option>
            <option value="available">Available</option>
            <option value="occupied">Occupied</option>
            <option value="reserved">Reserved</option>
            <option value="maintenance">Maintenance</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-hidden"
          >
            <option value="">All bay types</option>
            <option value="standard">Standard</option>
            <option value="ev">EV Charging</option>
            <option value="disabled">Accessible</option>
            <option value="compact">Compact</option>
          </select>
        </div>

        <p className="text-xs text-slate-500">
          {isAuthenticated
            ? 'Click any available slot to reserve it.'
            : 'Sign in and click any available slot to reserve it.'}
        </p>
      </section>

      {slotsByFloor.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No slots match the selected filters.
        </div>
      ) : (
        <div className="space-y-6">
          {slotsByFloor.map(([floorName, floorSlots]) => (
            <section
              key={floorName}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  {floorName}
                </h2>
                <span className="text-xs text-slate-500">
                  {floorSlots.length} slot{floorSlots.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {floorSlots.map((slot) => {
                  const style = STATUS_STYLES[slot.status] || STATUS_STYLES.maintenance;
                  const isSelectable = slot.status === 'available';
                  const isSelected = selectedSlot?.id === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={!isSelectable}
                      onClick={() => openReservation(slot)}
                      className={`rounded-xl border p-3.5 text-left transition ${style.tile} ${
                        isSelectable
                          ? 'cursor-pointer hover:ring-2 hover:ring-emerald-400'
                          : 'cursor-default opacity-90'
                      } ${isSelected ? 'ring-2 ring-brand-500' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold">
                          {slot.slotNumber}
                        </span>
                        {slot.slotType === 'ev' && (
                          <Zap className="h-4 w-4 text-emerald-700" title="EV Charging" />
                        )}
                        {slot.slotType === 'disabled' && (
                          <Accessibility
                            className="h-4 w-4 text-brand-700"
                            title="Accessible"
                          />
                        )}
                      </div>

                      <p className="mt-1 text-xs opacity-80">
                        {TYPE_LABELS[slot.slotType] || slot.slotType}
                      </p>

                      <div className="mt-2.5">
                        <SlotStatusBadge status={slot.status} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export default LocationDetailPage;
