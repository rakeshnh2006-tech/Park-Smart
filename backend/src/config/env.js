const crypto = require('crypto');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const parseBoolean = (value, fallback = false) => {
  if (typeof value === 'undefined') return fallback;
  return String(value).toLowerCase() === 'true';
};

const parsePort = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) || parsed <= 0 ? fallback : parsed;
};

const parseOrigins = (value) => {
  if (!value) return ['http://localhost:5173'];
  return value
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const isProduction = process.env.NODE_ENV === 'production';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret === 'replace_with_a_strong_random_secret') {
  if (isProduction) {
    throw new Error(
      'JWT_SECRET must be set to a strong random secret in production environment variables.'
    );
  }
  jwtSecret = crypto.randomBytes(48).toString('hex');
  console.warn(
    '[CONFIG] JWT_SECRET not set in backend/.env; using an ephemeral secret for this session. Tokens will reset on restart.'
  );
}

const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
const inferredDialect = databaseUrl ? 'postgres' : 'sqlite';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  isVercel: process.env.VERCEL === '1',
  port: parsePort(process.env.PORT, 5001),
  appName: process.env.APP_NAME || 'ParkSmart',
  apiVersion: process.env.API_VERSION || '1.0.0',
  corsOrigins: parseOrigins(process.env.CORS_ORIGIN),
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    isConfigured: Boolean(
      process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
    ),
  },
  aiServiceUrl: (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(
    /\/+$/,
    ''
  ),
  simulator: {
    autoStart: parseBoolean(process.env.AUTO_START_SIMULATOR, false),
    intervalMs: parsePort(process.env.SIMULATOR_INTERVAL_MS, 6000),
  },
  seed: {
    autoSeedOnEmpty: parseBoolean(process.env.AUTO_SEED_ON_EMPTY, Boolean(process.env.VERCEL)),
    autoSeedDemoUsers: parseBoolean(process.env.AUTO_SEED_DEMO_USERS, false),
  },
  db: {
    dialect: (process.env.DB_DIALECT || inferredDialect).toLowerCase(),
    url: databaseUrl,
    ssl: parseBoolean(process.env.DB_SSL, true),
    storage: process.env.DB_STORAGE || './data/parksmart.sqlite',
    host: process.env.DB_HOST,
    port: parsePort(process.env.DB_PORT, 3306),
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    logging: parseBoolean(process.env.DB_LOGGING, false),
  },
};

module.exports = env;
