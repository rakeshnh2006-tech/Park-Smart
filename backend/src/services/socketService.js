const { Server } = require('socket.io');
const env = require('../config/env');

let ioInstance = null;

const initSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  ioInstance.on('connection', (socket) => {
    socket.on('join:location', (locationId) => {
      if (locationId) {
        socket.join(`location:${locationId}`);
      }
    });

    socket.on('leave:location', (locationId) => {
      if (locationId) {
        socket.leave(`location:${locationId}`);
      }
    });
  });

  return ioInstance;
};

const getIO = () => ioInstance;

const emitSlotUpdate = (slot, source = 'system') => {
  if (!ioInstance || !slot) return;
  const plain = typeof slot.toJSON === 'function' ? slot.toJSON() : slot;
  const payload = {
    locationId: plain.locationId,
    slot: plain,
    source,
    timestamp: new Date().toISOString(),
  };

  ioInstance.emit('slot:updated', payload);
  ioInstance.to(`location:${plain.locationId}`).emit('location:slot_updated', payload);
};

const emitSimulatorStatus = (status) => {
  if (!ioInstance) return;
  ioInstance.emit('simulator:status', status);
};

module.exports = {
  initSocket,
  getIO,
  emitSlotUpdate,
  emitSimulatorStatus,
};
