const crypto = require('crypto');
const env = require('../config/env');
const AppError = require('../utils/appError');

const getSigningSecret = () =>
  env.razorpay.isConfigured ? env.razorpay.keySecret : env.jwt.secret;

const computeSignature = (orderId, paymentId) =>
  crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

const verifySignature = (orderId, paymentId, providedSignature) => {
  if (!orderId || !paymentId || !providedSignature) return false;
  const expected = computeSignature(orderId, paymentId);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(String(providedSignature), 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
};

const createGatewayOrder = async ({ amount, currency = 'INR', receipt }) => {
  const amountInPaise = Math.round(Number(amount) * 100);

  if (env.razorpay.isConfigured) {
    const authHeader = Buffer.from(
      `${env.razorpay.keyId}:${env.razorpay.keySecret}`
    ).toString('base64');

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency,
        receipt,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new AppError(
        `Razorpay order creation failed (${response.status}): ${errorText}`,
        502
      );
    }

    const order = await response.json();
    return {
      provider: 'razorpay_test',
      orderId: order.id,
      amountInPaise: order.amount,
      currency: order.currency,
      keyId: env.razorpay.keyId,
    };
  }

  // Local software-only sandbox mode when Razorpay test credentials are omitted
  const orderId = `order_sbx_${crypto.randomBytes(10).toString('hex')}`;
  return {
    provider: 'sandbox_test',
    orderId,
    amountInPaise,
    currency,
    keyId: null,
  };
};

module.exports = {
  createGatewayOrder,
  computeSignature,
  verifySignature,
};
