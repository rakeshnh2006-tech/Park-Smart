const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { initializeDatabase, sequelize } = require('./config/database');
const { initSocket, getIO } = require('./services/socketService');
const { startSimulator, stopSimulator } = require('./services/sensorSimulator');
const { seedLocations, seedUsers } = require('./scripts/seed');
// Ensure Sequelize models and associations are registered before sync
const { ParkingLocation } = require('./models');

let server;

const startServer = async () => {
  try {
    await initializeDatabase();
    await sequelize.sync();
    console.log(`[DB] Connected and synchronized (${sequelize.getDialect()})`);

    if (env.seed.autoSeedOnEmpty) {
      const locationCount = await ParkingLocation.count();
      if (locationCount === 0) {
        console.log('[SEED] Database is empty; seeding initial parking locations...');
        await seedLocations();
        await seedUsers();
      }
    }

    server = http.createServer(app);
    initSocket(server);

    server.listen(env.port, () => {
      console.log(
        `[SERVER] ${env.appName} API v${env.apiVersion} listening on http://localhost:${env.port} (${env.nodeEnv})`
      );
      console.log('[SOCKET] Socket.IO initialized for real-time slot updates');
      if (env.simulator.autoStart) {
        startSimulator(env.simulator.intervalMs);
        console.log(
          `[SIMULATOR] Auto-started real-time sensor feed (${env.simulator.intervalMs}ms interval)`
        );
      }
    });

    server.on('error', (error) => {
      console.error(`[SERVER] Failed to listen on port ${env.port}: ${error.message}`);
      process.exit(1);
    });
  } catch (error) {
    console.error(`[STARTUP] Failed to initialize ${env.appName}:`, error.message);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`[SERVER] Received ${signal}. Shutting down gracefully...`);
  stopSimulator();

  const closeResources = async () => {
    try {
      const io = getIO();
      if (io) {
        io.close();
      }
      await sequelize.close();
      console.log('[DB] Connection closed.');
      process.exit(0);
    } catch (error) {
      console.error('[DB] Error closing connection:', error.message);
      process.exit(1);
    }
  };

  if (server) {
    server.close(closeResources);
  } else {
    await closeResources();
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
