import { useCallback, useEffect, useState } from 'react';
import { fetchHealthStatus } from '../services/healthService';
import { API_BASE_URL } from '../services/api';

function HealthStatusCard() {
  const [state, setState] = useState({
    loading: true,
    data: null,
    error: null,
  });

  const checkHealth = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const data = await fetchHealthStatus();
      setState({ loading: false, data, error: null });
    } catch (err) {
      setState({
        loading: false,
        data: null,
        error: err?.message || 'Unable to reach backend API.',
      });
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const isHealthy = state.data?.status === 'ok';

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Backend Health Check
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Live check against{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
              {API_BASE_URL}/health
            </code>
          </p>
        </div>

        <button
          type="button"
          onClick={checkHealth}
          disabled={state.loading}
          className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {state.loading ? 'Checking...' : 'Refresh'}
        </button>
      </div>

      <div className="mt-5">
        {state.loading && (
          <p className="text-sm text-slate-500">
            Connecting to the ParkSmart API...
          </p>
        )}

        {!state.loading && state.error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-medium">API unreachable</p>
            <p className="mt-1 text-amber-800">{state.error}</p>
            <p className="mt-2 text-xs text-amber-700">
              Ensure the backend server is running and{' '}
              <code className="rounded bg-amber-100 px-1 py-0.5">
                VITE_API_BASE_URL
              </code>{' '}
              matches its address.
            </p>
          </div>
        )}

        {!state.loading && state.data && (
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3.5">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Application
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {state.data.application}
              </dd>
            </div>

            <div className="rounded-lg bg-slate-50 p-3.5">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Server Status
              </dt>
              <dd className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    isHealthy ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {state.data.status}
              </dd>
            </div>

            <div className="rounded-lg bg-slate-50 p-3.5">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                API Version
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {state.data.apiVersion}
              </dd>
            </div>

            <div className="rounded-lg bg-slate-50 p-3.5">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Database
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {state.data.database || 'unknown'}
              </dd>
            </div>

            <div className="rounded-lg bg-slate-50 p-3.5 sm:col-span-2 lg:col-span-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Server Timestamp
              </dt>
              <dd className="mt-1 font-mono text-sm text-slate-800">
                {state.data.timestamp}
              </dd>
            </div>
          </dl>
        )}
      </div>
    </section>
  );
}

export default HealthStatusCard;
