<?php

declare(strict_types=1);

namespace App\Api;

use Doctrine\DBAL\Connection;

final class AuthController
{
    public function __construct(private readonly Connection $connection)
    {
    }

    public static function csrfToken(): never
    {
        if (!isset($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }

        JsonResponse::send(['csrf_token' => $_SESSION['csrf_token']]);
    }

    public function login(array $data): never
    {
        AuthContext::requireCsrf();

        $email = $data['email'] ?? null;
        $password = $data['password'] ?? null;
        if (!is_string($email) || mb_strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)
            || !is_string($password) || $password === '' || strlen($password) > 72) {
            JsonResponse::send(['error' => 'Credenciales invalidas.'], 422);
        }

        $user = $this->connection->fetchAssociative(
            'SELECT usuario_id, finca_id, nombre, email, password_hash, rol
             FROM usuarios
             WHERE email = :email AND activo = TRUE',
            ['email' => mb_strtolower(trim($email))],
        );

        if ($user === false || !password_verify($password, $user['password_hash'])) {
            JsonResponse::send(['error' => 'Correo o contrasena incorrectos.'], 401);
        }

        session_regenerate_id(true);
        $_SESSION['user'] = [
            'usuario_id' => (string) $user['usuario_id'],
            'finca_id' => (int) $user['finca_id'],
            'nombre' => $user['nombre'],
            'email' => $user['email'],
            'rol' => $user['rol'],
        ];
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

        JsonResponse::send([
            'user' => $_SESSION['user'],
            'csrf_token' => $_SESSION['csrf_token'],
        ]);
    }

    public function currentUser(): never
    {
        JsonResponse::send([
            'user' => AuthContext::requireUser($this->connection),
            'csrf_token' => $_SESSION['csrf_token'] ?? null,
        ]);
    }

    public static function logout(): never
    {
        AuthContext::requireUser();
        AuthContext::requireCsrf();

        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $cookie = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $cookie['path'],
                'domain' => $cookie['domain'],
                'secure' => $cookie['secure'],
                'httponly' => $cookie['httponly'],
                'samesite' => $cookie['samesite'] ?? 'Strict',
            ]);
        }
        session_destroy();

        JsonResponse::send(['message' => 'Sesion cerrada.']);
    }
}
