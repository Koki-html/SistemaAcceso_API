const accessService = require('../services/access.service');

// Verifica el UID enviado por el lector y devuelve si el sensor está activo.
async function verify(req, res) {
    try {
        const { uid } = req.body;

        if (!uid) {
            return res.status(400).json({
                authorized: false,
                message: 'UID requerido'
            });
        }

        const result = await accessService.verifySensorCredential(uid);

        return res.status(200).json(result);

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            authorized: false,
            message: 'Error interno del servidor'
        });
    }
}

// Registra un intento RFID usando el UID y la autorización informados en la petición.
async function log(req, res) {
    try {
        const { uid, authorized } = req.body;

        if (
            typeof uid !== 'string' ||
            !uid.trim() ||
            typeof authorized !== 'boolean'
        ) {
            return res.status(400).json({
                message: 'UID y authorized son requeridos'
            });
        }

        const result = await accessService.recordAccessAttempt(
            uid.trim().toUpperCase().replace(/\s+/g, ' '),
            authorized
        );

        return res.status(200).json(result);

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Error interno del servidor'
        });
    }
}

// Valida la identidad y el tipo de evento antes de crear una solicitud manual pendiente.
async function requestManualAccess(req, res) {
    try {
        const { tipo_evento } = req.body || {};

        if (!['APERTURA_MANUAL', 'CIERRE_MANUAL'].includes(tipo_evento)) {
            return res.status(400).json({
                message: 'tipo_evento debe ser APERTURA_MANUAL o CIERRE_MANUAL'
            });
        }

        const result = await accessService.registerManualAccessAttempt(
            req.user.id_usuario,
            tipo_evento
        );

        return res.status(result.success ? 201 : 403).json(result);
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Error al registrar la solicitud manual'
        });
    }
}

// Entrega a Arduino el evento manual pendiente más antiguo, si existe.
async function getPendingManualAccess(req, res) {
    try {
        const result = await accessService.findPendingManualAccessEvent();
        return res.status(200).json(result);
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Error al consultar solicitudes pendientes'
        });
    }
}

// Recibe de Arduino el resultado final del evento que acaba de procesar.
async function updateAccessEventStatus(req, res) {
    try {
        const eventId = Number(req.params.event_id);
        const { resultado } = req.body || {};

        if (!Number.isInteger(eventId) || eventId <= 0) {
            return res.status(400).json({
                message: 'event_id debe ser un entero positivo'
            });
        }

        if (!['PERMITIDO', 'DENEGADO'].includes(resultado)) {
            return res.status(400).json({
                message: 'resultado debe ser PERMITIDO o DENEGADO'
            });
        }

        const result = await accessService.updateAccessEventStatus(
            eventId,
            resultado
        );

        return res.status(result.success ? 200 : 404).json(result);
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Error al actualizar el estado del evento'
        });
    }
}

// Devuelve el historial reciente de eventos de acceso.
async function getLogs(req, res) {
    try {
        const result = await accessService.getAccessLogs(
            req.user.id_departamento
        );
        return res.status(200).json(result);
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Error interno del servidor'
        });
    }
}

// Devuelve la última posición que reportó el NodeMCU.
async function getBarrierStatus(req, res) {
    try {
        const result = await accessService.getBarrierStatus();

        if (!result) {
            return res.status(503).json({
                message: 'El estado de la barrera aún no está inicializado'
            });
        }

        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Error al consultar el estado de la barrera'
        });
    }
}

// Recibe del NodeMCU el estado resultante del último movimiento del servo.
async function updateBarrierStatus(req, res) {
    const { estado } = req.body || {};

    if (!['LEVANTADA', 'BAJADA'].includes(estado)) {
        return res.status(400).json({
            message: 'estado debe ser LEVANTADA o BAJADA'
        });
    }

    try {
        const result = await accessService.updateBarrierStatus(estado);

        return res.status(200).json({
            message: 'Estado de la barrera actualizado',
            data: result
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Error al actualizar el estado de la barrera'
        });
    }
}

module.exports = {
    verify,
    log,
    requestManualAccess,
    getPendingManualAccess,
    updateAccessEventStatus,
    getLogs,
    getBarrierStatus,
    updateBarrierStatus
};