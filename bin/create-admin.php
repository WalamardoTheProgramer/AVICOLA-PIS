<?php

declare(strict_types=1);

use App\Infrastructure\Database\ConnectionFactory;
use Symfony\Component\Dotenv\Dotenv;

require dirname(__DIR__) . '/vendor/autoload.php';

$projectRoot = dirname(__DIR__);
if (is_file($projectRoot . '/.env')) {
    (new Dotenv())->loadEnv($projectRoot . '/.env');
}

if (PHP_SAPI !== 'cli' || ($argc !== 4 && $argc !== 5)
    || ($argc === 5 && $argv[4] !== '--allow-additional')) {
    fwrite(STDERR, "Uso: php bin/create-admin.php <finca_id> <nombre> <email> [--allow-additional]\n");
    exit(1);
}

$fincaId = filter_var($argv[1], FILTER_VALIDATE_INT);
$name = trim($argv[2]);
$email = mb_strtolower(trim($argv[3]));
$password = $_ENV['ADMIN_INITIAL_PASSWORD'] ?? (getenv('ADMIN_INITIAL_PASSWORD') ?: '');

if ($fincaId === false || $fincaId < 1 || $name === '' || mb_strlen($name) > 100
    || !filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 254) {
    fwrite(STDERR, "finca_id, nombre o email invalido.\n");
    exit(1);
}
if (mb_strlen($password) < 12 || strlen($password) > 72) {
    fwrite(STDERR, "Define ADMIN_INITIAL_PASSWORD con al menos 12 caracteres y no mas de 72 bytes.\n");
    exit(1);
}

try {
    $connection = ConnectionFactory::create(require $projectRoot . '/config/database.php');
    if (!$connection->fetchOne('SELECT finca_id FROM fincas WHERE finca_id = :id', ['id' => $fincaId])) {
        throw new RuntimeException('La finca indicada no existe.');
    }
    if ($argc === 4 && (int) $connection->fetchOne(
        'SELECT count(*) FROM usuarios WHERE finca_id = :finca_id AND rol = :rol',
        ['finca_id' => $fincaId, 'rol' => 'ADMINISTRADOR'],
    ) > 0) {
        throw new RuntimeException('La finca ya tiene un administrador.');
    }

    $connection->executeStatement(
        'INSERT INTO usuarios (finca_id, nombre, email, password_hash, rol)
         VALUES (:finca_id, :nombre, :email, :password_hash, :rol)',
        [
            'finca_id' => $fincaId,
            'nombre' => $name,
            'email' => $email,
            'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            'rol' => 'ADMINISTRADOR',
        ],
    );
    fwrite(STDOUT, "Administrador creado correctamente para la finca {$fincaId}.\n");
} catch (Throwable $exception) {
    fwrite(STDERR, $exception->getMessage() . "\n");
    exit(1);
}
