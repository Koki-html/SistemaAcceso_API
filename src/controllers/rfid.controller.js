const rfidService = require('../services/rfid.service');

async function listSensors(req, res) {
    try {
        const sensors = await rfidService.findSensorsByDepartment(
            req.user.id_departamento
        );

        return res.status(200).json({
            success: true,
            data: sensors
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: 'Error al consultar los sensores del departamento'
        });
    }
}

async function createPendingSensor(req, res) {
    const body = req.body || {};
    const userId = Number(body.id_usuario);
    const type = body.tipo;

    if (
        Object.keys(body).some((field) => !['id_usuario', 'tipo'].includes(field)) ||
        !Number.isSafeInteger(userId) ||
        userId <= 0 ||
        !['LLAVERO', 'TARJETA'].includes(type)
    ) {
        return res.status(400).json({
            message: 'id_usuario válido y tipo LLAVERO o TARJETA son requeridos'
        });
    }

    try {
        const sensor = await rfidService.createPendingSensorForUser({
            userId,
            departmentId: req.user.id_departamento,
            type
        });

        if (!sensor) {
            return res.status(404).json({
                message: 'No se encontró un usuario activo en tu departamento'
            });
        }

        return res.status(201).json({
            message: 'Enrolamiento pendiente; presenta la tarjeta al lector',
            data: sensor
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Error al iniciar el enrolamiento RFID'
        });
    }
}

async function verify(req, res) {
    try {
        const result = await rfidService.verifyPendingRegistration();

        if (!result) {
            return res.status(200).json({
                pending: false,
                message: 'No hay registros pendientes'
            });
        }

        return res.status(200).json({
            pending: true,
            data: result
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Error al verificar registros pendientes'
        });
    }
}

async function Register(req, res) {
    try {
        const { uid, id_sensor, id_usuario } = req.body || {};

        if (
            typeof uid !== 'string' ||
            !uid.trim() ||
            !Number.isSafeInteger(Number(id_sensor)) ||
            Number(id_sensor) <= 0 ||
            !Number.isSafeInteger(Number(id_usuario)) ||
            Number(id_usuario) <= 0
        ) {
            return res.status(400).json({
                message: 'uid, id_sensor e id_usuario válidos son requeridos'
            });
        }

        const result = await rfidService.registerNewCredential(
            uid.trim().toUpperCase().replace(/\s+/g, ' '),
            Number(id_sensor),
            Number(id_usuario)
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'No se encontró un sensor pendiente compatible con el usuario y departamento indicados'
            });
        }

        return res.status(200).json({
            message: 'Credencial registrada correctamente',
            data: result
        });
    } catch (error) {
        console.error(error);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'El UID ya está asociado a otro sensor'
            });
        }

        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(404).json({
                message: 'No se encontró el usuario indicado'
            });
        }

        return res.status(500).json({
            message: 'Error al registrar la credencial'
        });
    }
}

async function updateSensorStatus(req, res) {
    const sensorId = Number(req.params.sensor_id);
    const { estado } = req.body || {};
    const allowedStates = ['ACTIVO', 'INACTIVO', 'PERDIDO', 'BLOQUEADO'];

    if (!Number.isInteger(sensorId) || sensorId <= 0) {
        return res.status(400).json({
            message: 'sensor_id debe ser un entero positivo'
        });
    }

    if (!allowedStates.includes(estado)) {
        return res.status(400).json({
            message: 'estado debe ser ACTIVO, INACTIVO, PERDIDO o BLOQUEADO'
        });
    }

    try {
        const result = await rfidService.updateSensorStatus(
            sensorId,
            estado,
            req.user.id_departamento
        );

        if (!result) {
            return res.status(404).json({
                message: 'No se encontró el sensor'
            });
        }

        if (result.pending) {
            return res.status(409).json({
                message: 'El sensor debe completar su enrolamiento antes de cambiar de estado'
            });
        }

        return res.status(200).json({
            message: 'Estado del sensor actualizado',
            data: result
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Error al actualizar el estado del sensor'
        });
    }
}

async function reassignSensorOwner(req, res) {
    const sensorId = Number(req.params.sensor_id);
    const body = req.body || {};
    const userId = Number(body.id_usuario);

    if (
        !Number.isSafeInteger(sensorId) ||
        sensorId <= 0 ||
        Object.keys(body).length !== 1 ||
        !Object.prototype.hasOwnProperty.call(body, 'id_usuario') ||
        !Number.isSafeInteger(userId) ||
        userId <= 0
    ) {
        return res.status(400).json({
            message: 'sensor_id e id_usuario deben ser enteros positivos'
        });
    }

    try {
        const result = await rfidService.reassignSensorOwner(
            sensorId,
            userId,
            req.user.id_departamento,
            req.user.id_usuario
        );

        if (!result) {
            return res.status(404).json({
                message: 'No se encontró el sensor'
            });
        }

        if (result.pending) {
            return res.status(409).json({
                message: 'El sensor debe completar su enrolamiento antes de reasignarlo'
            });
        }

        if (result.invalidUser) {
            return res.status(404).json({
                message: 'No se encontró un operador activo o tu cuenta administradora'
            });
        }

        return res.status(200).json({
            message: 'Tarjeta reasignada correctamente',
            data: result
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Error al reasignar la tarjeta'
        });
    }
}

module.exports = {
    listSensors,
    createPendingSensor,
    verify,
    Register,
    updateSensorStatus,
    reassignSensorOwner
};