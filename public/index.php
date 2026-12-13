<?php

declare(strict_types=1);

use App\Api\AuthContext;
use App\Api\ActionPlanController;
use App\Api\AdministrationController;
use App\Api\AuthController;
use App\Api\DailyRecordController;
use App\Api\FincaController;
use App\Api\IndicatorController;
use App\Api\JarvisController;
use App\Api\JsonResponse;
use App\Api\LoteController;
use App\Api\OperationalController;
use App\Api\UsuarioController;
use App\Infrastructure\Database\ConnectionFactory;
use App\Infrastructure\Database\DatabaseUnavailableException;
use App\Infrastructure\Database\EntityManagerFactory;
use Symfony\Component\Dotenv\Dotenv;

date_default_timezone_set('UTC');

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
        $method === 'GET'
        && preg_match('#^/api/fincas/(\d+)/galpones$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);

        (new LoteController($connection))->galpones($fincaId);
    }

    if ($method === 'GET' && preg_match('#^/api/fincas/(\d+)/galpones/gestion$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);

        (new AdministrationController($connection))->houses($fincaId);
    }

    if ($method === 'POST' && preg_match('#^/api/fincas/(\d+)/galpones$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();

        (new AdministrationController($connection))->createHouse($fincaId, $readJson());
    }

    if (
        $method === 'PATCH'
        && preg_match('#^/api/fincas/(\d+)/galpones/(\d+)$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();

        (new AdministrationController($connection))->updateHouse(
            $fincaId,
            (int) $matches[2],
            $readJson(),
        );
    }

    if (
        in_array($method, ['GET', 'POST'], true)
        && preg_match('#^/api/fincas/(\d+)/lotes-alimento$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);

        if ($method === 'GET') {
            (new LoteController($connection))->foodLots();
        }

        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();
        (new AdministrationController($connection))->createFoodLot($readJson());
    }

    if (
        in_array($method, ['PATCH', 'DELETE'], true)
        && preg_match('#^/api/fincas/(\d+)/lotes-alimento/([^/]+)$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $foodLotId = rawurldecode($matches[2]);
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();

        $controller = new AdministrationController($connection);
        if ($method === 'PATCH') {
            $controller->updateFoodLot($foodLotId, $readJson());
        }
        $controller->deleteFoodLot($foodLotId);
    }

    if (
        in_array($method, ['GET', 'POST'], true)
        && preg_match('#^/api/fincas/(\d+)/lineas-geneticas$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);

        if ($method === 'GET') {
            (new LoteController($connection))->geneticLines();
        }

        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();
        (new AdministrationController($connection))->createGeneticLine($readJson());
    }

    if (
        in_array($method, ['PATCH', 'DELETE'], true)
        && preg_match('#^/api/fincas/(\d+)/lineas-geneticas/(\d+)$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();

        $controller = new AdministrationController($connection);
        if ($method === 'PATCH') {
            $controller->updateGeneticLine($matches[2], $readJson());
        }
        $controller->deleteGeneticLine($matches[2]);
    }

    if ($method === 'POST' && preg_match('#^/api/fincas/(\d+)/lotes$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();

        (new LoteController($connection))->create($fincaId, $readJson());
    }

    if (
        $method === 'PATCH'
        && preg_match('#^/api/fincas/(\d+)/lotes/(\d+)$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();

        $body = $readJson();
        if (($body['estado'] ?? null) !== 'CERRADO') {
            JsonResponse::send(['error' => 'Solo se permite cerrar el lote.'], 422);
        }
        (new LoteController($connection))->close($fincaId, (int) $matches[2]);
    }

    if ($method === 'GET' && preg_match('#^/api/fincas/(\d+)/planes-accion$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);

        (new ActionPlanController($connection))->index(
            $fincaId,
            (string) $user['usuario_id'],
        );
    }

    if ($method === 'POST' && preg_match('#^/api/fincas/(\d+)/planes-accion$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireAdministrator($user);
        AuthContext::requireCsrf();

        (new ActionPlanController($connection))->create(
            $fincaId,
            (string) $user['usuario_id'],
            $readJson(),
        );
    }

    if (
        $method === 'PATCH'
        && preg_match('#^/api/fincas/(\d+)/planes-accion/(\d+)$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireCsrf();

        (new ActionPlanController($connection))->updateStatus(
            $fincaId,
            (int) $matches[2],
            $user,
            $readJson(),
        );
    }

    if (
        in_array($method, ['GET', 'POST'], true)
        && preg_match('#^/api/fincas/(\d+)/lotes/(\d+)/registros-diarios$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);

        $controller = new DailyRecordController($connection);
        if ($method === 'GET') {
            $controller->index($fincaId, (int) $matches[2]);
        }

        AuthContext::requireCsrf();
        $controller->create($fincaId, (int) $matches[2], $readJson());
    }

    if (
        in_array($method, ['PATCH', 'DELETE'], true)
        && preg_match('#^/api/fincas/(\d+)/lotes/(\d+)/registros-diarios/(\d+)$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $loteId = (int) $matches[2];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireCsrf();

        $controller = new DailyRecordController($connection);
        if ($method === 'PATCH') {
            $controller->update($fincaId, $loteId, $matches[3], $readJson());
        }
        $controller->cancel($fincaId, $loteId, $matches[3]);
    }

    if (
        $method === 'GET'
        && preg_match('#^/api/fincas/(\d+)/lotes/(\d+)/indicadores$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);

        (new IndicatorController($connection))
            ->indicators($fincaId, (int) $matches[2]);
    }

    if (
        $method === 'GET'
        && preg_match('#^/api/fincas/(\d+)/lotes/(\d+)/desviaciones$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);

        (new IndicatorController($connection))
            ->deviations($fincaId, (int) $matches[2]);
    }

    if (
        in_array($method, ['GET', 'POST'], true)
        && preg_match('#^/api/fincas/(\d+)/lotes/(\d+)/pesajes$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $loteId = (int) $matches[2];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        $controller = new OperationalController($connection);

        if ($method === 'GET') {
            $controller->weighings($fincaId, $loteId);
        }

        AuthContext::requireCsrf();
        $controller->createWeighing($fincaId, $loteId, $readJson());
    }

    if (
        in_array($method, ['PATCH', 'DELETE'], true)
        && preg_match('#^/api/fincas/(\d+)/lotes/(\d+)/pesajes/(\d+)$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $loteId = (int) $matches[2];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireCsrf();
        $controller = new OperationalController($connection);

        if ($method === 'PATCH') {
            $controller->updateWeighing($fincaId, $loteId, $matches[3], $readJson());
        }
        $controller->cancelWeighing($fincaId, $loteId, $matches[3]);
    }

    if (
        in_array($method, ['GET', 'POST'], true)
        && preg_match('#^/api/fincas/(\d+)/lotes/(\d+)/eventos-sanitarios$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $loteId = (int) $matches[2];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        $controller = new OperationalController($connection);

        if ($method === 'GET') {
            $controller->events($fincaId, $loteId);
        }

        AuthContext::requireCsrf();
        $controller->createEvent($fincaId, $loteId, $readJson());
    }

    if (
        in_array($method, ['PATCH', 'DELETE'], true)
        && preg_match('#^/api/fincas/(\d+)/lotes/(\d+)/eventos-sanitarios/(\d+)$#', $path, $matches)
    ) {
        $fincaId = (int) $matches[1];
        $loteId = (int) $matches[2];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireCsrf();
        $controller = new OperationalController($connection);

        if ($method === 'PATCH') {
            $controller->updateEvent($fincaId, $loteId, $matches[3], $readJson());
        }
        $controller->cancelEvent($fincaId, $loteId, $matches[3]);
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
            $matches[2],
            $readJson(),
            (string) $user['usuario_id'],
        );
    }

    if ($method === 'GET' && preg_match('#^/api/fincas/(\d+)/jarvis-context$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);

        (new JarvisController($connection))->context($fincaId, $user);
    }

    if ($method === 'GET' && preg_match('#^/api/fincas/(\d+)/recomendaciones-ia$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);

        (new JarvisController($connection))->recommendations($fincaId);
    }

    if ($method === 'POST' && preg_match('#^/api/fincas/(\d+)/recomendaciones-ia$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireCsrf();

        (new JarvisController($connection))->createRecommendation($fincaId, $readJson());
    }

    if ($method === 'PATCH' && preg_match('#^/api/fincas/(\d+)/recomendaciones-ia/(\d+)$#', $path, $matches)) {
        $fincaId = (int) $matches[1];
        $connection = ConnectionFactory::create($databaseConfig);
        $user = AuthContext::requireUser($connection);
        AuthContext::requireFinca($user, $fincaId);
        AuthContext::requireCsrf();

        (new JarvisController($connection))->toggleApplied($fincaId, (int) $matches[2], $readJson());
    }

    JsonResponse::send(['error' => 'Ruta no encontrada.'], 404);
} catch (DatabaseUnavailableException $exception) {
    error_log((string) $exception);
    JsonResponse::send(['error' => 'Base de datos temporalmente no disponible.'], 503);
} catch (Throwable $exception) {
    error_log((string) $exception);
    JsonResponse::send(['error' => 'Error interno del servidor.'], 500);
}
