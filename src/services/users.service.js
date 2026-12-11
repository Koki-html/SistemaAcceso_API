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

exports.updateUserStatus = async (userId, departmentId, estado) => {
    await db.execute(
        `UPDATE usuarios
         SET estado = ?
         WHERE id_usuario = ?
            AND id_departamento = ?
            AND cargo = 0`,
        [estado, userId, departmentId]
    );

    const [rows] = await db.execute(
        `SELECT ${publicUserFields}
         FROM usuarios
         WHERE id_usuario = ?
            AND id_departamento = ?
         LIMIT 1`,
        [userId, departmentId]
    );

    if (rows.length === 0) {
        return null;
    }

    return Number(rows[0].cargo) === 1
        ? { protectedAdmin: true }
        : rows[0];
};

exports.updateDepartmentResident = async (userId, departmentId, changes) => {
    const assignments = [];
    const values = [];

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

    if (assignments.length === 0) {
        return null;
    }

    await db.execute(
        `UPDATE usuarios
         SET ${assignments.join(', ')}
         WHERE id_usuario = ?
            AND id_departamento = ?
            AND cargo = 0`,
        [...values, userId, departmentId]
    );

    const [rows] = await db.execute(
        `SELECT ${publicUserFields}
         FROM usuarios
         WHERE id_usuario = ?
            AND id_departamento = ?
            AND cargo = 0
         LIMIT 1`,
        [userId, departmentId]
    );

    return rows[0] || null;
};

exports.deactivateDepartmentResident = async (userId, departmentId) => {
    const connection = await db.getConnection();
    let transactionStarted = false;

    try {
        await connection.beginTransaction();
        transactionStarted = true;

        const [users] = await connection.execute(
            `SELECT id_usuario
             FROM usuarios
             WHERE id_usuario = ?
                AND id_departamento = ?
                AND cargo = 0
             FOR UPDATE`,
            [userId, departmentId]
        );

        if (users.length === 0) {
            await connection.rollback();
            transactionStarted = false;
            return null;
        }

        await connection.execute(
            `UPDATE usuarios
             SET estado = 'INACTIVO'
             WHERE id_usuario = ?
                AND id_departamento = ?
                AND cargo = 0`,
            [userId, departmentId]
        );

        await connection.execute(
            `UPDATE sensores
             SET estado = 'INACTIVO'
             WHERE id_usuario = ?
                AND id_departamento = ?
                AND estado IN ('ACTIVO', 'PENDIENTE')`,
            [userId, departmentId]
        );

        const [rows] = await connection.execute(
            `SELECT ${publicUserFields}
             FROM usuarios
             WHERE id_usuario = ?
                AND id_departamento = ?
                AND cargo = 0
             LIMIT 1`,
            [userId, departmentId]
        );

        await connection.commit();
        transactionStarted = false;
        return rows[0] || null;
    } catch (error) {
        if (transactionStarted) {
            await connection.rollback();
        }
        throw error;
    } finally {
        connection.release();
    }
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
