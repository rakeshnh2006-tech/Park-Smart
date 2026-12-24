const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  sequelize,
  Booking,
  BOOKING_STATUSES,
  Payment,
  ParkingLocation,
  ParkingSlot,
  User,
} = require('../models');
const AppError = require('../utils/appError');
const { generateBookingQrDataUrl } = require('../services/qrService');
const { emitSlotUpdate } = require('../services/socketService');

const ACTIVE_BOOKING_STATUSES = ['pending_payment', 'confirmed', 'checked_in'];
const MIN_DURATION_MINUTES = 15;
const MAX_DURATION_DAYS = 7;

const bookingIncludes = [
  {
    model: ParkingLocation,
    as: 'location',
    attributes: ['id', 'name', 'address', 'city', 'hourlyRate', 'operatingHours'],
  },
  {
    model: ParkingSlot,
    as: 'slot',
    attributes: ['id', 'slotNumber', 'floor', 'slotType', 'status'],
  },
  {
    model: User,
    as: 'user',
    attributes: ['id', 'name', 'email', 'role'],
  },
  {
    model: Payment,
    as: 'payments',
    required: false,
  },
];

const parseId = (rawId, label = 'ID') => {
  const id = Number.parseInt(rawId, 10);
  if (Number.isNaN(id) || id <= 0) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return id;
};

