const db = require('../config/database');

exports.findSensorsByDepartment = async (departmentId) => {
    const [rows] = await db.execute(
        `SELECT
            s.id_sensor,
            s.codigo_sensor,
            s.id_usuario,
            s.estado,
            s.id_departamento,
            s.tipo,
            s.fecha_alta,
            s.fecha_baja,
            u.nombre AS usuario
         FROM sensores AS s
         LEFT JOIN usuarios AS u
            ON u.id_usuario = s.id_usuario
         WHERE s.id_departamento = ?
         ORDER BY s.fecha_alta DESC, s.id_sensor DESC`,
        [departmentId]
    );

    return rows;
};

exports.createPendingSensorForUser = async ({ userId, departmentId, type }) => {
    const [result] = await db.execute(
        `INSERT INTO sensores
            (id_usuario, estado, id_departamento, tipo, fecha_alta)
         SELECT u.id_usuario, 'PENDIENTE', u.id_departamento, ?, CURRENT_TIMESTAMP
         FROM usuarios AS u
         WHERE u.id_usuario = ?
            AND u.id_departamento = ?
            AND u.estado = 'ACTIVO'`,
        [type, userId, departmentId]
    );

    if (result.affectedRows === 0) {
        return null;
    }

    return {
        id_sensor: result.insertId,
        id_usuario: userId,
        id_departamento: departmentId,
        estado: 'PENDIENTE',
        tipo: type
    };
};

// 1. Verificar si una credencial esta pendiente de registro
exports.verifyPendingRegistration = async () => {

    const [rows] = await db.execute(
        `SELECT
            s.id_sensor,
            s.id_usuario,
            s.estado
         FROM sensores AS s
         INNER JOIN usuarios AS u
            ON u.id_usuario = s.id_usuario
            AND u.estado = 'ACTIVO'
         WHERE s.estado = ?
         ORDER BY s.fecha_alta ASC
         LIMIT 1`,
        ['PENDIENTE']
    );
    return rows[0] || null;
};

// 2. Registrar una credencial y asociarla al usuario indicado.
exports.registerNewCredential = async (uid, id_sensor, id_usuario) => {
    const [result] = await db.execute(
        `UPDATE sensores AS s
         INNER JOIN usuarios AS u
            ON u.id_usuario = ?
            AND u.id_departamento = s.id_departamento
            AND u.estado = 'ACTIVO'
         SET s.codigo_sensor = ?, s.estado = ?, s.id_usuario = u.id_usuario
         WHERE s.id_sensor = ? AND s.estado = ?`,
        [id_usuario, uid, 'ACTIVO', id_sensor, 'PENDIENTE']
    );
    return result;
};

exports.updateSensorStatus = async (sensorId, estado, departmentId) => {
    const connection = await db.getConnection();
    let transactionStarted = false;

    try {
        await connection.beginTransaction();
        transactionStarted = true;

        const [rows] = await connection.execute(
            `SELECT id_sensor, codigo_sensor, estado
             FROM sensores
             WHERE id_sensor = ?
                AND id_departamento = ?
             FOR UPDATE`,
            [sensorId, departmentId]
        );

        if (rows.length === 0) {
            await connection.rollback();
            transactionStarted = false;
            return null;
        }

        if (rows[0].estado === 'PENDIENTE' || !rows[0].codigo_sensor) {
            await connection.rollback();
            transactionStarted = false;
            return { pending: true };
        }

        await connection.execute(
            `UPDATE sensores
             SET estado = ?
             WHERE id_sensor = ?
                AND id_departamento = ?`,
            [estado, sensorId, departmentId]
        );

        await connection.commit();
        transactionStarted = false;
        return { id_sensor: sensorId, estado };
    } catch (error) {
        if (transactionStarted) {
            await connection.rollback();
        }
        throw error;
    } finally {
        connection.release();
    }
};

exports.reassignSensorOwner = async (
    sensorId,
    userId,
    departmentId,
    administratorId
) => {
    const connection = await db.getConnection();
    let transactionStarted = false;

    try {
        await connection.beginTransaction();
        transactionStarted = true;

        const [sensorRows] = await connection.execute(
            `SELECT id_sensor, codigo_sensor, estado, id_usuario
             FROM sensores
             WHERE id_sensor = ?
                AND id_departamento = ?
             FOR UPDATE`,
            [sensorId, departmentId]
        );

        if (sensorRows.length === 0) {
            await connection.rollback();
            transactionStarted = false;
            return null;
        }

        if (sensorRows[0].estado === 'PENDIENTE' || !sensorRows[0].codigo_sensor) {
            await connection.rollback();
            transactionStarted = false;
            return { pending: true };
        }

        const [userRows] = await connection.execute(
            `SELECT id_usuario
             FROM usuarios
             WHERE id_usuario = ?
                AND id_departamento = ?
                AND estado = 'ACTIVO'
                AND (
                    cargo = 0
                    OR (cargo = 1 AND id_usuario = ?)
                )
             FOR UPDATE`,
            [userId, departmentId, administratorId]
        );

        if (userRows.length === 0) {
            await connection.rollback();
            transactionStarted = false;
            return { invalidUser: true };
        }

        await connection.execute(
            `UPDATE sensores
             SET id_usuario = ?
             WHERE id_sensor = ?
                AND id_departamento = ?`,
            [userId, sensorId, departmentId]
        );

        await connection.commit();
        transactionStarted = false;
        return { id_sensor: sensorId, id_usuario: userId };
    } catch (error) {
        if (transactionStarted) {
            await connection.rollback();
        }
        throw error;
    } finally {
        connection.release();
    }
};