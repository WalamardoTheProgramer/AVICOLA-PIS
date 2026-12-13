<?php

declare(strict_types=1);

namespace App\Api;

use Doctrine\DBAL\Connection;
use InvalidArgumentException;
use Throwable;

final class ActionPlanController
{
    private const PRIORITIES = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'];
    private const STATUSES = ['PENDIENTE', 'EN_PROGRESO', 'COMPLETADO', 'CANCELADO'];

    public function __construct(private readonly Connection $connection)
    {
    }

    public function index(int $fincaId, string $userId): never
    {
        $plans = $this->connection->fetchAllAssociative(
            'SELECT p.plan_id, p.finca_id, p.lote_id, p.titulo, p.descripcion,
                    p.responsable_usuario_id, u.nombre AS responsable_nombre,
                    p.prioridad, p.fecha_limite, p.estado, p.creado_en,
                    CASE WHEN p.responsable_usuario_id = :usuario_id THEN 1 ELSE 0 END AS es_responsable
             FROM planes_accion p
             JOIN usuarios u ON u.usuario_id = p.responsable_usuario_id
             WHERE p.finca_id = :finca_id
             ORDER BY p.fecha_limite, p.plan_id',
            ['finca_id' => $fincaId, 'usuario_id' => $userId],
        );
        $responsibles = $this->connection->fetchAllAssociative(
            'SELECT usuario_id, nombre, rol
             FROM usuarios
             WHERE finca_id = :finca_id AND activo = TRUE
             ORDER BY nombre',
            ['finca_id' => $fincaId],
        );
        $plans = array_map(
            static fn (array $plan): array => [
                ...$plan,
                'responsable_usuario_id' => (string) $plan['responsable_usuario_id'],
            ],
            $plans,
        );
        $responsibles = array_map(
            static fn (array $responsible): array => [
                ...$responsible,
                'usuario_id' => (string) $responsible['usuario_id'],
            ],
            $responsibles,
        );

        JsonResponse::send(['data' => $plans, 'responsables' => $responsibles]);
    }

