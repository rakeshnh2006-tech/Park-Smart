const {
  getStatus,
  startSimulator,
  stopSimulator,
  runSingleTick,
} = require('../services/sensorSimulator');

const getSimulatorStatus = (req, res) =>
  res.status(200).json({ simulator: getStatus() });

const start = (req, res) => {
  const intervalMs = req.body?.intervalMs ? Number(req.body.intervalMs) : undefined;
  const simulator = startSimulator(intervalMs);
  return res.status(200).json({ simulator });
};

const stop = (req, res) => {
  const simulator = stopSimulator();
  return res.status(200).json({ simulator });
};

const tick = async (req, res) => {
  const event = await runSingleTick();
  return res.status(200).json({
    event,
    simulator: getStatus(),
  });
};

module.exports = {
  getSimulatorStatus,
  start,
  stop,
  tick,
};
