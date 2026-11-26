<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'lotes_aves')]
class LoteAves
{
    #[ORM\Id]
    #[ORM\Column(name: 'finca_id', type: 'integer')]
    private int $fincaId;

    #[ORM\Id]
    #[ORM\Column(name: 'lote_id', type: 'integer')]
    private int $loteId;

    #[ORM\Column(name: 'galpon_id', type: 'integer')]
    private int $galponId;

    #[ORM\Column(name: 'linea_id', type: 'integer')]
    private int $lineaId;

    #[ORM\Column(name: 'fecha_ingreso', type: 'date_immutable')]
    private \DateTimeImmutable $fechaIngreso;

    #[ORM\Column(name: 'edad_ingreso_dias', type: 'integer', nullable: true, options: ['default' => 1])]
    private ?int $edadIngresoDias = null;

    #[ORM\Column(name: 'poblacion_inicial', type: 'integer')]
    private int $poblacionInicial;

    #[ORM\Column(name: 'poblacion_actual', type: 'integer')]
    private int $poblacionActual;

    #[ORM\Column(type: 'string', length: 20, nullable: true)]
    private ?string $estado = null;

    #[ORM\Column(name: 'fecha_cierre', type: 'date_immutable', nullable: true)]
    private ?\DateTimeImmutable $fechaCierre = null;

    public function getFincaId(): int
    {
        return $this->fincaId;
    }

    public function getLoteId(): int
    {
        return $this->loteId;
    }

    public function getGalponId(): int
    {
        return $this->galponId;
    }

    public function getLineaId(): int
    {
        return $this->lineaId;
    }

    public function getFechaIngreso(): \DateTimeImmutable
    {
        return $this->fechaIngreso;
    }

    public function getEdadIngresoDias(): ?int
    {
        return $this->edadIngresoDias;
    }

    public function getPoblacionInicial(): int
    {
        return $this->poblacionInicial;
    }

    public function getPoblacionActual(): int
    {
        return $this->poblacionActual;
    }

    public function getEstado(): ?string
    {
        return $this->estado;
    }

    public function getFechaCierre(): ?\DateTimeImmutable
    {
        return $this->fechaCierre;
    }
}
