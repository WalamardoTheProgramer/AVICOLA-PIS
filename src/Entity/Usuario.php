<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'usuarios')]
#[ORM\UniqueConstraint(name: 'usuarios_email_unique', columns: ['email'])]
class Usuario
{
    #[ORM\Id]
    #[ORM\Column(name: 'usuario_id', type: 'integer')]
    private int $id;

    #[ORM\Column(name: 'finca_id', type: 'integer')]
    private int $fincaId;

    #[ORM\Column(type: 'string', length: 100)]
    private string $nombre;

    #[ORM\Column(type: 'string', length: 254)]
    private string $email;

    #[ORM\Column(name: 'password_hash', type: 'string', length: 255)]
    private string $passwordHash;

    #[ORM\Column(type: 'string', length: 20)]
    private string $rol;

    #[ORM\Column(type: 'boolean')]
    private bool $activo;

    #[ORM\Column(name: 'creado_en', type: 'datetimetz_immutable')]
    private \DateTimeImmutable $creadoEn;

    public function getId(): int
    {
        return $this->id;
    }

    public function getFincaId(): int
    {
        return $this->fincaId;
    }

    public function getNombre(): string
    {
        return $this->nombre;
    }

    public function getEmail(): string
    {
        return $this->email;
    }

    public function getRol(): string
    {
        return $this->rol;
    }

    public function isActivo(): bool
    {
        return $this->activo;
    }
}
