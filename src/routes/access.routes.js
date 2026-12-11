const express = require('express');
const router = express.Router();
const accessController = require('../controllers/access.controller');

// Verifica el estado de una credencial RFID.
router.post('/verifyState', accessController.verify);

// Registra un intento de acceso RFID.
router.post('/log', accessController.log);

// La app solicita una apertura o cierre manual enviando user_ID y tipo_evento.
router.post('/manual', accessController.requestManualAccess);

// Arduino consulta el evento manual pendiente más antiguo.
router.get('/pending', accessController.getPendingManualAccess);

// Arduino informa si el evento fue permitido o denegado.
router.patch('/events/:event_id/status', accessController.updateAccessEventStatus);

// Consulta los 100 eventos de acceso más recientes.
router.get('/logs', accessController.getLogs);

module.exports = router;