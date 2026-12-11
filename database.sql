
-- ==========================================
-- MODELO BASE Y DATOS DE EJEMPLO: SISTEMA DE ACCESO IoT
-- Ejecutar en una instalacion nueva o despues de recrear la base.
-- ==========================================

CREATE DATABASE IF NOT EXISTS sistema_acceso
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE sistema_acceso;


-- ==========================================
-- TABLA: DEPARTAMENTOS
-- ==========================================

CREATE TABLE departamentos (
    id_departamento INT AUTO_INCREMENT PRIMARY KEY,
    numero VARCHAR(20) NOT NULL,
    torre VARCHAR(50)
);


-- ==========================================
-- TABLA: USUARIOS
-- ==========================================

CREATE TABLE usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    id_departamento INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,

    estado ENUM(
        'ACTIVO',
        'INACTIVO',
        'BLOQUEADO'
    ) NOT NULL DEFAULT 'ACTIVO',
    cargo int NOT NULL DEFAULT 0 COMMENT '0: Residente, 1: Administrador',

    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_usuario_departamento
        FOREIGN KEY (id_departamento)
        REFERENCES departamentos(id_departamento)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);


-- ==========================================
-- TABLA: SENSORES
-- ==========================================

CREATE TABLE sensores (
    id_sensor INT AUTO_INCREMENT PRIMARY KEY,
    codigo_sensor VARCHAR(100) UNIQUE,
    id_usuario INT,
    estado ENUM(
        'ACTIVO',
        'INACTIVO',
        'PERDIDO',
        'BLOQUEADO',
        'PENDIENTE'
    ) NOT NULL DEFAULT 'ACTIVO',
    id_departamento INT NOT NULL,
    tipo ENUM(
        'LLAVERO',
        'TARJETA'
    ) NOT NULL,
    fecha_alta DATETIME DEFAULT CURRENT_TIMESTAMP,
    fecha_baja DATETIME NULL,

    CONSTRAINT fk_sensor_departamento
        FOREIGN KEY (id_departamento)
        REFERENCES departamentos(id_departamento)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_sensor_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id_usuario)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);


-- ==========================================
-- TABLA: EVENTOS_ACCESO
-- ==========================================

-- Registra accesos y solicitudes manuales; PENDIENTE indica que Arduino aún debe procesarlas.
CREATE TABLE eventos_acceso (
    id_evento BIGINT AUTO_INCREMENT PRIMARY KEY,

    id_sensor INT NULL,

    tipo_evento ENUM(
        'ACCESO_VALIDO',
        'ACCESO_RECHAZADO',
        'APERTURA_MANUAL',
        'CIERRE_MANUAL'
    ) NOT NULL,

    fecha_hora DATETIME DEFAULT CURRENT_TIMESTAMP,

    resultado ENUM(
        'PERMITIDO',
        'DENEGADO',
        'PENDIENTE'
    ) NOT NULL,

    CONSTRAINT fk_evento_sensor
        FOREIGN KEY (id_sensor)
        REFERENCES sensores(id_sensor)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);

