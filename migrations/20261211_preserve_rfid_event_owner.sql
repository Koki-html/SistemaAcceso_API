USE sistema_acceso;

ALTER TABLE eventos_acceso
    ADD COLUMN id_usuario INT NULL AFTER id_sensor,
    ADD COLUMN usuario_nombre VARCHAR(100) NULL AFTER id_usuario;

UPDATE eventos_acceso AS e
LEFT JOIN sensores AS s
    ON s.id_sensor = e.id_sensor
LEFT JOIN usuarios AS u
    ON u.id_usuario = s.id_usuario
SET
    e.id_usuario = s.id_usuario,
    e.usuario_nombre = u.nombre;
