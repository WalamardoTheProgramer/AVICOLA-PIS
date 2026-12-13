<?php

declare(strict_types=1);

namespace App\Api;

use Doctrine\DBAL\Connection;
use Throwable;

final class JarvisController
{
    private const ALERT_LEVELS = ['NORMAL', 'PREVENTIVA', 'CRITICA'];

    public function __construct(private readonly Connection $connection)
    {
    }

    public function context(int $fincaId, array $user): never
    {
        $finca = $this->connection->fetchAssociative(
            'SELECT finca_id, nombre, zona_region, nodo_bd
             FROM fincas WHERE finca_id = :finca_id',
            ['finca_id' => $fincaId],
        );
        if ($finca === false) {
            JsonResponse::send(['error' => 'Finca no encontrada.'], 404);
        }

        $galpones = $this->connection->fetchAllAssociative(
            'SELECT galpon_id, codigo_galpon, area_m2, capacidad_aves, estado
             FROM galpones WHERE finca_id = :finca_id ORDER BY galpon_id',
            ['finca_id' => $fincaId],
        );

        $lineas = $this->connection->fetchAllAssociative(
            'SELECT linea_id, nombre, tipo_produccion
             FROM lineas_geneticas ORDER BY linea_id',
        );

        $lotes = $this->connection->fetchAllAssociative(
            'SELECT l.lote_id, l.galpon_id, l.linea_id, lg.nombre AS linea_nombre,
                    lg.tipo_produccion, l.fecha_ingreso, l.edad_ingreso_dias,
                    l.poblacion_inicial, l.poblacion_actual, l.estado, l.fecha_cierre
             FROM lotes_aves l
             JOIN lineas_geneticas lg ON lg.linea_id = l.linea_id
             WHERE l.finca_id = :finca_id
             ORDER BY l.estado ASC, l.lote_id DESC',
            ['finca_id' => $fincaId],
        );

        $lotSummaries = [];
        foreach ($lotes as $lot) {
            $loteId = (int) $lot['lote_id'];
            $daily = $this->connection->fetchAssociative(
                'SELECT fecha, edad_lote_dias, mortalidad_dia, descarte_dia, alimento_servido_kg,
                        agua_consumida_lt, huevos_totales, estado_cama, manejo_cortinas, signos_observados
                 FROM registros_diarios
                 WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE
                 ORDER BY fecha DESC LIMIT 1',
                ['finca_id' => $fincaId, 'lote_id' => $loteId],
            );
            $weight = $this->connection->fetchAssociative(
                'SELECT fecha, edad_lote_dias, aves_muestreadas, peso_promedio_g, uniformidad_pct
                 FROM pesajes_semanales
                 WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE
                 ORDER BY fecha DESC LIMIT 1',
                ['finca_id' => $fincaId, 'lote_id' => $loteId],
            );
            $totalMortality = (int) $this->connection->fetchOne(
                'SELECT COALESCE(SUM(mortalidad_dia), 0)
                 FROM registros_diarios WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE',
                ['finca_id' => $fincaId, 'lote_id' => $loteId],
            );

            $popInit = (int) $lot['poblacion_inicial'];
            $popCurr = (int) $lot['poblacion_actual'];
            $age = $daily ? (int) $daily['edad_lote_dias'] : ($weight ? (int) $weight['edad_lote_dias'] : (int) $lot['edad_ingreso_dias']);
            $curve = $this->connection->fetchAssociative(
                'SELECT peso_esperado_g, consumo_ave_esperado_g, mortalidad_acum_max_pct, postura_esperada_pct
                 FROM curvas_estandar WHERE linea_id = :linea_id AND edad_dias = :edad',
                ['linea_id' => (string) $lot['linea_id'], 'edad' => $age],
            );

            $lotSummaries[] = [
                'lote_id' => $loteId,
                'galpon_id' => (int) $lot['galpon_id'],
                'linea_id' => (string) $lot['linea_id'],
                'linea_nombre' => $lot['linea_nombre'],
                'tipo_produccion' => $lot['tipo_produccion'],
                'estado' => $lot['estado'],
                'fecha_ingreso' => $lot['fecha_ingreso'],
                'poblacion_inicial' => $popInit,
                'poblacion_actual' => $popCurr,
                'edad_actual_dias' => $age,
                'mortalidad_acumulada_aves' => $totalMortality,
                'mortalidad_acumulada_pct' => $popInit > 0 ? round($totalMortality * 100 / $popInit, 2) : null,
                'alimento_por_ave_g' => ($daily && $popCurr > 0) ? round((float) $daily['alimento_servido_kg'] * 1000 / $popCurr, 1) : null,
                'postura_pct' => ($daily && $popCurr > 0) ? round((int) $daily['huevos_totales'] * 100 / $popCurr, 2) : null,
                'ultimo_registro' => $daily ?: null,
                'ultimo_pesaje' => $weight ?: null,
                'curva_estandar_actual' => $curve ?: null,
            ];
        }

        $planes = [];
        try {
            $planes = $this->connection->fetchAllAssociative(
                'SELECT p.plan_id, p.lote_id, p.titulo, p.descripcion, p.prioridad,
                        p.fecha_limite, p.estado, u.nombre AS responsable_nombre, p.responsable_usuario_id
                 FROM planes_accion p
                 JOIN usuarios u ON u.usuario_id = p.responsable_usuario_id
                 WHERE p.finca_id = :finca_id
                 ORDER BY p.fecha_limite ASC LIMIT 25',
                ['finca_id' => $fincaId],
            );
        } catch (Throwable) {
            $planes = [];
        }

        $eventos = [];
        try {
            $eventos = $this->connection->fetchAllAssociative(
                'SELECT evento_id, lote_id, fecha, tipo_evento, descripcion, observacion
                 FROM eventos_sanitarios
                 WHERE finca_id = :finca_id AND anulado = FALSE
                 ORDER BY fecha DESC, evento_id DESC LIMIT 15',
                ['finca_id' => $fincaId],
            );
        } catch (Throwable) {
            $eventos = [];
        }

        $usuarios = $this->connection->fetchAllAssociative(
            'SELECT usuario_id, nombre, email, rol, activo
             FROM usuarios WHERE finca_id = :finca_id ORDER BY nombre',
            ['finca_id' => $fincaId],
        );

        $recomendaciones = [];
        try {
            $recomendaciones = $this->connection->fetchAllAssociative(
                'SELECT recomendacion_id, lote_id, fecha_generacion, nivel_alerta,
                        resumen_metricas, diagnostico_ia, acciones_sugeridas, aplicada_por_finca
                 FROM recomendaciones_ia
                 WHERE finca_id = :finca_id
                 ORDER BY fecha_generacion DESC LIMIT 15',
                ['finca_id' => $fincaId],
            );
        } catch (Throwable) {
            $recomendaciones = [];
        }

        JsonResponse::send([
            'data' => [
                'usuario_actual' => [
                    'usuario_id' => (string) $user['usuario_id'],
                    'nombre' => $user['nombre'],
                    'rol' => $user['rol'],
                ],
                'finca' => $finca,
                'galpones' => $galpones,
                'lineas_geneticas' => $lineas,
                'lotes' => $lotSummaries,
                'planes_accion' => $planes,
                'eventos_sanitarios_recientes' => $eventos,
                'usuarios' => $usuarios,
                'recomendaciones_ia' => $recomendaciones,
                'fecha_actual' => date('Y-m-d'),
            ],
        ]);
    }

