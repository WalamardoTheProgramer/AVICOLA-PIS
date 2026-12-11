ALTER TABLE lineas_geneticas
    ALTER COLUMN linea_id SET DEFAULT unique_rowid();

CREATE UNIQUE INDEX IF NOT EXISTS galpones_finca_codigo_unique
    ON galpones (finca_id, codigo_galpon);
