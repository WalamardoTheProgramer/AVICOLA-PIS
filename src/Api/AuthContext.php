<?php

declare(strict_types=1);

namespace App\Api;

use Doctrine\DBAL\Connection;

final class AuthContext
{
    public static function requireUser(?Connection $connection = null): array
    {
        $user = $_SESSION['user'] ?? null;
        if (!is_array($user)) {
            JsonResponse::send(['error' => 'Autenticacion requerida.'], 401);
        }

        if ($connection !== null) {
            $activeUser = $connection->fetchAssociative(
                'SELECT usuario_id, finca_id, nombre, email, rol
                 FROM usuarios WHERE usuario_id = :usuario_id AND activo = TRUE',
                ['usuario_id' => $user['usuario_id']],
            );
            if ($activeUser === false) {
                $_SESSION = [];
                session_destroy();
                JsonResponse::send(['error' => 'La sesion ya no es valida.'], 401);
            }

            $user = [
                'usuario_id' => (string) $activeUser['usuario_id'],
                'finca_id' => (int) $activeUser['finca_id'],
                'nombre' => $activeUser['nombre'],
                'email' => $activeUser['email'],
                'rol' => $activeUser['rol'],
            ];
            $_SESSION['user'] = $user;
        }

        return $user;
    }

    public static function requireCsrf(): void
    {
        $expected = $_SESSION['csrf_token'] ?? '';
        $provided = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($expected) || $expected === '' || !is_string($provided) || !hash_equals($expected, $provided)) {
            JsonResponse::send(['error' => 'Token CSRF invalido o ausente.'], 403);
        }
    }

    public static function requireFinca(array $user, int $fincaId): void
    {
        if ((int) $user['finca_id'] !== $fincaId) {
            JsonResponse::send(['error' => 'No tienes acceso a esta finca.'], 403);
        }
    }

    public static function requireAdministrator(array $user): void
    {
        if ($user['rol'] !== 'ADMINISTRADOR') {
            JsonResponse::send(['error' => 'Se requiere el rol de administrador de finca.'], 403);
        }
    }
}
