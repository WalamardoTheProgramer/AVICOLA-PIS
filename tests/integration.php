<?php

declare(strict_types=1);

use Symfony\Component\Dotenv\Dotenv;

$projectRoot = dirname(__DIR__);
require $projectRoot . '/vendor/autoload.php';

if (is_file($projectRoot . '/.env')) {
    (new Dotenv())->loadEnv($projectRoot . '/.env');
}

$databaseConfig = require $projectRoot . '/config/database.php';
$testDatabase = sprintf('avicola_test_%d_%s', getmypid(), bin2hex(random_bytes(4)));
$temporaryDirectory = sys_get_temp_dir() . DIRECTORY_SEPARATOR . $testDatabase;
$server = null;
$adminConnection = null;
$testConnection = null;
$databaseCreated = false;
$exitCode = 0;

function connectToDatabase(array $config, string $database): PDO
{
    $failures = [];

    foreach ($config['hosts'] as $host) {
        $dsn = sprintf(
            'pgsql:host=%s;port=%d;dbname=%s;sslmode=%s',
            $host['host'],
            $host['port'],
            $database,
            $config['sslmode'],
        );

        try {
            return new PDO($dsn, $config['user'], $config['password'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_TIMEOUT => 5,
            ]);
        } catch (Throwable $exception) {
            $failures[] = sprintf('%s:%d: %s', $host['host'], $host['port'], $exception->getMessage());
        }
    }

    throw new RuntimeException(
        sprintf('No se pudo conectar a la base de pruebas "%s": %s', $database, implode(' | ', $failures)),
    );
}

function createSchema(PDO $connection, string $schemaPath): void
{
    $schema = file_get_contents($schemaPath);
    if ($schema === false) {
        throw new RuntimeException('No se pudo leer database/schema.sql.');
    }

    $schema = preg_replace('/^\s*--.*$/m', '', $schema);
    foreach (explode(';', $schema) as $statement) {
        $statement = trim($statement);
        if ($statement === '' || preg_match('/^(CREATE\s+DATABASE|USE\b|SHOW\s+TABLES\b)/i', $statement)) {
            continue;
        }

        $connection->exec($statement);
    }
}

function assertStatus(array $response, int $expected, string $scenario): void
{
    if ($response['status'] !== $expected) {
        throw new RuntimeException(
            sprintf(
                '%s: se esperaba HTTP %d y se recibió HTTP %d.%s',
                $scenario,
                $expected,
                $response['status'],
                isset($response['body']['error']) ? ' ' . $response['body']['error'] : '',
            ),
        );
    }

    printf("[OK] %s\n", $scenario);
}

function assertSameValue(mixed $actual, mixed $expected, string $scenario): void
{
    if ($actual !== $expected) {
        throw new RuntimeException(sprintf('%s: el resultado no coincide.', $scenario));
    }

    printf("[OK] %s\n", $scenario);
}

function apiRequest(
    string $baseUrl,
    string $method,
    string $path,
    ?string $cookieJar = null,
    ?string $csrfToken = null,
    ?array $payload = null,
): array {
    $curl = curl_init($baseUrl . $path);
    if ($curl === false) {
        throw new RuntimeException('No se pudo iniciar cURL.');
    }

    $headers = ['Accept: application/json'];
    if ($payload !== null) {
        $headers[] = 'Content-Type: application/json';
    }
    if ($csrfToken !== null) {
        $headers[] = 'X-CSRF-Token: ' . $csrfToken;
    }

    curl_setopt_array($curl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_TIMEOUT => 10,
    ]);
    if ($payload !== null) {
        curl_setopt($curl, CURLOPT_POSTFIELDS, json_encode($payload, JSON_THROW_ON_ERROR));
    }
    if ($cookieJar !== null) {
        curl_setopt($curl, CURLOPT_COOKIEFILE, $cookieJar);
        curl_setopt($curl, CURLOPT_COOKIEJAR, $cookieJar);
    }

    $body = curl_exec($curl);
    if ($body === false) {
        $message = curl_error($curl);
        curl_close($curl);
        throw new RuntimeException('La petición de integración falló: ' . $message);
    }

    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);
    $decoded = json_decode($body, true);
    if (!is_array($decoded)) {
        throw new RuntimeException(sprintf('%s %s no devolvió JSON.', $method, $path));
    }

    return ['status' => $status, 'body' => $decoded];
}

