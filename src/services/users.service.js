const bcrypt = require('bcryptjs');
const db = require('../config/database');

// Lista explícita de campos de respuesta; nunca se incluye password_hash.
const publicUserFields = `
    id_usuario,
    nombre,
    email,
    estado,
    cargo,
    fecha_creacion
`;

exports.createUser = async ({ nombre, email, password }) => {
    // Guarda únicamente el hash y asigna el cargo básico por defecto.
    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await db.execute(
        `INSERT INTO usuarios (nombre, email, password_hash, cargo, estado)
         VALUES (?, ?, ?, 0, 'ACTIVO')`,
        [nombre, email, passwordHash]
    );

    const [rows] = await db.execute(
        `SELECT ${publicUserFields}
         FROM usuarios
         WHERE id_usuario = ?`,
        [result.insertId]
    );

    return rows[0];
};

exports.updateUser = async (userId, changes) => {
    const assignments = [];
    const values = [];

    // Las columnas de SQL son constantes; los valores siempre se parametrizan.
    if (Object.prototype.hasOwnProperty.call(changes, 'nombre')) {
        assignments.push('nombre = ?');
        values.push(changes.nombre);
    }

    if (Object.prototype.hasOwnProperty.call(changes, 'email')) {
        assignments.push('email = ?');
        values.push(changes.email);
    }

    if (Object.prototype.hasOwnProperty.call(changes, 'password')) {
        assignments.push('password_hash = ?');
        values.push(await bcrypt.hash(changes.password, 12));
    }

    if (Object.prototype.hasOwnProperty.call(changes, 'estado')) {
        assignments.push('estado = ?');
        values.push(changes.estado);
    }

    values.push(userId);

    await db.execute(
        `UPDATE usuarios
         SET ${assignments.join(', ')}
         WHERE id_usuario = ?`,
        values
    );

    const [rows] = await db.execute(
        `SELECT ${publicUserFields}
         FROM usuarios
         WHERE id_usuario = ?`,
        [userId]
    );

    return rows[0] || null;
};

exports.deactivateUser = async (userId) => {
    // Desactivar preserva las relaciones del usuario con sensores y eventos.
    await db.execute(
        `UPDATE usuarios
         SET estado = 'INACTIVO'
         WHERE id_usuario = ?`,
        [userId]
    );

    const [rows] = await db.execute(
        `SELECT ${publicUserFields}
         FROM usuarios
         WHERE id_usuario = ?`,
        [userId]
    );

    return rows[0] || null;
};