    public function create(int $fincaId, string $creatorId, array $data): never
    {
        try {
            $lotId = $this->integer($data, 'lote_id', 1);
            $responsibleId = $this->integer($data, 'responsable_usuario_id', 1);
            $title = $this->requiredString($data, 'titulo', 120);
            $description = $this->requiredString($data, 'descripcion', 5000);
            $priority = $data['prioridad'] ?? null;
            if (!is_string($priority) || !in_array($priority, self::PRIORITIES, true)) {
                throw new InvalidArgumentException('La prioridad seleccionada no es valida.');
            }
            $dueDate = $this->date($data, 'fecha_limite');
        } catch (InvalidArgumentException $exception) {
            JsonResponse::send(['error' => $exception->getMessage()], 422);
        }

        $lotExists = $this->connection->fetchOne(
            'SELECT 1 FROM lotes_aves WHERE finca_id = :finca_id AND lote_id = :lote_id',
            ['finca_id' => $fincaId, 'lote_id' => $lotId],
        );
        if ($lotExists === false) {
            JsonResponse::send(['error' => 'El lote no pertenece a esta finca.'], 422);
        }
        $responsible = $this->connection->fetchAssociative(
            'SELECT usuario_id, nombre
             FROM usuarios
             WHERE usuario_id = :usuario_id AND finca_id = :finca_id AND activo = TRUE',
            ['usuario_id' => $responsibleId, 'finca_id' => $fincaId],
        );
        if ($responsible === false) {
            JsonResponse::send(['error' => 'El responsable no esta activo en esta finca.'], 422);
        }

        try {
            $this->connection->beginTransaction();
            $this->connection->fetchOne(
                'SELECT finca_id FROM fincas WHERE finca_id = :finca_id FOR UPDATE',
                ['finca_id' => $fincaId],
            );
            $planId = (int) $this->connection->fetchOne(
                'SELECT COALESCE(MAX(plan_id), 0) + 1
                 FROM planes_accion WHERE finca_id = :finca_id',
                ['finca_id' => $fincaId],
            );
            $this->connection->executeStatement(
                'INSERT INTO planes_accion (
                    finca_id, plan_id, lote_id, titulo, descripcion,
                    responsable_usuario_id, prioridad, fecha_limite, estado, creado_por
                 ) VALUES (
                    :finca_id, :plan_id, :lote_id, :titulo, :descripcion,
                    :responsable_usuario_id, :prioridad, :fecha_limite, :estado, :creado_por
                 )',
                [
                    'finca_id' => $fincaId,
                    'plan_id' => $planId,
                    'lote_id' => $lotId,
                    'titulo' => $title,
                    'descripcion' => $description,
                    'responsable_usuario_id' => (string) $responsibleId,
                    'prioridad' => $priority,
                    'fecha_limite' => $dueDate,
                    'estado' => 'PENDIENTE',
                    'creado_por' => $creatorId,
                ],
            );
            $this->connection->commit();
            JsonResponse::send([
                'data' => [
                    'finca_id' => $fincaId,
                    'plan_id' => $planId,
                    'lote_id' => $lotId,
                    'titulo' => $title,
                    'descripcion' => $description,
                    'responsable_usuario_id' => (string) $responsibleId,
                    'responsable_nombre' => $responsible['nombre'],
                    'prioridad' => $priority,
                    'fecha_limite' => $dueDate,
                    'estado' => 'PENDIENTE',
                ],
            ], 201);
        } catch (Throwable $exception) {
            if ($this->connection->isTransactionActive()) {
                $this->connection->rollBack();
            }
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible crear el plan de accion.'], 500);
        }
    }

    public function updateStatus(int $fincaId, int $planId, array $user, array $data): never
    {
        $status = $data['estado'] ?? null;
        if (!is_string($status) || !in_array($status, self::STATUSES, true)) {
            JsonResponse::send(['error' => 'El estado seleccionado no es valido.'], 422);
        }
        $plan = $this->connection->fetchAssociative(
            'SELECT responsable_usuario_id
             FROM planes_accion WHERE finca_id = :finca_id AND plan_id = :plan_id',
            ['finca_id' => $fincaId, 'plan_id' => $planId],
        );
        if ($plan === false) {
            JsonResponse::send(['error' => 'No se encontro el plan de accion.'], 404);
        }
        if (
            $user['rol'] !== 'ADMINISTRADOR'
            && (string) $plan['responsable_usuario_id'] !== (string) $user['usuario_id']
        ) {
            JsonResponse::send(['error' => 'Solo el responsable o un administrador puede actualizar este plan.'], 403);
        }

        $this->connection->executeStatement(
            'UPDATE planes_accion
             SET estado = :estado, actualizado_en = now()
             WHERE finca_id = :finca_id AND plan_id = :plan_id',
            ['estado' => $status, 'finca_id' => $fincaId, 'plan_id' => $planId],
        );
        JsonResponse::send(['message' => 'Estado actualizado.', 'estado' => $status]);
    }

    private function integer(array $data, string $field, int $minimum): int
    {
        $value = $data[$field] ?? null;
        if (is_string($value) && ctype_digit($value)) {
            $value = filter_var($value, FILTER_VALIDATE_INT);
        }
        if (!is_int($value) || $value < $minimum) {
            throw new InvalidArgumentException(sprintf('%s debe ser un entero mayor o igual a %d.', $field, $minimum));
        }

        return $value;
    }

    private function requiredString(array $data, string $field, int $maxLength): string
    {
        $value = $data[$field] ?? null;
        if (!is_string($value) || trim($value) === '' || mb_strlen(trim($value)) > $maxLength) {
            throw new InvalidArgumentException(sprintf('%s es obligatorio y no puede superar %d caracteres.', $field, $maxLength));
        }

        return trim($value);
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
