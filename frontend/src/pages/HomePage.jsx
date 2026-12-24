import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, ShieldCheck, Layers } from 'lucide-react';
import HealthStatusCard from '../components/HealthStatusCard';
import { useAuth } from '../context/AuthContext';

const highlights = [
  {
    icon: MapPin,
    title: 'Parking Discovery',
    detail: 'Search active parking hubs by city or name and inspect live slot availability.',
  },
  {
    icon: Layers,
    title: 'Floor & Slot Layout',
    detail: 'Filter slots by status, floor, and bay type (Standard, EV, Accessible, Compact).',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Auth',
    detail: 'JWT + bcrypt authentication with protected administrator management tools.',
  },
];

function HomePage() {
  const { isAuthenticated, isAdmin } = useAuth();

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
          Phase 4 &middot; Real-Time Analytics &amp; AI Service
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Find and manage smart parking effortlessly
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          ParkSmart is a software-only Smart Parking Management System. Explore
          seeded parking locations, check real-time slot status from the SQLite
          database, and sign in to manage locations and bays as an administrator.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/locations"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700"
          >
            Browse Parking Locations
            <ArrowRight className="h-4 w-4" />
          </Link>

          {isAdmin ? (
            <Link
              to="/admin/locations"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Open Admin Panel
            </Link>
          ) : !isAuthenticated ? (
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Create Driver Account
            </Link>
          ) : null}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {highlights.map(({ icon: Icon, title, detail }) => (
          <div
            key={title}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-sm font-semibold text-slate-900">{title}</h2>
            <p className="mt-1.5 text-sm text-slate-600">{detail}</p>
          </div>
        ))}
      </section>

      <HealthStatusCard />
    </div>
  );
}

export default HomePage;
