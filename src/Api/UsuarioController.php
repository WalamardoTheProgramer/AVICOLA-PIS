<?php

declare(strict_types=1);

namespace App\Api;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use InvalidArgumentException;
use Throwable;

final class UsuarioController
{
    public function __construct(private readonly Connection $connection)
    {
    }

    public function index(int $fincaId): never
    {
        $users = $this->connection->fetchAllAssociative(
            'SELECT usuario_id, finca_id, nombre, email, rol, activo, creado_en
             FROM usuarios WHERE finca_id = :finca_id ORDER BY usuario_id',
            ['finca_id' => $fincaId],
        );
        $users = array_map(
            static fn (array $user): array => [
                ...$user,
                'usuario_id' => (string) $user['usuario_id'],
            ],
            $users,
        );

        JsonResponse::send(['data' => $users]);
    }

    public function createWorker(int $fincaId, array $data): never
    {
        try {
            $name = $this->requiredString($data, 'nombre', 100);
            $email = $this->requiredString($data, 'email', 254);
            $email = trim($email);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                throw new InvalidArgumentException('email debe ser una direccion valida.');
            }

            $password = $data['password'] ?? null;
            if (!is_string($password) || mb_strlen($password) < 12 || strlen($password) > 72) {
                throw new InvalidArgumentException('password debe tener al menos 12 caracteres y no superar 72 bytes.');
            }

            $email = mb_strtolower(trim($email));
            $hash = password_hash($password, PASSWORD_DEFAULT);
            if ($hash === false) {
                throw new \RuntimeException('No fue posible proteger la contrasena.');
            }
        } catch (InvalidArgumentException $exception) {
            JsonResponse::send(['error' => $exception->getMessage()], 422);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible crear el usuario.'], 500);
        }

        try {
            $userId = $this->connection->fetchOne(
                'INSERT INTO usuarios (finca_id, nombre, email, password_hash, rol)
                 VALUES (:finca_id, :nombre, :email, :password_hash, :rol)
                 RETURNING usuario_id',
                [
                    'finca_id' => $fincaId,
                    'nombre' => trim($name),
                    'email' => $email,
                    'password_hash' => $hash,
                    'rol' => 'TRABAJADOR',
                ],
            );
            JsonResponse::send([
                'data' => [
                    'usuario_id' => (string) $userId,
                    'finca_id' => $fincaId,
                    'nombre' => trim($name),
                    'email' => $email,
                    'rol' => 'TRABAJADOR',
                    'activo' => true,
                ],
            ], 201);
        } catch (UniqueConstraintViolationException) {
            JsonResponse::send(['error' => 'Ya existe un usuario con ese correo.'], 409);
        } catch (Throwable $exception) {
            error_log((string) $exception);
            JsonResponse::send(['error' => 'No fue posible crear el usuario.'], 500);
        }
    }

    public function setActive(int $fincaId, string $usuarioId, array $data, string $currentUserId): never
    {
        $active = $data['activo'] ?? null;
        if (!is_bool($active)) {
            JsonResponse::send(['error' => 'activo debe ser un valor booleano.'], 422);
        }
        if (ltrim($usuarioId, '0') === ltrim($currentUserId, '0')) {
            JsonResponse::send(['error' => 'No puedes desactivar tu propia cuenta.'], 422);
        }

        $updated = $this->connection->fetchOne(
            'UPDATE usuarios SET activo = :activo
             WHERE usuario_id = :usuario_id AND finca_id = :finca_id AND rol = :rol',
            [
                'activo' => $active,
                'usuario_id' => $usuarioId,
                'finca_id' => $fincaId,
                'rol' => 'TRABAJADOR',
            ],
        );

        if ($updated === false) {
            JsonResponse::send(['error' => 'No se encontro un trabajador de esta finca.'], 404);
        }

        JsonResponse::send(['message' => $active ? 'Usuario activado.' : 'Usuario desactivado.']);
    }

    private function requiredString(array $data, string $field, int $maxLength): string
    {
        $value = $data[$field] ?? null;
        if (!is_string($value) || trim($value) === '' || mb_strlen(trim($value)) > $maxLength) {
            throw new InvalidArgumentException(sprintf('%s es obligatorio y no puede superar %d caracteres.', $field, $maxLength));
        }

        return $value;
    }
}
