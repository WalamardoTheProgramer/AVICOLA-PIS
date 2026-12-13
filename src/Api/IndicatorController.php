<?php

declare(strict_types=1);

namespace App\Api;

use Doctrine\DBAL\Connection;

final class IndicatorController
{
    public function __construct(private readonly Connection $connection)
    {
    }

    public function indicators(int $fincaId, int $loteId): never
    {
        JsonResponse::send($this->calculate($fincaId, $loteId, true));
    }

    public function deviations(int $fincaId, int $loteId): never
    {
        $data = $this->calculate($fincaId, $loteId);
        $metrics = $data['data'];
        $deviations = [];

        $this->addDeviation(
            $deviations,
            'peso_promedio_g',
            'Peso promedio',
            $metrics['peso_promedio_g'],
            $metrics['peso_esperado_g'],
            'lower',
            5,
            10,
        );
        $this->addDeviation(
            $deviations,
            'alimento_por_ave_g',
            'Alimento servido por ave',
            $metrics['alimento_por_ave_g'],
            $metrics['consumo_ave_esperado_g'],
            'either',
            10,
            20,
        );
        $this->addDeviation(
            $deviations,
            'mortalidad_acumulada_pct',
            'Mortalidad acumulada',
            $metrics['mortalidad_acumulada_pct'],
            $metrics['mortalidad_acum_max_pct'],
            'higher',
            80,
            100,
        );
        $this->addDeviation(
            $deviations,
            'postura_pct',
            'Postura',
            $metrics['postura_pct'],
            $metrics['postura_esperada_pct'],
            'lower',
            5,
            10,
        );

        JsonResponse::send([
            'data' => [
                'finca_id' => $fincaId,
                'lote_id' => $loteId,
                'fecha_calculo' => date('Y-m-d'),
                'reglas' => [
                    'peso_y_postura' => 'preventiva desde 5% bajo meta; crítica desde 10%.',
                    'alimento' => 'preventiva desde 10%; crítica desde 20% de diferencia.',
                    'mortalidad' => 'preventiva al alcanzar 80% del máximo; crítica al superar el máximo.',
                ],
                'desviaciones' => $deviations,
            ],
        ]);
    }

    private function calculate(int $fincaId, int $loteId, bool $includeHistory = false): array
    {
        $lot = $this->connection->fetchAssociative(
            'SELECT linea_id, poblacion_inicial, poblacion_actual
             FROM lotes_aves
             WHERE finca_id = :finca_id AND lote_id = :lote_id',
            ['finca_id' => $fincaId, 'lote_id' => $loteId],
        );
        if ($lot === false) {
            JsonResponse::send(['error' => 'No se encontro el lote de esta finca.'], 404);
        }

        $daily = $this->connection->fetchAssociative(
            'SELECT fecha, edad_lote_dias, mortalidad_dia, alimento_servido_kg, huevos_totales
             FROM registros_diarios
             WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE
             ORDER BY fecha DESC LIMIT 1',
            ['finca_id' => $fincaId, 'lote_id' => $loteId],
        );
        $weight = $this->connection->fetchAssociative(
            'SELECT fecha, edad_lote_dias, peso_promedio_g, uniformidad_pct
             FROM pesajes_semanales
             WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE
             ORDER BY fecha DESC LIMIT 1',
            ['finca_id' => $fincaId, 'lote_id' => $loteId],
        );

        $dailyAge = $daily === false ? null : (int) $daily['edad_lote_dias'];
        $weightAge = $weight === false ? null : (int) $weight['edad_lote_dias'];
        $age = $dailyAge ?? $weightAge;
        $dailyCurve = $this->curveForAge($lot['linea_id'], $dailyAge ?? $weightAge);
        $weightCurve = $this->curveForAge($lot['linea_id'], $weightAge);
        $mortality = (int) $this->connection->fetchOne(
            'SELECT COALESCE(SUM(mortalidad_dia), 0)
             FROM registros_diarios
             WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE',
            ['finca_id' => $fincaId, 'lote_id' => $loteId],
        );

        $population = (int) $lot['poblacion_actual'];
        $initialPopulation = (int) $lot['poblacion_inicial'];
        $feedPerBird = $daily === false || $population === 0
            ? null
            : (float) $daily['alimento_servido_kg'] * 1000 / $population;

        $data = [
            'finca_id' => $fincaId,
            'lote_id' => $loteId,
            'edad_lote_dias' => $age,
            'fecha_ultimo_registro' => $daily['fecha'] ?? null,
            'fecha_ultimo_pesaje' => $weight['fecha'] ?? null,
            'poblacion_actual' => $population,
            'mortalidad_acumulada_pct' => $initialPopulation === 0
                ? null
                : $mortality * 100 / $initialPopulation,
            'alimento_por_ave_g' => $feedPerBird,
            'peso_promedio_g' => $weight === false ? null : (float) $weight['peso_promedio_g'],
            'uniformidad_pct' => $weight === false ? null : $this->nullableFloat($weight['uniformidad_pct']),
            'postura_pct' => $daily === false || $population === 0
                ? null
                : (int) $daily['huevos_totales'] * 100 / $population,
            'peso_esperado_g' => $weightCurve === false ? null : $this->nullableFloat($weightCurve['peso_esperado_g']),
            'consumo_ave_esperado_g' => $dailyCurve === false ? null : $this->nullableFloat($dailyCurve['consumo_ave_esperado_g']),
            'mortalidad_acum_max_pct' => $dailyCurve === false ? null : $this->nullableFloat($dailyCurve['mortalidad_acum_max_pct']),
            'postura_esperada_pct' => $dailyCurve === false ? null : $this->nullableFloat($dailyCurve['postura_esperada_pct']),
        ];

        if ($includeHistory) {
            $data['historial_pesajes'] = $this->weighingHistory(
                $fincaId,
                $loteId,
                (int) $lot['linea_id'],
            );
        }

        return ['data' => $data];
    }

