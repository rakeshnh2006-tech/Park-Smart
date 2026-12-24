const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const routes = require('./routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Basic security headers
app.use(helmet());

// Cross-Origin Resource Sharing (allows configured origins + same-host Vercel previews)
app.use((req, res, next) => {
  const host = req.headers.host;
  const corsMiddleware = cors({
    origin: (origin, callback) => {
      if (!origin || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (host && (origin === `https://${host}` || origin === `http://${host}`)) {
        return callback(null, true);
      }
      if (env.isVercel && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
        return callback(null, true);
      }
      const corsError = new Error('Origin not allowed by CORS policy.');
      corsError.statusCode = 403;
      return callback(corsError);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  return corsMiddleware(req, res, next);
});

// Request body parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Root service info
app.get('/', (req, res) => {
  res.status(200).json({
    application: env.appName,
    status: 'ok',
    apiVersion: env.apiVersion,
    health: '/api/health',
  });
});

// API routes
app.use('/api', routes);

// 404 & centralized error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
