const express = require('express');
const { getAiHealth, predictDemand } = require('../controllers/aiController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/health', getAiHealth);
router.post('/predict-demand', authenticate, authorize('admin'), predictDemand);

module.exports = router;
