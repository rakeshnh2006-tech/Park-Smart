const express = require('express');
const {
  getSimulatorStatus,
  start,
  stop,
  tick,
} = require('../controllers/simulatorController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorize('admin'));
router.get('/status', getSimulatorStatus);
router.post('/start', start);
router.post('/stop', stop);
router.post('/tick', tick);

module.exports = router;
