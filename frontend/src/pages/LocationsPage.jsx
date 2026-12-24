import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  LayoutGrid,
  Map as MapIcon,
  RefreshCw,
  Search,
  Columns2,
} from 'lucide-react';
import { getLocations } from '../services/locationService';
import { getSocket } from '../services/socketService';
import LocationCard from '../components/LocationCard';
import ParkingMap from '../components/ParkingMap';

const haversineKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

function LocationsPage() {
  const [locations, setLocations] = useState([]);
  const [allCities, setAllCities] = useState([]);
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'map' | 'grid'
  const [selectedId, setSelectedId] = useState(null);
  const [recentlyUpdatedId, setRecentlyUpdatedId] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [userPosition, setUserPosition] = useState(null);
  const [geoError, setGeoError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const pulseTimerRef = useRef(null);

  const loadLocations = useCallback(async (queryParams = {}) => {
    setLoading(true);
    setError('');
    try {
      const data = await getLocations(queryParams);
      setLocations(data);
      setLastUpdatedAt(new Date());

      if (!queryParams.search && !queryParams.city) {
        const cities = [...new Set(data.map((loc) => loc.city))].sort();
        setAllCities(cities);
      }
    } catch (err) {
      setError(err?.message || 'Failed to load parking locations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  // Live updates: Socket.IO in dev, smart HTTP polling on serverless hosts (Vercel)
  useEffect(() => {
    const socket = getSocket();

    const refreshQuietly = (locationId) => {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (city) params.city = city;

      getLocations(params)
        .then((data) => {
          setLocations(data);
          setLastUpdatedAt(new Date());
          if (locationId) {
            setRecentlyUpdatedId(locationId);
            if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
            pulseTimerRef.current = setTimeout(
              () => setRecentlyUpdatedId(null),
              2200
            );
          }
        })
        .catch(() => {});
    };

    if (!socket) {
      setSocketConnected(true);
      const poll = setInterval(() => refreshQuietly(), 6000);
      return () => {
        clearInterval(poll);
        if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      };
    }

    setSocketConnected(socket.connected);

    const handleConnect = () => setSocketConnected(true);
    const handleDisconnect = () => setSocketConnected(false);
    const handleSlotUpdated = (payload) => refreshQuietly(payload?.locationId);

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('slot:updated', handleSlotUpdated);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('slot:updated', handleSlotUpdated);
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, [search, city]);

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    const params = {};
    if (search.trim()) params.search = search.trim();
    if (city) params.city = city;
    loadLocations(params);
  };

  const handleReset = () => {
    setSearch('');
    setCity('');
    setSelectedId(null);
    loadLocations();
  };

  const handleLocateMe = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPosition({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setGeoError('Location access denied or unavailable.');
      },
      { timeout: 8000 }
    );
  };

  const displayLocations = useMemo(() => {
    if (!userPosition) return locations;
    return [...locations]
      .map((loc) => ({
        ...loc,
        distanceKm:
          typeof loc.latitude === 'number' && typeof loc.longitude === 'number'
            ? haversineKm(
                userPosition.lat,
                userPosition.lng,
                loc.latitude,
                loc.longitude
              )
            : null,
      }))
      .sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
  }, [locations, userPosition]);

  const totals = useMemo(() => {
    return locations.reduce(
      (acc, loc) => ({
        locations: acc.locations + 1,
        available: acc.available + (loc.slotSummary?.available || 0),
        totalSlots: acc.totalSlots + (loc.slotSummary?.total || 0),
      }),
      { locations: 0, available: 0, totalSlots: 0 }
    );
  }, [locations]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Live Parking Map &amp; Locations
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                socketConnected
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  socketConnected ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              {socketConnected ? 'Real-Time Live' : 'Connecting...'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {totals.locations} location{totals.locations === 1 ? '' : 's'} &middot;{' '}
            <strong className="text-emerald-700">{totals.available}</strong> of{' '}
            {totals.totalSlots} slots currently available
            {lastUpdatedAt && (
              <span className="text-slate-400">
                {' '}
                &middot; Updated {lastUpdatedAt.toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {[
              { id: 'split', label: 'Split', icon: Columns2 },
              { id: 'map', label: 'Map', icon: MapIcon },
              { id: 'grid', label: 'List', icon: LayoutGrid },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  viewMode === id
                    ? 'bg-brand-600 text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleLocateMe}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Crosshair className="h-3.5 w-3.5" />
            Near Me
          </button>

          <button
            type="button"
            onClick={() =>
              loadLocations({
                ...(search.trim() ? { search: search.trim() } : {}),
                ...(city ? { city } : {}),
              })
            }
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <form
        onSubmit={handleFilterSubmit}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by parking name, address, or city..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-hidden focus:ring-2 focus:ring-brand-100"
          />
        </div>

        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-hidden focus:ring-2 focus:ring-brand-100"
        >
          <option value="">All cities</option>
          {allCities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700"
          >
            Apply
          </button>
          {(search || city) && (
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Reset
            </button>
          )}
        </div>
      </form>

      {geoError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          {geoError}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading && locations.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading live parking map...
        </div>
      ) : locations.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            No parking locations found
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your filters or run the backend seed script to populate sample locations.
          </p>
        </div>
      ) : viewMode === 'map' ? (
        <div className="space-y-2">
          <ParkingMap
            locations={displayLocations}
            selectedId={selectedId}
            recentlyUpdatedId={recentlyUpdatedId}
            userPosition={userPosition}
            onSelectLocation={setSelectedId}
            heightClass="h-[580px]"
          />
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              Plenty available (&gt;40%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
              Filling up (1–40%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
              Full (0 free)
            </span>
          </div>
        </div>
      ) : viewMode === 'split' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5 lg:max-h-[580px] lg:overflow-y-auto lg:pr-1">
            {displayLocations.map((loc) => (
              <div
                key={loc.id}
                onClick={() => setSelectedId(loc.id)}
                className={`cursor-pointer rounded-xl transition ${
                  selectedId === loc.id
                    ? 'ring-2 ring-brand-500 ring-offset-1'
                    : ''
                } ${
                  recentlyUpdatedId === loc.id
                    ? 'ring-2 ring-emerald-400'
                    : ''
                }`}
              >
                <LocationCard location={loc} />
              </div>
            ))}
          </div>

          <div className="lg:col-span-7">
            <div className="sticky top-20 space-y-2">
              <ParkingMap
                locations={displayLocations}
                selectedId={selectedId}
                recentlyUpdatedId={recentlyUpdatedId}
                userPosition={userPosition}
                onSelectLocation={setSelectedId}
                heightClass="h-[540px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                    High (&gt;40% free)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
                    Limited
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
                    Full
                  </span>
                </div>
                <span>Click a card or pin to inspect &amp; reserve</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {displayLocations.map((loc) => (
            <LocationCard key={loc.id} location={loc} />
          ))}
        </div>
      )}
    </div>
  );
}

export default LocationsPage;
