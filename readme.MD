# API de acceso

Las rutas de acceso usan el prefijo `/api/access`.

## Base de datos

`database.sql` contiene el modelo completo para crear la base de ejemplo desde cero, incluida la relación obligatoria entre usuarios y departamentos. Úsalo después de crear o seleccionar una instancia limpia; no lo ejecutes sobre una base que ya tenga las tablas.

La base de ejemplo incluye estas cuentas de evaluación:

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@prueba.cl` | `AdminEval2026!` |
| Operador | `operador@prueba.cl` | `OperadorEval2026!` |
| Bloqueado (debe rechazar el acceso) | `bloqueado@prueba.cl` | `BloqueadoEval2026!` |

Son credenciales públicas de demostración: úsalas solo en una base local de evaluación y elimínalas o cámbialas antes de desplegar la API.

Para actualizar una base existente sin recrearla, usa `database/add-user-department.sql` una sola vez. La migración conserva los datos y completa la asociación a partir de los sensores cuando el departamento es inequívoco.

## Flujo de apertura o cierre manual

1. La app envía una solicitud autenticada a `POST /api/access/manual` con `tipo_evento`.
2. La API comprueba que el usuario y al menos uno de sus sensores estén activos.
   La identidad se toma del JWT; no se acepta un `user_ID` elegido por el cliente.
3. La solicitud se guarda en `eventos_acceso` con resultado `PENDIENTE`.
4. Arduino consulta `GET /api/access/pending`, procesa el evento y luego informa el resultado con `PATCH /api/access/events/:event_id/status`.

Mientras el evento permanezca pendiente, Arduino recibirá el mismo evento en cada consulta.

## Referencia de endpoints

## Inicio de sesión y permisos de la app

Configura `JWT_SECRET` en el `.env` del servidor con al menos 32 bytes aleatorios. Puedes generar un valor local con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. No uses ni copies `DEVICE_API_KEY` en Android.

### `POST /api/auth/login`

Recibe `email` y `password`. El servidor valida el hash almacenado y que la cuenta esté `ACTIVO`; las contraseñas incorrectas responden `401` con un mensaje genérico. El éxito devuelve un JWT válido por 8 horas y `data.role`, que corresponde a `OPERADOR` cuando `cargo = 0` y `ADMINISTRADOR` cuando `cargo = 1`.

Las rutas de la app requieren `Authorization: Bearer <token>`. Los operadores pueden leer el historial y consultar/controlar la barrera. Los administradores pueden además leer usuarios y sensores de su departamento. Ningún token de la app recibe permisos de escritura para crear, modificar o eliminar usuarios o sensores.

### Rutas de lectura para administrador

- `GET /api/users`: lista los usuarios del departamento del token.
- `GET /api/rfid/sensors`: lista los sensores del departamento del token.

Los endpoints de creación/modificación existentes ahora requieren permisos de escritura que no se entregan a las sesiones móviles. El flujo de registro de UID RFID es exclusivo del dispositivo y requiere `x-device-api-key`.

### `POST /api/access/verifyState`

Verifica una credencial RFID. Es una ruta exclusiva del dispositivo y requiere `x-device-api-key`.

```json
{
  "uid": "UID_DE_LA_TARJETA"
}
```

### `POST /api/access/log`

Registra un intento RFID. Es una ruta exclusiva del dispositivo y requiere `x-device-api-key`.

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
  "tipo_evento": "APERTURA_MANUAL"
}
```

La app debe enviar el JWT en `Authorization: Bearer <token>`; la identidad se obtiene del token.

### `GET /api/access/pending`

Devuelve el evento manual pendiente más antiguo al dispositivo autenticado con `x-device-api-key`. Si no hay ninguno, responde con `pending: false` y `event: null`.

### `PATCH /api/access/events/:event_id/status`

Arduino informa el resultado del procesamiento y debe enviar `x-device-api-key`.

```json
{
  "resultado": "PERMITIDO"
}
```

`resultado` debe ser `PERMITIDO` o `DENEGADO`. Solo se puede actualizar un evento que aún esté `PENDIENTE`.

### `GET /api/access/logs`

Requiere JWT y devuelve hasta los 100 eventos recientes del departamento del usuario autenticado, junto con el usuario relacionado cuando existe.

### `PATCH /api/access/barrier/status`

El NodeMCU reporta la posición después de accionar el servo. Requiere el encabezado `x-device-api-key`, cuyo valor se configura en el servidor mediante `DEVICE_API_KEY`.

Configura un secreto aleatorio en `DEVICE_API_KEY` dentro del `.env` del servidor y envíalo desde el NodeMCU en cada reporte. No lo incluyas en la app Android. Si la variable no está configurada, el endpoint responde `503`.

```json
{
  "estado": "LEVANTADA"
}
```

`estado` admite `LEVANTADA` o `BAJADA`.

### `GET /api/access/barrier/status`

Requiere JWT y devuelve la última posición reportada y su marca de tiempo en `data`. Si el dispositivo aún no ha reportado una posición, responde `503`.

## Gestión de usuarios

Las rutas de usuarios usan el prefijo `/api/users`. Las lecturas requieren rol `ADMINISTRADOR`; las rutas de escritura requieren un permiso que no se concede a ninguna sesión móvil.

### `POST /api/users/createUser`

Crea un usuario residente/operador. `cargo` no se acepta desde la solicitud y se asigna el valor predeterminado `0`. `id_departamento` debe corresponder a un departamento existente.

```json
{
  "id_departamento": 1,
  "nombre": "Nombre Apellido",
  "email": "persona@example.com",
  "password": "una-clave-segura"
}
```

### `PATCH /api/users/:user_id/update`

Actualiza uno o más campos permitidos: `id_departamento`, `nombre`, `email`, `password` o `estado`. No permite cambiar de departamento si el usuario tiene sensores asociados a otro departamento. Los estados válidos son `ACTIVO`, `INACTIVO` y `BLOQUEADO`. Las contraseñas se almacenan como hash; nunca se devuelve `password_hash`.

### `DELETE /api/users/:user_id/delete`

Desactiva el usuario (`estado = INACTIVO`) en vez de eliminarlo físicamente, preservando la relación con sensores y el historial de eventos.

## Enrolamiento RFID

### `POST /api/rfid/registerRFID`

Registra el UID en un sensor que esté `PENDIENTE` y lo asocia al usuario indicado mediante `id_usuario`. Es una ruta exclusiva del dispositivo y requiere `x-device-api-key`.

```json
{
  "uid": "99 63 73 06",
  "id_sensor": 1,
  "id_usuario": 12
}
```