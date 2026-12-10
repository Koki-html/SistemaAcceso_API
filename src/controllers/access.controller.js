const accessService = require('../services/access.service');

async function verify(req, res) {
    try {
        const { uid } = req.body;

        if (!uid) {
            return res.status(400).json({
                authorized: false,
                message: 'UID requerido'
            });
        }

        const result = await accessService.verifyCard(uid);

        return res.status(200).json(result);

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            authorized: false,
            message: 'Error interno del servidor'
        });
    }
}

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

        const result = await accessService.logAccess(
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
module.exports = { verify, log };