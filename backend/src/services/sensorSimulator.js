const { Op } = require('sequelize');
const { ParkingSlot, ParkingLocation } = require('../models');
const { emitSlotUpdate, emitSimulatorStatus } = require('./socketService');

const MIN_INTERVAL_MS = 2000;
const MAX_INTERVAL_MS = 60000;
const DEFAULT_INTERVAL_MS = 5000;
const MAX_RECENT_EVENTS = 15;

let timer = null;
let state = {
  running: false,
  intervalMs: DEFAULT_INTERVAL_MS,
  ticks: 0,
  lastTickAt: null,
  recentEvents: [],
};

const getStatus = () => ({
  ...state,
  recentEvents: [...state.recentEvents],
});

const runSingleTick = async () => {
  // Only toggle available <-> occupied slots so active bookings (reserved) and maintenance are untouched
  const candidates = await ParkingSlot.findAll({
    where: {
      isActive: true,
      status: { [Op.in]: ['available', 'occupied'] },
    },
    include: [
      {
        model: ParkingLocation,
        as: 'location',
        attributes: ['id', 'name'],
        where: { isActive: true },
      },
    ],
  });

  if (candidates.length === 0) {
    return null;
  }

  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  const previousStatus = chosen.status;
  const nextStatus = previousStatus === 'available' ? 'occupied' : 'available';

  await chosen.update({ status: nextStatus });

  const event = {
    slotId: chosen.id,
    slotNumber: chosen.slotNumber,
    locationId: chosen.locationId,
    locationName: chosen.location?.name || `Location #${chosen.locationId}`,
    previousStatus,
    nextStatus,
    timestamp: new Date().toISOString(),
  };

  state.ticks += 1;
  state.lastTickAt = event.timestamp;
  state.recentEvents = [event, ...state.recentEvents].slice(0, MAX_RECENT_EVENTS);

  emitSlotUpdate(chosen, 'simulator');
  emitSimulatorStatus(getStatus());

  return event;
};

const startSimulator = (requestedIntervalMs) => {
  if (typeof requestedIntervalMs === 'number' && !Number.isNaN(requestedIntervalMs)) {
    state.intervalMs = Math.min(
      MAX_INTERVAL_MS,
      Math.max(MIN_INTERVAL_MS, Math.round(requestedIntervalMs))
    );
  }

  if (timer) {
    clearInterval(timer);
    timer = null;
  }

  state.running = true;
  timer = setInterval(() => {
    runSingleTick().catch((err) => {
      console.error('[SIMULATOR] Tick failed:', err.message);
    });
  }, state.intervalMs);

  emitSimulatorStatus(getStatus());
  return getStatus();
};

const stopSimulator = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  state.running = false;
  emitSimulatorStatus(getStatus());
  return getStatus();
};

module.exports = {
  getStatus,
  startSimulator,
  stopSimulator,
  runSingleTick,
};
