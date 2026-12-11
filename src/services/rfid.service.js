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

// 1. Verificar si una credencial esta pendiente de registro
exports.verifyPendingRegistration = async () => {

    const [rows] = await db.execute(
        `SELECT
            id_sensor,
            id_usuario,
            estado
         FROM sensores
         WHERE estado = ?
         order by fecha_alta ASC
         limit 1`,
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
         SET s.codigo_sensor = ?, s.estado = ?, s.id_usuario = u.id_usuario
         WHERE s.id_sensor = ? AND s.estado = ?`,
        [id_usuario, uid, 'ACTIVO', id_sensor, 'PENDIENTE']
    );
    return result;
};

exports.updateSensorStatus = async (sensorId, estado) => {
    const connection = await db.getConnection();
    let transactionStarted = false;

    try {
        await connection.beginTransaction();
        transactionStarted = true;

        const [rows] = await connection.execute(
            `SELECT id_sensor, codigo_sensor, estado
             FROM sensores
             WHERE id_sensor = ?
             FOR UPDATE`,
            [sensorId]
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
             WHERE id_sensor = ?`,
            [estado, sensorId]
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