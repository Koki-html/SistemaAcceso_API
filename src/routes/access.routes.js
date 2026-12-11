const express = require('express');
const router = express.Router();
const accessController = require('../controllers/access.controller');
const requireDeviceApiKey = require('../middleware/device-auth.middleware');
const { authenticate, requirePermission } = require('../middleware/auth.middleware');

// Verifica el estado de una credencial RFID.
router.post('/verifyState', requireDeviceApiKey, accessController.verify);

// Registra un intento de acceso RFID.
router.post('/log', requireDeviceApiKey, accessController.log);

// La identidad del usuario se obtiene del JWT; la app solo envía el tipo de evento.
router.post(
    '/manual',
    authenticate,
    requirePermission('barrier:operate'),
    accessController.requestManualAccess
);

// Arduino consulta el evento manual pendiente más antiguo.
router.get('/pending', requireDeviceApiKey, accessController.getPendingManualAccess);

// Arduino informa si el evento fue permitido o denegado.
router.patch(
    '/events/:event_id/status',
    requireDeviceApiKey,
    accessController.updateAccessEventStatus
);

// Consulta los 100 eventos de acceso más recientes.
router.get(
    '/logs',
    authenticate,
    requirePermission('access:read'),
    accessController.getLogs
);

// La app consulta la última posición reportada.
router.get(
    '/barrier/status',
    authenticate,
    requirePermission('barrier:read'),
    accessController.getBarrierStatus
);

// Solo el dispositivo puede reportar cambios de posición.
router.patch('/barrier/status', requireDeviceApiKey, accessController.updateBarrierStatus);

module.exports = router;