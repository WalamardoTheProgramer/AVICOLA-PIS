CREATE DATABASE IF NOT EXISTS avicola_db;
USE avicola_db;

-- 1. Fincas / Nodos
CREATE TABLE fincas (
    finca_id    INT PRIMARY KEY,
    nombre      VARCHAR(100) NOT NULL,
    zona_region VARCHAR(80),
    nodo_bd     VARCHAR(50) NOT NULL
);

-- 2. Usuarios por finca y roles de acceso
CREATE TABLE usuarios (
    usuario_id   INT PRIMARY KEY DEFAULT unique_rowid(),
    finca_id     INT NOT NULL REFERENCES fincas(finca_id),
    nombre       VARCHAR(100) NOT NULL,
    email        VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol          VARCHAR(20) NOT NULL CHECK (rol IN ('ADMINISTRADOR', 'TRABAJADOR')),
    activo       BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Líneas genéticas
CREATE TABLE lineas_geneticas (
    linea_id        INT PRIMARY KEY DEFAULT unique_rowid(),
    nombre          VARCHAR(80) NOT NULL,
    tipo_produccion VARCHAR(20) NOT NULL CHECK (tipo_produccion IN ('ENGORDE', 'POSTURA'))
);

-- 4. Curvas estándar por edad
CREATE TABLE curvas_estandar (
    curva_id                INT PRIMARY KEY DEFAULT unique_rowid(),
    linea_id                INT NOT NULL REFERENCES lineas_geneticas(linea_id),
    edad_dias               INT NOT NULL,
    peso_esperado_g         DECIMAL(8,2),
    consumo_ave_esperado_g  DECIMAL(8,2),
    ca_esperada             DECIMAL(5,3),
    mortalidad_acum_max_pct DECIMAL(5,2),
    postura_esperada_pct    DECIMAL(5,2),
    UNIQUE (linea_id, edad_dias)
);

-- 5. Lotes de alimento balanceado
CREATE TABLE lotes_alimento (
    lote_alimento_id  VARCHAR(30) PRIMARY KEY,
    fase_nutricional  VARCHAR(20) NOT NULL CHECK (fase_nutricional IN ('PRE_INICIO', 'INICIO', 'CRECIMIENTO', 'ACABADO', 'POSTURA')),
    proveedor         VARCHAR(80),
    fecha_fabricacion DATE
);

-- 6. Galpones
CREATE TABLE galpones (
    galpon_id      INT,
    finca_id       INT NOT NULL REFERENCES fincas(finca_id),
    codigo_galpon  VARCHAR(30) NOT NULL,
    area_m2        DECIMAL(8,2) NOT NULL,
    capacidad_aves INT NOT NULL,
    estado         VARCHAR(20) DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'DESINFECCION', 'INACTIVO')),
    PRIMARY KEY (finca_id, galpon_id),
    CONSTRAINT galpones_finca_codigo_unique UNIQUE (finca_id, codigo_galpon)
);

-- 7. Lotes de aves
CREATE TABLE lotes_aves (
    lote_id           INT,
    finca_id          INT NOT NULL,
    galpon_id         INT NOT NULL,
    linea_id          INT NOT NULL REFERENCES lineas_geneticas(linea_id),
    fecha_ingreso     DATE NOT NULL,
    edad_ingreso_dias INT DEFAULT 1,
    poblacion_inicial INT NOT NULL,
    poblacion_actual  INT NOT NULL,
    estado            VARCHAR(20) DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'CERRADO')),
    fecha_cierre      DATE,
    PRIMARY KEY (finca_id, lote_id),
    FOREIGN KEY (finca_id, galpon_id) REFERENCES galpones(finca_id, galpon_id)
);

