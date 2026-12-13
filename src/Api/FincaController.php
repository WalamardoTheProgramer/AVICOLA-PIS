<?php

declare(strict_types=1);

namespace App\Api;

use App\Entity\Finca;
use App\Entity\LoteAves;
use Doctrine\ORM\EntityManagerInterface;

final class FincaController
{
    public function __construct(private readonly EntityManagerInterface $entityManager)
    {
    }

    public function index(int $fincaId): never
    {
        $finca = $this->entityManager->find(Finca::class, $fincaId);
        if (!$finca instanceof Finca) {
            JsonResponse::send(['error' => 'No se encontro la finca.'], 404);
        }

        JsonResponse::send([
            'data' => [
                'finca_id' => $finca->getId(),
                'nombre' => $finca->getNombre(),
                'zona_region' => $finca->getZonaRegion(),
                'nodo_bd' => $finca->getNodoBd(),
            ],
        ]);
    }

    public function lots(int $fincaId): never
    {
        $lots = $this->entityManager->getRepository(LoteAves::class)->findBy(
            ['fincaId' => $fincaId],
            ['loteId' => 'ASC'],
        );
        $payload = array_map(
            static fn (LoteAves $lot): array => [
                'finca_id' => $lot->getFincaId(),
                'lote_id' => $lot->getLoteId(),
                'galpon_id' => $lot->getGalponId(),
                'linea_id' => (string) $lot->getLineaId(),
                'fecha_ingreso' => $lot->getFechaIngreso()->format('Y-m-d'),
                'edad_ingreso_dias' => $lot->getEdadIngresoDias(),
                'poblacion_inicial' => $lot->getPoblacionInicial(),
                'poblacion_actual' => $lot->getPoblacionActual(),
                'estado' => $lot->getEstado(),
                'fecha_cierre' => $lot->getFechaCierre()?->format('Y-m-d'),
            ],
            $lots,
        );

        JsonResponse::send(['data' => $payload]);
    }
}
