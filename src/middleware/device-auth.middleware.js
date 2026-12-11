const { timingSafeEqual } = require('crypto');

function requireDeviceApiKey(req, res, next) {
    const expectedKey = process.env.DEVICE_API_KEY;

    if (!expectedKey || !expectedKey.trim()) {
        return res.status(503).json({
            message: 'La autenticación del dispositivo no está configurada'
        });
    }

    const providedKey = req.get('x-device-api-key');

    if (typeof providedKey !== 'string') {
        return res.status(401).json({
            message: 'API key del dispositivo requerida'
        });
    }

    const expectedBuffer = Buffer.from(expectedKey);
    const providedBuffer = Buffer.from(providedKey);

    if (
        expectedBuffer.length !== providedBuffer.length ||
        !timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
        return res.status(401).json({
            message: 'API key del dispositivo inválida'
        });
    }

    return next();
}

module.exports = requireDeviceApiKey;
