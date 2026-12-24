import { Link } from 'react-router-dom';
import { Clock, MapPin, ArrowRight } from 'lucide-react';

function LocationCard({ location }) {
  const summary = location.slotSummary || {
    total: 0,
    available: 0,
    occupied: 0,
    reserved: 0,
    maintenance: 0,
  };
  const availabilityPct =
    summary.total > 0 ? Math.round((summary.available / summary.total) * 100) : 0;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-brand-200 hover:shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {location.name}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span>
                {location.address}, {location.city}
              </span>
            </p>
          </div>

          <span className="shrink-0 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
            ₹{Number(location.hourlyRate).toFixed(0)}/hr
          </span>
        </div>

        {location.description && (
          <p className="mt-3 line-clamp-2 text-sm text-slate-600">
            {location.description}
          </p>
        )}

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">
              {summary.available} of {summary.total} slots available
            </span>
            <span className="text-slate-500">{availabilityPct}%</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${availabilityPct}%` }}
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {summary.available} free
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              {summary.occupied} occupied
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              {summary.reserved} reserved
            </span>
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
          <span className="flex items-center gap-1.5 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            {location.operatingHours}
            {typeof location.distanceKm === 'number' && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                {location.distanceKm.toFixed(1)} km
              </span>
            )}
          </span>

        <Link
          to={`/locations/${location.id}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 transition hover:text-brand-700"
        >
          View Slots
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}

export default LocationCard;
