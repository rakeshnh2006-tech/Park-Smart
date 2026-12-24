import api from './api';

export const getAnalyticsOverview = async () => {
  const response = await api.get('/analytics/overview');
  return response.data;
};

export const getSimulatorStatus = async () => {
  const response = await api.get('/simulator/status');
  return response.data.simulator;
};

export const startSimulator = async (intervalMs = 5000) => {
  const response = await api.post('/simulator/start', { intervalMs });
  return response.data.simulator;
};

export const stopSimulator = async () => {
  const response = await api.post('/simulator/stop');
  return response.data.simulator;
};

export const triggerSimulatorTick = async () => {
  const response = await api.post('/simulator/tick');
  return response.data;
};

export const getAiHealth = async () => {
  const response = await api.get('/ai/health');
  return response.data;
};

export const requestDemandForecast = async (horizonHours = 6) => {
  const response = await api.post('/ai/predict-demand', { horizonHours });
  return response.data.forecast;
};
