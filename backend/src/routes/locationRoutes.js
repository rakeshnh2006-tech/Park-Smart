const express = require('express');
const {
  listLocations,
  getLocationById,
  listLocationSlots,
  createLocation,
  updateLocation,
  deleteLocation,
  createSlot,
} = require('../controllers/locationController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Public discovery routes
router.get('/', listLocations);
router.get('/:id', getLocationById);
router.get('/:id/slots', listLocationSlots);

// Admin management routes
router.post('/', authenticate, authorize('admin'), createLocation);
router.put('/:id', authenticate, authorize('admin'), updateLocation);
router.delete('/:id', authenticate, authorize('admin'), deleteLocation);
router.post('/:id/slots', authenticate, authorize('admin'), createSlot);

module.exports = router;
