# Backend Avicola PIS

API JSON en PHP 8.2+ con Doctrine ORM y CockroachDB mediante `pdo_pgsql`.

## Entorno compartido con Docker

La forma recomendada de entregar el proyecto a otra persona es subir el repositorio a GitHub con `composer.lock`, `frontend/package-lock.json`, `Dockerfile` y `docker-compose.yml`. No incluyas `.env`, `vendor/` ni `frontend/node_modules/`; Docker instalará las dependencias y conservará la base de datos en volúmenes nombrados.

Requisitos de cada colaborador: Git, Docker Desktop con Compose y acceso al repositorio. No necesita instalar PHP, Composer, Node.js ni CockroachDB en Windows.

### Primera ejecucion en una maquina nueva

Desde PowerShell, clona el repositorio y entra a su carpeta:

```powershell
git clone <URL_DEL_REPOSITORIO>
Set-Location <CARPETA_DEL_REPOSITORIO>
```

Inicia los tres nodos de CockroachDB:

```powershell
docker compose up -d roach1 roach2 roach3
docker compose ps
docker compose logs --tail=30 roach1
```

Cuando los nodos estén iniciados, inicializa el clúster **solo la primera vez** y crea el esquema con los datos de ejemplo:

```powershell
docker compose exec roach1 cockroach init --insecure --host=roach1:26257
docker compose exec roach1 cockroach sql --insecure --host=roach1:26257 --file=/workspace/database/schema.sql
docker compose exec roach1 cockroach sql --insecure --host=roach1:26257 --file=/workspace/database/seed.sql
```

Construye e inicia la API y el frontend:

```powershell
docker compose up --build -d api frontend
docker compose ps
```

Abre `http://localhost:5173/app/`. El API está disponible en `http://localhost:8000`; CockroachDB solo está expuesto dentro de la red de Docker. Para crear el administrador inicial de la finca `1`, usa una contraseña nueva:

```powershell
$secure = Read-Host "Contrasena inicial (minimo 12 caracteres)" -AsSecureString
$env:ADMIN_INITIAL_PASSWORD = [System.Net.NetworkCredential]::new("", $secure).Password
docker compose exec -e "ADMIN_INITIAL_PASSWORD=$env:ADMIN_INITIAL_PASSWORD" api php bin/create-admin.php 1 "Administrador" admin@ejemplo.com
Remove-Item Env:ADMIN_INITIAL_PASSWORD
```

Luego inicia sesión con `admin@ejemplo.com` y la contraseña que escribiste. La creación del administrador se hace una sola vez por finca.

### Arranques posteriores y entrega

Para volver a levantar el entorno después de reiniciar Windows:

```powershell
docker compose up -d
```

Para ver los registros: `docker compose logs -f api frontend roach1`. Para detener los servicios sin borrar datos: `docker compose down`. **No uses `docker compose down -v`** si quieres conservar la base de datos.

Si el cluster ya estaba creado antes de esta version, aplica una vez la migracion del identificador de lineas y el codigo unico de galpon:

```powershell
docker compose exec roach1 cockroach sql --insecure --host=roach1:26257 --database=avicola_db --file=/workspace/database/migrations/003_admin_catalog_management.sql
```

Aplica tambien la migracion de anulacion logica para registros diarios, pesajes y eventos:

```powershell
docker compose exec roach1 cockroach sql --insecure --host=roach1:26257 --database=avicola_db --file=/workspace/database/migrations/004_operational_record_cancellations.sql
```

La otra persona puede trabajar el diseño en `frontend/src/`; Vite recarga sus cambios automáticamente. Debe conservar `frontend/package-lock.json` actualizado cuando cambie dependencias. Para pasar los cambios, puede crear una rama o un Pull Request en GitHub. Las credenciales y secretos locales no se comparten: cada persona crea sus propios usuarios de finca.

Este Compose levanta la base, la API y el frontend. La integracion real con Gemini sigue pendiente.

## Preparacion

1. Instala PHP 8.4 o superior con las extensiones `pdo_pgsql` y `mbstring`, y Composer.
2. Ejecuta `composer install`.
3. Copia `.env.example` como `.env` y ajusta la configuracion si es necesario.
4. Para una base nueva, carga `database/schema.sql` y `database/seed.sql`.
5. Para una base ya creada, aplica las migraciones SQL de `database/migrations/` en orden.
6. Inicia el servidor con `composer serve`.

La conexion intenta cada entrada de `DATABASE_HOSTS` en orden y devuelve un error si no hay nodos disponibles. En produccion sirve la API sobre HTTPS; las cookies de sesion se fuerzan como `Secure` cuando `APP_ENV=prod`.

## Frontend inicial

El frontend React vive en `frontend/`. Instala Node.js y npm, instala dependencias y compila:

```text
cd frontend
npm ci
npm run build
```

La compilacion se guarda en `public/app/`. El servidor Apache usa `public/.htaccess` para enviar las rutas de React a `public/index.php`; con el servidor PHP integrado, el mismo router sirve el frontend compilado. La ruta inicial `/` redirige a `/app/`.

