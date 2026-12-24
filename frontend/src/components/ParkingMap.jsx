import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const DEFAULT_CENTER = [12.96, 77.62]; // Bengaluru fallback

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const buildPinIcon = (location, isSelected, isRecentlyUpdated) => {
  const summary = location.slotSummary || { total: 0, available: 0 };
  const ratio = summary.total > 0 ? summary.available / summary.total : 0;

  let tone = 'parksmart-pin--full';
  if (summary.available > 0 && ratio > 0.4) tone = 'parksmart-pin--high';
  else if (summary.available > 0) tone = 'parksmart-pin--low';

  const classes = [
    'parksmart-pin',
    tone,
    isSelected ? 'parksmart-pin--selected' : '',
    isRecentlyUpdated ? 'parksmart-pin--updated' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const label =
    summary.available > 0 ? `${summary.available} free` : 'Full';

  return L.divIcon({
    className: 'parksmart-pin-wrapper',
    html: `<div class="${classes}"><span>P</span><span>${label}</span></div>`,
    iconSize: [76, 34],
    iconAnchor: [38, 34],
    popupAnchor: [0, -34],
  });
};

const buildPopupHtml = (location) => {
  const summary = location.slotSummary || {
    total: 0,
    available: 0,
    occupied: 0,
    reserved: 0,
  };
  const mapsUrl = `https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=16/${location.latitude}/${location.longitude}`;

  return `
    <div style="min-width: 220px; font-family: Inter, system-ui, sans-serif;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
        <div style="font-weight:700; font-size:14px; color:#0f172a; line-height:1.25;">
          ${escapeHtml(location.name)}
        </div>
        <span style="background:#eff6ff; color:#1d4ed8; font-weight:700; font-size:11px; padding:2px 7px; border-radius:6px; white-space:nowrap;">
          ₹${Number(location.hourlyRate).toFixed(0)}/hr
        </span>
      </div>
      <div style="margin-top:4px; font-size:11.5px; color:#475569;">
        ${escapeHtml(location.address)}, ${escapeHtml(location.city)}
      </div>
      <div style="margin-top:9px; display:flex; gap:10px; font-size:11.5px; color:#334155;">
        <span><strong style="color:#059669;">${summary.available}</strong> free</span>
        <span><strong style="color:#e11d48;">${summary.occupied}</strong> occupied</span>
        <span><strong style="color:#d97706;">${summary.reserved}</strong> reserved</span>
      </div>
      <div style="margin-top:11px; display:flex; gap:8px; align-items:center;">
        <a
          href="/locations/${location.id}"
          style="flex:1; text-align:center; background:#1d4ed8; color:#ffffff; text-decoration:none; font-size:12px; font-weight:600; padding:6px 10px; border-radius:8px;"
        >
          View &amp; Reserve
        </a>
        <a
          href="${mapsUrl}"
          target="_blank"
          rel="noopener noreferrer"
          style="border:1px solid #cbd5e1; color:#334155; text-decoration:none; font-size:12px; font-weight:500; padding:6px 9px; border-radius:8px;"
        >
          Map
        </a>
      </div>
    </div>
  `;
};

function ParkingMap({
  locations = [],
  selectedId = null,
  recentlyUpdatedId = null,
  userPosition = null,
  onSelectLocation,
  heightClass = 'h-[480px]',
  singleLocationZoom = 15,
  autoFit = true,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(new Map());
  const userMarkerRef = useRef(null);
  const hasFittedRef = useRef(false);
  const lastLocationCountRef = useRef(0);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 12,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    // Ensure proper layout after CSS transitions/tabs
    const resizeTimer = setTimeout(() => map.invalidateSize(), 120);

    return () => {
      clearTimeout(resizeTimer);
      markersRef.current.clear();
      map.remove();
      mapRef.current = null;
      userMarkerRef.current = null;
      hasFittedRef.current = false;
    };
  }, []);

  // Keep Leaflet markers synced with live location data
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const validLocations = locations.filter(
      (loc) =>
        typeof loc.latitude === 'number' &&
        typeof loc.longitude === 'number' &&
        !Number.isNaN(loc.latitude) &&
        !Number.isNaN(loc.longitude)
    );

    const activeIds = new Set(validLocations.map((loc) => loc.id));

    // Remove stale markers
    for (const [id, marker] of markersRef.current.entries()) {
      if (!activeIds.has(id)) {
        map.removeLayer(marker);
        markersRef.current.delete(id);
      }
    }

    // Create or update markers
    for (const loc of validLocations) {
      const icon = buildPinIcon(
        loc,
        selectedId === loc.id,
        recentlyUpdatedId === loc.id
      );
      const popupHtml = buildPopupHtml(loc);

      if (markersRef.current.has(loc.id)) {
        const marker = markersRef.current.get(loc.id);
        marker.setLatLng([loc.latitude, loc.longitude]);
        marker.setIcon(icon);
        if (marker.getPopup()) {
          marker.setPopupContent(popupHtml);
        }
        marker.setZIndexOffset(selectedId === loc.id ? 1000 : 0);
      } else {
        const marker = L.marker([loc.latitude, loc.longitude], { icon })
          .addTo(map)
          .bindPopup(popupHtml, { maxWidth: 280 });

        marker.on('click', () => {
          if (onSelectLocation) {
            onSelectLocation(loc.id);
          }
        });

        markersRef.current.set(loc.id, marker);
      }
    }

    // Auto-fit bounds initially or when filtered set size changes
    if (
      autoFit &&
      validLocations.length > 0 &&
      (!hasFittedRef.current || lastLocationCountRef.current !== validLocations.length)
    ) {
      if (validLocations.length === 1) {
        map.setView(
          [validLocations[0].latitude, validLocations[0].longitude],
          singleLocationZoom
        );
      } else {
        const bounds = L.latLngBounds(
          validLocations.map((loc) => [loc.latitude, loc.longitude])
        );
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
      }
      hasFittedRef.current = true;
      lastLocationCountRef.current = validLocations.length;
    }

    map.invalidateSize();
  }, [
    locations,
    selectedId,
    recentlyUpdatedId,
    onSelectLocation,
    autoFit,
    singleLocationZoom,
  ]);

  // Smoothly fly to selected location when clicked in list
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const loc = locations.find((l) => l.id === selectedId);
    if (loc && typeof loc.latitude === 'number' && typeof loc.longitude === 'number') {
      map.flyTo([loc.latitude, loc.longitude], Math.max(map.getZoom(), 13), {
        duration: 0.6,
      });
      const marker = markersRef.current.get(loc.id);
      if (marker && !marker.isPopupOpen()) {
        marker.openPopup();
      }
    }
  }, [selectedId, locations]);

  // Render user geolocation marker if provided
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userPosition) return;

    const coords = [userPosition.lat, userPosition.lng];
    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng(coords);
    } else {
      userMarkerRef.current = L.marker(coords, {
        icon: L.divIcon({
          className: 'parksmart-pin-wrapper',
          html: '<div class="parksmart-user-dot" title="Your location"></div>',
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
      })
        .addTo(map)
        .bindPopup('<strong>You are here</strong>');
    }
    map.flyTo(coords, 12, { duration: 0.7 });
  }, [userPosition]);

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-xs ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full z-0" />
    </div>
  );
}

export default ParkingMap;
