CREATE TABLE IF NOT EXISTS usuarios (
    usuario_id    INT PRIMARY KEY DEFAULT unique_rowid(),
    finca_id      INT NOT NULL REFERENCES fincas(finca_id),
    nombre        VARCHAR(100) NOT NULL,
    email         VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol           VARCHAR(20) NOT NULL CHECK (rol IN ('ADMINISTRADOR', 'TRABAJADOR')),
    activo        BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);