El `Dockerfile` de despliegue ejecuta `npm ci` y `npm run build` en una etapa Node separada, y copia el bundle resultante a `public/app/` dentro de la imagen PHP. Asi, una imagen construida con `docker build` contiene la aplicacion lista para servir; no depende de un bundle generado manualmente en el equipo de desarrollo.

Las fechas de calendario se envian como `YYYY-MM-DD` sin convertirlas a timestamps; el frontend y las sesiones de CockroachDB/PHP usan UTC para calcular y mostrar el dia de forma consistente. El registro diario conserva un borrador local por usuario, finca y lote, y recuerda el ultimo lote seleccionado en ese dispositivo.

Para desarrollo, deja la API PHP en `http://127.0.0.1:8000` y en otra terminal ejecuta `npm run dev` dentro de `frontend/`. Abre `http://localhost:5173/app/`; Vite hace proxy de `/api` al servidor PHP. En produccion, sirve el frontend y la API bajo el mismo origen para conservar la sesion por cookie.

Ejecuta `composer test` con el clúster CockroachDB activo para probar los flujos principales de la API. La suite crea una base de datos temporal aislada a partir de `database/schema.sql`, carga usuarios de prueba y la elimina al finalizar; no modifica `avicola_db`.

El frontend implementa inicio de sesion, dashboard de resumen, gestion de lotes, una seccion de Registros con vistas para registro diario, pesajes y eventos sanitarios, indicadores y alertas consolidados, planes de accion, gestion de trabajadores y administracion de galpones y catalogos. Las paginas operativas priorizan la consulta de datos; los formularios de captura y cambios de estado se abren en dialogos accesibles. La creacion y cierre de lotes requiere rol administrador; los lotes nuevos se vinculan a un galpon activo y una linea genetica existentes. El registro diario actualiza la poblacion del lote. El administrador puede crear planes vinculados a un lote, asignarlos a usuarios activos de la misma finca y fijar prioridad y fecha limite; el responsable o un administrador puede actualizar su estado. La integracion real con Gemini sigue pendiente. El asistente es una demostracion local: permite probar transcripcion de voz, pero sus mensajes permanecen en la pantalla y no se envian ni guardan.

El inicio muestra cargas pendientes y planes asignados a trabajadores, y alertas productivas al administrador. Las vistas de lote aceptan `?lote={lote_id}` para conservar y compartir la seleccion. Los registros operativos se pueden corregir o anular; la anulacion es logica, se excluye de consultas e indicadores y, para registros diarios, recalcula la poblacion.

El favicon de la aplicacion esta en `frontend/public/favicon.ico`. La marca del login usa `frontend/src/assets/images/mascota.png`; conserva `FFL.txt` junto a la fuente Satoshi como referencia de su licencia.

## Usuarios y permisos

Cada usuario pertenece a una sola finca. El correo es unico globalmente y las contrasenas se almacenan con `password_hash`.

- `ADMINISTRADOR`: puede consultar y gestionar los galpones de su finca, las cuentas de trabajadores y usar los endpoints operativos disponibles. Tambien puede crear, editar y eliminar lineas geneticas y lotes de alimento; estos dos catalogos son globales y los cambios afectan a todas las fincas.
- `TRABAJADOR`: puede consultar la finca y registrar datos operativos; no puede gestionar usuarios.

El primer administrador se crea desde la consola, no mediante un endpoint publico. Define `ADMIN_INITIAL_PASSWORD` en el entorno con una contrasena de al menos 12 caracteres y no mas de 72 bytes, y ejecuta:

```text
php bin/create-admin.php <finca_id> "<nombre>" <email>
```

El comando comprueba que la finca exista y que aun no tenga administrador. El endpoint de gestion permite a un administrador crear, listar, activar y desactivar cuentas de trabajadores.

## Autenticacion web

La API usa sesiones PHP en cookie `HttpOnly`, `SameSite=Strict` y `Secure` en produccion; no guarda tokens en `localStorage`. La web React debe enviar `credentials: 'include'`.

Sirve React y la API bajo el mismo origen, usando un proxy de desarrollo y un reverse proxy en produccion. Si se separan los origenes, configura CORS con una lista explicita de origenes y credenciales; nunca uses `Access-Control-Allow-Origin: *` junto con cookies.

1. `GET /api/auth/csrf` inicia una sesion anonima y devuelve `csrf_token`.
2. `POST /api/auth/login` recibe `email` y `password`; envia el token inicial en `X-CSRF-Token`.
3. La respuesta incluye el usuario y el nuevo `csrf_token`.
4. Enviar `X-CSRF-Token` en cada `POST`, `PATCH` o `logout`.
5. `GET /api/auth/me` devuelve la sesion actual; `POST /api/auth/logout` la cierra.

Ejemplo de uso desde React:

```js
const response = await fetch('/api/auth/csrf', { credentials: 'include' });
const { csrf_token } = await response.json();

await fetch('/api/auth/login', {
  method: 'POST',
  credentials: 'include',
  headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf_token },
  body: JSON.stringify({ email, password }),
});
```

