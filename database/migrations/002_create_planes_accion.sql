CREATE TABLE IF NOT EXISTS planes_accion (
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
