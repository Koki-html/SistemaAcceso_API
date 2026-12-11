const authService = require('../services/auth.service');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function login(req, res) {
    const { email, password } = req.body || {};
    const normalizedEmail = typeof email === 'string'
        ? email.trim().toLowerCase()
        : '';

    if (
        !emailPattern.test(normalizedEmail) ||
        typeof password !== 'string' ||
        password.length === 0
    ) {
        return res.status(400).json({
            success: false,
            message: 'Correo y contraseña son requeridos'
        });
    }

    try {
        const result = await authService.login({
            email: normalizedEmail,
            password
        });

        if (!result) {
            return res.status(401).json({
                success: false,
                message: 'Correo o contraseña incorrectos'
            });
        }

        if (result.inactive) {
            return res.status(403).json({
                success: false,
                message: 'La cuenta está inactiva o bloqueada'
            });
        }

        if (result.unsupportedRole) {
            return res.status(403).json({
                success: false,
                message: 'El rol de esta cuenta no está habilitado para la aplicación'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Inicio de sesión correcto',
            token: result.token,
            data: result.user
        });
    } catch (error) {
        if (error.code === 'JWT_CONFIGURATION_ERROR') {
            return res.status(503).json({
                success: false,
                message: 'La autenticación no está configurada en el servidor'
            });
        }

        console.error(error);
        return res.status(500).json({
            success: false,
            message: 'Error al iniciar sesión'
        });
    }
}

module.exports = { login };
