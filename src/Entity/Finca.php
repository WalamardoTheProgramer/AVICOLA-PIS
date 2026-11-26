<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'fincas')]
class Finca
{
    #[ORM\Id]
    #[ORM\Column(name: 'finca_id', type: 'integer')]
    private int $id;

    #[ORM\Column(type: 'string', length: 100)]
    private string $nombre;

    #[ORM\Column(name: 'zona_region', type: 'string', length: 80, nullable: true)]
    private ?string $zonaRegion = null;

    #[ORM\Column(name: 'nodo_bd', type: 'string', length: 50)]
    private string $nodoBd;

    public function getId(): int
    {
        return $this->id;
    }

    public function getNombre(): string
    {
        return $this->nombre;
    }

    public function getZonaRegion(): ?string
    {
        return $this->zonaRegion;
    }

    public function getNodoBd(): string
    {
        return $this->nodoBd;
    }
}