function authenticate(string $baseUrl, string $cookieJar, string $email, string $password): string
{
    $csrf = apiRequest($baseUrl, 'GET', '/api/auth/csrf', $cookieJar);
    assertStatus($csrf, 200, 'Emisión de token CSRF');
    $initialToken = $csrf['body']['csrf_token'] ?? null;
    if (!is_string($initialToken)) {
        throw new RuntimeException('La API no devolvió un token CSRF.');
    }

    $login = apiRequest(
        $baseUrl,
        'POST',
        '/api/auth/login',
        $cookieJar,
        $initialToken,
        ['email' => $email, 'password' => $password],
    );
    assertStatus($login, 200, 'Inicio de sesión de usuario de prueba');
    $token = $login['body']['csrf_token'] ?? null;
    if (!is_string($token)) {
        throw new RuntimeException('El inicio de sesión no devolvió un token CSRF.');
    }

    return $token;
}

function createUser(PDO $connection, int $fincaId, string $name, string $role, string $email, string $password): void
{
    $statement = $connection->prepare(
        'INSERT INTO usuarios (finca_id, nombre, email, password_hash, rol)
         VALUES (:finca_id, :nombre, :email, :password_hash, :rol)',
    );
    $statement->execute([
        'finca_id' => $fincaId,
        'nombre' => $name,
        'email' => $email,
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        'rol' => $role,
    ]);
}

function availablePort(): int
{
    $socket = stream_socket_server('tcp://127.0.0.1:0', $errorCode, $errorMessage);
    if ($socket === false) {
        throw new RuntimeException('No se pudo reservar un puerto local para la API de pruebas.');
    }

    $address = stream_socket_get_name($socket, false);
    fclose($socket);
    if ($address === false) {
        throw new RuntimeException('No se pudo determinar el puerto local para la API de pruebas.');
    }

    return (int) substr($address, strrpos($address, ':') + 1);
}

function removeTemporaryDirectory(string $directory): void
{
    if (!is_dir($directory)) {
        return;
    }

    $entries = scandir($directory);
    if ($entries === false) {
        throw new RuntimeException('No se pudo inspeccionar el directorio temporal de pruebas.');
    }

    foreach ($entries as $entry) {
        if ($entry === '.' || $entry === '..') {
            continue;
        }

        $path = $directory . DIRECTORY_SEPARATOR . $entry;
        if (is_dir($path)) {
            removeTemporaryDirectory($path);
        } elseif (!unlink($path)) {
            throw new RuntimeException('No se pudo eliminar un archivo temporal de pruebas.');
        }
    }

    if (!rmdir($directory)) {
        throw new RuntimeException('No se pudo eliminar el directorio temporal de pruebas.');
    }
}

