const usersService = require('../services/users.service');

// Mantiene los valores permitidos alineados con los ENUM y campos del esquema.
const allowedStates = ['ACTIVO', 'INACTIVO', 'BLOQUEADO'];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedUpdateFields = ['id_departamento', 'nombre', 'email', 'password', 'estado'];

async function listUsers(req, res) {
    try {
        const users = await usersService.findUsersByDepartment(
            req.user.id_departamento
        );

        return res.status(200).json({
            success: true,
            data: users
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: 'Error al consultar los usuarios del departamento'
        });
    }
}

// Rechaza IDs inválidos antes de enviar consultas a la base de datos.
function parseUserId(value) {
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const userId = Number(value);
    return Number.isSafeInteger(userId) ? userId : null;
}

function parsePositiveInteger(value) {
    if (
        typeof value !== 'number' &&
        (typeof value !== 'string' || !/^[1-9]\d*$/.test(value))
    ) {
        return null;
    }

    const parsedValue = Number(value);
    return Number.isSafeInteger(parsedValue) && parsedValue > 0
        ? parsedValue
        : null;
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

    if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.errno === 1452) {
        return res.status(404).json({
            message: 'No existe el departamento indicado'
        });
    }

    return res.status(500).json({
        message: genericMessage
    });
}

// Crea usuarios normales; el cargo administrativo no se acepta desde el body.
async function createUserWithDepartment(req, res, departmentFromSession) {
    const body = req.body || {};
    const { nombre, email, password } = body;
    const normalizedEmail = normalizeEmail(email);
    const allowedFields = departmentFromSession
        ? ['nombre', 'email', 'password']
        : ['id_departamento', 'nombre', 'email', 'password'];
    const departmentId = parsePositiveInteger(
        departmentFromSession ? req.user.id_departamento : body.id_departamento
    );

    if (
        Object.keys(body).some((field) => !allowedFields.includes(field))
    ) {
        return res.status(400).json({
            message: `Solo se permiten ${allowedFields.join(', ')}`
        });
    }

    if (
        departmentId === null ||
        !validateName(nombre) ||
        !normalizedEmail ||
        !isValidPassword(password)
    ) {
        return res.status(400).json({
            message: 'id_departamento, nombre, email válido y password de al menos 8 caracteres son requeridos'
        });
    }

    try {
        const user = await usersService.createUser({
            id_departamento: departmentId,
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

async function createUser(req, res) {
    return createUserWithDepartment(req, res, false);
}

async function createDepartmentResident(req, res) {
    return createUserWithDepartment(req, res, true);
}

async function updateDepartmentResident(req, res) {
    const userId = parseUserId(req.params.user_id);
    const body = req.body || {};
    const fields = Object.keys(body);

    if (userId === null) {
        return res.status(400).json({
            message: 'user_id debe ser un entero positivo'
        });
    }

    if (
        fields.length === 0 ||
        fields.some((field) => !['nombre', 'email', 'password'].includes(field))
    ) {
        return res.status(400).json({
            message: 'Indica al menos uno de estos campos: nombre, email o password'
        });
    }

    const changes = {};
    if (Object.prototype.hasOwnProperty.call(body, 'nombre')) {
        if (!validateName(body.nombre)) {
            return res.status(400).json({
                message: 'nombre debe contener entre 1 y 100 caracteres'
            });
        }
        changes.nombre = body.nombre.trim();
    }

    if (Object.prototype.hasOwnProperty.call(body, 'email')) {
        const email = normalizeEmail(body.email);
        if (!email) {
            return res.status(400).json({
                message: 'email debe tener un formato válido de hasta 150 caracteres'
            });
        }
        changes.email = email;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'password')) {
        if (!isValidPassword(body.password)) {
            return res.status(400).json({
                message: 'password debe tener entre 8 y 72 bytes'
            });
        }
        changes.password = body.password;
    }

    try {
        const resident = await usersService.updateDepartmentResident(
            userId,
            req.user.id_departamento,
            changes
        );

        if (!resident) {
            return res.status(404).json({
                message: 'No se encontró un residente modificable en tu departamento'
            });
        }

        return res.status(200).json({
            message: 'Residente actualizado correctamente',
            data: resident
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Error al actualizar el residente');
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
            message: 'Indica al menos un campo permitido: id_departamento, nombre, email, password o estado'
        });
    }

    const normalizedChanges = {};

    if (Object.prototype.hasOwnProperty.call(changes, 'id_departamento')) {
        const departmentId = parsePositiveInteger(changes.id_departamento);
        if (departmentId === null) {
            return res.status(400).json({
                message: 'id_departamento debe ser un entero positivo'
            });
        }
        normalizedChanges.id_departamento = departmentId;
    }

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

        if (user && user.departmentConflict) {
            return res.status(409).json({
                message: 'No se puede cambiar el departamento mientras tenga sensores asociados a otro departamento'
            });
        }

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

async function updateUserStatus(req, res) {
    const userId = parseUserId(req.params.user_id);
    const body = req.body || {};

    if (userId === null) {
        return res.status(400).json({
            message: 'user_id debe ser un entero positivo'
        });
    }

    if (
        Object.keys(body).length !== 1 ||
        !Object.prototype.hasOwnProperty.call(body, 'estado') ||
        !allowedStates.includes(body.estado)
    ) {
        return res.status(400).json({
            message: 'estado debe ser ACTIVO, INACTIVO o BLOQUEADO'
        });
    }

    try {
        const user = await usersService.updateUserStatus(
            userId,
            req.user.id_departamento,
            body.estado
        );

        if (user && user.protectedAdmin) {
            return res.status(403).json({
                message: 'No está permitido cambiar el estado de un administrador'
            });
        }

        if (!user) {
            return res.status(404).json({
                message: 'No se encontró el usuario en tu departamento'
            });
        }

        return res.status(200).json({
            message: 'Estado del usuario actualizado',
            data: user
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Error al actualizar el estado del usuario');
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

async function deleteDepartmentResident(req, res) {
    const userId = parseUserId(req.params.user_id);

    if (userId === null) {
        return res.status(400).json({
            message: 'user_id debe ser un entero positivo'
        });
    }

    try {
        const resident = await usersService.deactivateDepartmentResident(
            userId,
            req.user.id_departamento
        );

        if (!resident) {
            return res.status(404).json({
                message: 'No se encontró un residente eliminable en tu departamento'
            });
        }

        return res.status(200).json({
            message: 'Residente dado de baja; sus credenciales activas también fueron desactivadas',
            data: resident
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Error al dar de baja al residente');
    }
}

module.exports = {
    listUsers,
    createUser,
    createDepartmentResident,
    updateDepartmentResident,
    updateUser,
    updateUserStatus,
    deleteUser,
    deleteDepartmentResident
};
