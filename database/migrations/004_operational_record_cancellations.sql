ALTER TABLE registros_diarios
    ADD COLUMN IF NOT EXISTS anulado BOOL NOT NULL DEFAULT FALSE;

ALTER TABLE pesajes_semanales
    ADD COLUMN IF NOT EXISTS anulado BOOL NOT NULL DEFAULT FALSE;

ALTER TABLE eventos_sanitarios
    ADD COLUMN IF NOT EXISTS anulado BOOL NOT NULL DEFAULT FALSE;

DROP INDEX IF EXISTS registros_diarios@registros_diarios_finca_id_lote_id_fecha_key CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS registros_diarios_fecha_activa_unique
    ON registros_diarios (finca_id, lote_id, fecha)
    WHERE anulado = FALSE;