try {
    if (!extension_loaded('pdo_pgsql') || !extension_loaded('curl')) {
        throw new RuntimeException('Las pruebas requieren las extensiones PHP pdo_pgsql y curl.');
    }

    if (!mkdir($temporaryDirectory) && !is_dir($temporaryDirectory)) {
        throw new RuntimeException('No se pudo crear el directorio temporal de pruebas.');
    }
    $sessionDirectory = $temporaryDirectory . DIRECTORY_SEPARATOR . 'sessions';
    if (!mkdir($sessionDirectory)) {
        throw new RuntimeException('No se pudo crear el directorio de sesiones de prueba.');
    }

    $adminConnection = connectToDatabase($databaseConfig, 'defaultdb');
    $adminConnection->exec(sprintf('CREATE DATABASE "%s"', $testDatabase));
    $databaseCreated = true;
    $testConnection = connectToDatabase($databaseConfig, $testDatabase);
    createSchema($testConnection, $projectRoot . '/database/schema.sql');

    $testConnection->exec(
        "INSERT INTO fincas (finca_id, nombre, zona_region, nodo_bd) VALUES
         (1, 'Finca de pruebas', 'Zona de pruebas', 'roach1'),
         (2, 'Otra finca de pruebas', 'Zona de pruebas', 'roach2')",
    );
    $testConnection->exec(
        "INSERT INTO lineas_geneticas (linea_id, nombre, tipo_produccion)
         VALUES (1, 'Linea de pruebas', 'ENGORDE')",
    );
    $testConnection->exec(
        "INSERT INTO galpones (galpon_id, finca_id, codigo_galpon, area_m2, capacidad_aves)
         VALUES (1, 1, 'TEST-01', 100, 1000)",
    );

    $suffix = bin2hex(random_bytes(5));
    $adminEmail = 'admin-' . $suffix . '@example.test';
    $workerEmail = 'worker-' . $suffix . '@example.test';
    $adminPassword = bin2hex(random_bytes(16));
    $workerPassword = bin2hex(random_bytes(16));
    createUser($testConnection, 1, 'Admin de pruebas', 'ADMINISTRADOR', $adminEmail, $adminPassword);
    createUser($testConnection, 1, 'Trabajador de pruebas', 'TRABAJADOR', $workerEmail, $workerPassword);
    $storedAdminStatement = $testConnection->prepare(
        'SELECT password_hash FROM usuarios WHERE email = :email',
    );
    $storedAdminStatement->execute(['email' => $adminEmail]);
    $storedAdminHash = $storedAdminStatement->fetchColumn();
    assertSameValue(
        is_string($storedAdminHash) && password_verify($adminPassword, $storedAdminHash),
        true,
        'Las credenciales de prueba quedan almacenadas correctamente',
    );

    $port = availablePort();
    $baseUrl = 'http://127.0.0.1:' . $port;
    $serverLog = $temporaryDirectory . DIRECTORY_SEPARATOR . 'server.log';
    $environment = getenv();
    $environment['DATABASE_NAME'] = $testDatabase;
    $environment['APP_ENV'] = 'test';
    $environment['SESSION_COOKIE_SECURE'] = 'false';
    $nullDevice = PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null';
    $server = proc_open(
        [
            PHP_BINARY,
            '-d',
            'variables_order=EGPCS',
            '-d',
            'session.save_path=' . $sessionDirectory,
            '-S',
            '127.0.0.1:' . $port,
            '-t',
            $projectRoot . '/public',
            $projectRoot . '/public/index.php',
        ],
        [
            0 => ['file', $nullDevice, 'r'],
            1 => ['file', $serverLog, 'a'],
            2 => ['file', $serverLog, 'a'],
        ],
        $pipes,
        $projectRoot,
        $environment,
    );
    if (!is_resource($server)) {
        throw new RuntimeException('No se pudo iniciar el servidor PHP de pruebas.');
    }

    $ready = false;
    for ($attempt = 0; $attempt < 50; $attempt++) {
        try {
            $health = apiRequest($baseUrl, 'GET', '/api/health');
            if ($health['status'] === 200) {
                $ready = true;
                break;
            }
        } catch (Throwable) {
            usleep(100000);
        }
    }
    if (!$ready) {
        throw new RuntimeException('La API de pruebas no estuvo disponible usando la base aislada.');
    }
    printf("[OK] API conectada a base de datos aislada\n");

    $adminJar = $temporaryDirectory . DIRECTORY_SEPARATOR . 'admin-cookies.txt';
    $workerJar = $temporaryDirectory . DIRECTORY_SEPARATOR . 'worker-cookies.txt';
    $adminToken = authenticate($baseUrl, $adminJar, $adminEmail, $adminPassword);
    $workerToken = authenticate($baseUrl, $workerJar, $workerEmail, $workerPassword);

    $today = date('Y-m-d');
    $lotPayload = [
        'galpon_id' => 1,
        'linea_id' => 1,
        'fecha_ingreso' => $today,
        'edad_ingreso_dias' => 1,
        'poblacion_inicial' => 500,
    ];
    $lotResponse = apiRequest(
        $baseUrl,
        'POST',
        '/api/fincas/1/lotes',
        $adminJar,
        $adminToken,
        $lotPayload,
    );
    assertStatus($lotResponse, 201, 'Administrador crea un lote');
    $lotId = $lotResponse['body']['data']['lote_id'] ?? null;
    assertSameValue(is_int($lotId), true, 'La creación devuelve el identificador local del lote');

    $workerLotResponse = apiRequest(
        $baseUrl,
        'POST',
        '/api/fincas/1/lotes',
        $workerJar,
        $workerToken,
        $lotPayload,
    );
    assertStatus($workerLotResponse, 403, 'Se rechaza la creación de lotes para trabajadores');

    $crossFarmResponse = apiRequest(
        $baseUrl,
        'POST',
        '/api/fincas/2/lotes',
        $adminJar,
        $adminToken,
        $lotPayload,
    );
    assertStatus($crossFarmResponse, 403, 'Se rechaza el acceso de administrador a otra finca');

    $overCapacityPayload = [...$lotPayload, 'poblacion_inicial' => 501];
    $capacityResponse = apiRequest(
        $baseUrl,
        'POST',
        '/api/fincas/1/lotes',
        $adminJar,
        $adminToken,
        $overCapacityPayload,
    );
    assertStatus($capacityResponse, 422, 'Se impide superar la capacidad del galpon');

    $dailyPayload = [
        'fecha' => $today,
        'edad_lote_dias' => 2,
        'mortalidad_dia' => 7,
        'descarte_dia' => 3,
        'alimento_servido_kg' => 50,
        'agua_consumida_lt' => 100,
        'huevos_totales' => 0,
        'huevos_rotos_sucios' => 0,
        'estado_cama' => 'SECA',
        'manejo_cortinas' => 'SEMIABIERTAS',
    ];
    $dailyPath = sprintf('/api/fincas/1/lotes/%d/registros-diarios', $lotId);
    $dailyResponse = apiRequest(
        $baseUrl,
        'POST',
        $dailyPath,
        $adminJar,
        $adminToken,
        $dailyPayload,
    );
    assertStatus($dailyResponse, 201, 'Se guarda el registro diario');
    $population = (int) $testConnection->query(
        sprintf('SELECT poblacion_actual FROM lotes_aves WHERE finca_id = 1 AND lote_id = %d', $lotId),
    )->fetchColumn();
    assertSameValue($population, 490, 'El registro actualiza la población dentro de la transacción');

    $duplicateResponse = apiRequest(
        $baseUrl,
        'POST',
        $dailyPath,
        $adminJar,
        $adminToken,
        $dailyPayload,
    );
    assertStatus($duplicateResponse, 409, 'Se rechaza el registro diario duplicado');
    $populationAfterDuplicate = (int) $testConnection->query(
        sprintf('SELECT poblacion_actual FROM lotes_aves WHERE finca_id = 1 AND lote_id = %d', $lotId),
    )->fetchColumn();
    assertSameValue($populationAfterDuplicate, 490, 'El duplicado no modifica la población');

    $excessMortalityPayload = [...$dailyPayload, 'fecha' => date('Y-m-d', strtotime('+1 day')), 'mortalidad_dia' => 491, 'descarte_dia' => 0];
    $excessMortalityResponse = apiRequest(
        $baseUrl,
        'POST',
        $dailyPath,
        $adminJar,
        $adminToken,
        $excessMortalityPayload,
    );
    assertStatus($excessMortalityResponse, 422, 'Se rechazan bajas superiores a la población actual');
    $populationAfterValidation = (int) $testConnection->query(
        sprintf('SELECT poblacion_actual FROM lotes_aves WHERE finca_id = 1 AND lote_id = %d', $lotId),
    )->fetchColumn();
    assertSameValue($populationAfterValidation, 490, 'La validación fallida conserva la población');

    $weighingPayload = [
        'fecha' => $today,
        'edad_lote_dias' => 2,
        'aves_muestreadas' => 100,
        'peso_promedio_g' => 400.5,
        'uniformidad_pct' => 85,
    ];
    $weighingsPath = sprintf('/api/fincas/1/lotes/%d/pesajes', $lotId);
    $weighingResponse = apiRequest(
        $baseUrl,
        'POST',
        $weighingsPath,
        $adminJar,
        $adminToken,
        $weighingPayload,
    );
    assertStatus($weighingResponse, 201, 'Se guarda un pesaje válido');
    $weighingsList = apiRequest($baseUrl, 'GET', $weighingsPath, $adminJar);
    assertStatus($weighingsList, 200, 'Se consulta el historial de pesajes');
    assertSameValue(count($weighingsList['body']['data'] ?? []), 1, 'El pesaje aparece en el historial');

    $invalidWeighingResponse = apiRequest(
        $baseUrl,
        'POST',
        $weighingsPath,
        $adminJar,
        $adminToken,
        [...$weighingPayload, 'fecha' => date('Y-m-d', strtotime('+1 day')), 'aves_muestreadas' => 501],
    );
    assertStatus($invalidWeighingResponse, 422, 'Se rechaza una muestra superior a la población inicial');

    $eventsPath = sprintf('/api/fincas/1/lotes/%d/eventos-sanitarios', $lotId);
    $eventPayload = [
        'fecha' => $today,
        'tipo_evento' => 'VACUNA',
        'descripcion' => 'Evento de prueba',
        'observacion' => 'Registro de integración',
    ];
    $eventResponse = apiRequest(
        $baseUrl,
        'POST',
        $eventsPath,
        $adminJar,
        $adminToken,
        $eventPayload,
    );
    assertStatus($eventResponse, 201, 'Se guarda un evento sanitario válido');
    $eventsList = apiRequest($baseUrl, 'GET', $eventsPath, $adminJar);
    assertStatus($eventsList, 200, 'Se consulta el historial sanitario');
    assertSameValue(count($eventsList['body']['data'] ?? []), 1, 'El evento aparece en el historial');

    $invalidEventResponse = apiRequest(
        $baseUrl,
        'POST',
        $eventsPath,
        $adminJar,
        $adminToken,
        [...$eventPayload, 'fecha' => date('Y-m-d', strtotime('+1 day')), 'tipo_evento' => 'INVALIDO'],
    );
    assertStatus($invalidEventResponse, 422, 'Se rechaza un tipo de evento no permitido');

    $dailyList = apiRequest($baseUrl, 'GET', $dailyPath, $adminJar);
    assertStatus($dailyList, 200, 'Se consulta el historial diario');
    assertSameValue(count($dailyList['body']['data'] ?? []), 1, 'El registro diario aparece en el historial');
} catch (Throwable $exception) {
    fwrite(STDERR, '[FALLO] ' . $exception->getMessage() . PHP_EOL);
    if (isset($serverLog) && is_file($serverLog)) {
        fwrite(STDERR, file_get_contents($serverLog) ?: '');
    }
    $exitCode = 1;
} finally {
    if (is_resource($server)) {
        proc_terminate($server);
        proc_close($server);
    }
    $testConnection = null;

    if ($databaseCreated && $adminConnection instanceof PDO) {
        try {
            $adminConnection->exec(sprintf('DROP DATABASE IF EXISTS "%s" CASCADE', $testDatabase));
        } catch (Throwable $exception) {
            fwrite(STDERR, '[FALLO] No se pudo eliminar la base temporal: ' . $exception->getMessage() . PHP_EOL);
            $exitCode = 1;
        }
    }
    $adminConnection = null;

    if (is_dir($temporaryDirectory)) {
        try {
            removeTemporaryDirectory($temporaryDirectory);
        } catch (Throwable $exception) {
            fwrite(STDERR, '[FALLO] Limpieza temporal: ' . $exception->getMessage() . PHP_EOL);
            $exitCode = 1;
        }
    }
}

if ($exitCode === 0) {
    fwrite(STDOUT, "Flujos de API verificados correctamente.\n");
}

exit($exitCode);
