<?php

declare(strict_types=1);

namespace App\Api;

use Doctrine\DBAL\Connection;
use InvalidArgumentException;
use Throwable;

final class OperationalController
{
    private const EVENT_TYPES = ['VACUNA', 'TRATAMIENTO', 'VITAMINAS', 'FALLA_OPERATIVA'];

    public function __construct(private readonly Connection $connection)
    {
    }

    public function weighings(int $fincaId, int $loteId): never
    {
        $this->requireLot($fincaId, $loteId);
        $data = $this->connection->fetchAllAssociative(
            'SELECT pesaje_id, finca_id, lote_id, fecha, edad_lote_dias,
                    aves_muestreadas, peso_promedio_g, uniformidad_pct
             FROM pesajes_semanales
             WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE
             ORDER BY fecha DESC',
            ['finca_id' => $fincaId, 'lote_id' => $loteId],
        );
        $data = array_map(
            static fn (array $record): array => [
                ...$record,
                'pesaje_id' => (string) $record['pesaje_id'],
            ],
            $data,
        );

        JsonResponse::send(['data' => $data]);
    }

    public function createWeighing(int $fincaId, int $loteId, array $data): never
    {
        try {
            $record = [
                'fecha' => $this->date($data, 'fecha'),
                'edad_lote_dias' => $this->integer($data, 'edad_lote_dias', 0),
                'aves_muestreadas' => $this->integer($data, 'aves_muestreadas', 1),
                'peso_promedio_g' => $this->number($data, 'peso_promedio_g', 0, true),
                'uniformidad_pct' => $this->optionalPercentage($data, 'uniformidad_pct'),
            ];
        } catch (InvalidArgumentException $exception) {
            JsonResponse::send(['error' => $exception->getMessage()], 422);
        }

        $lot = $this->requireLot($fincaId, $loteId);
        if ($record['aves_muestreadas'] > (int) $lot['poblacion_inicial']) {
            JsonResponse::send(['error' => 'La muestra no puede superar la poblacion inicial del lote.'], 422);
        }
        try {
            $id = $this->connection->fetchOne(
                'INSERT INTO pesajes_semanales (
                    finca_id, lote_id, fecha, edad_lote_dias, aves_muestreadas,
                    peso_promedio_g, uniformidad_pct
                 ) VALUES (
                    :finca_id, :lote_id, :fecha, :edad_lote_dias, :aves_muestreadas,
                    :peso_promedio_g, :uniformidad_pct
                 ) RETURNING pesaje_id',
                ['finca_id' => $fincaId, 'lote_id' => $loteId, ...$record],
            );
            JsonResponse::send(['data' => ['pesaje_id' => (string) $id, ...$record]], 201);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible guardar el pesaje.'], 500);
        }
    }

    public function updateWeighing(int $fincaId, int $loteId, string $weighingId, array $data): never
    {
        try {
            $record = [
                'fecha' => $this->date($data, 'fecha'),
                'edad_lote_dias' => $this->integer($data, 'edad_lote_dias', 0),
                'aves_muestreadas' => $this->integer($data, 'aves_muestreadas', 1),
                'peso_promedio_g' => $this->number($data, 'peso_promedio_g', 0, true),
                'uniformidad_pct' => $this->optionalPercentage($data, 'uniformidad_pct'),
            ];
        } catch (InvalidArgumentException $exception) {
            JsonResponse::send(['error' => $exception->getMessage()], 422);
        }

        $lot = $this->requireLot($fincaId, $loteId);
        if ($record['aves_muestreadas'] > (int) $lot['poblacion_inicial']) {
            JsonResponse::send(['error' => 'La muestra no puede superar la poblacion inicial del lote.'], 422);
        }
        $exists = $this->connection->fetchOne(
            'SELECT 1 FROM pesajes_semanales
             WHERE finca_id = :finca_id AND lote_id = :lote_id
               AND pesaje_id = :pesaje_id AND anulado = FALSE',
            [
                'finca_id' => $fincaId,
                'lote_id' => $loteId,
                'pesaje_id' => $weighingId,
            ],
        );
        if ($exists === false) {
            JsonResponse::send(['error' => 'No se encontro el pesaje.'], 404);
        }

        try {
            $this->connection->update(
                'pesajes_semanales',
                $record,
                [
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                    'pesaje_id' => $weighingId,
                ],
            );
            JsonResponse::send(['data' => ['pesaje_id' => $weighingId, ...$record]]);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible actualizar el pesaje.'], 500);
        }
    }

    public function cancelWeighing(int $fincaId, int $loteId, string $weighingId): never
    {
        $this->cancelOperationalRecord(
            'pesajes_semanales',
            'pesaje_id',
            $fincaId,
            $loteId,
            $weighingId,
            'No se encontro el pesaje.',
            'No fue posible anular el pesaje.',
        );
    }

    public function events(int $fincaId, int $loteId): never
    {
        $this->requireLot($fincaId, $loteId);
        $data = $this->connection->fetchAllAssociative(
            'SELECT evento_id, finca_id, lote_id, fecha, tipo_evento, descripcion, observacion
             FROM eventos_sanitarios
             WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE
             ORDER BY fecha DESC',
            ['finca_id' => $fincaId, 'lote_id' => $loteId],
        );
        $data = array_map(
            static fn (array $record): array => [
                ...$record,
                'evento_id' => (string) $record['evento_id'],
            ],
            $data,
        );

        JsonResponse::send(['data' => $data]);
    }

    public function createEvent(int $fincaId, int $loteId, array $data): never
    {
        try {
            $eventType = $data['tipo_evento'] ?? null;
            if (!is_string($eventType) || !in_array($eventType, self::EVENT_TYPES, true)) {
                throw new InvalidArgumentException('tipo_evento no es valido.');
            }
            $record = [
                'fecha' => $this->date($data, 'fecha'),
                'tipo_evento' => $eventType,
                'descripcion' => $this->requiredString($data, 'descripcion', 150),
                'observacion' => $this->optionalString($data, 'observacion'),
            ];
        } catch (InvalidArgumentException $exception) {
            JsonResponse::send(['error' => $exception->getMessage()], 422);
        }

        $this->requireLot($fincaId, $loteId);
        try {
            $id = $this->connection->fetchOne(
                'INSERT INTO eventos_sanitarios (
                    finca_id, lote_id, fecha, tipo_evento, descripcion, observacion
                 ) VALUES (
                    :finca_id, :lote_id, :fecha, :tipo_evento, :descripcion, :observacion
                 ) RETURNING evento_id',
                ['finca_id' => $fincaId, 'lote_id' => $loteId, ...$record],
            );
            JsonResponse::send(['data' => ['evento_id' => (string) $id, ...$record]], 201);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible guardar el evento sanitario.'], 500);
        }
    }

    public function updateEvent(int $fincaId, int $loteId, string $eventId, array $data): never
    {
        try {
            $eventType = $data['tipo_evento'] ?? null;
            if (!is_string($eventType) || !in_array($eventType, self::EVENT_TYPES, true)) {
                throw new InvalidArgumentException('tipo_evento no es valido.');
            }
            $record = [
                'fecha' => $this->date($data, 'fecha'),
                'tipo_evento' => $eventType,
                'descripcion' => $this->requiredString($data, 'descripcion', 150),
                'observacion' => $this->optionalString($data, 'observacion'),
            ];
        } catch (InvalidArgumentException $exception) {
            JsonResponse::send(['error' => $exception->getMessage()], 422);
        }

        $this->requireLot($fincaId, $loteId);
        $exists = $this->connection->fetchOne(
            'SELECT 1 FROM eventos_sanitarios
             WHERE finca_id = :finca_id AND lote_id = :lote_id
               AND evento_id = :evento_id AND anulado = FALSE',
            [
                'finca_id' => $fincaId,
                'lote_id' => $loteId,
                'evento_id' => $eventId,
            ],
        );
        if ($exists === false) {
            JsonResponse::send(['error' => 'No se encontro el evento sanitario.'], 404);
        }

        try {
            $this->connection->update(
                'eventos_sanitarios',
                $record,
                [
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                    'evento_id' => $eventId,
                ],
            );
            JsonResponse::send(['data' => ['evento_id' => $eventId, ...$record]]);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible actualizar el evento sanitario.'], 500);
        }
    }

    public function cancelEvent(int $fincaId, int $loteId, string $eventId): never
    {
        $this->cancelOperationalRecord(
            'eventos_sanitarios',
            'evento_id',
            $fincaId,
            $loteId,
            $eventId,
            'No se encontro el evento sanitario.',
            'No fue posible anular el evento sanitario.',
        );
    }

    private function cancelOperationalRecord(
        string $table,
        string $idColumn,
        int $fincaId,
        int $loteId,
        string $recordId,
        string $notFoundMessage,
        string $errorMessage,
    ): never {
        try {
            $exists = $this->connection->fetchOne(
                sprintf(
                    'SELECT 1 FROM %s
                     WHERE finca_id = :finca_id AND lote_id = :lote_id
                       AND %s = :record_id AND anulado = FALSE',
                    $table,
                    $idColumn,
                ),
                [
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                    'record_id' => $recordId,
                ],
            );
            if ($exists === false) {
                JsonResponse::send(['error' => $notFoundMessage], 404);
            }
            $this->connection->executeStatement(
                sprintf(
                    'UPDATE %s SET anulado = TRUE
                     WHERE finca_id = :finca_id AND lote_id = :lote_id
                       AND %s = :record_id',
                    $table,
                    $idColumn,
                ),
                [
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                    'record_id' => $recordId,
                ],
            );
            JsonResponse::send(['message' => 'Registro anulado correctamente.']);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => $errorMessage], 500);
        }
    }

    private function requireLot(int $fincaId, int $loteId): array
    {
        $lot = $this->connection->fetchAssociative(
            'SELECT poblacion_inicial FROM lotes_aves
             WHERE finca_id = :finca_id AND lote_id = :lote_id',
            ['finca_id' => $fincaId, 'lote_id' => $loteId],
        );
        if ($lot === false) {
            JsonResponse::send(['error' => 'No se encontro el lote de esta finca.'], 404);
        }

        return $lot;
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

    private function integer(array $data, string $field, int $minimum): int
    {
        $value = $data[$field] ?? null;
        if (!is_int($value) || $value < $minimum) {
            throw new InvalidArgumentException(sprintf('%s debe ser un entero mayor o igual a %d.', $field, $minimum));
        }

        return $value;
    }

    private function number(array $data, string $field, float $minimum, bool $exclusive = false): float
    {
        $value = $data[$field] ?? null;
        if (!is_numeric($value) || ($exclusive ? (float) $value <= $minimum : (float) $value < $minimum)) {
            throw new InvalidArgumentException(sprintf('%s debe ser un numero valido.', $field));
        }

        return (float) $value;
    }

    private function optionalPercentage(array $data, string $field): ?float
    {
        $value = $data[$field] ?? null;
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_numeric($value) || (float) $value < 0 || (float) $value > 100) {
            throw new InvalidArgumentException(sprintf('%s debe estar entre 0 y 100.', $field));
        }

        return (float) $value;
    }

    private function requiredString(array $data, string $field, int $maxLength): string
    {
        $value = $data[$field] ?? null;
        if (!is_string($value) || trim($value) === '' || mb_strlen(trim($value)) > $maxLength) {
            throw new InvalidArgumentException(sprintf('%s es obligatorio y no puede superar %d caracteres.', $field, $maxLength));
        }

        return trim($value);
    }

    private function optionalString(array $data, string $field): ?string
    {
        $value = $data[$field] ?? null;
        if ($value !== null && !is_string($value)) {
            throw new InvalidArgumentException(sprintf('%s debe ser texto o nulo.', $field));
        }

        return $value === null || trim($value) === '' ? null : trim($value);
    }
}
