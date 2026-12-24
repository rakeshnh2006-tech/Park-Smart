const app = require('../backend/src/app');
const env = require('../backend/src/config/env');
const { initializeDatabase, sequelize } = require('../backend/src/config/database');
const { ParkingLocation } = require('../backend/src/models');
const { seedLocations, seedUsers } = require('../backend/src/scripts/seed');

let bootstrapPromise = null;

const ensureBootstrapped = () => {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      await initializeDatabase();
      await sequelize.sync();

      if (env.seed.autoSeedOnEmpty) {
        const count = await ParkingLocation.count();
        if (count === 0) {
          console.log('[VERCEL] Empty database detected — seeding initial parking locations...');
          await seedLocations();
          await seedUsers();
        }
      }
    })().catch((error) => {
      // Reset so next request can retry after transient failure
      bootstrapPromise = null;
      throw error;
    });
  }
  return bootstrapPromise;
};

module.exports = async (req, res) => {
  try {
    await ensureBootstrapped();
  } catch (error) {
    console.error('[VERCEL] Database bootstrap error:', error.message);
    return res.status(503).json({
      error: {
        message: 'Database initialization failed. Check DATABASE_URL and JWT_SECRET on Vercel.',
        statusCode: 503,
      },
    });
  }

  return app(req, res);
};
