
-- ==========================================
-- BASE DE DATOS: SISTEMA DE ACCESO IoT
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
    torre VARCHAR(50),
    otros_datos JSON
);


-- ==========================================
-- TABLA: USUARIOS
-- ==========================================

CREATE TABLE usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,

    estado ENUM(
        'ACTIVO',
        'INACTIVO',
        'BLOQUEADO'
    ) NOT NULL DEFAULT 'ACTIVO',
    cargo int NOT NULL DEFAULT 0 COMMENT '0: Residente, 1: Administrador',

    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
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
        'DENEGADO'
    ) NOT NULL,

    CONSTRAINT fk_evento_sensor
        FOREIGN KEY (id_sensor)
        REFERENCES sensores(id_sensor)
        ON UPDATE CASCADE
        ON DELETE SET NULL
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

-- ==========================================
-- 1. CREAR DEPARTAMENTO DE PRUEBA
-- ==========================================

INSERT INTO departamentos (
    numero,
    torre,
    otros_datos
) VALUES (
    '101',
    'Torre A',
    JSON_OBJECT(
        'condominio', 'Condominio de Prueba',
        'piso', 1
    )
);

SET @departamento = LAST_INSERT_ID();


-- ==========================================
-- 2. REGISTRAR USUARIOS DE PRUEBA
-- ==========================================

INSERT INTO usuarios (
    nombre,
    email,
    password_hash,
    estado,
    cargo
) VALUES (
    'Usuario Activo',
    'activo@prueba.cl',
    'HASH_DE_PRUEBA_ACTIVO',
    'ACTIVO',
    1
);

SET @usuario_activo = LAST_INSERT_ID();

INSERT INTO usuarios (
    nombre,
    email,
    password_hash,
    estado
) VALUES (
    'Usuario Bloqueado',
    'bloqueado@prueba.cl',
    'HASH_DE_PRUEBA_BLOQUEADO',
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