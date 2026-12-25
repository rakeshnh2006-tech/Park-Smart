import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5001/api');

const TOKEN_STORAGE_KEY = 'parksmart_token';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const contentType = String(response.headers?.['content-type'] || '').toLowerCase();
    const isHtmlString =
      typeof response.data === 'string' &&
      /^\s*<!doctype html|^\s*<html/i.test(response.data);

    if (contentType.includes('text/html') || isHtmlString) {
      return Promise.reject({
        message:
          'API returned HTML instead of JSON. On Vercel, leave Root Directory empty (repo root) so /api/* routes to the serverless backend, then redeploy.',
        status: 502,
        data: null,
      });
    }

    return response;
  },
  (error) => {
    const status = error.response?.status ?? null;
    const message =
      error.response?.data?.error?.message ||
      error.message ||
      'An unexpected network error occurred.';

    if (status === 401 && localStorage.getItem(TOKEN_STORAGE_KEY)) {
      window.dispatchEvent(new CustomEvent('parksmart:unauthorized'));
    }

    return Promise.reject({
      message,
      status,
      data: error.response?.data ?? null,
    });
  }
);

export { API_BASE_URL, TOKEN_STORAGE_KEY };
export default api;
