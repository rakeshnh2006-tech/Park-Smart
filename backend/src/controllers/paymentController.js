const crypto = require('crypto');
const env = require('../config/env');
const { sequelize, Booking, Payment, ParkingSlot } = require('../models');
const AppError = require('../utils/appError');
const {
  createGatewayOrder,
  computeSignature,
  verifySignature,
} = require('../services/paymentService');
const { formatBooking, bookingIncludes } = require('./bookingController');

const parseId = (rawId, label = 'ID') => {
  const id = Number.parseInt(rawId, 10);
  if (Number.isNaN(id) || id <= 0) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return id;
};

const finalizePaidOrder = async ({ paymentId, orderId, signature, outcome = 'paid' }) =>
  sequelize.transaction(async (transaction) => {
    const payment = await Payment.findOne({
      where: { orderId },
      include: [
        {
          model: Booking,
          as: 'booking',
          include: [{ model: ParkingSlot, as: 'slot' }],
        },
      ],
      transaction,
    });

    if (!payment) {
      throw new AppError('Payment order not found.', 404);
    }

    if (payment.status === 'paid') {
      const booking = await Booking.findByPk(payment.bookingId, {
        include: bookingIncludes,
        transaction,
      });
      return { payment, booking };
    }

    if (outcome === 'failed') {
      await payment.update({ status: 'failed' }, { transaction });
      const booking = await Booking.findByPk(payment.bookingId, {
        include: bookingIncludes,
        transaction,
      });
      return { payment, booking };
    }

    await payment.update(
      {
        paymentId,
        signature,
        status: 'paid',
        paidAt: new Date(),
      },
      { transaction }
    );

    if (payment.booking && payment.booking.status === 'pending_payment') {
      await payment.booking.update({ status: 'confirmed' }, { transaction });
      if (payment.booking.slot && payment.booking.slot.status === 'available') {
        await payment.booking.slot.update({ status: 'reserved' }, { transaction });
      }
    }

    const booking = await Booking.findByPk(payment.bookingId, {
      include: bookingIncludes,
      transaction,
    });

    return { payment, booking };
  });

const createOrder = async (req, res) => {
  const bookingId = parseId(req.body?.bookingId, 'booking ID');
  const booking = await Booking.findByPk(bookingId);

  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  if (booking.userId !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to pay for this booking.', 403);
  }

  if (booking.status !== 'pending_payment') {
    throw new AppError(
      `Booking is "${booking.status}" and does not require payment.`,
      409
    );
  }

  const gatewayOrder = await createGatewayOrder({
    amount: booking.totalAmount,
    currency: 'INR',
    receipt: booking.bookingCode,
  });

  const payment = await Payment.create({
    bookingId: booking.id,
    userId: req.user.id,
    provider: gatewayOrder.provider,
    orderId: gatewayOrder.orderId,
    amount: booking.totalAmount,
    currency: gatewayOrder.currency,
    status: 'created',
  });

  return res.status(201).json({
    payment: {
      id: payment.id,
      orderId: payment.orderId,
      provider: payment.provider,
      amount: Number(payment.amount),
      currency: payment.currency,
      status: payment.status,
    },
    order: {
      id: gatewayOrder.orderId,
      amountInPaise: gatewayOrder.amountInPaise,
      currency: gatewayOrder.currency,
      provider: gatewayOrder.provider,
      keyId: gatewayOrder.keyId,
    },
  });
};

const verifyPayment = async (req, res) => {
  const { orderId, paymentId, signature } = req.body || {};

  if (!orderId || !paymentId || !signature) {
    throw new AppError('orderId, paymentId, and signature are required.', 400);
  }

  const existing = await Payment.findOne({ where: { orderId } });
  if (!existing) {
    throw new AppError('Payment order not found.', 404);
  }

  if (existing.userId !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to verify this payment.', 403);
  }

  if (!verifySignature(orderId, paymentId, signature)) {
    throw new AppError('Payment signature verification failed.', 400);
  }

  const { payment, booking } = await finalizePaidOrder({
    orderId,
    paymentId,
    signature,
    outcome: 'paid',
  });

  return res.status(200).json({
    verified: true,
    payment: {
      id: payment.id,
      orderId: payment.orderId,
      paymentId: payment.paymentId,
      provider: payment.provider,
      amount: Number(payment.amount),
      currency: payment.currency,
      status: payment.status,
      paidAt: payment.paidAt,
    },
    booking: await formatBooking(booking, true),
  });
};

const sandboxPay = async (req, res) => {
  if (env.razorpay.isConfigured) {
    throw new AppError(
      'Sandbox payment endpoint is disabled when Razorpay credentials are configured.',
      403
    );
  }

  const { orderId, outcome = 'paid' } = req.body || {};
  if (!orderId || typeof orderId !== 'string') {
    throw new AppError('orderId is required.', 400);
  }
  if (!['paid', 'failed'].includes(outcome)) {
    throw new AppError('outcome must be either "paid" or "failed".', 400);
  }

  const existing = await Payment.findOne({ where: { orderId } });
  if (!existing) {
    throw new AppError('Payment order not found.', 404);
  }
  if (existing.provider !== 'sandbox_test') {
    throw new AppError('Only sandbox_test orders can use the sandbox payment endpoint.', 400);
  }
  if (existing.userId !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to process this payment.', 403);
  }

  const simulatedPaymentId = `pay_sbx_${crypto.randomBytes(8).toString('hex')}`;
  const signature = computeSignature(orderId, simulatedPaymentId);

  const { payment, booking } = await finalizePaidOrder({
    orderId,
    paymentId: outcome === 'paid' ? simulatedPaymentId : null,
    signature: outcome === 'paid' ? signature : null,
    outcome,
  });

  return res.status(200).json({
    mode: 'sandbox_test',
    payment: {
      id: payment.id,
      orderId: payment.orderId,
      paymentId: payment.paymentId,
      provider: payment.provider,
      amount: Number(payment.amount),
      currency: payment.currency,
      status: payment.status,
      paidAt: payment.paidAt,
    },
    booking: await formatBooking(booking, outcome === 'paid'),
  });
};

module.exports = {
  createOrder,
  verifyPayment,
  sandboxPay,
};
