<?php

declare(strict_types=1);

$databaseHosts = $_ENV['DATABASE_HOSTS'] ?? $_SERVER['DATABASE_HOSTS'] ?? (getenv('DATABASE_HOSTS') ?: '');
$hosts = array_values(array_filter(array_map(
    'trim',
    explode(',', $databaseHosts)
)));

if ($hosts === []) {
    throw new RuntimeException('DATABASE_HOSTS debe definir al menos un host.');
}

$parsedHosts = [];
foreach ($hosts as $host) {
    $separator = strrpos($host, ':');
    if ($separator === false) {
        throw new RuntimeException(sprintf('Host de base de datos invalido: %s', $host));
    }

    $hostname = trim(substr($host, 0, $separator));
    $port = filter_var(substr($host, $separator + 1), FILTER_VALIDATE_INT);
    if ($hostname === '' || $port === false || $port < 1 || $port > 65535) {
        throw new RuntimeException(sprintf('Host de base de datos invalido: %s', $host));
    }

    $parsedHosts[] = ['host' => $hostname, 'port' => $port];
}

return [
    'hosts' => $parsedHosts,
    'dbname' => $_ENV['DATABASE_NAME'] ?? $_SERVER['DATABASE_NAME'] ?? (getenv('DATABASE_NAME') ?: 'avicola_db'),
    'user' => $_ENV['DATABASE_USER'] ?? $_SERVER['DATABASE_USER'] ?? (getenv('DATABASE_USER') ?: 'root'),
    'password' => $_ENV['DATABASE_PASSWORD'] ?? $_SERVER['DATABASE_PASSWORD'] ?? (getenv('DATABASE_PASSWORD') ?: ''),
    'sslmode' => $_ENV['DATABASE_SSLMODE'] ?? $_SERVER['DATABASE_SSLMODE'] ?? (getenv('DATABASE_SSLMODE') ?: 'disable'),
];
