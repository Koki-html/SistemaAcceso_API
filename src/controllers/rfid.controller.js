const rfidService = require('../services/rfid.service');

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
        const { uid, id_sensor } = req.body || {};

        if (
            typeof uid !== 'string' ||
            !uid.trim() ||
            !Number.isInteger(Number(id_sensor)) ||
            Number(id_sensor) <= 0
        ) {
            return res.status(400).json({
                message: 'uid e id_sensor válido son requeridos'
            });
        }

        const result = await rfidService.registerNewCredential(
            uid.trim().toUpperCase().replace(/\s+/g, ' '),
            Number(id_sensor)
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: 'No se encontró un sensor pendiente con ese id_sensor'
            });
        }

        return res.status(200).json({
            message: 'Credencial registrada correctamente',
            data: result
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Error al registrar la credencial'
        });
    }
}

module.exports = { verify, Register };