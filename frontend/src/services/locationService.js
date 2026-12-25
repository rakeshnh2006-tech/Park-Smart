import api from './api';

export const getLocations = async (params = {}) => {
  const response = await api.get('/locations', { params });
  if (!Array.isArray(response.data?.locations)) {
    throw new Error('Unexpected response format from /api/locations.');
  }
  return response.data.locations;
};

export const getLocationById = async (id, params = {}) => {
  const response = await api.get(`/locations/${id}`, { params });
  if (!response.data?.location) {
    throw new Error('Unexpected response format from /api/locations/:id.');
  }
  return response.data.location;
};

export const createLocation = async (payload) => {
  const response = await api.post('/locations', payload);
  return response.data.location;
};

export const updateLocation = async (id, payload) => {
  const response = await api.put(`/locations/${id}`, payload);
  return response.data.location;
};

export const deleteLocation = async (id) => {
  const response = await api.delete(`/locations/${id}`);
  return response.data;
};

export const createSlot = async (locationId, payload) => {
  const response = await api.post(`/locations/${locationId}/slots`, payload);
  return response.data.slot;
};

export const updateSlot = async (slotId, payload) => {
  const response = await api.patch(`/slots/${slotId}`, payload);
  return response.data.slot;
};

export const deleteSlot = async (slotId) => {
  const response = await api.delete(`/slots/${slotId}`);
  return response.data;
};
