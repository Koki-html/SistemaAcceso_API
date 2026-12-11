const db = require('../config/database');

// 1. Verificar si una credencial esta pendiente de registro
exports.verifyPendingRegistration = async () => {

    const [rows] = await db.execute(
        `SELECT
            id_sensor,
            estado
         FROM sensores
         WHERE estado = ?
         order by fecha_alta ASC
         limit 1`,
        ['PENDIENTE']
    );
    return rows[0] || null;
};

// 2. Registrar una nueva credencial
exports.registerNewCredential = async (uid, id_sensor) => {
    const [result] = await db.execute(
        'UPDATE sensores SET codigo_sensor = ?, estado = ? WHERE id_sensor = ? AND estado = ?',
        [uid, 'ACTIVO', id_sensor, 'PENDIENTE']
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