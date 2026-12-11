
const db = require('../config/database');

// Busca el UID de una tarjeta y determina si su sensor está activo.
exports.verifySensorCredential = async (uid) => {

    const [rows] = await db.execute(
        `SELECT
            s.id_sensor,
            s.id_usuario,
            s.id_departamento,
            s.estado AS estado_sensor,
            u.estado AS estado_usuario
         FROM sensores AS s
         LEFT JOIN usuarios AS u
            ON u.id_usuario = s.id_usuario
         WHERE s.codigo_sensor = ?`,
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
    const authorized =
        sensor.estado_sensor === 'ACTIVO' &&
        sensor.estado_usuario === 'ACTIVO';

    return {
        authorized,
        sensor_id: sensor.id_sensor,
        user_id: sensor.id_usuario,
        department_id: sensor.id_departamento,
        message: authorized
            ? 'Acceso permitido'
            : 'Sensor no autorizado'
    };
};


// Guarda el resultado de un intento RFID asociado al UID recibido.
exports.recordAccessAttempt = async (uid, authorized) => {
    const tipo_evento = authorized
        ? 'ACCESO_VALIDO'
        : 'ACCESO_RECHAZADO';

    const resultado = authorized
        ? 'PERMITIDO'
        : 'DENEGADO';

    const [insertResult] = await db.execute(
        `INSERT INTO eventos_acceso
            (id_sensor, id_usuario, usuario_nombre, tipo_evento, resultado)
         SELECT
            s.id_sensor,
            s.id_usuario,
            u.nombre,
            ?,
            ?
         FROM sensores AS s
         LEFT JOIN usuarios AS u
            ON u.id_usuario = s.id_usuario
         WHERE s.codigo_sensor = ?`,
        [tipo_evento, resultado, uid]
    );

    if (insertResult.affectedRows === 0) {
        await db.execute(
            `INSERT INTO eventos_acceso
                (id_sensor, id_usuario, usuario_nombre, tipo_evento, resultado)
             VALUES (NULL, NULL, NULL, ?, ?)`,
            [tipo_evento, resultado]
        );
    }

    return {
        message: 'Intento de acceso registrado'
    };
};

// Crea una solicitud manual pendiente si el usuario y uno de sus sensores están activos.
exports.registerManualAccessAttempt = async (user_ID, tipo_evento) => {
    const [result] = await db.execute(
        `INSERT INTO eventos_acceso
            (id_sensor, id_usuario, usuario_nombre, tipo_evento, resultado)
         SELECT
            s.id_sensor,
            u.id_usuario,
            u.nombre,
            ?,
            'PENDIENTE'
         FROM usuarios AS u
         INNER JOIN sensores AS s
            ON s.id_usuario = u.id_usuario
         WHERE u.id_usuario = ?
            AND u.estado = 'ACTIVO'
            AND s.estado = 'ACTIVO'
         ORDER BY s.id_sensor
         LIMIT 1`,
        [tipo_evento, user_ID]
    );

    if (result.affectedRows === 0) {
        return {
            message: 'Usuario o sensor no encontrado o inactivo',
            success: false
        };
    }

    return {
        message: 'Solicitud manual registrada',
        success: true,
        event_id: result.insertId
    };
};

// Obtiene la solicitud manual pendiente más antigua para que Arduino la procese.
exports.findPendingManualAccessEvent = async () => {
    const [rows] = await db.execute(
        `SELECT
            id_evento,
            tipo_evento,
            resultado
        FROM eventos_acceso
        WHERE resultado = 'PENDIENTE'
            AND tipo_evento IN ('APERTURA_MANUAL', 'CIERRE_MANUAL')
        ORDER BY fecha_hora ASC, id_evento ASC
        LIMIT 1`
    );

    if (rows.length === 0) {
        return {
            message: 'No hay eventos pendientes para este sensor',
            success: true,
            pendiente: false,
            event: null
        };
    }

    return {
        message: 'Evento pendiente encontrado',
        success: true,
        pendiente: true,
        event: rows[0]
    };
};

// Cambia una solicitud pendiente a permitida o denegada; no altera eventos ya finalizados.
exports.updateAccessEventStatus = async (event_id, resultado) => {
    const [result] = await db.execute(
        `UPDATE eventos_acceso
         SET resultado = ?
         WHERE id_evento = ?
            AND resultado = 'PENDIENTE'`,
        [resultado, event_id]
    );

    return {
        success: result.affectedRows > 0,
        message: result.affectedRows > 0
            ? 'Estado del evento actualizado'
            : 'No se encontró un evento pendiente con ese ID'
    };
};

// Devuelve los 100 eventos recientes con el usuario registrado al ocurrirlos.
exports.getAccessLogs = async () => {
    const [rows] = await db.execute(
        `SELECT
            e.id_evento,
            e.id_sensor,
            e.id_usuario AS user_ID,
            e.usuario_nombre AS usuario,
            e.tipo_evento,
            e.fecha_hora,
            e.resultado
         FROM eventos_acceso AS e
         ORDER BY e.fecha_hora DESC, e.id_evento DESC
         LIMIT 100`
    );

    return rows;
};

// Consulta la última posición reportada para la barrera única del condominio.
exports.getBarrierStatus = async () => {
    const [rows] = await db.execute(
        `SELECT id_barrera, estado, actualizado_en
         FROM estado_barrera
         WHERE id_barrera = ?`,
        [1]
    );

    return rows[0] || null;
};

// Guarda cada reporte del NodeMCU y actualiza su marca de tiempo.
exports.updateBarrierStatus = async (estado) => {
    await db.execute(
        `INSERT INTO estado_barrera (id_barrera, estado, actualizado_en)
         VALUES (?, ?, CURRENT_TIMESTAMP)
         ON DUPLICATE KEY UPDATE
            estado = VALUES(estado),
            actualizado_en = CURRENT_TIMESTAMP`,
        [1, estado]
    );

    return exports.getBarrierStatus();
};