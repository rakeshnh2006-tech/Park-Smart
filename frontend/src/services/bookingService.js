import api from './api';

export const createBooking = async (payload) => {
  const response = await api.post('/bookings', payload);
  return response.data.booking;
};

export const getMyBookings = async () => {
  const response = await api.get('/bookings/my');
  if (!Array.isArray(response.data?.bookings)) {
    throw new Error('Unexpected response format from /api/bookings/my.');
  }
  return response.data.bookings;
};

export const getAllBookings = async (params = {}) => {
  const response = await api.get('/bookings', { params });
  if (!Array.isArray(response.data?.bookings)) {
    throw new Error('Unexpected response format from /api/bookings.');
  }
  return response.data.bookings;
};

export const getBookingById = async (id) => {
  const response = await api.get(`/bookings/${id}`);
  return response.data.booking;
};

export const cancelBooking = async (id) => {
  const response = await api.post(`/bookings/${id}/cancel`);
  return response.data.booking;
};

export const verifyQrCode = async ({ code, action = 'inspect' }) => {
  const response = await api.post('/bookings/verify-qr', { code, action });
  return response.data;
};

export const createPaymentOrder = async (bookingId) => {
  const response = await api.post('/payments/create-order', { bookingId });
  return response.data;
};

export const verifyPayment = async (payload) => {
  const response = await api.post('/payments/verify', payload);
  return response.data;
};

export const sandboxPay = async (orderId, outcome = 'paid') => {
  const response = await api.post('/payments/sandbox-pay', { orderId, outcome });
  return response.data;
};
