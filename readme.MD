# API de acceso

Las rutas de acceso usan el prefijo `/api/access`.

## Flujo de apertura o cierre manual

1. La app envía una solicitud a `POST /api/access/manual` con `user_ID` y `tipo_evento`.
2. La API comprueba que el usuario y al menos uno de sus sensores estén activos.
3. La solicitud se guarda en `eventos_acceso` con resultado `PENDIENTE`.
4. Arduino consulta `GET /api/access/pending`, procesa el evento y luego informa el resultado con `PATCH /api/access/events/:event_id/status`.

Mientras el evento permanezca pendiente, Arduino recibirá el mismo evento en cada consulta.

## Rutas

### `POST /api/access/verifyState`

Verifica una credencial RFID.

```json
{
  "uid": "UID_DE_LA_TARJETA"
}
```

### `POST /api/access/log`

Registra un intento RFID.

```json
{
  "uid": "UID_DE_LA_TARJETA",
  "authorized": true
}
```

### `POST /api/access/manual`

Solicita apertura o cierre manual. `tipo_evento` admite `APERTURA_MANUAL` o `CIERRE_MANUAL`.

```json
{
  "user_ID": 12,
  "tipo_evento": "APERTURA_MANUAL"
}
```

### `GET /api/access/pending`

Devuelve el evento manual pendiente más antiguo. Si no hay ninguno, responde con `pending: false` y `event: null`.

### `PATCH /api/access/events/:event_id/status`

Arduino informa el resultado del procesamiento.

```json
{
  "resultado": "PERMITIDO"
}
```

`resultado` debe ser `PERMITIDO` o `DENEGADO`. Solo se puede actualizar un evento que aún esté `PENDIENTE`.

### `GET /api/access/logs`

Devuelve hasta los 100 eventos más recientes, junto con el usuario relacionado cuando existe.

> **Nota de seguridad:** `user_ID` en el body no demuestra por sí solo quién hizo la solicitud; la ruta manual debe protegerse con autenticación antes de usarla en producción. La ruta `/log` registra el valor `authorized` enviado por el cliente, por lo que tampoco debe usarse como única decisión de autorización.

## Gestión de usuarios

Las rutas de usuarios usan el prefijo `/api/users` y actualmente no requieren API Key. No expongas estas rutas a Internet ni las conectes desde una app distribuida sin añadir autenticación y autorización: cualquier cliente que alcance la API puede crear, modificar o desactivar usuarios.

### `POST /api/users/createUser`

Crea un usuario residente/operador. `cargo` no se acepta desde la solicitud y se asigna el valor predeterminado `0`.

```json
{
  "nombre": "Nombre Apellido",
  "email": "persona@example.com",
  "password": "una-clave-segura"
}
```

### `PATCH /api/users/:user_id/update`

Actualiza uno o más campos permitidos: `nombre`, `email`, `password` o `estado`. Los estados válidos son `ACTIVO`, `INACTIVO` y `BLOQUEADO`. Las contraseñas se almacenan como hash; nunca se devuelve `password_hash`.

### `DELETE /api/users/:user_id/delete`

Desactiva el usuario (`estado = INACTIVO`) en vez de eliminarlo físicamente, preservando la relación con sensores y el historial de eventos.