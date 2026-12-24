const express = require('express');
const {
  createBooking,
  listMyBookings,
  listAllBookings,
  getBookingById,
  cancelBooking,
  verifyQr,
} = require('../controllers/bookingController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Specific routes before :id
router.get('/my', authenticate, listMyBookings);
router.post('/verify-qr', authenticate, authorize('admin'), verifyQr);

// General & admin routes
router.post('/', authenticate, createBooking);
router.get('/', authenticate, authorize('admin'), listAllBookings);
router.get('/:id', authenticate, getBookingById);
router.post('/:id/cancel', authenticate, cancelBooking);

module.exports = router;
