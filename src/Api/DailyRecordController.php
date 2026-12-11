<?php

declare(strict_types=1);

namespace App\Api;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use InvalidArgumentException;
use Throwable;

final class DailyRecordController
{
    public function __construct(private readonly Connection $connection)
    {
    }

    public function create(int $fincaId, int $loteId, array $data): never
    {
        try {
            $record = $this->validate($data);
        } catch (InvalidArgumentException $exception) {
            JsonResponse::send(['error' => $exception->getMessage()], 422);
        }

        if (
            $record['lote_alimento_id'] !== null
            && $this->connection->fetchOne(
                'SELECT 1 FROM lotes_alimento WHERE lote_alimento_id = :lote_alimento_id',
                ['lote_alimento_id' => $record['lote_alimento_id']],
            ) === false
        ) {
            JsonResponse::send(['error' => 'El lote de alimento no existe en el catalogo.'], 422);
        }

        try {
            $this->connection->beginTransaction();

            $lot = $this->connection->fetchAssociative(
                'SELECT poblacion_actual FROM lotes_aves
                 WHERE finca_id = :finca_id AND lote_id = :lote_id AND estado = :estado
                 FOR UPDATE',
                ['finca_id' => $fincaId, 'lote_id' => $loteId, 'estado' => 'ACTIVO'],
            );

            if ($lot === false) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'No se encontro un lote activo con esos identificadores.'], 404);
            }
            if ($record['mortalidad_dia'] + $record['descarte_dia'] > (int) $lot['poblacion_actual']) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'La mortalidad y los descartes no pueden superar la poblacion actual del lote.'], 422);
            }
            if ($record['huevos_rotos_sucios'] > $record['huevos_totales']) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'Los huevos rotos o sucios no pueden superar el total de huevos.'], 422);
            }

            $this->connection->insert('registros_diarios', [
                'finca_id' => $fincaId,
                'lote_id' => $loteId,
                'fecha' => $record['fecha'],
                'edad_lote_dias' => $record['edad_lote_dias'],
                'mortalidad_dia' => $record['mortalidad_dia'],
                'descarte_dia' => $record['descarte_dia'],
                'causa_baja_principal' => $record['causa_baja_principal'],
                'lote_alimento_id' => $record['lote_alimento_id'],
                'alimento_servido_kg' => $record['alimento_servido_kg'],
                'agua_consumida_lt' => $record['agua_consumida_lt'],
                'huevos_totales' => $record['huevos_totales'],
                'huevos_rotos_sucios' => $record['huevos_rotos_sucios'],
                'estado_cama' => $record['estado_cama'],
                'manejo_cortinas' => $record['manejo_cortinas'],
                'signos_observados' => $record['signos_observados'],
                'nota_galponero' => $record['nota_galponero'],
            ]);

            $this->connection->executeStatement(
                'UPDATE lotes_aves
                 SET poblacion_actual = GREATEST(
                     0,
                     poblacion_actual - (CAST(:mortalidad AS INT) + CAST(:descarte AS INT))
                 )
                 WHERE finca_id = :finca_id AND lote_id = :lote_id',
                [
                    'mortalidad' => $record['mortalidad_dia'],
                    'descarte' => $record['descarte_dia'],
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                ],
            );

            $this->connection->commit();
            JsonResponse::send(['message' => 'Registro diario creado correctamente.'], 201);
        } catch (UniqueConstraintViolationException) {
            if ($this->connection->isTransactionActive()) {
                $this->connection->rollBack();
            }
            JsonResponse::send(['error' => 'Ya existe un registro para ese lote y fecha.'], 409);
        } catch (Throwable $exception) {
            if ($this->connection->isTransactionActive()) {
                $this->connection->rollBack();
            }
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible guardar el registro diario.'], 500);
        }
    }

    public function index(int $fincaId, int $loteId): never
    {
        $exists = $this->connection->fetchOne(
            'SELECT 1 FROM lotes_aves
             WHERE finca_id = :finca_id AND lote_id = :lote_id',
            ['finca_id' => $fincaId, 'lote_id' => $loteId],
        );
        if ($exists === false) {
            JsonResponse::send(['error' => 'No se encontro un lote con esos identificadores.'], 404);
        }

        $records = $this->connection->fetchAllAssociative(
            'SELECT registro_id, fecha, edad_lote_dias, mortalidad_dia, descarte_dia,
                    causa_baja_principal, lote_alimento_id,
                    alimento_servido_kg, agua_consumida_lt, huevos_totales,
                    huevos_rotos_sucios, estado_cama, manejo_cortinas,
                    signos_observados, nota_galponero
             FROM registros_diarios
             WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE
             ORDER BY fecha DESC
             LIMIT 30',
            ['finca_id' => $fincaId, 'lote_id' => $loteId],
        );
        $records = array_map(
            static fn (array $record): array => [
                ...$record,
                'registro_id' => (string) $record['registro_id'],
            ],
            $records,
        );

        JsonResponse::send(['data' => $records]);
    }

    public function update(int $fincaId, int $loteId, string $recordId, array $data): never
    {
        try {
            $record = $this->validate($data);
        } catch (InvalidArgumentException $exception) {
            JsonResponse::send(['error' => $exception->getMessage()], 422);
        }

        if (
            $record['lote_alimento_id'] !== null
            && $this->connection->fetchOne(
                'SELECT 1 FROM lotes_alimento WHERE lote_alimento_id = :lote_alimento_id',
                ['lote_alimento_id' => $record['lote_alimento_id']],
            ) === false
        ) {
            JsonResponse::send(['error' => 'El lote de alimento no existe en el catalogo.'], 422);
        }

        try {
            $this->connection->beginTransaction();
            $lot = $this->connection->fetchAssociative(
                'SELECT poblacion_inicial FROM lotes_aves
                 WHERE finca_id = :finca_id AND lote_id = :lote_id
                 FOR UPDATE',
                ['finca_id' => $fincaId, 'lote_id' => $loteId],
            );
            $existing = $this->connection->fetchAssociative(
                'SELECT registro_id FROM registros_diarios
                 WHERE finca_id = :finca_id AND lote_id = :lote_id
                   AND registro_id = :registro_id AND anulado = FALSE
                 FOR UPDATE',
                [
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                    'registro_id' => $recordId,
                ],
            );
            if ($lot === false || $existing === false) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'No se encontro el registro diario.'], 404);
            }

            $this->connection->update(
                'registros_diarios',
                $record,
                [
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                    'registro_id' => $recordId,
                ],
            );
            $losses = (int) $this->connection->fetchOne(
                'SELECT COALESCE(SUM(COALESCE(mortalidad_dia, 0) + COALESCE(descarte_dia, 0)), 0)
                 FROM registros_diarios
                 WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE',
                ['finca_id' => $fincaId, 'lote_id' => $loteId],
            );
            if ($losses > (int) $lot['poblacion_inicial']) {
                $this->connection->rollBack();
                JsonResponse::send([
                    'error' => 'La correccion dejaria las bajas acumuladas por encima de la poblacion inicial.',
                ], 422);
            }
            $this->connection->executeStatement(
                'UPDATE lotes_aves
                 SET poblacion_actual = poblacion_inicial - :losses
                 WHERE finca_id = :finca_id AND lote_id = :lote_id',
                ['losses' => $losses, 'finca_id' => $fincaId, 'lote_id' => $loteId],
            );
            $this->connection->commit();
            JsonResponse::send(['message' => 'Registro diario actualizado correctamente.']);
        } catch (UniqueConstraintViolationException) {
            if ($this->connection->isTransactionActive()) {
                $this->connection->rollBack();
            }
            JsonResponse::send(['error' => 'Ya existe un registro para ese lote y fecha.'], 409);
        } catch (Throwable $exception) {
            if ($this->connection->isTransactionActive()) {
                $this->connection->rollBack();
            }
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible actualizar el registro diario.'], 500);
        }
    }

    public function cancel(int $fincaId, int $loteId, string $recordId): never
    {
        try {
            $this->connection->beginTransaction();
            $lot = $this->connection->fetchAssociative(
                'SELECT poblacion_inicial FROM lotes_aves
                 WHERE finca_id = :finca_id AND lote_id = :lote_id
                 FOR UPDATE',
                ['finca_id' => $fincaId, 'lote_id' => $loteId],
            );
            $existing = $this->connection->fetchOne(
                'SELECT 1 FROM registros_diarios
                 WHERE finca_id = :finca_id AND lote_id = :lote_id
                   AND registro_id = :registro_id AND anulado = FALSE
                 FOR UPDATE',
                [
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                    'registro_id' => $recordId,
                ],
            );
            if ($lot === false || $existing === false) {
                $this->connection->rollBack();
                JsonResponse::send(['error' => 'No se encontro el registro diario.'], 404);
            }

            $this->connection->executeStatement(
                'UPDATE registros_diarios SET anulado = TRUE
                 WHERE finca_id = :finca_id AND lote_id = :lote_id
                   AND registro_id = :registro_id',
                [
                    'finca_id' => $fincaId,
                    'lote_id' => $loteId,
                    'registro_id' => $recordId,
                ],
            );
            $losses = (int) $this->connection->fetchOne(
                'SELECT COALESCE(SUM(COALESCE(mortalidad_dia, 0) + COALESCE(descarte_dia, 0)), 0)
                 FROM registros_diarios
                 WHERE finca_id = :finca_id AND lote_id = :lote_id AND anulado = FALSE',
                ['finca_id' => $fincaId, 'lote_id' => $loteId],
            );
            $this->connection->executeStatement(
                'UPDATE lotes_aves
                 SET poblacion_actual = poblacion_inicial - :losses
                 WHERE finca_id = :finca_id AND lote_id = :lote_id',
                ['losses' => $losses, 'finca_id' => $fincaId, 'lote_id' => $loteId],
            );
            $this->connection->commit();
            JsonResponse::send(['message' => 'Registro diario anulado correctamente.']);
        } catch (Throwable $exception) {
            if ($this->connection->isTransactionActive()) {
                $this->connection->rollBack();
            }
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible anular el registro diario.'], 500);
        }
    }

    private function validate(array $data): array
    {
        $date = $data['fecha'] ?? null;
        if (!is_string($date) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
            throw new InvalidArgumentException('fecha debe tener el formato YYYY-MM-DD.');
        }
        $parsedDate = \DateTimeImmutable::createFromFormat('!Y-m-d', $date);
        if ($parsedDate === false || $parsedDate->format('Y-m-d') !== $date) {
            throw new InvalidArgumentException('fecha no es una fecha valida.');
        }

        $integers = [
            'edad_lote_dias' => $this->integer($data, 'edad_lote_dias', 0),
            'mortalidad_dia' => $this->integer($data, 'mortalidad_dia', 0, 0),
            'descarte_dia' => $this->integer($data, 'descarte_dia', 0, 0),
            'huevos_totales' => $this->integer($data, 'huevos_totales', 0, 0),
            'huevos_rotos_sucios' => $this->integer($data, 'huevos_rotos_sucios', 0, 0),
        ];

        $feed = $data['alimento_servido_kg'] ?? null;
        if (!is_numeric($feed) || (float) $feed < 0) {
            throw new InvalidArgumentException('alimento_servido_kg debe ser un numero mayor o igual a cero.');
        }

        $water = $data['agua_consumida_lt'] ?? null;
        if ($water !== null && (!is_numeric($water) || (float) $water < 0)) {
            throw new InvalidArgumentException('agua_consumida_lt debe ser nulo o un numero mayor o igual a cero.');
        }

        $bedStates = ['SECA', 'HUMEDA', 'APELMAZADA'];
        $curtainStates = ['ABIERTAS', 'SEMIABIERTAS', 'CERRADAS'];
        $bedState = $data['estado_cama'] ?? 'SECA';
        $curtainState = $data['manejo_cortinas'] ?? 'SEMIABIERTAS';
        if (!is_string($bedState) || !in_array($bedState, $bedStates, true)) {
            throw new InvalidArgumentException('estado_cama no es valido.');
        }
        if (!is_string($curtainState) || !in_array($curtainState, $curtainStates, true)) {
            throw new InvalidArgumentException('manejo_cortinas no es valido.');
        }

        return [
            'fecha' => $date,
            ...$integers,
            'alimento_servido_kg' => (float) $feed,
            'agua_consumida_lt' => $water === null ? null : (float) $water,
            'causa_baja_principal' => $this->optionalString($data, 'causa_baja_principal', 80),
            'lote_alimento_id' => $this->optionalString($data, 'lote_alimento_id', 30),
            'estado_cama' => $bedState,
            'manejo_cortinas' => $curtainState,
            'signos_observados' => $this->optionalString($data, 'signos_observados', 150),
            'nota_galponero' => $this->optionalString($data, 'nota_galponero'),
        ];
    }

    private function integer(array $data, string $field, int $minimum, ?int $default = null): int
    {
        $value = $data[$field] ?? $default;
        if (!is_int($value) || $value < $minimum) {
            throw new InvalidArgumentException(sprintf('%s debe ser un entero mayor o igual a %d.', $field, $minimum));
        }

        return $value;
    }

    private function optionalString(array $data, string $field, ?int $maxLength = null): ?string
    {
        $value = $data[$field] ?? null;
        if ($value !== null && !is_string($value)) {
            throw new InvalidArgumentException(sprintf('%s debe ser texto o nulo.', $field));
        }
        if ($value !== null && $maxLength !== null && mb_strlen($value) > $maxLength) {
            throw new InvalidArgumentException(sprintf('%s no puede superar %d caracteres.', $field, $maxLength));
        }

        return $value;
    }
}