## Endpoints

- `GET /api/health`: comprueba la conectividad con la base; publico.
- `GET /api/auth/csrf`: token CSRF inicial; publico.
- `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`.
- `GET /api/fincas`: devuelve unicamente la finca de la sesion.
- `GET /api/fincas/{finca_id}/lotes`: lista los lotes de la finca propia.
- `GET /api/fincas/{finca_id}/galpones` y `/lineas-geneticas`: catalogos para crear lotes.
- `GET /api/fincas/{finca_id}/galpones/gestion`: administrador; lista todos los galpones de la finca, incluidos los inactivos.
- `POST /api/fincas/{finca_id}/galpones` y `PATCH /api/fincas/{finca_id}/galpones/{galpon_id}`: administrador; crea o actualiza galpones locales. No se puede reducir la capacidad por debajo de la poblacion ni desactivar un galpon con lotes activos.
- `POST`, `PATCH` y `DELETE /api/fincas/{finca_id}/lineas-geneticas[/{linea_id}]`: administrador; administra el catalogo global de lineas. La eliminacion se bloquea si la linea se usa en curvas o lotes.
- `POST`, `PATCH` y `DELETE /api/fincas/{finca_id}/lotes-alimento[/{lote_alimento_id}]`: administrador; administra el catalogo global de alimento. La eliminacion se bloquea si el lote se usa en registros diarios.
- `POST /api/fincas/{finca_id}/lotes`: administrador; crea un lote en un galpon activo.
- `PATCH /api/fincas/{finca_id}/lotes/{lote_id}`: administrador; cierra el lote con `{"estado":"CERRADO"}`.
- `GET /api/fincas/{finca_id}/lotes/{lote_id}/indicadores` y `/desviaciones`: consulta de indicadores y comparacion con curvas estandar.
- `GET` y `POST /api/fincas/{finca_id}/lotes/{lote_id}/pesajes`: consulta y registro de pesajes semanales.
- `PATCH` y `DELETE /api/fincas/{finca_id}/lotes/{lote_id}/pesajes/{pesaje_id}`: corrige o anula un pesaje. La anulacion es logica y el registro deja de aparecer en consultas e indicadores.
- `GET` y `POST /api/fincas/{finca_id}/lotes/{lote_id}/eventos-sanitarios`: consulta y registro de eventos operativos/sanitarios.
- `PATCH` y `DELETE /api/fincas/{finca_id}/lotes/{lote_id}/eventos-sanitarios/{evento_id}`: corrige o anula un evento sanitario.
- `GET /api/fincas/{finca_id}/planes-accion`: lista los planes de la finca y los usuarios activos que pueden ser responsables.
- `POST /api/fincas/{finca_id}/planes-accion`: administrador; crea un plan con lote, titulo, descripcion, responsable, prioridad y fecha limite.
- `PATCH /api/fincas/{finca_id}/planes-accion/{plan_id}`: el administrador o responsable actualiza el estado.
- `GET /api/fincas/{finca_id}/usuarios`: administrador; lista cuentas de la finca.
- `POST /api/fincas/{finca_id}/usuarios`: administrador; crea un trabajador. Requiere `nombre`, `email` y `password` de al menos 12 caracteres y no mas de 72 bytes.
- `PATCH /api/fincas/{finca_id}/usuarios/{usuario_id}`: administrador; activa/desactiva un trabajador con `{"activo": false}`.
- `GET` y `POST /api/fincas/{finca_id}/lotes/{lote_id}/registros-diarios`: consulta los ultimos 30 registros o crea uno y actualiza la poblacion en una transaccion.
- `PATCH` y `DELETE /api/fincas/{finca_id}/lotes/{lote_id}/registros-diarios/{registro_id}`: corrige o anula un registro diario; recalcula la poblacion actual en una transaccion.

La pantalla React "Ingresar datos" usa este endpoint para capturar mortalidad, descartes, alimento, agua, huevos, estado de cama, manejo de cortinas y notas del galponero.

La creacion de lotes requiere `galpon_id`, `linea_id`, `fecha_ingreso`, `edad_ingreso_dias` y `poblacion_inicial`. El ID local del lote y del galpon se asigna secuencialmente dentro de la finca. Los IDs de lineas geneticas se generan con `unique_rowid()` y se transmiten al frontend como cadenas para conservar su precision.

El endpoint de registro diario requiere `fecha`, `edad_lote_dias` y `alimento_servido_kg`. Los demas campos aceptados corresponden a `registros_diarios`; los campos opcionales usan los valores por defecto del esquema.

Ejemplo:

```json
{
  "fecha": "2026-11-25",
  "edad_lote_dias": 35,
  "mortalidad_dia": 2,
  "descarte_dia": 1,
  "alimento_servido_kg": 1250.5,
  "agua_consumida_lt": 2200,
  "estado_cama": "SECA",
  "manejo_cortinas": "SEMIABIERTAS"
}
```
