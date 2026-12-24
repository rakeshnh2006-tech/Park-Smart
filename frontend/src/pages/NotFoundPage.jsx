import { Link } from 'react-router-dom';

function NotFoundPage() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs">
      <p className="text-sm font-semibold text-brand-600">404</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        The page you requested does not exist in the Phase 1 shell.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700"
      >
        Back to Home
      </Link>
    </div>
  );
}

export default NotFoundPage;
