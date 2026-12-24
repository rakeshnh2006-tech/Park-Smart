const env = require('../config/env');
const { testConnection } = require('../config/database');

const getHealth = async (req, res) => {
  let databaseStatus = 'connected';
  let httpStatus = 200;
  let serverStatus = 'ok';

  try {
    await testConnection();
  } catch (error) {
    databaseStatus = 'disconnected';
    serverStatus = 'degraded';
    httpStatus = 503;
  }

  return res.status(httpStatus).json({
    application: env.appName,
    status: serverStatus,
    apiVersion: env.apiVersion,
    timestamp: new Date().toISOString(),
    database: databaseStatus,
  });
};

module.exports = {
  getHealth,
};
