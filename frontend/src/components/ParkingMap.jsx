import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { loadGoogleMaps } from '../services/googleMapsLoader';

const GOOGLE_MAPS_API_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || '';

const DEFAULT_CENTER = { lat: 12.96, lng: 77.62 };

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getAvailabilityColor = (location) => {
  const summary = location.slotSummary || { total: 0, available: 0 };
  const ratio = summary.total > 0 ? summary.available / summary.total : 0;
  if (summary.available > 0 && ratio > 0.4) return { hex: '#059669', tone: 'parksmart-pin--high' };
  if (summary.available > 0) return { hex: '#d97706', tone: 'parksmart-pin--low' };
  return { hex: '#e11d48', tone: 'parksmart-pin--full' };
};

const buildPopupHtml = (location) => {
  const summary = location.slotSummary || {
    total: 0,
    available: 0,
    occupied: 0,
    reserved: 0,
  };
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${location.latitude},${location.longitude}`;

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
          href="${directionsUrl}"
          target="_blank"
          rel="noopener noreferrer"
          style="border:1px solid #cbd5e1; color:#334155; text-decoration:none; font-size:12px; font-weight:500; padding:6px 9px; border-radius:8px;"
        >
          Directions
        </a>
      </div>
    </div>
  `;
};

const buildGoogleMarkerIcon = (gmaps, location, isSelected, isUpdated) => {
  const summary = location.slotSummary || { available: 0 };
  const { hex } = getAvailabilityColor(location);
  const label = summary.available > 0 ? `${summary.available} free` : 'Full';
  const stroke = isSelected ? '#1d4ed8' : isUpdated ? '#10b981' : '#ffffff';
  const strokeWidth = isSelected || isUpdated ? 3.5 : 2;
  const width = 88;
  const height = 40;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <path d="M16 3h56a13 13 0 0 1 0 26H50l-6 8-6-8H16a13 13 0 0 1 0-26z"
        fill="${hex}" stroke="${stroke}" stroke-width="${strokeWidth}" />
      <text x="${width / 2}" y="20" text-anchor="middle"
        font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="#ffffff">
        P · ${escapeHtml(label)}
      </text>
    </svg>
  `;

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new gmaps.Size(isSelected ? 98 : width, isSelected ? 45 : height),
    anchor: new gmaps.Point((isSelected ? 98 : width) / 2, isSelected ? 44 : 38),
  };
};

const buildLeafletPinIcon = (location, isSelected, isRecentlyUpdated) => {
  const summary = location.slotSummary || { available: 0 };
  const { tone } = getAvailabilityColor(location);
  const classes = [
    'parksmart-pin',
    tone,
    isSelected ? 'parksmart-pin--selected' : '',
    isRecentlyUpdated ? 'parksmart-pin--updated' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const label = summary.available > 0 ? `${summary.available} free` : 'Full';

  return L.divIcon({
    className: 'parksmart-pin-wrapper',
    html: `<div class="${classes}"><span>P</span><span>${label}</span></div>`,
    iconSize: [76, 34],
    iconAnchor: [38, 34],
    popupAnchor: [0, -34],
  });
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
  const [provider, setProvider] = useState(
    GOOGLE_MAPS_API_KEY ? 'google_loading' : 'leaflet'
  );
  const [fallbackNote, setFallbackNote] = useState('');

  // Shared refs
  const mapRef = useRef(null);
  const gmapsRef = useRef(null);
  const infoWindowRef = useRef(null);
  const markersRef = useRef(new Map());
  const userMarkerRef = useRef(null);
  const hasFittedRef = useRef(false);
  const lastCountRef = useRef(0);

  // Attempt loading Google Maps when API key is configured
  useEffect(() => {
    if (!GOOGLE_MAPS_API_KEY) {
      setProvider('leaflet');
      return;
    }

    let cancelled = false;
    loadGoogleMaps(GOOGLE_MAPS_API_KEY)
      .then((gmaps) => {
        if (cancelled) return;
        gmapsRef.current = gmaps;
        setProvider('google');
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('[MAP] Falling back to OpenStreetMap:', err.message);
        setFallbackNote('Using OpenStreetMap fallback (Google Maps API unavailable).');
        setProvider('leaflet');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Initialize whichever map provider is active
  useEffect(() => {
    if (!containerRef.current || provider === 'google_loading') return;

    markersRef.current.clear();
    userMarkerRef.current = null;
    hasFittedRef.current = false;
    lastCountRef.current = 0;

    if (provider === 'google' && gmapsRef.current) {
      const gmaps = gmapsRef.current;
      const map = new gmaps.Map(containerRef.current, {
        center: DEFAULT_CENTER,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
        styles: [
          {
            featureType: 'poi.business',
            stylers: [{ visibility: 'off' }],
          },
        ],
      });
      infoWindowRef.current = new gmaps.InfoWindow();
      mapRef.current = map;

      return () => {
        markersRef.current.forEach((m) => m.setMap(null));
        markersRef.current.clear();
        if (userMarkerRef.current) userMarkerRef.current.setMap(null);
        infoWindowRef.current = null;
        mapRef.current = null;
      };
    }

    if (provider === 'leaflet') {
      const map = L.map(containerRef.current, {
        center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng],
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
      const timer = setTimeout(() => map.invalidateSize(), 120);

      return () => {
        clearTimeout(timer);
        markersRef.current.clear();
        map.remove();
        mapRef.current = null;
      };
    }

    return undefined;
  }, [provider]);

  // Sync live markers with active provider
  useEffect(() => {
    const map = mapRef.current;
    if (!map || provider === 'google_loading') return;

    const validLocations = locations.filter(
      (loc) =>
        typeof loc.latitude === 'number' &&
        typeof loc.longitude === 'number' &&
        !Number.isNaN(loc.latitude) &&
        !Number.isNaN(loc.longitude)
    );
    const activeIds = new Set(validLocations.map((loc) => loc.id));

    if (provider === 'google' && gmapsRef.current) {
      const gmaps = gmapsRef.current;

      for (const [id, marker] of markersRef.current.entries()) {
        if (!activeIds.has(id)) {
          marker.setMap(null);
          markersRef.current.delete(id);
        }
      }

      for (const loc of validLocations) {
        const icon = buildGoogleMarkerIcon(
          gmaps,
          loc,
          selectedId === loc.id,
          recentlyUpdatedId === loc.id
        );

        if (markersRef.current.has(loc.id)) {
          const marker = markersRef.current.get(loc.id);
          marker.setPosition({ lat: loc.latitude, lng: loc.longitude });
          marker.setIcon(icon);
          marker.setZIndex(selectedId === loc.id ? 1000 : 1);
          marker.__parksmartHtml = buildPopupHtml(loc);
        } else {
          const marker = new gmaps.Marker({
            position: { lat: loc.latitude, lng: loc.longitude },
            map,
            title: loc.name,
            icon,
            zIndex: selectedId === loc.id ? 1000 : 1,
          });
          marker.__parksmartHtml = buildPopupHtml(loc);
          marker.addListener('click', () => {
            if (onSelectLocation) onSelectLocation(loc.id);
            if (infoWindowRef.current) {
              infoWindowRef.current.setContent(marker.__parksmartHtml);
              infoWindowRef.current.open({ anchor: marker, map });
            }
          });
          markersRef.current.set(loc.id, marker);
        }
      }

      if (
        autoFit &&
        validLocations.length > 0 &&
        (!hasFittedRef.current || lastCountRef.current !== validLocations.length)
      ) {
        if (validLocations.length === 1) {
          map.setCenter({
            lat: validLocations[0].latitude,
            lng: validLocations[0].longitude,
          });
          map.setZoom(singleLocationZoom);
        } else {
          const bounds = new gmaps.LatLngBounds();
          validLocations.forEach((loc) =>
            bounds.extend({ lat: loc.latitude, lng: loc.longitude })
          );
          map.fitBounds(bounds, 48);
        }
        hasFittedRef.current = true;
        lastCountRef.current = validLocations.length;
      }
      return;
    }

    if (provider === 'leaflet') {
      for (const [id, marker] of markersRef.current.entries()) {
        if (!activeIds.has(id)) {
          map.removeLayer(marker);
          markersRef.current.delete(id);
        }
      }

      for (const loc of validLocations) {
        const icon = buildLeafletPinIcon(
          loc,
          selectedId === loc.id,
          recentlyUpdatedId === loc.id
        );
        const popupHtml = buildPopupHtml(loc);

        if (markersRef.current.has(loc.id)) {
          const marker = markersRef.current.get(loc.id);
          marker.setLatLng([loc.latitude, loc.longitude]);
          marker.setIcon(icon);
          if (marker.getPopup()) marker.setPopupContent(popupHtml);
          marker.setZIndexOffset(selectedId === loc.id ? 1000 : 0);
        } else {
          const marker = L.marker([loc.latitude, loc.longitude], { icon })
            .addTo(map)
            .bindPopup(popupHtml, { maxWidth: 280 });
          marker.on('click', () => {
            if (onSelectLocation) onSelectLocation(loc.id);
          });
          markersRef.current.set(loc.id, marker);
        }
      }

      if (
        autoFit &&
        validLocations.length > 0 &&
        (!hasFittedRef.current || lastCountRef.current !== validLocations.length)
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
        lastCountRef.current = validLocations.length;
      }

      map.invalidateSize();
    }
  }, [
    provider,
    locations,
    selectedId,
    recentlyUpdatedId,
    onSelectLocation,
    autoFit,
    singleLocationZoom,
  ]);

  // Fly/pan to selected location
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const loc = locations.find((l) => l.id === selectedId);
    if (!loc || typeof loc.latitude !== 'number' || typeof loc.longitude !== 'number') {
      return;
    }

    if (provider === 'google') {
      map.panTo({ lat: loc.latitude, lng: loc.longitude });
      if ((map.getZoom() || 12) < 13) map.setZoom(13);
      const marker = markersRef.current.get(loc.id);
      if (marker && infoWindowRef.current) {
        infoWindowRef.current.setContent(marker.__parksmartHtml || buildPopupHtml(loc));
        infoWindowRef.current.open({ anchor: marker, map });
      }
      return;
    }

    if (provider === 'leaflet') {
      map.flyTo([loc.latitude, loc.longitude], Math.max(map.getZoom(), 13), {
        duration: 0.6,
      });
      const marker = markersRef.current.get(loc.id);
      if (marker && !marker.isPopupOpen()) marker.openPopup();
    }
  }, [provider, selectedId, locations]);

  // User geolocation marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userPosition) return;

    if (provider === 'google' && gmapsRef.current) {
      const gmaps = gmapsRef.current;
      const pos = { lat: userPosition.lat, lng: userPosition.lng };
      if (userMarkerRef.current) {
        userMarkerRef.current.setPosition(pos);
      } else {
        userMarkerRef.current = new gmaps.Marker({
          position: pos,
          map,
          title: 'Your location',
          icon: {
            path: gmaps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: '#2563eb',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 3,
          },
        });
      }
      map.panTo(pos);
      map.setZoom(12);
      return;
    }

    if (provider === 'leaflet') {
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
    }
  }, [provider, userPosition]);

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-xs ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full z-0" />
      {provider === 'google_loading' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-sm text-slate-500">
          Loading Google Maps...
        </div>
      )}
      {provider === 'google' && (
        <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 shadow-xs">
          Google Maps
        </span>
      )}
      {fallbackNote && provider === 'leaflet' && (
        <span className="pointer-events-none absolute left-3 top-3 z-[450] rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 shadow-xs">
          {fallbackNote}
        </span>
      )}
    </div>
  );
}

export default ParkingMap;