    private function weighingHistory(int $fincaId, int $loteId, int $lineId): array
    {
        $records = $this->connection->fetchAllAssociative(
            'SELECT ps.fecha, ps.edad_lote_dias, ps.peso_promedio_g, cs.peso_esperado_g
             FROM pesajes_semanales ps
             LEFT JOIN curvas_estandar cs
               ON cs.linea_id = :linea_id
              AND cs.edad_dias = ps.edad_lote_dias
             WHERE ps.finca_id = :finca_id AND ps.lote_id = :lote_id
               AND ps.anulado = FALSE
             ORDER BY ps.fecha DESC, ps.pesaje_id DESC
             LIMIT 12',
            [
                'finca_id' => $fincaId,
                'lote_id' => $loteId,
                'linea_id' => $lineId,
            ],
        );

        return array_map(
            static fn (array $record): array => [
                'fecha' => (string) $record['fecha'],
                'edad_lote_dias' => (int) $record['edad_lote_dias'],
                'peso_promedio_g' => (float) $record['peso_promedio_g'],
                'peso_esperado_g' => $record['peso_esperado_g'] === null
                    ? null
                    : (float) $record['peso_esperado_g'],
            ],
            array_reverse($records),
        );
    }

    private function curveForAge(int|string $lineId, ?int $age): array|false
    {
        if ($age === null) {
            return false;
        }

        return $this->connection->fetchAssociative(
            'SELECT peso_esperado_g, consumo_ave_esperado_g, mortalidad_acum_max_pct, postura_esperada_pct
             FROM curvas_estandar
             WHERE linea_id = :linea_id AND edad_dias = :edad_dias',
            ['linea_id' => $lineId, 'edad_dias' => $age],
        );
    }

    private function addDeviation(
        array &$result,
        string $key,
        string $label,
        ?float $actual,
        ?float $expected,
        string $direction,
        float $preventiveThreshold,
        float $criticalThreshold,
    ): void {
        if ($actual === null || $expected === null || $expected == 0) {
            return;
        }

        $difference = ($actual - $expected) / abs($expected) * 100;
        $severity = 'NORMAL';
        if ($direction === 'lower' && $difference <= -$criticalThreshold) {
            $severity = 'CRITICA';
        } elseif ($direction === 'lower' && $difference <= -$preventiveThreshold) {
            $severity = 'PREVENTIVA';
        } elseif ($direction === 'either' && abs($difference) >= $criticalThreshold) {
            $severity = 'CRITICA';
        } elseif ($direction === 'either' && abs($difference) >= $preventiveThreshold) {
            $severity = 'PREVENTIVA';
        } elseif (
            $direction === 'higher'
            && $actual > $expected * $criticalThreshold / 100
        ) {
            $severity = 'CRITICA';
        } elseif (
            $direction === 'higher'
            && $actual >= $expected * $preventiveThreshold / 100
        ) {
            $severity = 'PREVENTIVA';
        }

        if ($severity === 'NORMAL') {
            return;
        }

        $result[] = [
            'indicador' => $key,
            'nombre' => $label,
            'actual' => round($actual, 2),
            'esperado' => round($expected, 2),
            'desviacion_pct' => round($difference, 2),
            'nivel_alerta' => $severity,
        ];
    }

    private function nullableFloat(mixed $value): ?float
    {
        return $value === null ? null : (float) $value;
    }
}
