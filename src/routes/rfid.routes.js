const express = require('express');
const router = express.Router();
const rfidController = require('../controllers/rfid.controller');   

// GET /api/access/ROUTE
router.get('/verifyPending', rfidController.verify);
// POST /api/access/ROUTE
router.post('/registerRFID', rfidController.Register);

// Cambia el estado administrativo de un sensor enrolado.
router.patch('/sensors/:sensor_id/status', rfidController.updateSensorStatus);


module.exports = router;