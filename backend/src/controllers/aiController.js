const env = require('../config/env');
const { ParkingSlot } = require('../models');

const fetchWithTimeout = async (url, options = {}, timeoutMs = 3000) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
};

const getAiHealth = async (req, res) => {
  try {
    const response = await fetchWithTimeout(`${env.aiServiceUrl}/health`);
    if (!response.ok) {
      return res.status(503).json({
        connected: false,
        url: env.aiServiceUrl,
        message: `AI service returned HTTP ${response.status}`,
      });
    }
    const data = await response.json();
    return res.status(200).json({
      connected: true,
      url: env.aiServiceUrl,
      service: data,
    });
  } catch {
    return res.status(200).json({
      connected: false,
      url: env.aiServiceUrl,
      message:
        'Python Flask AI service is not running locally. Start it from ai-service/ to enable live ML predictions.',
    });
  }
};

const predictDemand = async (req, res) => {
  const slots = await ParkingSlot.findAll({
    where: { isActive: true },
    attributes: ['status'],
  });

  const total = slots.length || 1;
  const used = slots.filter((s) =>
    ['occupied', 'reserved'].includes(s.status)
  ).length;
  const currentOccupancyPct = Math.round((used / total) * 100);

  const payload = {
    currentOccupancyPct,
    currentHour: new Date().getHours(),
    horizonHours: Math.min(24, Math.max(1, Number(req.body?.horizonHours || 6))),
    historicalSamples: Array.isArray(req.body?.historicalSamples)
      ? req.body.historicalSamples
      : undefined,
  };

  try {
    const response = await fetchWithTimeout(`${env.aiServiceUrl}/predict-demand`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const text = await response.text();
      return res.status(502).json({
        error: {
          message: `AI service error (${response.status}): ${text}`,
          statusCode: 502,
        },
      });
    }

    const forecast = await response.json();
    return res.status(200).json({ forecast });
  } catch {
    return res.status(503).json({
      error: {
        message: `AI service unreachable at ${env.aiServiceUrl}. Start the Flask app in ai-service/ to run demand prediction.`,
        statusCode: 503,
      },
    });
  }
};

module.exports = {
  getAiHealth,
  predictDemand,
};
