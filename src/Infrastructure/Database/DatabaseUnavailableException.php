<?php

declare(strict_types=1);

namespace App\Infrastructure\Database;

use RuntimeException;
use Throwable;

final class DatabaseUnavailableException extends RuntimeException
{
    public function __construct(string $message, ?Throwable $previous = null)
    {
        parent::__construct($message, previous: $previous);
    }
}
