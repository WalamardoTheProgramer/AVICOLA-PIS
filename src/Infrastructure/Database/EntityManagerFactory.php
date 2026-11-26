<?php

declare(strict_types=1);

namespace App\Infrastructure\Database;

use Doctrine\ORM\EntityManager;
use Doctrine\ORM\EntityManagerInterface;

final class EntityManagerFactory
{
    public static function create(array $databaseConfig, \Doctrine\ORM\Configuration $ormConfig): EntityManagerInterface
    {
        return new EntityManager(
            ConnectionFactory::create($databaseConfig),
            $ormConfig,
        );
    }
}
