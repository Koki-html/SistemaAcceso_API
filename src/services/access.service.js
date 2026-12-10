
const db = require('../config/database');

// 1. Verificar si una tarjeta está autorizada
exports.verifyCard = async (uid) => {

    const [rows] = await db.execute(
        `SELECT
            id_sensor,
            id_usuario,
            id_departamento,
            estado
         FROM sensores
         WHERE codigo_sensor = ?`,
        [uid]
    );

    if (rows.length === 0) {
        return {
            authorized: false,
            sensor_id: null,
            message: 'Tarjeta no registrada'
        };
    }

    const sensor = rows[0];

    return {
        authorized: sensor.estado === 'ACTIVO',
        sensor_id: sensor.id_sensor,
        user_id: sensor.id_usuario,
        department_id: sensor.id_departamento,
        message: sensor.estado === 'ACTIVO'
            ? 'Acceso permitido'
            : 'Sensor no autorizado'
    };
};


// 2. Registrar un intento de acceso
exports.logAccess = async (uid, authorized) => {

    const [rows] = await db.execute(
        `SELECT id_sensor
         FROM sensores
         WHERE codigo_sensor = ?`,
        [uid]
    );

    const sensor_id = rows.length > 0
        ? rows[0].id_sensor
        : null;

    const tipo_evento = authorized
        ? 'ACCESO_VALIDO'
        : 'ACCESO_RECHAZADO';

    const resultado = authorized
        ? 'PERMITIDO'
        : 'DENEGADO';

    await db.execute(
        `INSERT INTO eventos_acceso
         (id_sensor, tipo_evento, resultado)
         VALUES (?, ?, ?)`,
        [sensor_id, tipo_evento, resultado]
    );

    return {
        message: 'Intento de acceso registrado'
    };
};