import { io } from 'socket.io-client';
import { API_BASE_URL } from './api';

// Persistent WebSockets run in local dev (or when VITE_ENABLE_SOCKET=true).
// Serverless hosts like Vercel use smart HTTP polling automatically instead.
const IS_SOCKET_ENABLED =
  import.meta.env.VITE_ENABLE_SOCKET === 'true' || !import.meta.env.PROD;

const SOCKET_URL = API_BASE_URL.startsWith('http')
  ? API_BASE_URL.replace(/\/api\/?$/, '')
  : window.location.origin;

let socketInstance = null;

export const getSocket = () => {
  if (!IS_SOCKET_ENABLED) return null;
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnectionAttempts: 5,
    });
  }
  return socketInstance;
};

export { SOCKET_URL, IS_SOCKET_ENABLED };
