const express = require('express');
const router = express.Router();
const rfidController = require('../controllers/rfid.controller');   
const { authenticate, requirePermission } = require('../middleware/auth.middleware');
const requireDeviceApiKey = require('../middleware/device-auth.middleware');

router.get(
    '/sensors',
    authenticate,
    requirePermission('sensors:read'),
    rfidController.listSensors
);

router.post(
    '/sensors/pending',
    authenticate,
    requirePermission('sensors:enroll'),
    rfidController.createPendingSensor
);

// GET /api/rfid/verifyPending
router.get('/verifyPending', requireDeviceApiKey, rfidController.verify);
// POST /api/rfid/registerRFID
router.post('/registerRFID', requireDeviceApiKey, rfidController.Register);

// Cambia el estado administrativo de un sensor enrolado.
router.patch(
    '/sensors/:sensor_id/status',
    authenticate,
    requirePermission('sensors:status'),
    rfidController.updateSensorStatus
);

router.patch(
    '/sensors/:sensor_id/owner',
    authenticate,
    requirePermission('sensors:reassign'),
    rfidController.reassignSensorOwner
);


module.exports = router;