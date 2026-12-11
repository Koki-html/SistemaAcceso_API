const jwt = require('jsonwebtoken');
const authService = require('../services/auth.service');

async function authenticate(req, res, next) {
    const authorization = req.get('authorization') || '';
    const [scheme, token] = authorization.split(' ');

    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({
            success: false,
            message: 'Se requiere un token Bearer válido'
        });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
        return res.status(503).json({
            success: false,
            message: 'La autenticación no está configurada en el servidor'
        });
    }

    let payload;
    try {
        payload = jwt.verify(token, secret, {
            algorithms: ['HS256'],
            issuer: authService.TOKEN_ISSUER
        });
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: error.name === 'TokenExpiredError'
                ? 'La sesión expiró; inicia sesión nuevamente'
                : 'El token no es válido'
        });
    }

    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
        return res.status(401).json({
            success: false,
            message: 'El token no contiene una sesión válida'
        });
    }

    let user;
    try {
        user = await authService.findSessionUser(userId);
    } catch (error) {
        console.error(error);
        return res.status(503).json({
            success: false,
            message: 'No se pudo validar la sesión con la base de datos'
        });
    }

    if (!user || user.estado !== 'ACTIVO') {
        return res.status(401).json({
            success: false,
            message: 'La cuenta ya no está activa'
        });
    }

    const role = authService.roleFromCargo(user.cargo);
    if (!role) {
        return res.status(403).json({
            success: false,
            message: 'El rol de esta cuenta no está habilitado para la aplicación'
        });
    }

    req.user = {
        id_usuario: Number(user.id_usuario),
        id_departamento: Number(user.id_departamento),
        role,
        permissions: authService.permissionsForRole(role)
    };

    return next();
}

function requirePermission(permission) {
    return (req, res, next) => {
        if (!req.user || !req.user.permissions.includes(permission)) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para realizar esta acción'
            });
        }

        return next();
    };
}

module.exports = { authenticate, requirePermission };
