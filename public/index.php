<?php

declare(strict_types=1);

use App\Api\AuthContext;
use App\Api\AuthController;
use App\Api\DailyRecordController;
use App\Api\FincaController;
use App\Api\JsonResponse;
use App\Api\UsuarioController;
use App\Infrastructure\Database\ConnectionFactory;
use App\Infrastructure\Database\DatabaseUnavailableException;
use App\Infrastructure\Database\EntityManagerFactory;
use Symfony\Component\Dotenv\Dotenv;

$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if (
    PHP_SAPI === 'cli-server'
    && str_starts_with($requestPath, '/app/')
    && is_file(__DIR__ . $requestPath)
) {
    return false;
}

if ($requestPath === '/') {
    header('Location: /app/', true, 302);
    exit;
}

if ($requestPath === '/app' || str_starts_with($requestPath, '/app/')) {
    $frontendEntry = __DIR__ . '/app/index.html';
    if (!is_file($frontendEntry)) {
        http_response_code(503);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'La aplicación web aún no está compilada. Ejecuta npm run build en frontend/.';
        exit;
    }

    header('Content-Type: text/html; charset=utf-8');
    readfile($frontendEntry);
    exit;
}

require dirname(__DIR__) . '/vendor/autoload.php';

$projectRoot = dirname(__DIR__);
if (is_file($projectRoot . '/.env')) {
    (new Dotenv())->loadEnv($projectRoot . '/.env');
}

$appEnv = $_ENV['APP_ENV'] ?? $_SERVER['APP_ENV'] ?? 'dev';
$secureCookie = $appEnv === 'prod'
    || filter_var($_ENV['SESSION_COOKIE_SECURE'] ?? $_SERVER['SESSION_COOKIE_SECURE'] ?? false, FILTER_VALIDATE_BOOL);
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_name('AVICOLA_SESSION');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $secureCookie,
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_start();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = $requestPath;
$readJson = static function (): array {
    try {
        $payload = json_decode(file_get_contents('php://input') ?: '', true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        JsonResponse::send(['error' => 'El cuerpo debe ser un objeto JSON valido.'], 400);
    }

    if (!is_array($payload) || array_is_list($payload)) {
        JsonResponse::send(['error' => 'El cuerpo debe ser un objeto JSON valido.'], 400);
    }

    return $payload;
};

try {
    $databaseConfig = require $projectRoot . '/config/database.php';

    if ($method === 'GET' && $path === '/api/health') {
        ConnectionFactory::create($databaseConfig)->executeQuery('SELECT 1')->fetchOne();
        JsonResponse::send(['status' => 'ok', 'database' => 'connected']);
    }

    if ($method === 'GET' && $path === '/api/auth/csrf') {
        AuthController::csrfToken();
    }

    if ($method === 'POST' && $path === '/api/auth/login') {
        (new AuthController(ConnectionFactory::create($databaseConfig)))->login($readJson());
    }

    if ($method === 'GET' && $path === '/api/auth/me') {
        (new AuthController(ConnectionFactory::create($databaseConfig)))->currentUser();
    }

    if ($method === 'POST' && $path === '/api/auth/logout') {
        AuthController::logout();
    }

    if ($method === 'GET' && $path === '/api/fincas') {
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        $entityManager = EntityManagerFactory::create(
            $databaseConfig,
            require $projectRoot . '/config/doctrine.php',
        );
        (new FincaController($entityManager))->index((int) $user['finca_id']);
    }

    if ($method === 'GET' && preg_match('#^/api/fincas/(\d+)/lotes$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);

        $entityManager = EntityManagerFactory::create(
            $databaseConfig,
            require $projectRoot . '/config/doctrine.php',
        );
        (new FincaController($entityManager))->lots($fincaId);
    }

    if (
        $method === 'POST'
        && preg_match('#^/api/fincas/(\d+)/lotes/(\d+)/registros-diarios$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireCsrf();

        (new DailyRecordController($connection))
            ->create($fincaId, (int) $matches[2], $readJson());
    }

    if ($method === 'GET' && preg_match('#^/api/fincas/(\d+)/usuarios$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);

        (new UsuarioController($connection))->index($fincaId);
    }

    if ($method === 'POST' && preg_match('#^/api/fincas/(\d+)/usuarios$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();

        (new UsuarioController($connection))->createWorker($fincaId, $readJson());
    }

    if (
        $method === 'PATCH'
        && preg_match('#^/api/fincas/(\d+)/usuarios/(\d+)$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();

        (new UsuarioController($connection))->setActive(
            $fincaId,
            (int) $matches[2],
            $readJson(),
            (int) $user['usuario_id'],
        );
    }

    JsonResponse::send(['error' => 'Ruta no encontrada.'], 404);
} catch (DatabaseUnavailableException $exception) {
    error_log((string) $exception);
    JsonResponse::send(['error' => 'Base de datos temporalmente no disponible.'], 503);
} catch (Throwable $exception) {
    error_log((string) $exception);
    JsonResponse::send(['error' => 'Error interno del servidor.'], 500);
}
