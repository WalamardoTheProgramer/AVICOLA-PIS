<?php

declare(strict_types=1);

namespace App\Api;

use Doctrine\DBAL\Connection;
use InvalidArgumentException;
use Throwable;

final class LoteController
{
    public function __construct(private readonly Connection $connection)
    {
    }

    public function galpones(int $fincaId): never
    {
        JsonResponse::send([
            'data' => $this->connection->fetchAllAssociative(
                'SELECT finca_id, galpon_id, codigo_galpon, estado
                 FROM galpones
                 WHERE finca_id = :finca_id AND estado = :estado
                 ORDER BY galpon_id',
                ['finca_id' => $fincaId, 'estado' => 'ACTIVO'],
            ),
        ]);
    }

    public function geneticLines(): never
    {
        $lines = $this->connection->fetchAllAssociative(
            'SELECT linea_id, nombre, tipo_produccion
             FROM lineas_geneticas ORDER BY nombre',
        );

        JsonResponse::send([
            'data' => array_map(
                static fn (array $line): array => [
                    ...$line,
                    'linea_id' => (string) $line['linea_id'],
                ],
                $lines,
            ),
        ]);
    }

    public function foodLots(): never
    {
        $foodLots = $this->connection->fetchAllAssociative(
            'SELECT lote_alimento_id, fase_nutricional, proveedor, fecha_fabricacion
             FROM lotes_alimento
             ORDER BY fecha_fabricacion DESC NULLS LAST, lote_alimento_id',
        );

        JsonResponse::send([
            'data' => array_map(
                static fn (array $foodLot): array => [
                    ...$foodLot,
                    'lote_alimento_id' => (string) $foodLot['lote_alimento_id'],
                ],
                $foodLots,
            ),
        ]);
    }

