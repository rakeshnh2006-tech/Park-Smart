const fs = require('fs');
const path = require('path');
const { Sequelize } = require('sequelize');
const env = require('./env');

const backendRoot = path.resolve(__dirname, '../..');

const buildSequelizeInstance = () => {
  const loggingOption = env.db.logging ? (msg) => console.log(`[DB] ${msg}`) : false;

  if (env.db.dialect === 'postgres' || env.db.dialect === 'postgresql') {
    if (!env.db.url) {
      throw new Error(
        'DATABASE_URL (or POSTGRES_URL) must be set when using PostgreSQL.'
      );
    }

    // Explicit require ensures serverless bundlers (e.g. Vercel NFT) include pg
    const pg = require('pg');

    return new Sequelize(env.db.url, {
      dialect: 'postgres',
      dialectModule: pg,
      logging: loggingOption,
      dialectOptions: env.db.ssl
        ? {
            ssl: {
              require: true,
              rejectUnauthorized: false,
            },
          }
        : {},
      pool: {
        max: env.isVercel ? 2 : 10,
        min: 0,
        acquire: 30000,
        idle: 10000,
      },
    });
  }

  if (env.db.dialect === 'sqlite') {
    const storagePath = path.isAbsolute(env.db.storage)
      ? env.db.storage
      : path.resolve(backendRoot, env.db.storage);

    const storageDir = path.dirname(storagePath);
    if (!fs.existsSync(storageDir)) {
      fs.mkdirSync(storageDir, { recursive: true });
    }

    return new Sequelize({
      dialect: 'sqlite',
      storage: storagePath,
      logging: loggingOption,
    });
  }

  if (env.db.dialect === 'mysql') {
    const requiredVars = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
    const missing = requiredVars.filter((key) => !process.env[key]);

    if (missing.length > 0) {
      throw new Error(
        `Missing required MySQL environment variables: ${missing.join(', ')}`
      );
    }

    return new Sequelize(env.db.name, env.db.user, env.db.password, {
      host: env.db.host,
      port: env.db.port,
      dialect: 'mysql',
      logging: loggingOption,
      pool: {
        max: 10,
        min: 0,
        acquire: 30000,
        idle: 10000,
      },
    });
  }

  throw new Error(
    `Unsupported DB_DIALECT "${env.db.dialect}". Supported dialects: postgres, sqlite, mysql.`
  );
};

const sequelize = buildSequelizeInstance();

const testConnection = async () => {
  await sequelize.authenticate();
  return {
    dialect: sequelize.getDialect(),
    connected: true,
  };
};

const initializeDatabase = async () => {
  await testConnection();
  return sequelize;
};

module.exports = {
  sequelize,
  testConnection,
  initializeDatabase,
};