const generateBookingCode = () =>
  `PS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

const generateQrToken = () =>
  `qrt_${crypto.randomBytes(20).toString('hex')}`;

const formatBooking = async (booking, includeQr = false) => {
  const json = booking.toJSON();
  const formatted = {
    ...json,
    totalAmount: Number(json.totalAmount),
    payments: (json.payments || []).map((p) => ({
      ...p,
      amount: Number(p.amount),
      signature: undefined,
    })),
  };

  if (
    includeQr &&
    ['confirmed', 'checked_in', 'completed'].includes(json.status)
  ) {
    formatted.qrCodeDataUrl = await generateBookingQrDataUrl(json);
  }

  return formatted;
};

const createBooking = async (req, res) => {
  const { slotId, vehicleNumber, startTime, endTime } = req.body || {};

  const parsedSlotId = parseId(slotId, 'slot ID');

  if (!vehicleNumber || typeof vehicleNumber !== 'string' || vehicleNumber.trim().length < 3) {
    throw new AppError('A valid vehicle number is required (at least 3 characters).', 400);
  }

  const start = new Date(startTime);
  const end = new Date(endTime);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError('Valid startTime and endTime ISO timestamps are required.', 400);
  }

  const durationMs = end.getTime() - start.getTime();
  if (durationMs < MIN_DURATION_MINUTES * 60 * 1000) {
    throw new AppError(`Booking duration must be at least ${MIN_DURATION_MINUTES} minutes.`, 400);
  }

  if (durationMs > MAX_DURATION_DAYS * 24 * 60 * 60 * 1000) {
    throw new AppError(`Booking duration cannot exceed ${MAX_DURATION_DAYS} days.`, 400);
  }

  const created = await sequelize.transaction(async (transaction) => {
    const slot = await ParkingSlot.findByPk(parsedSlotId, {
      include: [{ model: ParkingLocation, as: 'location' }],
      transaction,
    });

    if (!slot || !slot.isActive || !slot.location || !slot.location.isActive) {
      throw new AppError('Selected parking slot is unavailable.', 404);
    }

    if (slot.status === 'maintenance') {
      throw new AppError('This slot is currently under maintenance.', 409);
    }

    if (slot.status === 'occupied') {
      throw new AppError('This slot is currently occupied.', 409);
    }

    const overlapping = await Booking.findOne({
      where: {
        slotId: slot.id,
        status: { [Op.in]: ACTIVE_BOOKING_STATUSES },
        startTime: { [Op.lt]: end },
        endTime: { [Op.gt]: start },
      },
      transaction,
    });

    if (overlapping) {
      throw new AppError(
        'This slot already has an overlapping booking for the selected time window.',
        409
      );
    }

    const durationHours = Number((durationMs / (1000 * 60 * 60)).toFixed(2));
    const billableHours = Math.max(1, Math.ceil(durationMs / (1000 * 60 * 60)));
    const totalAmount = Number((billableHours * Number(slot.location.hourlyRate)).toFixed(2));

    const booking = await Booking.create(
      {
        bookingCode: generateBookingCode(),
        userId: req.user.id,
        locationId: slot.locationId,
        slotId: slot.id,
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        startTime: start,
        endTime: end,
        durationHours,
        totalAmount,
        status: 'pending_payment',
        qrToken: generateQrToken(),
      },
      { transaction }
    );

    if (slot.status === 'available') {
      await slot.update({ status: 'reserved' }, { transaction });
    }

    const hydrated = await Booking.findByPk(booking.id, {
      include: bookingIncludes,
      transaction,
    });
    return { hydrated, updatedSlot: slot.status === 'reserved' ? slot : null };
  });

  if (created.updatedSlot) {
    emitSlotUpdate(created.updatedSlot, 'booking');
  }

  return res.status(201).json({
    booking: await formatBooking(created.hydrated, false),
  });
};

const listMyBookings = async (req, res) => {
  const bookings = await Booking.findAll({
    where: { userId: req.user.id },
    include: bookingIncludes,
    order: [['createdAt', 'DESC']],
  });

  const formatted = await Promise.all(
    bookings.map((booking) => formatBooking(booking, false))
  );

  return res.status(200).json({ bookings: formatted });
};

const listAllBookings = async (req, res) => {
  const { status, locationId } = req.query;
  const where = {};

  if (typeof status === 'string' && status.trim()) {
    if (!BOOKING_STATUSES.includes(status.trim())) {
      throw new AppError(`Invalid status filter. Use one of: ${BOOKING_STATUSES.join(', ')}.`, 400);
    }
    where.status = status.trim();
  }

  if (typeof locationId === 'string' && locationId.trim()) {
    where.locationId = parseId(locationId, 'location ID');
  }

  const bookings = await Booking.findAll({
    where,
    include: bookingIncludes,
    order: [['createdAt', 'DESC']],
  });

  const formatted = await Promise.all(
    bookings.map((booking) => formatBooking(booking, false))
  );

  return res.status(200).json({ bookings: formatted });
};

const getBookingById = async (req, res) => {
  const bookingId = parseId(req.params.id, 'booking ID');
  const booking = await Booking.findByPk(bookingId, { include: bookingIncludes });

  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  if (booking.userId !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to view this booking.', 403);
  }

  return res.status(200).json({
    booking: await formatBooking(booking, true),
  });
};

const cancelBooking = async (req, res) => {
  const bookingId = parseId(req.params.id, 'booking ID');

  const updated = await sequelize.transaction(async (transaction) => {
    const booking = await Booking.findByPk(bookingId, {
      include: [
        { model: ParkingSlot, as: 'slot' },
        { model: Payment, as: 'payments' },
      ],
      transaction,
    });

    if (!booking) {
      throw new AppError('Booking not found.', 404);
    }

    if (booking.userId !== req.user.id && req.user.role !== 'admin') {
      throw new AppError('You do not have permission to cancel this booking.', 403);
    }

    if (!['pending_payment', 'confirmed'].includes(booking.status)) {
      throw new AppError(
        `Bookings in "${booking.status}" state cannot be cancelled.`,
        409
      );
    }

    await booking.update({ status: 'cancelled' }, { transaction });

    if (booking.payments?.length) {
      for (const payment of booking.payments) {
        if (payment.status === 'paid') {
          await payment.update({ status: 'refunded' }, { transaction });
        }
      }
    }

    if (booking.slot && booking.slot.status === 'reserved') {
      await booking.slot.update({ status: 'available' }, { transaction });
    }

    const hydrated = await Booking.findByPk(booking.id, {
      include: bookingIncludes,
      transaction,
    });
    return { hydrated, updatedSlot: booking.slot };
  });

  if (updated.updatedSlot) {
    emitSlotUpdate(updated.updatedSlot, 'booking_cancelled');
  }

  return res.status(200).json({
    booking: await formatBooking(updated.hydrated, false),
  });
};

const verifyQr = async (req, res) => {
  const { code, action = 'inspect' } = req.body || {};

  if (!code || typeof code !== 'string' || !code.trim()) {
    throw new AppError('Provide a booking code or QR token.', 400);
  }

  if (!['inspect', 'check_in', 'check_out'].includes(action)) {
    throw new AppError('Invalid action. Use inspect, check_in, or check_out.', 400);
  }

  let lookup = code.trim();
  // Support raw JSON payloads scanned directly from QR code
  if (lookup.startsWith('{')) {
    try {
      const parsed = JSON.parse(lookup);
      lookup = parsed.qrToken || parsed.bookingCode || lookup;
    } catch {
      // Keep original string if not valid JSON
    }
  }

  const result = await sequelize.transaction(async (transaction) => {
    const booking = await Booking.findOne({
      where: {
        [Op.or]: [
          { qrToken: lookup },
          { bookingCode: lookup.toUpperCase() },
        ],
      },
      include: bookingIncludes,
      transaction,
    });

    if (!booking) {
      throw new AppError('No booking matched the provided QR token or code.', 404);
    }

    if (action === 'check_in') {
      if (booking.status !== 'confirmed') {
        throw new AppError(
          `Cannot check in: booking status is "${booking.status}". Only confirmed bookings can check in.`,
          409
        );
      }

      await booking.update(
        { status: 'checked_in', checkedInAt: new Date() },
        { transaction }
      );
      if (booking.slot) {
        await booking.slot.update({ status: 'occupied' }, { transaction });
      }
    } else if (action === 'check_out') {
      if (booking.status !== 'checked_in') {
        throw new AppError(
          `Cannot check out: booking status is "${booking.status}". Only checked-in bookings can check out.`,
          409
        );
      }

      await booking.update(
        { status: 'completed', checkedOutAt: new Date() },
        { transaction }
      );
      if (booking.slot) {
        await booking.slot.update({ status: 'available' }, { transaction });
      }
    }

    const hydrated = await Booking.findByPk(booking.id, {
      include: bookingIncludes,
      transaction,
    });
    return { hydrated, updatedSlot: action !== 'inspect' ? booking.slot : null };
  });

  if (result.updatedSlot) {
    emitSlotUpdate(result.updatedSlot, `qr_${action}`);
  }

  return res.status(200).json({
    action,
    valid: ['confirmed', 'checked_in', 'completed'].includes(result.hydrated.status),
    booking: await formatBooking(result.hydrated, true),
  });
};

module.exports = {
  createBooking,
  listMyBookings,
  listAllBookings,
  getBookingById,
  cancelBooking,
  verifyQr,
  formatBooking,
  bookingIncludes,
};
