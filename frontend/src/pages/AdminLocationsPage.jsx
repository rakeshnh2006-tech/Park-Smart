import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import {
  createLocation,
  createSlot,
  deleteLocation,
  deleteSlot,
  getLocationById,
  getLocations,
  updateSlot,
} from '../services/locationService';
import { SlotStatusBadge, TYPE_LABELS } from '../components/SlotBadge';

const EMPTY_LOCATION = {
  name: '',
  address: '',
  city: '',
  hourlyRate: '40',
  operatingHours: '24/7',
  description: '',
  initialSlots: '8',
  slotPrefix: 'S-',
  defaultFloor: 'Ground',
};

const EMPTY_SLOT = {
  slotNumber: '',
  floor: 'Ground',
  slotType: 'standard',
  status: 'available',
};

function AdminLocationsPage() {
  const [locations, setLocations] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [expandedDetail, setExpandedDetail] = useState(null);
  const [newLocation, setNewLocation] = useState(EMPTY_LOCATION);
  const [newSlot, setNewSlot] = useState(EMPTY_SLOT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const loadLocations = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getLocations();
      setLocations(data);
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to load locations.' });
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (id) => {
    try {
      const data = await getLocationById(id);
      setExpandedDetail(data);
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to load location slots.' });
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const handleToggleExpand = async (id) => {
    if (expandedId === id) {
      setExpandedId(null);
      setExpandedDetail(null);
      return;
    }
    setExpandedId(id);
    setExpandedDetail(null);
    await loadDetail(id);
  };

  const handleCreateLocation = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFeedback({ type: '', message: '' });
    try {
      await createLocation({
        ...newLocation,
        hourlyRate: Number(newLocation.hourlyRate || 0),
        initialSlots: Number.parseInt(newLocation.initialSlots || '0', 10),
      });
      setNewLocation(EMPTY_LOCATION);
      setFeedback({ type: 'success', message: 'Parking location created successfully.' });
      await loadLocations();
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to create location.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLocation = async (id, name) => {
    if (!window.confirm(`Delete "${name}" and all of its slots?`)) return;
    setFeedback({ type: '', message: '' });
    try {
      await deleteLocation(id);
      if (expandedId === id) {
        setExpandedId(null);
        setExpandedDetail(null);
      }
      setFeedback({ type: 'success', message: `Deleted "${name}".` });
      await loadLocations();
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to delete location.' });
    }
  };

  const handleAddSlot = async (event, locationId) => {
    event.preventDefault();
    setFeedback({ type: '', message: '' });
    try {
      await createSlot(locationId, newSlot);
      setNewSlot(EMPTY_SLOT);
      await Promise.all([loadDetail(locationId), loadLocations()]);
      setFeedback({ type: 'success', message: 'Slot added.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to add slot.' });
    }
  };

  const handleStatusChange = async (locationId, slotId, status) => {
    setFeedback({ type: '', message: '' });
    try {
      await updateSlot(slotId, { status });
      await Promise.all([loadDetail(locationId), loadLocations()]);
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to update slot status.' });
    }
  };

  const handleDeleteSlot = async (locationId, slotId) => {
    setFeedback({ type: '', message: '' });
    try {
      await deleteSlot(slotId);
      await Promise.all([loadDetail(locationId), loadLocations()]);
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to delete slot.' });
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Admin — Parking Operations
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Create parking locations, add bays, and manage live slot statuses.
        </p>
      </div>

      {feedback.message && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Add Parking Location
        </h2>

        <form onSubmit={handleCreateLocation} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Location name"
            value={newLocation.name}
            onChange={(e) => setNewLocation((p) => ({ ...p, name: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden"
          />
          <input
            type="text"
            required
            placeholder="Street address"
            value={newLocation.address}
            onChange={(e) => setNewLocation((p) => ({ ...p, address: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden"
          />
          <input
            type="text"
            required
            placeholder="City"
            value={newLocation.city}
            onChange={(e) => setNewLocation((p) => ({ ...p, city: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden"
          />
          <input
            type="number"
            min="0"
            step="1"
            placeholder="Hourly rate (₹)"
            value={newLocation.hourlyRate}
            onChange={(e) => setNewLocation((p) => ({ ...p, hourlyRate: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden"
          />
          <input
            type="text"
            placeholder="Operating hours (e.g. 24/7)"
            value={newLocation.operatingHours}
            onChange={(e) =>
              setNewLocation((p) => ({ ...p, operatingHours: e.target.value }))
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              max="200"
              placeholder="Starter slots"
              value={newLocation.initialSlots}
              onChange={(e) =>
                setNewLocation((p) => ({ ...p, initialSlots: e.target.value }))
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden"
            />
            <input
              type="text"
              placeholder="Prefix (S-)"
              value={newLocation.slotPrefix}
              onChange={(e) =>
                setNewLocation((p) => ({ ...p, slotPrefix: e.target.value }))
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden"
            />
          </div>
          <input
            type="text"
            placeholder="Short description (optional)"
            value={newLocation.description}
            onChange={(e) =>
              setNewLocation((p) => ({ ...p, description: e.target.value }))
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden sm:col-span-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {saving ? 'Creating...' : 'Create Location'}
          </button>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Existing Locations ({locations.length})
        </h2>

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading locations...
          </div>
        ) : (
          locations.map((loc) => {
            const isExpanded = expandedId === loc.id;
            return (
              <div
                key={loc.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {loc.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {loc.address}, {loc.city} &middot; ₹{loc.hourlyRate}/hr &middot;{' '}
                      {loc.slotSummary?.available ?? 0}/{loc.slotSummary?.total ?? 0} free
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleExpand(loc.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      {isExpanded ? (
                        <>
                          Hide Slots <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          Manage Slots <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteLocation(loc.id, loc.name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-200 bg-slate-50 p-5 space-y-4">
                    <form
                      onSubmit={(e) => handleAddSlot(e, loc.id)}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        required
                        placeholder="Slot # (e.g. G-09)"
                        value={newSlot.slotNumber}
                        onChange={(e) =>
                          setNewSlot((p) => ({ ...p, slotNumber: e.target.value }))
                        }
                        className="w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Floor"
                        value={newSlot.floor}
                        onChange={(e) =>
                          setNewSlot((p) => ({ ...p, floor: e.target.value }))
                        }
                        className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={newSlot.slotType}
                        onChange={(e) =>
                          setNewSlot((p) => ({ ...p, slotType: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="standard">Standard</option>
                        <option value="ev">EV</option>
                        <option value="disabled">Accessible</option>
                        <option value="compact">Compact</option>
                      </select>
                      <select
                        value={newSlot.status}
                        onChange={(e) =>
                          setNewSlot((p) => ({ ...p, status: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="available">Available</option>
                        <option value="occupied">Occupied</option>
                        <option value="reserved">Reserved</option>
                        <option value="maintenance">Maintenance</option>
                      </select>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Slot
                      </button>
                    </form>

                    {!expandedDetail ? (
                      <p className="text-xs text-slate-500">Loading slots...</p>
                    ) : expandedDetail.slots.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No slots configured for this location yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                          <thead className="bg-slate-50 text-slate-500">
                            <tr>
                              <th className="px-3 py-2 font-medium">Slot</th>
                              <th className="px-3 py-2 font-medium">Floor</th>
                              <th className="px-3 py-2 font-medium">Type</th>
                              <th className="px-3 py-2 font-medium">Status</th>
                              <th className="px-3 py-2 font-medium">Update Status</th>
                              <th className="px-3 py-2 font-medium text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {expandedDetail.slots.map((slot) => (
                              <tr key={slot.id}>
                                <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                                  {slot.slotNumber}
                                </td>
                                <td className="px-3 py-2 text-slate-600">{slot.floor}</td>
                                <td className="px-3 py-2 text-slate-600">
                                  {TYPE_LABELS[slot.slotType] || slot.slotType}
                                </td>
                                <td className="px-3 py-2">
                                  <SlotStatusBadge status={slot.status} />
                                </td>
                                <td className="px-3 py-2">
                                  <select
                                    value={slot.status}
                                    onChange={(e) =>
                                      handleStatusChange(loc.id, slot.id, e.target.value)
                                    }
                                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                                  >
                                    <option value="available">Available</option>
                                    <option value="occupied">Occupied</option>
                                    <option value="reserved">Reserved</option>
                                    <option value="maintenance">Maintenance</option>
                                  </select>
                                </td>
                                <td className="px-3 py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSlot(loc.id, slot.id)}
                                    className="text-rose-600 hover:text-rose-800"
                                    title="Delete slot"
                                  >
                                    Delete
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}

export default AdminLocationsPage;
