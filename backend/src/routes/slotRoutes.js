const express = require('express');
const { updateSlot, deleteSlot } = require('../controllers/slotController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.patch('/:id', authenticate, authorize('admin'), updateSlot);
router.delete('/:id', authenticate, authorize('admin'), deleteSlot);

module.exports = router;
