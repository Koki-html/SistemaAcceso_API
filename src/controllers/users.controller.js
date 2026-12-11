const usersService = require('../services/users.service');

// Mantiene los valores permitidos alineados con los ENUM y campos del esquema.
const allowedStates = ['ACTIVO', 'INACTIVO', 'BLOQUEADO'];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedUpdateFields = ['nombre', 'email', 'password', 'estado'];

// Rechaza IDs inválidos antes de enviar consultas a la base de datos.
function parseUserId(value) {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const userId = Number(value);
    return Number.isSafeInteger(userId) ? userId : null;
}

function validateName(value) {
    return typeof value === 'string' &&
        value.trim().length > 0 &&
        value.trim().length <= 100;
}

function normalizeEmail(value) {
    if (
        typeof value !== 'string' ||
        value.trim().length > 150 ||
        !emailPattern.test(value.trim())
    ) {
        return null;
    }

    return value.trim().toLowerCase();
}

// bcrypt solo procesa los primeros 72 bytes; se rechazan contraseñas más largas.
function isValidPassword(value) {
    return typeof value === 'string' &&
        value.length >= 8 &&
        Buffer.byteLength(value, 'utf8') <= 72;
}

function handleDatabaseError(error, res, genericMessage) {
    console.error(error);

    if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
            message: 'Ya existe un usuario con ese correo electrónico'
        });
    }

    return res.status(500).json({
        message: genericMessage
    });
}

// Crea usuarios normales; el cargo administrativo no se acepta desde el body.
async function createUser(req, res) {
    const body = req.body || {};
    const { nombre, email, password } = body;
    const normalizedEmail = normalizeEmail(email);

    if (
        Object.keys(body).some((field) =>
            !['nombre', 'email', 'password'].includes(field)
        )
    ) {
        return res.status(400).json({
            message: 'Solo se permiten nombre, email y password'
        });
    }

    if (!validateName(nombre) || !normalizedEmail || !isValidPassword(password)) {
        return res.status(400).json({
            message: 'nombre, email válido y password de al menos 8 caracteres son requeridos'
        });
    }

    try {
        const user = await usersService.createUser({
            nombre: nombre.trim(),
            email: normalizedEmail,
            password
        });

        return res.status(201).json({
            message: 'Usuario creado correctamente',
            data: user
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Error al crear el usuario');
    }
}

// Solo actualiza los campos permitidos y valida cada valor antes de persistirlo.
async function updateUser(req, res) {
    const userId = parseUserId(req.params.user_id);
    const changes = req.body || {};
    const fields = Object.keys(changes);

    if (userId === null) {
        return res.status(400).json({
            message: 'user_id debe ser un entero positivo'
        });
    }

    if (
        fields.length === 0 ||
        fields.some((field) => !allowedUpdateFields.includes(field))
    ) {
        return res.status(400).json({
            message: 'Indica al menos un campo permitido: nombre, email, password o estado'
        });
    }

    const normalizedChanges = {};

    if (Object.prototype.hasOwnProperty.call(changes, 'nombre')) {
        if (!validateName(changes.nombre)) {
            return res.status(400).json({
                message: 'nombre debe contener entre 1 y 100 caracteres'
            });
        }
        normalizedChanges.nombre = changes.nombre.trim();
    }

    if (Object.prototype.hasOwnProperty.call(changes, 'email')) {
        const normalizedEmail = normalizeEmail(changes.email);
        if (!normalizedEmail) {
            return res.status(400).json({
                message: 'email debe tener un formato válido de hasta 150 caracteres'
            });
        }
        normalizedChanges.email = normalizedEmail;
    }

    if (Object.prototype.hasOwnProperty.call(changes, 'password')) {
        if (!isValidPassword(changes.password)) {
            return res.status(400).json({
                message: 'password debe tener entre 8 y 72 bytes'
            });
        }
        normalizedChanges.password = changes.password;
    }

    if (Object.prototype.hasOwnProperty.call(changes, 'estado')) {
        if (!allowedStates.includes(changes.estado)) {
            return res.status(400).json({
                message: 'estado debe ser ACTIVO, INACTIVO o BLOQUEADO'
            });
        }
        normalizedChanges.estado = changes.estado;
    }

    try {
        const user = await usersService.updateUser(userId, normalizedChanges);

        if (!user) {
            return res.status(404).json({
                message: 'No se encontró el usuario'
            });
        }

        return res.status(200).json({
            message: 'Usuario actualizado correctamente',
            data: user
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Error al actualizar el usuario');
    }
}

// La baja es lógica para conservar sensores relacionados e historial de eventos.
async function deleteUser(req, res) {
    const userId = parseUserId(req.params.user_id);

    if (userId === null) {
        return res.status(400).json({
            message: 'user_id debe ser un entero positivo'
        });
    }

    try {
        const user = await usersService.deactivateUser(userId);

        if (!user) {
            return res.status(404).json({
                message: 'No se encontró el usuario'
            });
        }

        return res.status(200).json({
            message: 'Usuario desactivado correctamente',
            data: user
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Error al desactivar el usuario');
    }
}

module.exports = { createUser, updateUser, deleteUser };