    public function recommendations(int $fincaId): never
    {
        try {
            $rows = $this->connection->fetchAllAssociative(
                'SELECT recomendacion_id, finca_id, lote_id, fecha_generacion,
                        nivel_alerta, resumen_metricas, diagnostico_ia,
                        acciones_sugeridas, aplicada_por_finca
                 FROM recomendaciones_ia
                 WHERE finca_id = :finca_id
                 ORDER BY fecha_generacion DESC LIMIT 30',
                ['finca_id' => $fincaId],
            );
        } catch (Throwable) {
            $rows = [];
        }

        JsonResponse::send(['data' => $rows]);
    }

    public function createRecommendation(int $fincaId, array $data): never
    {
        $loteId = filter_var($data['lote_id'] ?? null, FILTER_VALIDATE_INT);
        $level = strtoupper(trim((string) ($data['nivel_alerta'] ?? 'NORMAL')));
        $diagnosis = trim((string) ($data['diagnostico_ia'] ?? ''));
        $actions = trim((string) ($data['acciones_sugeridas'] ?? ''));
        $metrics = $data['resumen_metricas'] ?? null;

        if ($loteId === false || $loteId < 1) {
            JsonResponse::send(['error' => 'lote_id debe ser un entero valido.'], 422);
        }
        if (!in_array($level, self::ALERT_LEVELS, true)) {
            JsonResponse::send(['error' => 'nivel_alerta debe ser NORMAL, PREVENTIVA o CRITICA.'], 422);
        }
        if ($diagnosis === '' || $actions === '') {
            JsonResponse::send(['error' => 'diagnostico_ia y acciones_sugeridas son obligatorios.'], 422);
        }

        $lotExists = $this->connection->fetchOne(
            'SELECT 1 FROM lotes_aves WHERE finca_id = :finca_id AND lote_id = :lote_id',
            ['finca_id' => $fincaId, 'lote_id' => $loteId],
        );
        if ($lotExists === false) {
            JsonResponse::send(['error' => 'El lote no pertenece a esta finca.'], 404);
        }

        try {
            $metricsJson = $metrics === null ? null : json_encode($metrics, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
            $id = $this->connection->fetchOne(
                'INSERT INTO recomendaciones_ia (
                    finca_id, lote_id, nivel_alerta, resumen_metricas, diagnostico_ia, acciones_sugeridas
                 ) VALUES (
                    :finca_id, :lote_id, :nivel_alerta, :resumen_metricas, :diagnostico_ia, :acciones_sugeridas
                 ) RETURNING recomendacion_id',
                [
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                    'nivel_alerta' => $level,
                    'resumen_metricas' => $metricsJson,
                    'diagnostico_ia' => $diagnosis,
                    'acciones_sugeridas' => $actions,
                ],
            );

            JsonResponse::send([
                'data' => [
                    'recomendacion_id' => (string) $id,
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                    'nivel_alerta' => $level,
                    'diagnostico_ia' => $diagnosis,
                    'acciones_sugeridas' => $actions,
                    'aplicada_por_finca' => false,
                ],
            ], 201);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No se pudo guardar la recomendacion de IA.'], 500);
        }
    }

    public function toggleApplied(int $fincaId, int $recId, array $data): never
    {
        $applied = (bool) ($data['aplicada_por_finca'] ?? true);
        $updated = $this->connection->executeStatement(
            'UPDATE recomendaciones_ia
             SET aplicada_por_finca = :applied
             WHERE finca_id = :finca_id AND recomendacion_id = :rec_id',
            [
                'applied' => $applied ? 'true' : 'false',
                'finca_id' => $fincaId,
                'rec_id' => $recId,
            ],
        );

        if ($updated === 0) {
            JsonResponse::send(['error' => 'Recomendacion no encontrada.'], 404);
        }

        JsonResponse::send(['message' => 'Estado actualizado.', 'aplicada_por_finca' => $applied]);
    }
}
