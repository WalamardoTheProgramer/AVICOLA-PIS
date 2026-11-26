<?php

declare(strict_types=1);

use Doctrine\ORM\ORMSetup;

return ORMSetup::createAttributeMetadataConfiguration(
    paths: [dirname(__DIR__) . '/src/Entity'],
    isDevMode: ($_ENV['APP_ENV'] ?? $_SERVER['APP_ENV'] ?? getenv('APP_ENV') ?: 'dev') !== 'prod',
);
