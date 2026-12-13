<?php

declare(strict_types=1);

namespace App\Infrastructure\Database;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\DriverManager;
use Throwable;

final class ConnectionFactory
{
    public static function create(array $databaseConfig): Connection
    {
        $failures = [];
        $lastException = null;

        foreach ($databaseConfig['hosts'] as $host) {
            $connection = null;

            try {
                $connection = DriverManager::getConnection([
                    'driver' => 'pdo_pgsql',
                    'host' => $host['host'],
                    'port' => $host['port'],
                    'dbname' => $databaseConfig['dbname'],
                    'user' => $databaseConfig['user'],
                    'password' => $databaseConfig['password'],
                    'sslmode' => $databaseConfig['sslmode'],
                ]);
                $connection->executeQuery('SELECT 1')->fetchOne();
                $connection->executeStatement("SET TIME ZONE 'UTC'");

                return $connection;
            } catch (Throwable $exception) {
                $lastException = $exception;
                $failures[] = sprintf('%s:%d: %s', $host['host'], $host['port'], $exception->getMessage());

                if ($connection instanceof Connection && $connection->isConnected()) {
                    $connection->close();
                }
            }
        }

        throw new DatabaseUnavailableException(
            'No fue posible conectarse a ninguno de los nodos de CockroachDB: ' . implode(' | ', $failures),
            previous: $lastException,
        );
    }
}
