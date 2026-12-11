<?php

declare(strict_types=1);

namespace App\Api;

use DateTimeImmutable;
use DateTimeInterface;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception\ForeignKeyConstraintViolationException;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use InvalidArgumentException;
use Throwable;

final class AdministrationController
{
    private const HOUSE_STATES = ['ACTIVO', 'DESINFECCION', 'INACTIVO'];
    private const PRODUCTION_TYPES = ['ENGORDE', 'POSTURA'];
    private const FOOD_PHASES = ['PRE_INICIO', 'INICIO', 'CRECIMIENTO', 'ACABADO', 'POSTURA'];

    public function __construct(private readonly Connection $connection)
    {
    }

    public function houses(int $fincaId): never
    {
        $rows = $this->connection->fetchAllAssociative(
            'SELECT finca_id, galpon_id, codigo_galpon, area_m2, capacidad_aves, estado
             FROM galpones
             WHERE finca_id = :finca_id
             ORDER BY galpon_id',
            ['finca_id' => $fincaId],
        );

        JsonResponse::send(['data' => array_map($this->housePayload(...), $rows)]);
    }

    public function createHouse(int $fincaId, array $data): never
    {
        $values = $this->validated(fn (): array => $this->houseValues($data));

        try {
            $this->connection->beginTransaction();
            $finca = $this->connection->fetchOne(
                'SELECT finca_id FROM fincas WHERE finca_id = :finca_id FOR UPDATE',
                ['finca_id' => $fincaId],
            );
            if ($finca === false) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'No se encontro la finca.'], 404);
            }

            $galponId = (int) $this->connection->fetchOne(
                'SELECT COALESCE(MAX(galpon_id), 0) + 1
                 FROM galpones WHERE finca_id = :finca_id',
                ['finca_id' => $fincaId],
            );
            $row = $this->connection->fetchAssociative(
                'INSERT INTO galpones (
                    finca_id, galpon_id, codigo_galpon, area_m2, capacidad_aves, estado
                 ) VALUES (
                    :finca_id, :galpon_id, :codigo_galpon, :area_m2, :capacidad_aves, :estado
                 )
                 RETURNING finca_id, galpon_id, codigo_galpon, area_m2, capacidad_aves, estado',
                [
                    'finca_id' => $fincaId,
                    'galpon_id' => $galponId,
                    ...$values,
                ],
            );
            $this->connection->commit();
            JsonResponse::send(['data' => $this->housePayload($row)], 201);
        } catch (UniqueConstraintViolationException) {
            $this->rollback();
            JsonResponse::send(['error' => 'Ya existe un galpon con ese codigo en esta finca.'], 409);
        } catch (Throwable $exception) {
            $this->rollback();
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible crear el galpon.'], 500);
        }
    }

    public function updateHouse(int $fincaId, int $galponId, array $data): never
    {
        $values = $this->validated(fn (): array => $this->houseValues($data));

        try {
            $this->connection->beginTransaction();
            $finca = $this->connection->fetchOne(
                'SELECT finca_id FROM fincas WHERE finca_id = :finca_id FOR UPDATE',
                ['finca_id' => $fincaId],
            );
            if ($finca === false) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'No se encontro la finca.'], 404);
            }

            $occupiedPopulation = (int) $this->connection->fetchOne(
                'SELECT COALESCE(SUM(poblacion_actual), 0)
                 FROM lotes_aves
                 WHERE finca_id = :finca_id AND galpon_id = :galpon_id AND estado = :estado',
                ['finca_id' => $fincaId, 'galpon_id' => $galponId, 'estado' => 'ACTIVO'],
            );
            if ($values['capacidad_aves'] < $occupiedPopulation) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'La capacidad no puede ser menor que la poblacion actual.'], 422);
            }
            if ($values['estado'] !== 'ACTIVO' && $occupiedPopulation > 0) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'No se puede cambiar el estado mientras haya un lote activo en el galpon.'], 422);
            }

            $row = $this->connection->fetchAssociative(
                'UPDATE galpones
                 SET codigo_galpon = :codigo_galpon,
                     area_m2 = :area_m2,
                     capacidad_aves = :capacidad_aves,
                     estado = :estado
                 WHERE finca_id = :finca_id AND galpon_id = :galpon_id
                 RETURNING finca_id, galpon_id, codigo_galpon, area_m2, capacidad_aves, estado',
                [
                    'finca_id' => $fincaId,
                    'galpon_id' => $galponId,
                    ...$values,
                ],
            );
            if ($row === false) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'No se encontro el galpon de esta finca.'], 404);
            }
            $this->connection->commit();
            JsonResponse::send(['data' => $this->housePayload($row)]);
        } catch (UniqueConstraintViolationException) {
            $this->rollback();
            JsonResponse::send(['error' => 'Ya existe un galpon con ese codigo en esta finca.'], 409);
        } catch (Throwable $exception) {
            $this->rollback();
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible actualizar el galpon.'], 500);
        }
    }

    public function createGeneticLine(array $data): never
    {
        $values = $this->validated(fn (): array => $this->geneticLineValues($data));

        try {
            $lineId = $this->connection->fetchOne(
                'INSERT INTO lineas_geneticas (nombre, tipo_produccion)
                 VALUES (:nombre, :tipo_produccion)
                 RETURNING linea_id',
                $values,
            );
            JsonResponse::send([
                'data' => [
                    'linea_id' => (string) $lineId,
                    ...$values,
                ],
            ], 201);
        } catch (UniqueConstraintViolationException) {
            JsonResponse::send(['error' => 'No fue posible asignar un identificador unico a la linea.'], 409);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible crear la linea genetica.'], 500);
        }
    }

    public function updateGeneticLine(string $lineaId, array $data): never
    {
        $lineaId = $this->validated(fn (): string => $this->positiveIdentifier($lineaId, 'linea_id'));
        $values = $this->validated(fn (): array => $this->geneticLineValues($data));

        try {
            $row = $this->connection->fetchAssociative(
                'UPDATE lineas_geneticas
                 SET nombre = :nombre, tipo_produccion = :tipo_produccion
                 WHERE linea_id = :linea_id
                 RETURNING linea_id, nombre, tipo_produccion',
                ['linea_id' => $lineaId, ...$values],
            );
            if ($row === false) {
                JsonResponse::send(['error' => 'No se encontro la linea genetica.'], 404);
            }
            JsonResponse::send(['data' => $this->geneticLinePayload($row)]);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible actualizar la linea genetica.'], 500);
        }
    }

    public function deleteGeneticLine(string $lineaId): never
    {
        $lineaId = $this->validated(fn (): string => $this->positiveIdentifier($lineaId, 'linea_id'));

        try {
            $deleted = $this->connection->fetchOne(
                'DELETE FROM lineas_geneticas WHERE linea_id = :linea_id RETURNING linea_id',
                ['linea_id' => $lineaId],
            );
            if ($deleted === false) {
                JsonResponse::send(['error' => 'No se encontro la linea genetica.'], 404);
            }
            JsonResponse::send(['message' => 'Linea genetica eliminada.']);
        } catch (ForeignKeyConstraintViolationException) {
            JsonResponse::send(['error' => 'No se puede eliminar: la linea esta vinculada a curvas o lotes.'], 409);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible eliminar la linea genetica.'], 500);
        }
    }

    public function createFoodLot(array $data): never
    {
        $values = $this->validated(fn (): array => $this->foodLotValues($data, true));

        try {
            $row = $this->connection->fetchAssociative(
                'INSERT INTO lotes_alimento (
                    lote_alimento_id, fase_nutricional, proveedor, fecha_fabricacion
                 ) VALUES (
                    :lote_alimento_id, :fase_nutricional, :proveedor, :fecha_fabricacion
                 )
                 RETURNING lote_alimento_id, fase_nutricional, proveedor, fecha_fabricacion',
                $values,
            );
            JsonResponse::send(['data' => $this->foodLotPayload($row)], 201);
        } catch (UniqueConstraintViolationException) {
            JsonResponse::send(['error' => 'Ya existe un lote de alimento con ese identificador.'], 409);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible crear el lote de alimento.'], 500);
        }
    }

    public function updateFoodLot(string $foodLotId, array $data): never
    {
        $foodLotId = $this->validated(fn (): string => $this->requiredIdentifier($foodLotId));
        $values = $this->validated(fn (): array => $this->foodLotValues($data, false));

        try {
            $row = $this->connection->fetchAssociative(
                'UPDATE lotes_alimento
                 SET fase_nutricional = :fase_nutricional,
                     proveedor = :proveedor,
                     fecha_fabricacion = :fecha_fabricacion
                 WHERE lote_alimento_id = :lote_alimento_id
                 RETURNING lote_alimento_id, fase_nutricional, proveedor, fecha_fabricacion',
                ['lote_alimento_id' => $foodLotId, ...$values],
            );
            if ($row === false) {
                JsonResponse::send(['error' => 'No se encontro el lote de alimento.'], 404);
            }
            JsonResponse::send(['data' => $this->foodLotPayload($row)]);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible actualizar el lote de alimento.'], 500);
        }
    }

    public function deleteFoodLot(string $foodLotId): never
    {
        $foodLotId = $this->validated(fn (): string => $this->requiredIdentifier($foodLotId));

        try {
            $deleted = $this->connection->fetchOne(
                'DELETE FROM lotes_alimento
                 WHERE lote_alimento_id = :lote_alimento_id
                 RETURNING lote_alimento_id',
                ['lote_alimento_id' => $foodLotId],
            );
            if ($deleted === false) {
                JsonResponse::send(['error' => 'No se encontro el lote de alimento.'], 404);
            }
            JsonResponse::send(['message' => 'Lote de alimento eliminado.']);
        } catch (ForeignKeyConstraintViolationException) {
            JsonResponse::send(['error' => 'No se puede eliminar: el lote de alimento ya esta usado en registros diarios.'], 409);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible eliminar el lote de alimento.'], 500);
        }
    }

    private function houseValues(array $data): array
    {
        return [
            'codigo_galpon' => $this->requiredString($data, 'codigo_galpon', 30),
            'area_m2' => $this->positiveDecimal($data, 'area_m2'),
            'capacidad_aves' => $this->integer($data, 'capacidad_aves', 1),
            'estado' => $this->choice($data, 'estado', self::HOUSE_STATES),
        ];
    }

    private function geneticLineValues(array $data): array
    {
        return [
            'nombre' => $this->requiredString($data, 'nombre', 80),
            'tipo_produccion' => $this->choice($data, 'tipo_produccion', self::PRODUCTION_TYPES),
        ];
    }

    private function foodLotValues(array $data, bool $includeId): array
    {
        $values = [
            'fase_nutricional' => $this->choice($data, 'fase_nutricional', self::FOOD_PHASES),
            'proveedor' => $this->optionalString($data, 'proveedor', 80),
            'fecha_fabricacion' => $this->optionalDate($data, 'fecha_fabricacion'),
        ];
        if ($includeId) {
            $values = [
                'lote_alimento_id' => $this->requiredIdentifier($data['lote_alimento_id'] ?? null),
                ...$values,
            ];
        }

        return $values;
    }

    private function housePayload(array $row): array
    {
        return [
            'finca_id' => (int) $row['finca_id'],
            'galpon_id' => (int) $row['galpon_id'],
            'codigo_galpon' => (string) $row['codigo_galpon'],
            'area_m2' => (float) $row['area_m2'],
            'capacidad_aves' => (int) $row['capacidad_aves'],
            'estado' => (string) $row['estado'],
        ];
    }

    private function geneticLinePayload(array $row): array
    {
        return [
            'linea_id' => (string) $row['linea_id'],
            'nombre' => (string) $row['nombre'],
            'tipo_produccion' => (string) $row['tipo_produccion'],
        ];
    }

    private function foodLotPayload(array $row): array
    {
        $date = $row['fecha_fabricacion'];
        if ($date instanceof DateTimeInterface) {
            $date = $date->format('Y-m-d');
        }

        return [
            'lote_alimento_id' => (string) $row['lote_alimento_id'],
            'fase_nutricional' => (string) $row['fase_nutricional'],
            'proveedor' => $row['proveedor'] === null ? null : (string) $row['proveedor'],
            'fecha_fabricacion' => $date === null ? null : (string) $date,
        ];
    }

    private function requiredString(array $data, string $field, int $maxLength): string
    {
        $value = $data[$field] ?? null;
        if (!is_string($value) || trim($value) === '' || mb_strlen(trim($value)) > $maxLength) {
            throw new InvalidArgumentException(sprintf('%s es obligatorio y no puede superar %d caracteres.', $field, $maxLength));
        }

        return trim($value);
    }

    private function optionalString(array $data, string $field, int $maxLength): ?string
    {
        $value = $data[$field] ?? null;
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value) || mb_strlen(trim($value)) > $maxLength) {
            throw new InvalidArgumentException(sprintf('%s no puede superar %d caracteres.', $field, $maxLength));
        }

        $value = trim($value);

        return $value === '' ? null : $value;
    }

    private function positiveDecimal(array $data, string $field): string
    {
        $value = $data[$field] ?? null;
        if ((!is_int($value) && !is_float($value) && !is_string($value)) || !is_numeric($value)) {
            throw new InvalidArgumentException(sprintf('%s debe ser un numero positivo.', $field));
        }
        $number = (float) $value;
        if (!is_finite($number) || $number <= 0 || $number > 999999.99) {
            throw new InvalidArgumentException(sprintf('%s debe estar entre 0 y 999999.99.', $field));
        }

        return number_format($number, 2, '.', '');
    }

    private function integer(array $data, string $field, int $minimum): int
    {
        $value = $data[$field] ?? null;
        if (!is_int($value) || $value < $minimum) {
            throw new InvalidArgumentException(sprintf('%s debe ser un entero mayor o igual a %d.', $field, $minimum));
        }

        return $value;
    }

    private function choice(array $data, string $field, array $options): string
    {
        $value = $data[$field] ?? null;
        if (!is_string($value) || !in_array($value, $options, true)) {
            throw new InvalidArgumentException(sprintf('%s tiene un valor no permitido.', $field));
        }

        return $value;
    }

    private function optionalDate(array $data, string $field): ?string
    {
        $value = $data[$field] ?? null;
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            throw new InvalidArgumentException(sprintf('%s debe tener el formato YYYY-MM-DD.', $field));
        }
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if ($date === false || $date->format('Y-m-d') !== $value) {
            throw new InvalidArgumentException(sprintf('%s no es una fecha valida.', $field));
        }

        return $value;
    }

    private function positiveIdentifier(string $value, string $field): string
    {
        if (!preg_match('/^[1-9]\d{0,18}$/', $value) || (
            strlen($value) === 19 && strcmp($value, '9223372036854775807') > 0
        )) {
            throw new InvalidArgumentException(sprintf('%s debe ser un identificador entero positivo.', $field));
        }

        return $value;
    }

    private function requiredIdentifier(mixed $value): string
    {
        if (!is_string($value)) {
            throw new InvalidArgumentException('El identificador del lote de alimento no es valido.');
        }
        $value = trim($value);
        if (
            $value === ''
            || mb_strlen($value) > 30
            || preg_match('/[\x00-\x1F]/', $value)
            || str_contains($value, '/')
            || str_contains($value, '\\')
        ) {
            throw new InvalidArgumentException('El identificador del lote de alimento no es valido.');
        }

        return $value;
    }

    private function validated(callable $validation): mixed
    {
        try {
            return $validation();
        } catch (InvalidArgumentException $exception) {
            JsonResponse::send(['error' => $exception->getMessage()], 422);
        }
    }

    private function rollback(): void
    {
        if ($this->connection->isTransactionActive()) {
            $this->connection->rollBack();
        }
    }
}
