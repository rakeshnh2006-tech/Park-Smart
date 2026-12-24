import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Brain,
  Play,
  RefreshCw,
  Square,
  Zap,
} from 'lucide-react';
import {
  getAiHealth,
  getAnalyticsOverview,
  getSimulatorStatus,
  requestDemandForecast,
  startSimulator,
  stopSimulator,
  triggerSimulatorTick,
} from '../services/adminService';
import { getSocket } from '../services/socketService';

function AdminDashboardPage() {
  const [analytics, setAnalytics] = useState(null);
  const [simulator, setSimulator] = useState(null);
  const [aiHealth, setAiHealth] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [intervalMs, setIntervalMs] = useState(5000);
  const [socketConnected, setSocketConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [simBusy, setSimBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [error, setError] = useState('');
  const [aiError, setAiError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [overviewData, simData, aiData] = await Promise.all([
        getAnalyticsOverview(),
        getSimulatorStatus(),
        getAiHealth(),
      ]);
      setAnalytics(overviewData);
      setSimulator(simData);
      setAiHealth(aiData);
    } catch (err) {
      setError(err?.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAnalyticsOnly = useCallback(async () => {
    try {
      const overviewData = await getAnalyticsOverview();
      setAnalytics(overviewData);
    } catch {
      // Keep current snapshot on transient refresh failure
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) {
      setSocketConnected(true);
      const poll = setInterval(refreshAnalyticsOnly, 8000);
      return () => clearInterval(poll);
    }

    setSocketConnected(socket.connected);

    const handleConnect = () => setSocketConnected(true);
    const handleDisconnect = () => setSocketConnected(false);
    const handleSlotUpdated = () => refreshAnalyticsOnly();
    const handleSimStatus = (status) => setSimulator(status);

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('slot:updated', handleSlotUpdated);
    socket.on('simulator:status', handleSimStatus);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('slot:updated', handleSlotUpdated);
      socket.off('simulator:status', handleSimStatus);
    };
  }, [refreshAnalyticsOnly]);

  const handleStartSim = async () => {
    setSimBusy(true);
    setError('');
    try {
      const status = await startSimulator(Number(intervalMs));
      setSimulator(status);
    } catch (err) {
      setError(err?.message || 'Unable to start simulator.');
    } finally {
      setSimBusy(false);
    }
  };

  const handleStopSim = async () => {
    setSimBusy(true);
    setError('');
    try {
      const status = await stopSimulator();
      setSimulator(status);
    } catch (err) {
      setError(err?.message || 'Unable to stop simulator.');
    } finally {
      setSimBusy(false);
    }
  };

  const handleTickSim = async () => {
    setSimBusy(true);
    setError('');
    try {
      const result = await triggerSimulatorTick();
      setSimulator(result.simulator);
      await refreshAnalyticsOnly();
    } catch (err) {
      setError(err?.message || 'Unable to trigger simulator tick.');
    } finally {
      setSimBusy(false);
    }
  };

  const handleRunForecast = async () => {
    setAiBusy(true);
    setAiError('');
    try {
      const data = await requestDemandForecast(6);
      setForecast(data);
    } catch (err) {
      setAiError(err?.message || 'AI demand prediction failed.');
    } finally {
      setAiBusy(false);
    }
  };

  if (loading && !analytics) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading admin analytics dashboard...
      </div>
    );
  }

  const totals = analytics?.totals || {};

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Analytics Dashboard
          </h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-600">
            <span>Real-time parking metrics, simulated sensor feed, and AI demand forecast.</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                socketConnected
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  socketConnected ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              {socketConnected ? 'Live' : 'Offline'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Occupancy Rate',
            value: `${totals.occupancyRate ?? 0}%`,
            sub: `${totals.availableSlots ?? 0} of ${totals.totalSlots ?? 0} slots free`,
          },
          {
            label: 'Parking Locations',
            value: totals.locations ?? 0,
            sub: `${totals.maintenanceSlots ?? 0} bays in maintenance`,
          },
          {
            label: 'Total Bookings',
            value: totals.totalBookings ?? 0,
            sub: `${totals.activeBookings ?? 0} confirmed / active`,
          },
          {
            label: 'Test Revenue',
            value: `₹${Number(totals.revenue ?? 0).toFixed(0)}`,
            sub: 'Paid sandbox / test orders',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {kpi.label}
            </p>
            <p className="mt-1.5 text-3xl font-bold text-slate-900">{kpi.value}</p>
            <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900">
            Slot Status by Location
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.byLocation || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="available" stackId="a" fill="#10b981" name="Available" />
                <Bar dataKey="occupied" stackId="a" fill="#f43f5e" name="Occupied" />
                <Bar dataKey="reserved" stackId="a" fill="#f59e0b" name="Reserved" />
                <Bar dataKey="maintenance" stackId="a" fill="#64748b" name="Maintenance" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Overall Slot Utilization
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={(analytics?.slotStatusBreakdown || []).filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                >
                  {(analytics?.slotStatusBreakdown || [])
                    .filter((d) => d.value > 0)
                    .map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-brand-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Software Sensor Simulator
                </h2>
                <p className="text-xs text-slate-500">
                  Simulates entry/exit toggles on non-reserved bays &amp; broadcasts via Socket.IO.
                </p>
              </div>
            </div>

            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                simulator?.running
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {simulator?.running ? 'Running' : 'Stopped'}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <select
              value={intervalMs}
              onChange={(e) => setIntervalMs(e.target.value)}
              disabled={simulator?.running}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
            >
              <option value={2000}>Every 2s</option>
              <option value={5000}>Every 5s</option>
              <option value={10000}>Every 10s</option>
            </select>

            {simulator?.running ? (
              <button
                type="button"
                disabled={simBusy}
                onClick={handleStopSim}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                <Square className="h-3.5 w-3.5" />
                Stop Simulator
              </button>
            ) : (
              <button
                type="button"
                disabled={simBusy}
                onClick={handleStartSim}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" />
                Start Simulator
              </button>
            )}

            <button
              type="button"
              disabled={simBusy}
              onClick={handleTickSim}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <Zap className="h-3.5 w-3.5" />
              Trigger 1 Event
            </button>

            <span className="ml-auto text-xs text-slate-500">
              Ticks: {simulator?.ticks ?? 0}
            </span>
          </div>

          <div className="mt-4 max-h-48 space-y-2 overflow-y-auto">
            {(simulator?.recentEvents || []).length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                No simulated sensor events yet. Click &ldquo;Trigger 1 Event&rdquo; or start the simulator.
              </p>
            ) : (
              simulator.recentEvents.map((ev, idx) => (
                <div
                  key={`${ev.timestamp}-${ev.slotId}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="text-slate-700">
                    <strong className="font-mono">{ev.slotNumber}</strong> ({ev.locationName}):{' '}
                    <span className="text-slate-500">{ev.previousStatus}</span> →{' '}
                    <strong className="text-slate-900">{ev.nextStatus}</strong>
                  </span>
                  <span className="shrink-0 text-slate-400">
                    {new Date(ev.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-brand-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  AI Demand Forecast (Flask)
                </h2>
                <p className="text-xs text-slate-500">
                  {aiHealth?.connected
                    ? `Connected (${aiHealth.service?.engines?.demandPrediction})`
                    : `Disconnected (${aiHealth?.url || 'http://localhost:8000'})`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRunForecast}
              disabled={aiBusy}
              className="rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {aiBusy ? 'Forecasting...' : 'Run 6h Forecast'}
            </button>
          </div>

          {aiError && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {aiError}
            </div>
          )}

          {forecast?.predictions ? (
            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={forecast.predictions}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="predictedOccupancyPct"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    name="Predicted Occupancy %"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-4 rounded-lg bg-slate-50 p-4 text-xs text-slate-600">
              {aiHealth?.connected
                ? 'Click "Run 6h Forecast" to request live occupancy predictions from the Flask AI service.'
                : 'To enable live forecasts, run the Python Flask service inside ai-service/ (see ai-service/app/README.md).'}
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">
          Bookings by Status
        </h2>
        <div className="mt-4 h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics?.bookingsByStatus || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} name="Bookings" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

export default AdminDashboardPage;
