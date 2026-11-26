-- Fincas
INSERT INTO fincas (finca_id, nombre, zona_region, nodo_bd) VALUES
(1, 'Finca Norte', 'Zona Norte', 'roach1'),
(2, 'Finca Sur', 'Zona Sur', 'roach2')
ON CONFLICT DO NOTHING;

-- Línea genética
INSERT INTO lineas_geneticas (linea_id, nombre, tipo_produccion) VALUES
(1, 'Ross 308', 'ENGORDE')
ON CONFLICT DO NOTHING;

-- Curva estándar (días 24 a 28 como referencia)
INSERT INTO curvas_estandar (linea_id, edad_dias, peso_esperado_g, consumo_ave_esperado_g, ca_esperada, mortalidad_acum_max_pct, postura_esperada_pct) VALUES
(1, 24, 1180.00, 125.00, 1.380, 2.20, NULL),
(1, 25, 1255.00, 130.00, 1.400, 2.30, NULL),
(1, 26, 1335.00, 134.00, 1.425, 2.40, NULL),
(1, 27, 1415.00, 138.00, 1.450, 2.50, NULL),
(1, 28, 1500.00, 140.00, 1.480, 2.50, NULL)
ON CONFLICT DO NOTHING;

-- Lote de alimento
INSERT INTO lotes_alimento (lote_alimento_id, fase_nutricional, proveedor, fecha_fabricacion) VALUES
('BAL-2026-409', 'CRECIMIENTO', 'Balanceados del Pacífico', '2026-11-01')
ON CONFLICT DO NOTHING;

-- Galpones
INSERT INTO galpones (galpon_id, finca_id, codigo_galpon, area_m2, capacidad_aves, estado) VALUES
(1, 1, 'FN-G01', 1000.00, 12000, 'ACTIVO'),
(1, 2, 'FS-G01', 1000.00, 12000, 'ACTIVO')
ON CONFLICT DO NOTHING;

-- Lotes de aves
INSERT INTO lotes_aves (lote_id, finca_id, galpon_id, linea_id, fecha_ingreso, edad_ingreso_dias, poblacion_inicial, poblacion_actual, estado) VALUES
(10, 1, 1, 1, '2026-10-22', 1, 12000, 11640, 'ACTIVO'),
(20, 2, 1, 1, '2026-10-22', 1, 12000, 11780, 'ACTIVO')
ON CONFLICT DO NOTHING;

-- Registros diarios recientes (Finca 1 con anomalía de manejo; Finca 2 normal)
INSERT INTO registros_diarios (
    finca_id, lote_id, fecha, edad_lote_dias, mortalidad_dia, descarte_dia,
    causa_baja_principal, lote_alimento_id, alimento_servido_kg, agua_consumida_lt,
    estado_cama, manejo_cortinas, signos_observados, nota_galponero
) VALUES
(1, 10, '2026-11-17', 26, 25, 5, 'Ascitis', 'BAL-2026-409', 1520.00, 2750.00, 'HUMEDA', 'CERRADAS', 'BAJA_ACTIVIDAD', 'Lluvia en la tarde, cortinas cerradas'),
(1, 10, '2026-11-18', 27, 32, 6, 'Ascitis', 'BAL-2026-409', 1460.00, 2580.00, 'HUMEDA', 'CERRADAS', 'JADEO_CALOR,BAJA_ACTIVIDAD', 'Cama húmeda cerca de bebederos'),
(1, 10, '2026-11-19', 28, 38, 7, 'Desconocida', 'BAL-2026-409', 1410.00, 2410.00, 'APELMAZADA', 'SEMIABIERTAS', 'BAJA_ACTIVIDAD', 'Menor consumo de alimento hoy'),
(2, 20, '2026-11-17', 26, 8, 2, 'Desconocida', 'BAL-2026-409', 1580.00, 2920.00, 'SECA', 'ABIERTAS', NULL, 'Consumo estable y lote activo'),
(2, 20, '2026-11-18', 27, 7, 1, 'Desconocida', 'BAL-2026-409', 1620.00, 2990.00, 'SECA', 'ABIERTAS', NULL, 'Sin novedades'),
(2, 20, '2026-11-19', 28, 9, 2, 'Desconocida', 'BAL-2026-409', 1650.00, 3050.00, 'SECA', 'ABIERTAS', NULL, 'Buen avance del lote')
ON CONFLICT DO NOTHING;

-- Pesaje muestral reciente
INSERT INTO pesajes_semanales (finca_id, lote_id, fecha, edad_lote_dias, aves_muestreadas, peso_promedio_g, uniformidad_pct) VALUES
(1, 10, '2026-11-19', 28, 100, 1420.00, 78.00),
(2, 20, '2026-11-19', 28, 100, 1515.00, 86.00)
ON CONFLICT DO NOTHING;