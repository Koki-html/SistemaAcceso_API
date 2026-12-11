const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');

const TOKEN_ISSUER = 'sistema-acceso-api';

const permissionsByRole = Object.freeze({
    OPERADOR: ['access:read', 'barrier:read', 'barrier:operate'],
    ADMINISTRADOR: [
        'access:read',
        'barrier:read',
        'barrier:operate',
        'users:read',
        'users:create',
        'users:manage',
        'users:status',
        'sensors:read',
        'sensors:enroll',
        'sensors:status',
        'sensors:reassign'
    ]
});

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;

    if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
        const error = new Error('JWT_SECRET must contain at least 32 bytes');
        error.code = 'JWT_CONFIGURATION_ERROR';
        throw error;
    }

    return secret;
}

function roleFromCargo(cargo) {
    if (Number(cargo) === 0) {
        return 'OPERADOR';
    }

    if (Number(cargo) === 1) {
        return 'ADMINISTRADOR';
    }

    return null;
}

exports.TOKEN_ISSUER = TOKEN_ISSUER;
exports.roleFromCargo = roleFromCargo;
exports.permissionsForRole = (role) => permissionsByRole[role] || [];
exports.findSessionUser = async (userId) => {
    const [rows] = await db.execute(
        `SELECT id_usuario, id_departamento, estado, cargo
         FROM usuarios
         WHERE id_usuario = ?
         LIMIT 1`,
        [userId]
    );

    return rows[0] || null;
};

exports.login = async ({ email, password }) => {
    const secret = getJwtSecret();
    const [rows] = await db.execute(
        `SELECT
            id_usuario,
            id_departamento,
            nombre,
            email,
            password_hash,
            estado,
            cargo
         FROM usuarios
         WHERE email = ?
         LIMIT 1`,
        [email]
    );

    if (rows.length === 0) {
        return null;
    }

    const user = rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
        return null;
    }

    if (user.estado !== 'ACTIVO') {
        return { inactive: true };
    }

    const role = roleFromCargo(user.cargo);
    if (!role) {
        return { unsupportedRole: true };
    }

    const userId = Number(user.id_usuario);
    const departmentId = Number(user.id_departamento);
    const token = jwt.sign(
        {
            sub: String(userId),
            id_departamento: departmentId,
            role
        },
        secret,
        {
            algorithm: 'HS256',
            expiresIn: '8h',
            issuer: TOKEN_ISSUER
        }
    );

    return {
        token,
        user: {
            id_usuario: userId,
            id_departamento: departmentId,
            nombre: user.nombre,
            email: user.email,
            role
        }
    };
};