-- 8. Registros diarios (sin sensores ambientales)
CREATE TABLE registros_diarios (
    registro_id          INT PRIMARY KEY DEFAULT unique_rowid(),
    finca_id             INT NOT NULL,
    lote_id              INT NOT NULL,
    fecha                DATE NOT NULL,
    edad_lote_dias       INT NOT NULL,
    mortalidad_dia       INT DEFAULT 0,
    descarte_dia         INT DEFAULT 0,
    causa_baja_principal VARCHAR(80),
    lote_alimento_id     VARCHAR(30) REFERENCES lotes_alimento(lote_alimento_id),
    alimento_servido_kg  DECIMAL(10,2) NOT NULL,
    agua_consumida_lt    DECIMAL(10,2),
    huevos_totales       INT DEFAULT 0,
    huevos_rotos_sucios  INT DEFAULT 0,
    estado_cama          VARCHAR(20) DEFAULT 'SECA' CHECK (estado_cama IN ('SECA', 'HUMEDA', 'APELMAZADA')),
    manejo_cortinas      VARCHAR(20) DEFAULT 'SEMIABIERTAS' CHECK (manejo_cortinas IN ('ABIERTAS', 'SEMIABIERTAS', 'CERRADAS')),
    signos_observados    VARCHAR(150),
    nota_galponero       TEXT,
    anulado              BOOL NOT NULL DEFAULT FALSE,
    FOREIGN KEY (finca_id, lote_id) REFERENCES lotes_aves(finca_id, lote_id)
);

CREATE UNIQUE INDEX registros_diarios_fecha_activa_unique
    ON registros_diarios (finca_id, lote_id, fecha)
    WHERE anulado = FALSE;

-- 9. Pesajes semanales
CREATE TABLE pesajes_semanales (
    pesaje_id        INT PRIMARY KEY DEFAULT unique_rowid(),
    finca_id         INT NOT NULL,
    lote_id          INT NOT NULL,
    fecha            DATE NOT NULL,
    edad_lote_dias   INT NOT NULL,
    aves_muestreadas INT NOT NULL,
    peso_promedio_g  DECIMAL(8,2) NOT NULL,
    uniformidad_pct  DECIMAL(5,2),
    anulado          BOOL NOT NULL DEFAULT FALSE,
    FOREIGN KEY (finca_id, lote_id) REFERENCES lotes_aves(finca_id, lote_id)
);

-- 10. Eventos sanitarios y operativos
CREATE TABLE eventos_sanitarios (
    evento_id    INT PRIMARY KEY DEFAULT unique_rowid(),
    finca_id     INT NOT NULL,
    lote_id      INT NOT NULL,
    fecha        DATE NOT NULL,
    tipo_evento  VARCHAR(20) NOT NULL CHECK (tipo_evento IN ('VACUNA', 'TRATAMIENTO', 'VITAMINAS', 'FALLA_OPERATIVA')),
    descripcion  VARCHAR(150) NOT NULL,
    observacion  TEXT,
    anulado      BOOL NOT NULL DEFAULT FALSE,
    FOREIGN KEY (finca_id, lote_id) REFERENCES lotes_aves(finca_id, lote_id)
);

-- 11. Recomendaciones generadas por Gemini
CREATE TABLE recomendaciones_ia (
    recomendacion_id   INT PRIMARY KEY DEFAULT unique_rowid(),
    finca_id           INT NOT NULL,
    lote_id            INT NOT NULL,
    fecha_generacion   TIMESTAMPTZ DEFAULT now(),
    nivel_alerta       VARCHAR(20) NOT NULL CHECK (nivel_alerta IN ('NORMAL', 'PREVENTIVA', 'CRITICA')),
    resumen_metricas   JSONB,
    diagnostico_ia     TEXT NOT NULL,
    acciones_sugeridas TEXT NOT NULL,
    aplicada_por_finca BOOLEAN DEFAULT FALSE
);

-- 12. Seguimiento de planes de accion
CREATE TABLE planes_accion (
    finca_id                INT NOT NULL,
    plan_id                 INT NOT NULL,
    lote_id                 INT NOT NULL,
    recomendacion_id        INT,
    titulo                  VARCHAR(120) NOT NULL,
    descripcion             TEXT NOT NULL,
    responsable_usuario_id  INT NOT NULL REFERENCES usuarios(usuario_id),
    prioridad               VARCHAR(20) NOT NULL CHECK (prioridad IN ('BAJA', 'MEDIA', 'ALTA', 'CRITICA')),
    fecha_limite            DATE NOT NULL,
    estado                  VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
                            CHECK (estado IN ('PENDIENTE', 'EN_PROGRESO', 'COMPLETADO', 'CANCELADO')),
    creado_por              INT NOT NULL REFERENCES usuarios(usuario_id),
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (finca_id, plan_id),
    FOREIGN KEY (finca_id, lote_id) REFERENCES lotes_aves(finca_id, lote_id),
    FOREIGN KEY (recomendacion_id) REFERENCES recomendaciones_ia(recomendacion_id)
);

SHOW TABLES;