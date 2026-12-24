const express = require('express');
const {
  createOrder,
  verifyPayment,
  sandboxPay,
} = require('../controllers/paymentController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/create-order', authenticate, createOrder);
router.post('/verify', authenticate, verifyPayment);
router.post('/sandbox-pay', authenticate, sandboxPay);

module.exports = router;
