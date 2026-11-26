# Contexto del Proyecto: Sistema Distribuido de Gestión Avícola Multiforma + Asistente Gemini

## 1. Arquitectura y Stack Tecnológico
- **Backend y Frontend:** PHP 8+ (con PDO `pdo_pgsql` y `cURL`), HTML5, CSS3, JavaScript vanilla.
- **Base de datos:** CockroachDB (compatible con PostgreSQL), clúster local de 3 nodos en Docker (`roach1:26257`, `roach2:26258`, `roach3:26259`) en modo `--insecure`, usuario `root`, sin contraseña, base de datos `avicola_db`.
- **IA / Asistente:** API REST de Google Gemini (`gemini-2.5-flash` vía endpoint `generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`).
- **Enfoque de dominio:** Operación avícola multiforma **SIN sensores ambientales**. Todos los datos provienen de captura manual zootécnica (mortalidad, consumos, pesajes semanales, estado de cama, manejo de cortinas, signos observados y notas de galponero).

## 2. Reglas de Base de Datos (CockroachDB)
- **Failover obligatorio:** La conexión PDO debe intentar conectarse secuencialmente a `127.0.0.1:26257`, `127.0.0.1:26258` y `127.0.0.1:26259` (`sslmode=disable`) para tolerancia a fallos si un nodo cae.
- **Claves compuestas:** Las tablas operativas usan claves primarias compuestas por `(finca_id, id_local)` (ej. `(finca_id, galpon_id)` y `(finca_id, lote_id)`). Siempre filtrar y hacer `JOIN` usando `finca_id` junto con el ID de la entidad.
- **Catálogos compartidos:** `lineas_geneticas`, `curvas_estandar` y `lotes_alimento` son globales entre todas las fincas.
- **Tipos de datos:** Usar `JSONB` para `resumen_metricas` en `recomendaciones_ia` (castear con `::jsonb` en `INSERT`). Usar sentencias preparadas (`PDO::prepare`) en todas las consultas.

## 3. Esquema de Tablas (`avicola_db`)
1. `fincas(finca_id PK, nombre, zona_region, nodo_bd)`
2. `lineas_geneticas(linea_id PK, nombre, tipo_produccion ['ENGORDE'|'POSTURA'])`
3. `curvas_estandar(curva_id PK, linea_id FK, edad_dias, peso_esperado_g, consumo_ave_esperado_g, ca_esperada, mortalidad_acum_max_pct, postura_esperada_pct)` — Catálogo de metas ideales por genética y edad.
4. `lotes_alimento(lote_alimento_id PK, fase_nutricional, proveedor, fecha_fabricacion)`
5. `galpones(finca_id PK/FK, galpon_id PK, codigo_galpon, area_m2, capacidad_aves, estado)`
6. `lotes_aves(finca_id PK/FK, lote_id PK, galpon_id FK, linea_id FK, fecha_ingreso, edad_ingreso_dias, poblacion_inicial, poblacion_actual, estado ['ACTIVO'|'CERRADO'], fecha_cierre)`
7. `registros_diarios(registro_id PK, finca_id FK, lote_id FK, fecha, edad_lote_dias, mortalidad_dia, descarte_dia, causa_baja_principal, lote_alimento_id FK, alimento_servido_kg, agua_consumida_lt, huevos_totales, huevos_rotos_sucios, estado_cama ['SECA'|'HUMEDA'|'APELMAZADA'], manejo_cortinas ['ABIERTAS'|'SEMIABIERTAS'|'CERRADAS'], signos_observados, nota_galponero)` — `UNIQUE(finca_id, lote_id, fecha)`.
8. `pesajes_semanales(pesaje_id PK, finca_id FK, lote_id FK, fecha, edad_lote_dias, aves_muestreadas, peso_promedio_g, uniformidad_pct)`
9. `eventos_sanitarios(evento_id PK, finca_id FK, lote_id FK, fecha, tipo_evento, descripcion, observacion)`
10. `recomendaciones_ia(recomendacion_id PK, finca_id, lote_id, fecha_generacion, nivel_alerta ['NORMAL'|'PREVENTIVA'|'CRITICA'], resumen_metricas JSONB, diagnostico_ia, acciones_sugeridas, aplicada_por_finca BOOLEAN)`

## 4. Lógica de Negocio Crítica
- Al insertar un registro en `registros_diarios`, ejecutar dentro de una transacción (`beginTransaction`/`commit`) la actualización de `lotes_aves.poblacion_actual = GREATEST(0, poblacion_actual - (mortalidad_dia + descarte_dia))`.
- Para generar recomendaciones con Gemini:
  1. Obtener los últimos registros del lote en `registros_diarios` y su último pesaje en `pesajes_semanales`.
  2. Hacer `LEFT JOIN` con `curvas_estandar` por `linea_id` y `edad_lote_dias` para calcular desviaciones frente a la meta.
  3. Consultar registros recientes de **otras fincas** (`finca_id <> actual`) que compartan el mismo `lote_alimento_id` para detectar si un problema es nutricional/de alimento o de manejo local.
  4. Enviar ese contexto JSON a `gemini-2.5-flash` y guardar el resultado en `recomendaciones_ia`.

## 5. Convenciones de Código
- Separar la lógica de conexión (`config/conexion.php`), endpoints/controladores (`api/` o `actions/`), vistas PHP/HTML limpias y archivos CSS/JS modulares.
- Usar código claro, modular y con manejo explícito de excepciones (`try/catch` en PDO y verificación de errores HTTP/cURL en llamadas a Gemini).