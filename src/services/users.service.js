const bcrypt = require('bcryptjs');
const db = require('../config/database');

// Lista explícita de campos de respuesta; nunca se incluye password_hash.
const publicUserFields = `
    id_usuario,
    id_departamento,
    nombre,
    email,
    estado,
    cargo,
    fecha_creacion
`;

exports.findUsersByDepartment = async (departmentId) => {
    const [rows] = await db.execute(
        `SELECT ${publicUserFields}
         FROM usuarios
         WHERE id_departamento = ?
         ORDER BY nombre ASC, id_usuario ASC`,
        [departmentId]
    );

    return rows;
};

exports.createUser = async ({ nombre, email, password, id_departamento }) => {
    // Guarda únicamente el hash y asigna el cargo básico por defecto.
    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await db.execute(
        `INSERT INTO usuarios
            (id_departamento, nombre, email, password_hash, cargo, estado)
         VALUES (?, ?, ?, ?, 0, 'ACTIVO')`,
        [id_departamento, nombre, email, passwordHash]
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

    if (Object.prototype.hasOwnProperty.call(changes, 'id_departamento')) {
        const [userRows] = await db.execute(
            `SELECT id_departamento
             FROM usuarios
             WHERE id_usuario = ?`,
            [userId]
        );

        if (userRows.length === 0) {
            return null;
        }

        if (Number(userRows[0].id_departamento) !== changes.id_departamento) {
            const [sensorRows] = await db.execute(
                `SELECT id_sensor
                 FROM sensores
                 WHERE id_usuario = ?
                    AND id_departamento <> ?
                 LIMIT 1`,
                [userId, changes.id_departamento]
            );

            if (sensorRows.length > 0) {
                return { departmentConflict: true };
            }
        }

        assignments.push('id_departamento = ?');
        values.push(changes.id_departamento);
    }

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