    public function create(int $fincaId, array $data): never
    {
        try {
            $galponId = $this->integer($data, 'galpon_id', 1);
            $lineaId = $this->identifier($data, 'linea_id');
            $fechaIngreso = $this->date($data, 'fecha_ingreso');
            $edadIngreso = $this->integer($data, 'edad_ingreso_dias', 0);
            $population = $this->integer($data, 'poblacion_inicial', 1);
        } catch (InvalidArgumentException $exception) {
            JsonResponse::send(['error' => $exception->getMessage()], 422);
        }

        $house = $this->connection->fetchAssociative(
            'SELECT capacidad_aves FROM galpones
             WHERE finca_id = :finca_id AND galpon_id = :galpon_id AND estado = :estado',
            ['finca_id' => $fincaId, 'galpon_id' => $galponId, 'estado' => 'ACTIVO'],
        );
        if ($house === false) {
            JsonResponse::send(['error' => 'El galpon no pertenece a esta finca.'], 422);
        }
        $houseCapacity = (int) $house['capacidad_aves'];
        $validLine = $this->connection->fetchOne(
            'SELECT 1 FROM lineas_geneticas WHERE linea_id = :linea_id',
            ['linea_id' => $lineaId],
        );
        if ($validLine === false) {
            JsonResponse::send(['error' => 'La linea genetica no existe.'], 422);
        }

        try {
            $this->connection->beginTransaction();
            $fincaExists = $this->connection->fetchOne(
                'SELECT finca_id FROM fincas WHERE finca_id = :finca_id FOR UPDATE',
                ['finca_id' => $fincaId],
            );
            if ($fincaExists === false) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'No se encontro la finca.'], 404);
            }

            $occupiedPopulation = (int) $this->connection->fetchOne(
                'SELECT COALESCE(SUM(poblacion_actual), 0)
                 FROM lotes_aves
                 WHERE finca_id = :finca_id AND galpon_id = :galpon_id AND estado = :estado',
                ['finca_id' => $fincaId, 'galpon_id' => $galponId, 'estado' => 'ACTIVO'],
            );
            if ($occupiedPopulation + $population > $houseCapacity) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'La poblacion supera la capacidad disponible del galpon.'], 422);
            }

            $lotId = (int) $this->connection->fetchOne(
                'SELECT COALESCE(MAX(lote_id), 0) + 1
                 FROM lotes_aves WHERE finca_id = :finca_id',
                ['finca_id' => $fincaId],
            );
            $id = $this->connection->fetchOne(
                'INSERT INTO lotes_aves (
                    lote_id, finca_id, galpon_id, linea_id, fecha_ingreso,
                    edad_ingreso_dias, poblacion_inicial, poblacion_actual, estado
                 ) VALUES (
                    :lote_id, :finca_id, :galpon_id, :linea_id, :fecha_ingreso,
                    :edad_ingreso_dias, :poblacion_inicial, :poblacion_actual, :estado
                 ) RETURNING lote_id',
                [
                    'lote_id' => $lotId,
                    'finca_id' => $fincaId,
                    'galpon_id' => $galponId,
                    'linea_id' => $lineaId,
                    'fecha_ingreso' => $fechaIngreso,
                    'edad_ingreso_dias' => $edadIngreso,
                    'poblacion_inicial' => $population,
                    'poblacion_actual' => $population,
                    'estado' => 'ACTIVO',
                ],
            );
            $this->connection->commit();
            JsonResponse::send([
                'data' => [
                    'finca_id' => $fincaId,
                    'lote_id' => (int) $id,
                    'galpon_id' => $galponId,
                    'linea_id' => $lineaId,
                    'fecha_ingreso' => $fechaIngreso,
                    'edad_ingreso_dias' => $edadIngreso,
                    'poblacion_inicial' => $population,
                    'poblacion_actual' => $population,
                    'estado' => 'ACTIVO',
                    'fecha_cierre' => null,
                ],
            ], 201);
        } catch (Throwable $exception) {
            if ($this->connection->isTransactionActive()) {
                $this->connection->rollBack();
            }
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible crear el lote.'], 500);
        }
    }

    public function close(int $fincaId, int $loteId): never
    {
        $closed = $this->connection->fetchOne(
            'UPDATE lotes_aves
             SET estado = :closed, fecha_cierre = current_date()
             WHERE finca_id = :finca_id AND lote_id = :lote_id AND estado = :active
             RETURNING lote_id',
            [
                'closed' => 'CERRADO',
                'finca_id' => $fincaId,
                'lote_id' => $loteId,
                'active' => 'ACTIVO',
            ],
        );
        if ($closed === false) {
            JsonResponse::send(['error' => 'No se encontro un lote activo de esta finca.'], 404);
        }

        JsonResponse::send(['message' => 'Lote cerrado correctamente.']);
    }

    private function integer(array $data, string $field, int $minimum): int
    {
        $value = $data[$field] ?? null;
        if (!is_int($value) || $value < $minimum) {
            throw new InvalidArgumentException(sprintf('%s debe ser un entero mayor o igual a %d.', $field, $minimum));
        }

        return $value;
    }

    private function identifier(array $data, string $field): string
    {
        $value = $data[$field] ?? null;
        if (is_int($value)) {
            $value = (string) $value;
        }
        if (
            !is_string($value)
            || !preg_match('/^[1-9]\d{0,18}$/', $value)
            || (strlen($value) === 19 && strcmp($value, '9223372036854775807') > 0)
        ) {
            throw new InvalidArgumentException(sprintf('%s debe ser un identificador entero positivo.', $field));
        }

        return $value;
    }

    private function date(array $data, string $field): string
    {
        $value = $data[$field] ?? null;
        if (!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            throw new InvalidArgumentException(sprintf('%s debe tener el formato YYYY-MM-DD.', $field));
        }
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if ($date === false || $date->format('Y-m-d') !== $value) {
            throw new InvalidArgumentException(sprintf('%s no es una fecha valida.', $field));
        }

        return $value;
    }
}
