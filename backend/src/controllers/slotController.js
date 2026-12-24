const { ParkingSlot, SLOT_TYPES, SLOT_STATUSES } = require('../models');
const AppError = require('../utils/appError');
const { emitSlotUpdate } = require('../services/socketService');

const parseId = (rawId) => {
  const id = Number.parseInt(rawId, 10);
  if (Number.isNaN(id) || id <= 0) {
    throw new AppError('Invalid slot ID.', 400);
  }
  return id;
};

const updateSlot = async (req, res) => {
  const slotId = parseId(req.params.id);
  const slot = await ParkingSlot.findByPk(slotId);

  if (!slot) {
    throw new AppError('Parking slot not found.', 404);
  }

  const { slotNumber, floor, slotType, status, isActive } = req.body || {};
  const updates = {};

  if (typeof slotNumber !== 'undefined') {
    if (typeof slotNumber !== 'string' || !slotNumber.trim()) {
      throw new AppError('slotNumber must be a non-empty string.', 400);
    }
    updates.slotNumber = slotNumber.trim().toUpperCase();
  }

  if (typeof floor !== 'undefined') {
    if (typeof floor !== 'string' || !floor.trim()) {
      throw new AppError('floor must be a non-empty string.', 400);
    }
    updates.floor = floor.trim();
  }

  if (typeof slotType !== 'undefined') {
    if (!SLOT_TYPES.includes(slotType)) {
      throw new AppError(`Invalid slotType. Use one of: ${SLOT_TYPES.join(', ')}.`, 400);
    }
    updates.slotType = slotType;
  }

  if (typeof status !== 'undefined') {
    if (!SLOT_STATUSES.includes(status)) {
      throw new AppError(`Invalid status. Use one of: ${SLOT_STATUSES.join(', ')}.`, 400);
    }
    updates.status = status;
  }

  if (typeof isActive !== 'undefined') {
    updates.isActive = Boolean(isActive);
  }

  await slot.update(updates);
  emitSlotUpdate(slot, 'admin');

  return res.status(200).json({ slot });
};

const deleteSlot = async (req, res) => {
  const slotId = parseId(req.params.id);
  const slot = await ParkingSlot.findByPk(slotId);

  if (!slot) {
    throw new AppError('Parking slot not found.', 404);
  }

  await slot.destroy();

  return res.status(200).json({
    message: 'Parking slot deleted successfully.',
    id: slotId,
  });
};

module.exports = {
  updateSlot,
  deleteSlot,
};