-- Conserva el último estado reportado para la barrera del condominio.
CREATE TABLE estado_barrera (
    id_barrera TINYINT UNSIGNED PRIMARY KEY,
    estado ENUM(
        'DESCONOCIDA',
        'LEVANTADA',
        'BAJADA'
    ) NOT NULL DEFAULT 'DESCONOCIDA',
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- ==========================================
-- ÍNDICES ADICIONALES
-- ==========================================

CREATE INDEX idx_sensor_departamento
ON sensores(id_departamento);

CREATE INDEX idx_evento_fecha
ON eventos_acceso(fecha_hora);

CREATE INDEX idx_evento_sensor
ON eventos_acceso(id_sensor);



-- ==========================================
-- VERIFICACIÓN DE TABLAS
-- ==========================================

SHOW TABLES;

-- Inicializa el estado hasta que el NodeMCU reporte una posición.
INSERT INTO estado_barrera (id_barrera, estado)
VALUES (1, 'DESCONOCIDA');

-- ==========================================
-- 1. CREAR DEPARTAMENTO DE PRUEBA
-- ==========================================

INSERT INTO departamentos (
    numero,
    torre
) VALUES (
    '101',
    'Torre A'
);

SET @departamento = LAST_INSERT_ID();


-- ==========================================
-- 2. REGISTRAR USUARIOS DE PRUEBA
-- ==========================================

INSERT INTO usuarios (
    id_departamento,
    nombre,
    email,
    password_hash,
    estado,
    cargo
) VALUES (
    @departamento,
    'Administrador de prueba',
    'admin@prueba.cl',
    '$2b$12$4CME1klwvBGCQULYgs8kae1i9SNuKnKpZLszCwizNf.rt29oM0QUq',
    'ACTIVO',
    1
);

SET @usuario_activo = LAST_INSERT_ID();

INSERT INTO usuarios (
    id_departamento,
    nombre,
    email,
    password_hash,
    estado,
    cargo
) VALUES (
    @departamento,
    'Operador de prueba',
    'operador@prueba.cl',
    '$2b$12$xJWh30lOtTsqUPveGZOBnec5ZftDBgRHoxN89jv4BFTioYnXPNXli',
    'ACTIVO',
    0
);

SET @usuario_operador = LAST_INSERT_ID();

INSERT INTO usuarios (
    id_departamento,
    nombre,
    email,
    password_hash,
    estado
) VALUES (
    @departamento,
    'Usuario Bloqueado',
    'bloqueado@prueba.cl',
    '$2b$12$OsJfvbmeEcGgwSXysXyJJeG.oAowF/6dRO.NofQZ56LLkcW4s6Bs.',
    'BLOQUEADO'
);

SET @usuario_bloqueado = LAST_INSERT_ID();


-- ==========================================
-- 3. REGISTRAR SENSORES
-- ==========================================

INSERT INTO sensores (
    codigo_sensor,
    id_usuario,
    estado,
    id_departamento,
    tipo,
    fecha_alta
) VALUES (
    '99 63 73 06',
    @usuario_activo,
    'ACTIVO',
    @departamento,
    'TARJETA',
    NOW()
);

SET @sensor_activo = LAST_INSERT_ID();

INSERT INTO sensores (
    id_usuario,
    estado,
    id_departamento,
    tipo,
    fecha_alta
) VALUES (
    @usuario_operador,
    'ACTIVO',
    @departamento,
    'LLAVERO',
    NOW()
);

SET @sensor_operador = LAST_INSERT_ID();

INSERT INTO sensores (
    id_usuario,
    estado,
    id_departamento,
    tipo,
    fecha_alta
) VALUES (
    @usuario_bloqueado,
    'PENDIENTE',
    @departamento,
    'LLAVERO',
    NOW()
);

SET @sensor_bloqueado = LAST_INSERT_ID();


-- ==========================================
-- 4. REGISTRAR EVENTOS DE ACCESO
-- ==========================================

-- EVENTO 1: ACCESO PERMITIDO

INSERT INTO eventos_acceso (
    id_sensor,
    tipo_evento,
    fecha_hora,
    resultado
) VALUES (
    @sensor_activo,
    'ACCESO_VALIDO',
    NOW(),
    'PERMITIDO'
);


-- EVENTO 2: ACCESO DENEGADO

INSERT INTO eventos_acceso (
    id_sensor,
    tipo_evento,
    fecha_hora,
    resultado
) VALUES (
    @sensor_bloqueado,
    'ACCESO_RECHAZADO',
    NOW(),
    'DENEGADO'
);


COMMIT;


-- ==========================================
-- 5. VERIFICAR REGISTROS
-- ==========================================

SELECT
    s.id_sensor,
    s.codigo_sensor,
    s.tipo AS tipo_sensor,
    s.estado AS estado_sensor,
    u.id_usuario,
    u.nombre AS usuario,
    u.email,
    u.estado AS estado_usuario
FROM sensores s
INNER JOIN usuarios u
    ON s.id_usuario = u.id_usuario
ORDER BY s.id_sensor;